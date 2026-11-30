import AVFoundation
import Capacitor
import Foundation
import Speech

/// Continuous speech recognition for hands-free sessions: SFSpeechRecognizer fed by an AVAudioEngine tap.
/// Streams partial/final text and real microphone loudness (RMS of each buffer) for the waveform.
/// The same tap is also converted to 16 kHz mono Int16 and kept in memory (accumulating across start()/stop())
/// until takeAudio() returns it as WAV for on-device voice matching, or discardAudio() drops it.
@objc(ZubaanSpeechPlugin)
public class ZubaanSpeechPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ZubaanSpeechPlugin"
    public let jsName = "ZubaanSpeech"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeAudio", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "discardAudio", returnType: CAPPluginReturnPromise),
    ]

    private let audioEngine = AVAudioEngine()
    private var recognizer: SFSpeechRecognizer?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var active = false
    private var preferOffline = true
    private var lastLevelAt = Date.distantPast

    private static let sampleRate: Double = 16000
    /// 10 minutes of 16 kHz mono Int16.
    private static let maxPCMBytes = 16000 * 2 * 60 * 10
    /// Up to ~2 MB (about 65 s) goes over the bridge as base64; longer audio is written to a file.
    private static let maxBase64PCMBytes = 2 * 1024 * 1024
    private let pcmLock = NSLock()
    private var pcm = Data()
    /// Only touched on the audio tap thread once the engine is running.
    private var converter: AVAudioConverter?
    private let recordFormat = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16000, channels: 1, interleaved: true)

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

    @objc func takeAudio(_ call: CAPPluginCall) {
        pcmLock.lock()
        let bytes = pcm
        pcm = Data()
        pcmLock.unlock()
        guard !bytes.isEmpty else {
            call.resolve(["sampleRate": 16000])
            return
        }
        var wav = ZubaanSpeechPlugin.wavHeader(dataBytes: bytes.count)
        wav.append(bytes)
        if bytes.count <= ZubaanSpeechPlugin.maxBase64PCMBytes {
            call.resolve(["base64": wav.base64EncodedString(), "sampleRate": 16000])
            return
        }
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent("zubaan-speech-\(Int(Date().timeIntervalSince1970 * 1000)).wav")
        do {
            try wav.write(to: url)
            call.resolve(["path": url.path, "sampleRate": 16000])
        } catch {
            call.reject("Could not write audio: \(error.localizedDescription)", "other")
        }
    }

    @objc func discardAudio(_ call: CAPPluginCall) {
        pcmLock.lock()
        pcm = Data()
        pcmLock.unlock()
        call.resolve()
    }

    private static func wavHeader(dataBytes: Int) -> Data {
        var header = Data()
        func u32(_ value: UInt32) {
            var v = value.littleEndian
            withUnsafeBytes(of: &v) { header.append(contentsOf: $0) }
        }
        func u16(_ value: UInt16) {
            var v = value.littleEndian
            withUnsafeBytes(of: &v) { header.append(contentsOf: $0) }
        }
        header.append(contentsOf: Array("RIFF".utf8))
        u32(UInt32(36 + dataBytes))
        header.append(contentsOf: Array("WAVE".utf8))
        header.append(contentsOf: Array("fmt ".utf8))
        u32(16)
        u16(1) // PCM
        u16(1) // mono
        u32(16000)
        u32(16000 * 2)
        u16(2)
        u16(16)
        header.append(contentsOf: Array("data".utf8))
        u32(UInt32(dataBytes))
        return header
    }

    /// Converts a tap buffer to 16 kHz mono Int16 and appends it to the in-memory recording.
    private func record(_ buffer: AVAudioPCMBuffer) {
        guard let converter = converter, let recordFormat = recordFormat, buffer.frameLength > 0 else { return }
        let ratio = ZubaanSpeechPlugin.sampleRate / buffer.format.sampleRate
        let capacity = AVAudioFrameCount(Double(buffer.frameLength) * ratio) + 32
        guard let output = AVAudioPCMBuffer(pcmFormat: recordFormat, frameCapacity: capacity) else { return }
        var supplied = false
        var conversionError: NSError?
        let status = converter.convert(to: output, error: &conversionError) { _, inputStatus in
            if supplied {
                inputStatus.pointee = .noDataNow
                return nil
            }
            supplied = true
            inputStatus.pointee = .haveData
            return buffer
        }
        guard status != .error, output.frameLength > 0, let samples = output.int16ChannelData?[0] else { return }
        let byteCount = Int(output.frameLength) * MemoryLayout<Int16>.size
        pcmLock.lock()
        if pcm.count + byteCount <= ZubaanSpeechPlugin.maxPCMBytes {
            pcm.append(UnsafeBufferPointer(start: samples, count: Int(output.frameLength)))
        }
        pcmLock.unlock()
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
        if let recordFormat = recordFormat, format.sampleRate > 0, let converter = AVAudioConverter(from: format, to: recordFormat) {
            converter.downmix = true
            self.converter = converter
        } else {
            self.converter = nil
        }
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            guard let self = self else { return }
            self.request?.append(buffer)
            self.reportLevel(buffer)
            self.record(buffer)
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
