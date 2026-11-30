import AVFoundation
import Capacitor
import Foundation
import Speech

/// Continuous speech recognition for hands-free sessions: SFSpeechRecognizer fed by an AVAudioEngine tap.
/// Streams partial/final text and real microphone loudness (RMS of each buffer) for the waveform.
@objc(ZubaanSpeechPlugin)
public class ZubaanSpeechPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ZubaanSpeechPlugin"
    public let jsName = "ZubaanSpeech"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
    ]

    private let audioEngine = AVAudioEngine()
    private var recognizer: SFSpeechRecognizer?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var active = false
    private var preferOffline = true
    private var lastLevelAt = Date.distantPast

    @objc func available(_ call: CAPPluginCall) {
        let recognizer = SFSpeechRecognizer()
        call.resolve([
            "available": recognizer?.isAvailable ?? false,
            "onDevice": recognizer?.supportsOnDeviceRecognition ?? false,
        ])
    }

    @objc func start(_ call: CAPPluginCall) {
        let language = call.getString("language") ?? "hi-IN"
        preferOffline = call.getBool("preferOffline") ?? true
        requestAuthorization { granted in
            guard granted else {
                call.reject("Microphone or speech permission denied", "not-allowed")
                return
            }
            DispatchQueue.main.async {
                guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: language)), recognizer.isAvailable else {
                    call.reject("Speech recognition unavailable for \(language)", "language")
                    return
                }
                self.recognizer = recognizer
                do {
                    try self.startAudio()
                    self.active = true
                    self.startTask()
                    call.resolve()
                } catch {
                    call.reject("Could not start the microphone: \(error.localizedDescription)", "unsupported")
                }
            }
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.shutdown()
            call.resolve()
        }
    }

    private func requestAuthorization(_ done: @escaping (Bool) -> Void) {
        SFSpeechRecognizer.requestAuthorization { status in
            guard status == .authorized else {
                done(false)
                return
            }
            AVAudioSession.sharedInstance().requestRecordPermission { granted in
                done(granted)
            }
        }
    }

    private func startAudio() throws {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker, .allowBluetooth])
        try session.setActive(true, options: .notifyOthersOnDeactivation)

        let input = audioEngine.inputNode
        let format = input.outputFormat(forBus: 0)
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            guard let self = self else { return }
            self.request?.append(buffer)
            self.reportLevel(buffer)
        }
        audioEngine.prepare()
        try audioEngine.start()
    }

    private func startTask() {
        guard active, let recognizer = recognizer else { return }
        let request = SFSpeechAudioBufferRecognitionRequest()
        request.shouldReportPartialResults = true
        if preferOffline && recognizer.supportsOnDeviceRecognition {
            request.requiresOnDeviceRecognition = true
        }
        if #available(iOS 16.0, *) {
            request.addsPunctuation = true
        }
        self.request = request
        task = recognizer.recognitionTask(with: request) { [weak self] result, error in
            guard let self = self else { return }
            if let result = result {
                let text = result.bestTranscription.formattedString
                if result.isFinal {
                    if !text.isEmpty { self.notifyListeners("final", data: ["text": text]) }
                    self.restartTask()
                    return
                }
                if !text.isEmpty { self.notifyListeners("partial", data: ["text": text]) }
            }
            if error != nil {
                self.restartTask()
            }
        }
    }

    /// Recognition tasks end after pauses (and after about a minute); start a fresh one while the mic keeps running.
    private func restartTask() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
            guard self.active else { return }
            self.task?.cancel()
            self.request?.endAudio()
            self.task = nil
            self.request = nil
            self.startTask()
        }
    }

    private func reportLevel(_ buffer: AVAudioPCMBuffer) {
        let now = Date()
        guard now.timeIntervalSince(lastLevelAt) >= 0.04, let samples = buffer.floatChannelData?[0] else { return }
        lastLevelAt = now
        let count = Int(buffer.frameLength)
        guard count > 0 else { return }
        var sum: Float = 0
        for i in 0..<count {
            sum += samples[i] * samples[i]
        }
        let rms = (sum / Float(count)).squareRoot()
        let level = Double(min(1, rms * 8))
        DispatchQueue.main.async {
            self.notifyListeners("level", data: ["level": level])
        }
    }

    private func shutdown() {
        active = false
        task?.cancel()
        request?.endAudio()
        task = nil
        request = nil
        if audioEngine.isRunning {
            audioEngine.stop()
        }
        audioEngine.inputNode.removeTap(onBus: 0)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
