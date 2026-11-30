package zubaan.ondevice

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Base64
import android.util.Log
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.TimeUnit
import kotlin.math.sqrt

/**
 * Continuous speech recognition for hands-free sessions. Android's recogniser stops after each
 * utterance, so it is restarted until stop(). Streams partial/final text and real mic loudness.
 *
 * On Android 13+ the plugin records the microphone itself (16 kHz mono PCM16) and feeds the
 * recogniser through EXTRA_AUDIO_SOURCE, so the same audio can be handed to JS via takeAudio() for
 * on-device voice matching. The recorded audio accumulates across start()/stop() cycles and is only
 * cleared by takeAudio() or discardAudio().
 */
@CapacitorPlugin(
    name = "ZubaanSpeech",
    permissions = [Permission(alias = "microphone", strings = [Manifest.permission.RECORD_AUDIO])],
)
class ZubaanSpeechPlugin : Plugin() {
    private val main = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var active = false
    private var language = "hi-IN"
    private var preferOffline = true
    private var lastLevelAt = 0L
    private var mutedMusic = false

    // Own capture (API 33+). Main-thread state unless marked @Volatile.
    @Volatile private var capture: Capture? = null
    @Volatile private var feeder: PipeFeeder? = null
    private var readEnd: ParcelFileDescriptor? = null
    /** The recogniser accepted our audio source at least once this session. */
    private var sourceConfirmed = false
    /** Set once the recogniser rejected EXTRA_AUDIO_SOURCE; never retried while the app runs. */
    private var sourceRejected = false

    private val pcmLock = Any()
    private val pcm = ByteArrayOutputStream()

