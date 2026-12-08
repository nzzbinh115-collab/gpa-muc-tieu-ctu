package vn.ctu.gpaplanner;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

public final class TimetableStorage {

    public static final String PREFS_NAME = "ctu_timetable_prefs";
    public static final String KEY_SESSIONS_JSON = "sessions_json";
    public static final String KEY_DAY_OFFSET = "widget_day_offset";
    public static final String KEY_PENDING_TAB = "pending_open_tab";
    public static final String ACTION_MIDNIGHT_REFRESH =
        "vn.ctu.gpaplanner.ACTION_MIDNIGHT_REFRESH";

    private static final String[] PERIOD_STARTS = {
        "07:00", "07:50", "08:50", "09:50", "10:40",
        "13:30", "14:20", "15:20", "16:10", "17:00",
    };
    private static final String[] PERIOD_ENDS = {
        "07:50", "08:40", "09:40", "10:40", "11:30",
        "14:20", "15:10", "16:10", "17:00", "17:50",
    };

    public static class SessionItem {
        public String code;
        public String name;
        public int dayOfWeek; // 2..8
        public int startPeriod; // 1..10
        public int periodCount; // 1..10
        public String room;
        public String weekNote;
        public String color;
    }

    private TimetableStorage() {}

    public static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static void saveSessionsJson(Context context, String json) {
        prefs(context)
            .edit()
            .putString(KEY_SESSIONS_JSON, json == null ? "[]" : json)
            .apply();
    }

