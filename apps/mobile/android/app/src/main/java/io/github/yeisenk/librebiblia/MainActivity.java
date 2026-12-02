package io.github.yeisenk.librebiblia;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LuxWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
