package zubaan.ondevice

import android.Manifest
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

/**
 * Continuous speech recognition for hands-free sessions. Android's recogniser stops after each
 * utterance, so it is restarted until stop(). Streams partial/final text and real mic loudness.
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
            muteBeeps(true)
            listenOnce()
            call.resolve()
        }
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        shutdown()
        call.resolve()
    }

    override fun handleOnDestroy() {
        shutdown()
    }

    private fun shutdown() {
        active = false
        main.removeCallbacksAndMessages(null)
        main.post {
            recognizer?.cancel()
            recognizer?.destroy()
            recognizer = null
            muteBeeps(false)
        }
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
        recognizer = SpeechRecognizer.createSpeechRecognizer(context).also {
            it.setRecognitionListener(listener)
            it.startListening(recognizerIntent())
        }
    }

    private fun restartSoon(delayMs: Long = 120) {
        if (active) main.postDelayed({ listenOnce() }, delayMs)
    }

    private fun emit(event: String, key: String, value: Any) {
        val data = JSObject()
        data.put(key, value)
        notifyListeners(event, data)
    }

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) = Unit
        override fun onBeginningOfSpeech() = Unit
        override fun onBufferReceived(buffer: ByteArray?) = Unit
        override fun onEndOfSpeech() = Unit
        override fun onEvent(eventType: Int, params: Bundle?) = Unit

        override fun onRmsChanged(rmsdB: Float) {
            val now = SystemClock.uptimeMillis()
            if (now - lastLevelAt < 40) return
            lastLevelAt = now
            emit("level", "level", ((rmsdB + 2f) / 12f).coerceIn(0f, 1f).toDouble())
        }

        override fun onPartialResults(partialResults: Bundle?) {
            val text = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
            if (!text.isNullOrBlank()) emit("partial", "text", text)
        }

        override fun onResults(results: Bundle?) {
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
                SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> restartSoon()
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
                else -> restartSoon(600)
            }
        }
    }

    private companion object {
        const val ERROR_LANGUAGE_NOT_SUPPORTED = 12
        const val ERROR_LANGUAGE_UNAVAILABLE = 13
    }
}
