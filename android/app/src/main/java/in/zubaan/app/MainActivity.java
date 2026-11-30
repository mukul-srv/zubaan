package in.zubaan.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import zubaan.ondevice.OnDeviceAIPlugin;
import zubaan.ondevice.ZubaanSpeechPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OnDeviceAIPlugin.class);
        registerPlugin(ZubaanSpeechPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