    public static List<SessionItem> loadAllSessions(Context context) {
        List<SessionItem> list = new ArrayList<>();
        String raw = prefs(context).getString(KEY_SESSIONS_JSON, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                SessionItem item = new SessionItem();
                item.code = o.optString("code", "");
                item.name = o.optString("name", "");
                item.dayOfWeek = o.optInt("dayOfWeek", 2);
                item.startPeriod = Math.max(1, Math.min(10, o.optInt("startPeriod", 1)));
                item.periodCount = Math.max(1, Math.min(10, o.optInt("periodCount", 1)));
                item.room = o.optString("room", "");
                item.weekNote = o.optString("weekNote", "");
                item.color = o.optString("color", "blue");
                list.add(item);
            }
        } catch (Exception ignored) {
            // Return empty list on malformed JSON
        }
        return list;
    }

    public static List<SessionItem> loadSessionsForDay(Context context, int vnDayOfWeek) {
        List<SessionItem> all = loadAllSessions(context);
        List<SessionItem> filtered = new ArrayList<>();
        for (SessionItem s : all) {
            if (s.dayOfWeek == vnDayOfWeek) {
                filtered.add(s);
            }
        }
        Collections.sort(filtered, Comparator.comparingInt(a -> a.startPeriod));
        return filtered;
    }

    public static int getDayOffset(Context context) {
        return prefs(context).getInt(KEY_DAY_OFFSET, 0);
    }

    public static void setDayOffset(Context context, int offset) {
        prefs(context).edit().putInt(KEY_DAY_OFFSET, offset).apply();
    }

    public static void setPendingOpenTab(Context context, String tab) {
        prefs(context).edit().putString(KEY_PENDING_TAB, tab).apply();
    }

    public static String consumePendingOpenTab(Context context) {
        SharedPreferences p = prefs(context);
        String val = p.getString(KEY_PENDING_TAB, "");
        if (!val.isEmpty()) {
            p.edit().remove(KEY_PENDING_TAB).apply();
        }
        return val;
    }

    public static boolean isSystemDark(Context context) {
        int nightModeFlags =
            context.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return nightModeFlags == Configuration.UI_MODE_NIGHT_YES;
    }

    public static int calendarToVnDay(Calendar cal) {
        int dow = cal.get(Calendar.DAY_OF_WEEK); // 1=Sun, 2=Mon..7=Sat
        return dow == Calendar.SUNDAY ? 8 : dow;
    }

    public static String vnDayShort(int vnDay) {
        return vnDay == 8 ? "CN" : "T" + vnDay;
    }

    public static String vnDayFull(int vnDay) {
        return vnDay == 8 ? "Chủ nhật" : "Thứ " + vnDay;
    }

    public static String formatPeriodRange(int startPeriod, int periodCount) {
        int s = Math.max(1, Math.min(10, startPeriod));
        int e = Math.max(s, Math.min(10, s + periodCount - 1));
        String periodText = s == e ? "Tiết " + s : "Tiết " + s + "–" + e;
        return periodText + " · " + PERIOD_STARTS[s - 1] + "–" + PERIOD_ENDS[e - 1];
    }

    public static int getSwatchColor(String colorId) {
        if (colorId == null) return Color.parseColor("#3B82F6");
        switch (colorId) {
            case "emerald":
                return Color.parseColor("#10B981");
            case "amber":
                return Color.parseColor("#F59E0B");
            case "rose":
                return Color.parseColor("#F43F5E");
            case "violet":
                return Color.parseColor("#8B5CF6");
            case "cyan":
                return Color.parseColor("#06B6D4");
            case "orange":
                return Color.parseColor("#F97316");
            case "slate":
                return Color.parseColor("#64748B");
            default:
                return Color.parseColor("#3B82F6");
        }
    }

    public static int getCardBgColor(String colorId, boolean isDark) {
        if (colorId == null) colorId = "blue";
        if (isDark) {
            switch (colorId) {
                case "emerald": return Color.parseColor("#064E3B");
                case "amber": return Color.parseColor("#451A03");
                case "rose": return Color.parseColor("#4C0519");
                case "violet": return Color.parseColor("#2E1065");
                case "cyan": return Color.parseColor("#083344");
                case "orange": return Color.parseColor("#431407");
                case "slate": return Color.parseColor("#1E293B");
                default: return Color.parseColor("#172554");
            }
        } else {
            switch (colorId) {
                case "emerald": return Color.parseColor("#ECFDF5");
                case "amber": return Color.parseColor("#FFFBEB");
                case "rose": return Color.parseColor("#FFF1F2");
                case "violet": return Color.parseColor("#F5F3FF");
                case "cyan": return Color.parseColor("#ECFEFF");
                case "orange": return Color.parseColor("#FFF7ED");
                case "slate": return Color.parseColor("#F1F5F9");
                default: return Color.parseColor("#EFF6FF");
            }
        }
    }

    public static int getCardTextColor(String colorId, boolean isDark) {
        if (colorId == null) colorId = "blue";
        if (isDark) {
            switch (colorId) {
                case "emerald": return Color.parseColor("#6EE7B7");
                case "amber": return Color.parseColor("#FCD34D");
                case "rose": return Color.parseColor("#FDA4AF");
                case "violet": return Color.parseColor("#C4B5FD");
                case "cyan": return Color.parseColor("#67E8F9");
                case "orange": return Color.parseColor("#FDBA74");
                case "slate": return Color.parseColor("#CBD5E1");
                default: return Color.parseColor("#93C5FD");
            }
        } else {
            switch (colorId) {
                case "emerald": return Color.parseColor("#047857");
                case "amber": return Color.parseColor("#B45309");
                case "rose": return Color.parseColor("#BE123C");
                case "violet": return Color.parseColor("#6D28D9");
                case "cyan": return Color.parseColor("#0E7490");
                case "orange": return Color.parseColor("#C2410C");
                case "slate": return Color.parseColor("#334155");
                default: return Color.parseColor("#1D4ED8");
            }
        }
    }

    /**
     * Lên lịch tự động cập nhật Widget sang ngày mới lúc 00:00:05 mỗi ngày
     */
    public static void scheduleMidnightUpdate(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            Calendar nextMidnight = Calendar.getInstance();
            nextMidnight.add(Calendar.DAY_OF_YEAR, 1);
            nextMidnight.set(Calendar.HOUR_OF_DAY, 0);
            nextMidnight.set(Calendar.MINUTE, 0);
            nextMidnight.set(Calendar.SECOND, 5);
            nextMidnight.set(Calendar.MILLISECOND, 0);

            Intent intent = new Intent(context, TodayTimetableWidgetProvider.class);
            intent.setAction(ACTION_MIDNIGHT_REFRESH);

            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                9001,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            am.setAndAllowWhileIdle(AlarmManager.RTC, nextMidnight.getTimeInMillis(), pi);
        } catch (Exception ignored) {
            // Never crash widget scheduling on restricted OEM devices
        }
    }

    public static void refreshAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);

        int[] todayIds = manager.getAppWidgetIds(
            new ComponentName(context, TodayTimetableWidgetProvider.class)
        );
        if (todayIds != null && todayIds.length > 0) {
            TodayTimetableWidgetProvider.updateWidgets(context, manager, todayIds);
        }

        int[] weekIds = manager.getAppWidgetIds(
            new ComponentName(context, WeekTimetableWidgetProvider.class)
        );
        if (weekIds != null && weekIds.length > 0) {
            WeekTimetableWidgetProvider.updateWidgets(context, manager, weekIds);
        }
    }
}
