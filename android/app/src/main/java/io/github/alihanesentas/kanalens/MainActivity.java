package io.github.alihanesentas.kanalens;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LiveTextPlugin.class);
        registerPlugin(SaveFilePlugin.class);
        registerPlugin(TranslatePlugin.class);
        registerPlugin(VoicePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