    @PluginMethod
    fun available(call: PluginCall) {
        val result = JSObject()
        result.put("available", SpeechRecognizer.isRecognitionAvailable(context))
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            result.put("onDevice", SpeechRecognizer.isOnDeviceRecognitionAvailable(context))
        }
        call.resolve(result)
    }

    @PluginMethod
    fun start(call: PluginCall) {
        language = call.getString("language") ?: "hi-IN"
        preferOffline = call.getBoolean("preferOffline") ?: true
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "onMicPermission")
            return
        }
        begin(call)
    }

    @PermissionCallback
    private fun onMicPermission(call: PluginCall) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call)
        else call.reject("Microphone permission denied", "not-allowed")
    }

    private fun begin(call: PluginCall) {
        main.post {
            if (!SpeechRecognizer.isRecognitionAvailable(context)) {
                call.reject("Speech recognition is not available on this device", "unsupported")
                return@post
            }
            active = true
            sourceConfirmed = false
            muteBeeps(true)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !sourceRejected && capture == null) {
                capture = openCapture()?.also { it.start() }
                if (capture == null) Log.w(TAG, "AudioRecord unavailable; recognising without recording")
            }
            listenOnce()
            call.resolve()
        }
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        shutdown()
        call.resolve()
    }

    /**
     * WAV (16 kHz mono PCM16) of everything recorded since the last takeAudio()/discardAudio(), then clears it.
     * Resolves { base64, sampleRate } for clips up to MAX_BASE64_PCM bytes, otherwise { path, sampleRate } with an
     * absolute path to a WAV in the cache dir (JS reads then deletes it). base64 is null when nothing was recorded.
     */
    @PluginMethod
    fun takeAudio(call: PluginCall) {
        val bytes = synchronized(pcmLock) { pcm.toByteArray().also { pcm.reset() } }
        val result = JSObject()
        result.put("sampleRate", SAMPLE_RATE)
        if (bytes.isEmpty()) {
            result.put("base64", JSONObject.NULL)
            call.resolve(result)
            return
        }
        try {
            if (bytes.size <= MAX_BASE64_PCM) {
                val out = ByteArrayOutputStream(44 + bytes.size)
                out.write(wavHeader(bytes.size))
                out.write(bytes)
                result.put("base64", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP))
            } else {
                val file = File(context.cacheDir, "zubaan-speech-${System.currentTimeMillis()}.wav")
                file.outputStream().use {
                    it.write(wavHeader(bytes.size))
                    it.write(bytes)
                }
                result.put("path", file.absolutePath)
            }
            call.resolve(result)
        } catch (e: IOException) {
            call.reject("Could not write audio: ${e.message}", "other")
        }
    }

    @PluginMethod
    fun discardAudio(call: PluginCall) {
        synchronized(pcmLock) { pcm.reset() }
        call.resolve()
    }

    override fun handleOnDestroy() {
        shutdown()
        synchronized(pcmLock) { pcm.reset() }
    }

    private fun shutdown() {
        active = false
        main.removeCallbacksAndMessages(null)
        // Stop recording synchronously so takeAudio() right after stop() sees every chunk.
        stopCapture()
        main.post {
            recognizer?.cancel()
            recognizer?.destroy()
            recognizer = null
            closePipe()
            muteBeeps(false)
        }
    }

    private fun stopCapture() {
        val c = capture
        capture = null
        c?.stop()
    }

    private fun closePipe() {
        feeder?.close()
        feeder = null
        try {
            readEnd?.close()
        } catch (_: IOException) {
        }
        readEnd = null
    }

    /** Android plays a beep on every recogniser restart; silence the media stream while a session runs. */
    private fun muteBeeps(mute: Boolean) {
        val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        try {
            if (mute && !mutedMusic) {
                audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_MUTE, 0)
                mutedMusic = true
            } else if (!mute && mutedMusic) {
                audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_UNMUTE, 0)
                mutedMusic = false
            }
        } catch (_: SecurityException) {
            // Do-not-disturb policy can block volume changes; beeps are then simply audible.
        }
    }

    private fun recognizerIntent(): Intent =
        Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, preferOffline)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
        }

    private fun listenOnce() {
        if (!active) return
        recognizer?.destroy()
        recognizer = null
        closePipe()
        val intent = recognizerIntent()
        if (capture != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            try {
                val pipe = ParcelFileDescriptor.createPipe()
                readEnd = pipe[0]
                feeder = PipeFeeder(pipe[1]).also { it.start() }
                intent.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, pipe[0])
                intent.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1)
                intent.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING, AudioFormat.ENCODING_PCM_16BIT)
                intent.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, SAMPLE_RATE)
            } catch (e: IOException) {
                Log.w(TAG, "Could not create audio pipe; recognising without recording", e)
                closePipe()
                abandonOwnCapture()
            }
        }
        recognizer = SpeechRecognizer.createSpeechRecognizer(context).also {
            it.setRecognitionListener(listener)
            it.startListening(intent)
        }
    }

    /** Give the microphone back to the recogniser and record nothing (audio would have gaps anyway). */
    private fun abandonOwnCapture() {
        sourceRejected = true
        stopCapture()
        synchronized(pcmLock) { pcm.reset() }
    }

    private fun restartSoon(delayMs: Long = 120) {
        if (active) main.postDelayed({ listenOnce() }, delayMs)
    }

    private fun emit(event: String, key: String, value: Any) {
        val data = JSObject()
        data.put(key, value)
        notifyListeners(event, data)
    }

    /** Called on the capture thread for every PCM chunk. */
    private fun onPcm(chunk: ByteArray, length: Int) {
        val copy = chunk.copyOf(length)
        synchronized(pcmLock) {
            if (pcm.size() + length <= MAX_PCM_BYTES) pcm.write(copy, 0, length)
        }
        feeder?.offer(copy)
        val now = SystemClock.uptimeMillis()
        if (now - lastLevelAt >= 40) {
            lastLevelAt = now
            val samples = ByteBuffer.wrap(copy).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
            val count = samples.remaining()
            if (count > 0) {
                var sum = 0.0
                for (i in 0 until count) {
                    val s = samples.get(i) / 32768.0
                    sum += s * s
                }
                emit("level", "level", (sqrt(sum / count) * 8).coerceIn(0.0, 1.0))
            }
        }
    }

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) = Unit
        override fun onBeginningOfSpeech() {
            sourceConfirmed = true
        }
        override fun onBufferReceived(buffer: ByteArray?) = Unit
        override fun onEndOfSpeech() = Unit
        override fun onEvent(eventType: Int, params: Bundle?) = Unit

        override fun onRmsChanged(rmsdB: Float) {
            if (capture != null) return // Levels come from our own PCM.
            val now = SystemClock.uptimeMillis()
            if (now - lastLevelAt < 40) return
            lastLevelAt = now
            emit("level", "level", ((rmsdB + 2f) / 12f).coerceIn(0f, 1f).toDouble())
        }

        override fun onPartialResults(partialResults: Bundle?) {
            sourceConfirmed = true
            val text = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
            if (!text.isNullOrBlank()) emit("partial", "text", text)
        }

        override fun onResults(results: Bundle?) {
            sourceConfirmed = true
            val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
            if (!text.isNullOrBlank()) emit("final", "text", text)
            restartSoon()
        }

        override fun onError(error: Int) {
            if (!active) return
            when (error) {
                SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> {
                    active = false
                    emit("error", "code", "not-allowed")
                }
                SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> {
                    sourceConfirmed = true // It consumed our audio and heard nothing.
                    restartSoon()
                }
                SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> restartSoon(400)
                ERROR_LANGUAGE_NOT_SUPPORTED, ERROR_LANGUAGE_UNAVAILABLE -> {
                    if (preferOffline) {
                        // No offline pack for this language: fall back to online recognition.
                        preferOffline = false
                        restartSoon()
                    } else {
                        active = false
                        emit("error", "code", "language")
                    }
                }
                else -> {
                    if (capture != null && !sourceConfirmed) {
                        // Most likely the recogniser refuses EXTRA_AUDIO_SOURCE: let it own the mic again.
                        Log.w(TAG, "Recogniser error $error with own audio source; falling back to its microphone")
                        abandonOwnCapture()
                        closePipe()
                        restartSoon()
                    } else {
                        restartSoon(600)
                    }
                }
            }
        }
    }

    /** One AudioRecord kept running across recogniser restarts. */
    private inner class Capture(private val record: AudioRecord, private val chunkBytes: Int) {
        @Volatile private var running = false
        private var thread: Thread? = null

        fun start() {
            running = true
            record.startRecording()
            thread = Thread({
                val chunk = ByteArray(chunkBytes)
                while (running) {
                    val n = record.read(chunk, 0, chunk.size)
                    if (n > 0) onPcm(chunk, n)
                    else if (n < 0) {
                        Log.w(TAG, "AudioRecord.read failed: $n")
                        break
                    }
                }
            }, "ZubaanSpeechCapture").also { it.start() }
        }

        fun stop() {
            running = false
            try {
                thread?.join(500)
            } catch (_: InterruptedException) {
            }
            try {
                record.stop()
            } catch (_: IllegalStateException) {
            }
            record.release()
        }
    }

    private companion object {
        const val TAG = "ZubaanSpeech"
        const val ERROR_LANGUAGE_NOT_SUPPORTED = 12
        const val ERROR_LANGUAGE_UNAVAILABLE = 13
        const val SAMPLE_RATE = 16000
        /** 10 minutes of 16 kHz mono PCM16. */
        const val MAX_PCM_BYTES = SAMPLE_RATE * 2 * 60 * 10
        /** Up to ~2 MB (about 65 s) goes over the bridge as base64; longer audio is written to a file. */
        const val MAX_BASE64_PCM = 2 * 1024 * 1024

        fun wavHeader(dataBytes: Int): ByteArray =
            ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN).apply {
                put("RIFF".toByteArray(Charsets.US_ASCII))
                putInt(36 + dataBytes)
                put("WAVE".toByteArray(Charsets.US_ASCII))
                put("fmt ".toByteArray(Charsets.US_ASCII))
                putInt(16)
                putShort(1) // PCM
                putShort(1) // mono
                putInt(SAMPLE_RATE)
                putInt(SAMPLE_RATE * 2)
                putShort(2)
                putShort(16)
                put("data".toByteArray(Charsets.US_ASCII))
                putInt(dataBytes)
            }.array()
    }

    @SuppressLint("MissingPermission") // Only reached after RECORD_AUDIO was granted.
    private fun openCapture(): Capture? {
        val chunkBytes = SAMPLE_RATE * 2 / 20 // 50 ms
        val min = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (min <= 0) return null
        return try {
            val record = AudioRecord(
                MediaRecorder.AudioSource.VOICE_RECOGNITION,
                SAMPLE_RATE,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                maxOf(min, SAMPLE_RATE * 2), // 1 s of headroom
            )
            if (record.state != AudioRecord.STATE_INITIALIZED) {
                record.release()
                null
            } else {
                Capture(record, chunkBytes)
            }
        } catch (e: Exception) {
            Log.w(TAG, "AudioRecord failed", e)
            null
        }
    }

    /**
     * Writes PCM into the recogniser's pipe on its own thread, so a recogniser that stops reading
     * (end of utterance) can never block the capture thread. Chunks are dropped when the queue is full.
     */
    private class PipeFeeder(writeEnd: ParcelFileDescriptor) : Thread("ZubaanSpeechPipe") {
        private val out = ParcelFileDescriptor.AutoCloseOutputStream(writeEnd)
        private val queue = ArrayBlockingQueue<ByteArray>(64)
        @Volatile private var open = true

        fun offer(chunk: ByteArray) {
            if (open) queue.offer(chunk)
        }

        override fun run() {
            try {
                while (open) {
                    val chunk = queue.poll(200, TimeUnit.MILLISECONDS) ?: continue
                    out.write(chunk)
                }
            } catch (_: IOException) {
                // Recogniser closed its end.
            } catch (_: InterruptedException) {
            } finally {
                open = false
                try {
                    out.close()
                } catch (_: IOException) {
                }
            }
        }

        fun close() {
            open = false
            interrupt()
            try {
                out.close()
            } catch (_: IOException) {
            }
        }
    }
}
