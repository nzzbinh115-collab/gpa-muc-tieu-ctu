package vn.ctu.gpaplanner;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdaterPlugin.class);
        registerPlugin(TimetableWidgetPlugin.class);
        registerPlugin(StudyDocPlugin.class);
        handleWidgetIntent(getIntent());
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleWidgetIntent(intent);
    }

    private void handleWidgetIntent(Intent intent) {
        if (intent != null) {
            String tab = intent.getStringExtra("openTab");
            if (tab != null && !tab.isEmpty()) {
                TimetableStorage.setPendingOpenTab(this, tab);
            }
        }
    }
}
