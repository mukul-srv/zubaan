package in.zubaan.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import zubaan.ondevice.OnDeviceAIPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OnDeviceAIPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
