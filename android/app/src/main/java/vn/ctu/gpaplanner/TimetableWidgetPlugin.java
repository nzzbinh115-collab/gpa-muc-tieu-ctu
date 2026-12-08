package vn.ctu.gpaplanner;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "TimetableWidget")
public class TimetableWidgetPlugin extends Plugin {

    @PluginMethod
    public void syncTimetable(PluginCall call) {
        String itemsJson = call.getString("itemsJson", "[]");
        TimetableStorage.saveSessionsJson(getContext(), itemsJson);
        TimetableStorage.scheduleMidnightUpdate(getContext());
        TimetableStorage.refreshAllWidgets(getContext());

        JSObject ret = new JSObject();
        ret.put("synced", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void consumePendingTab(PluginCall call) {
        String tab = TimetableStorage.consumePendingOpenTab(getContext());
        JSObject ret = new JSObject();
        ret.put("tab", tab);
        call.resolve(ret);
    }
}
