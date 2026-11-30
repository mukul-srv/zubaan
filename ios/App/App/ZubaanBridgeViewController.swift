import Capacitor
import UIKit

/// Registers app-local native plugins with the Capacitor bridge.
class ZubaanBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(OnDeviceAIPlugin())
        bridge?.registerPluginInstance(ZubaanSpeechPlugin())
    }
}
