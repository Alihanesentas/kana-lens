package io.github.alihanesentas.kanalens;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(JapaneseVoicePlugin.class);
        registerPlugin(LiveTextPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
