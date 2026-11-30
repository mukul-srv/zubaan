package zubaan.ondevice

import android.content.Intent
import android.os.Build
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.mlkit.genai.common.DownloadStatus
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.GenerativeModel
import com.google.mlkit.genai.prompt.TextPart
import com.google.mlkit.genai.prompt.generateContentRequest
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * Bridges the web app to Gemini Nano running on the phone (Android AICore via ML Kit GenAI Prompt API).
 * Nothing leaves the device. Also starts/stops the microphone foreground service.
 */
@CapacitorPlugin(name = "OnDeviceAI")
class OnDeviceAIPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var model: GenerativeModel? = null

    private fun client(): GenerativeModel = model ?: Generation.getClient().also { model = it }

    private fun result(status: String, reason: String? = null): JSObject {
        val obj = JSObject()
        obj.put("status", status)
        obj.put("engine", if (status == "unavailable" && reason == "unsupported") "none" else "gemini-nano")
        if (reason != null) obj.put("reason", reason)
        return obj
    }

    private suspend fun currentStatus(): JSObject =
        when (client().checkStatus()) {
            FeatureStatus.AVAILABLE -> result("available")
            FeatureStatus.DOWNLOADABLE -> result("downloadable")
            FeatureStatus.DOWNLOADING -> result("downloading")
            else -> result("unavailable", "unsupported")
        }

    @PluginMethod
    fun availability(call: PluginCall) {
        scope.launch {
            try {
                call.resolve(currentStatus())
            } catch (e: Exception) {
                call.resolve(result("unavailable", "unsupported"))
            }
        }
    }

    @PluginMethod
    fun download(call: PluginCall) {
        scope.launch {
            try {
                var failure: String? = null
                client().download().collect { status ->
                    if (status is DownloadStatus.DownloadFailed) failure = status.e.message ?: "download-failed"
                }
                if (failure != null) call.resolve(result("downloadable", failure)) else call.resolve(currentStatus())
            } catch (e: Exception) {
                call.resolve(result("unavailable", e.message ?: "download-error"))
            }
        }
    }

    @PluginMethod
    fun generate(call: PluginCall) {
        val prompt = call.getString("prompt")
        if (prompt.isNullOrBlank()) {
            call.reject("prompt is required")
            return
        }
        val instructions = call.getString("instructions") ?: ""
        val temp = (call.getDouble("temperature") ?: 0.1).toFloat()
        val maxTokens = call.getInt("maxOutputTokens") ?: 700
        val fullPrompt = if (instructions.isBlank()) prompt else "$instructions\n\n$prompt"
        scope.launch {
            try {
                val response = client().generateContent(
                    generateContentRequest(TextPart(fullPrompt)) {
                        temperature = temp
                        maxOutputTokens = maxTokens
                    },
                )
                val text = response.candidates.firstOrNull()?.text.orEmpty()
                val obj = JSObject()
                obj.put("text", text)
                call.resolve(obj)
            } catch (e: Exception) {
                call.reject("Gemini Nano generation failed: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun startListeningService(call: PluginCall) {
        val intent = Intent(context, ListeningService::class.java)
            .putExtra(ListeningService.EXTRA_TITLE, call.getString("title") ?: "Zubaan")
            .putExtra(ListeningService.EXTRA_BODY, call.getString("body") ?: "")
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Could not start listening service: ${e.message}", e)
        }
    }

    @PluginMethod
    fun stopListeningService(call: PluginCall) {
        context.stopService(Intent(context, ListeningService::class.java))
        call.resolve()
    }

    override fun handleOnDestroy() {
        scope.cancel()
        model?.close()
        model = null
        context.stopService(Intent(context, ListeningService::class.java))
    }
}
