import Capacitor
import Foundation
#if canImport(FoundationModels)
import FoundationModels
#endif

/// Bridges the web app to Apple's on-device foundation model (Apple Intelligence).
/// Everything runs on the iPhone; nothing is sent to a server.
@objc(OnDeviceAIPlugin)
public class OnDeviceAIPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OnDeviceAIPlugin"
    public let jsName = "OnDeviceAI"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "availability", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "download", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "generate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startListeningService", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopListeningService", returnType: CAPPluginReturnPromise),
    ]

    @objc func availability(_ call: CAPPluginCall) {
        call.resolve(currentAvailability())
    }

    /// iOS downloads and manages the Apple Intelligence model itself; report the current state.
    @objc func download(_ call: CAPPluginCall) {
        call.resolve(currentAvailability())
    }

    @objc func generate(_ call: CAPPluginCall) {
        guard let prompt = call.getString("prompt"), !prompt.isEmpty else {
            call.reject("prompt is required")
            return
        }
        let instructions = call.getString("instructions") ?? ""
        let temperature = call.getDouble("temperature") ?? 0.1
        let maxTokens = call.getInt("maxOutputTokens") ?? 700

        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            Task {
                do {
                    let session = LanguageModelSession(instructions: instructions)
                    let options = GenerationOptions(temperature: temperature, maximumResponseTokens: maxTokens)
                    let response = try await session.respond(to: prompt, options: options)
                    call.resolve(["text": response.content])
                } catch {
                    call.reject("Apple Intelligence generation failed: \(error.localizedDescription)")
                }
            }
            return
        }
        #endif
        call.reject("Apple Intelligence is not available on this device")
    }

    /// iOS keeps the session alive through the "audio" background mode; no extra service is needed.
    @objc func startListeningService(_ call: CAPPluginCall) {
        call.resolve()
    }

    @objc func stopListeningService(_ call: CAPPluginCall) {
        call.resolve()
    }

    private func currentAvailability() -> [String: Any] {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            switch SystemLanguageModel.default.availability {
            case .available:
                return ["status": "available", "engine": "apple-intelligence"]
            case .unavailable(let reason):
                switch reason {
                case .deviceNotEligible:
                    return ["status": "unavailable", "engine": "apple-intelligence", "reason": "deviceNotEligible"]
                case .appleIntelligenceNotEnabled:
                    return ["status": "unavailable", "engine": "apple-intelligence", "reason": "appleIntelligenceNotEnabled"]
                case .modelNotReady:
                    return ["status": "downloading", "engine": "apple-intelligence", "reason": "modelNotReady"]
                @unknown default:
                    return ["status": "unavailable", "engine": "apple-intelligence", "reason": "unknown"]
                }
            }
        }
        #endif
        return ["status": "unavailable", "engine": "none", "reason": "requiresIOS26"]
    }
}
