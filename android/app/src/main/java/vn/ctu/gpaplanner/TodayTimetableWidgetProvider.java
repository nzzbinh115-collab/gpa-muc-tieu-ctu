package vn.ctu.gpaplanner;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

public class TodayTimetableWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_PREV_DAY = "vn.ctu.gpaplanner.ACTION_PREV_DAY";
    public static final String ACTION_NEXT_DAY = "vn.ctu.gpaplanner.ACTION_NEXT_DAY";
    public static final String ACTION_RESET_TODAY = "vn.ctu.gpaplanner.ACTION_RESET_TODAY";

    private static final int[] ROW_IDS = {
        R.id.row_0, R.id.row_1, R.id.row_2, R.id.row_3, R.id.row_4,
    };
    private static final int[] BAR_IDS = {
        R.id.bar_0, R.id.bar_1, R.id.bar_2, R.id.bar_3, R.id.bar_4,
    };
    private static final int[] NAME_IDS = {
        R.id.name_0, R.id.name_1, R.id.name_2, R.id.name_3, R.id.name_4,
    };
    private static final int[] META_IDS = {
        R.id.meta_0, R.id.meta_1, R.id.meta_2, R.id.meta_3, R.id.meta_4,
    };

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        TimetableStorage.scheduleMidnightUpdate(context);
    }

    @Override
    public void onUpdate(
        Context context,
        AppWidgetManager appWidgetManager,
        int[] appWidgetIds
    ) {
        TimetableStorage.scheduleMidnightUpdate(context);
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent != null ? intent.getAction() : null;
        if (action == null) return;

        if (ACTION_PREV_DAY.equals(action)) {
            int offset = TimetableStorage.getDayOffset(context) - 1;
            TimetableStorage.setDayOffset(context, Math.max(-7, offset));
            TimetableStorage.refreshAllWidgets(context);
        } else if (ACTION_NEXT_DAY.equals(action)) {
            int offset = TimetableStorage.getDayOffset(context) + 1;
            TimetableStorage.setDayOffset(context, Math.min(7, offset));
            TimetableStorage.refreshAllWidgets(context);
        } else if (ACTION_RESET_TODAY.equals(action)) {
            TimetableStorage.setDayOffset(context, 0);
            TimetableStorage.refreshAllWidgets(context);
        } else if (
            TimetableStorage.ACTION_MIDNIGHT_REFRESH.equals(action) ||
            Intent.ACTION_DATE_CHANGED.equals(action) ||
            Intent.ACTION_TIME_CHANGED.equals(action) ||
            Intent.ACTION_TIMEZONE_CHANGED.equals(action) ||
            Intent.ACTION_BOOT_COMPLETED.equals(action)
        ) {
            TimetableStorage.setDayOffset(context, 0);
            TimetableStorage.scheduleMidnightUpdate(context);
            TimetableStorage.refreshAllWidgets(context);
        }
    }

    public static void updateWidgets(
        Context context,
        AppWidgetManager appWidgetManager,
        int[] appWidgetIds
    ) {
        boolean isDark = TimetableStorage.isSystemDark(context);
        int offset = TimetableStorage.getDayOffset(context);

        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.DAY_OF_YEAR, offset);
        int vnDay = TimetableStorage.calendarToVnDay(cal);
        String dateStr = new SimpleDateFormat("dd/MM", Locale.getDefault()).format(cal.getTime());

        String prefix;
        if (offset == 0) prefix = "Hôm nay · ";
        else if (offset == 1) prefix = "Ngày mai · ";
        else if (offset == -1) prefix = "Hôm qua · ";
        else prefix = "";

        String title = prefix + TimetableStorage.vnDayFull(vnDay) + " (" + dateStr + ")";
        List<TimetableStorage.SessionItem> sessions =
            TimetableStorage.loadSessionsForDay(context, vnDay);

        int inkPrimary = isDark ? Color.parseColor("#F3F4F6") : Color.parseColor("#111315");
        int inkSecondary = isDark ? Color.parseColor("#9CA3AF") : Color.parseColor("#6B7280");
        int bgRes = isDark ? R.drawable.widget_bg_dark : R.drawable.widget_bg_light;

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(
                context.getPackageName(),
                R.layout.widget_today_timetable
            );

            views.setInt(R.id.widget_root, "setBackgroundResource", bgRes);
            views.setTextViewText(R.id.widget_title, title);
            views.setTextColor(R.id.widget_title, inkPrimary);
            views.setTextColor(R.id.btn_prev_day, inkSecondary);
            views.setTextColor(R.id.btn_next_day, inkSecondary);
            views.setTextColor(R.id.widget_empty, inkSecondary);
            views.setTextColor(R.id.widget_more, inkSecondary);

            // Prev / Next day buttons & title reset-to-today
            views.setOnClickPendingIntent(
                R.id.btn_prev_day,
                makeActionPendingIntent(context, ACTION_PREV_DAY, 101)
            );
            views.setOnClickPendingIntent(
                R.id.btn_next_day,
                makeActionPendingIntent(context, ACTION_NEXT_DAY, 102)
            );
            views.setOnClickPendingIntent(
                R.id.widget_title,
                offset != 0
                    ? makeActionPendingIntent(context, ACTION_RESET_TODAY, 103)
                    : makeOpenAppPendingIntent(context, 201)
            );

            PendingIntent openAppPi = makeOpenAppPendingIntent(context, 202);
            views.setOnClickPendingIntent(R.id.widget_list_container, openAppPi);
            views.setOnClickPendingIntent(R.id.widget_empty, openAppPi);

            if (sessions.isEmpty()) {
                views.setViewVisibility(R.id.widget_empty, View.VISIBLE);
                views.setViewVisibility(R.id.widget_list_container, View.GONE);
                views.setTextViewText(
                    R.id.widget_empty,
                    offset == 0 ? "Hôm nay không có lịch học" : "Không có lịch học"
                );
            } else {
                views.setViewVisibility(R.id.widget_empty, View.GONE);
                views.setViewVisibility(R.id.widget_list_container, View.VISIBLE);

                for (int i = 0; i < ROW_IDS.length; i++) {
                    if (i < sessions.size()) {
                        TimetableStorage.SessionItem s = sessions.get(i);
                        views.setViewVisibility(ROW_IDS[i], View.VISIBLE);
                        views.setInt(
                            BAR_IDS[i],
                            "setBackgroundColor",
                            TimetableStorage.getSwatchColor(s.color)
                        );
                        views.setTextViewText(NAME_IDS[i], s.name);
                        views.setTextColor(NAME_IDS[i], inkPrimary);

                        StringBuilder meta = new StringBuilder(
                            TimetableStorage.formatPeriodRange(s.startPeriod, s.periodCount)
                        );
                        if (s.room != null && !s.room.isEmpty()) {
                            meta.append(" · ").append(s.room);
                        }
                        if (s.weekNote != null && !s.weekNote.isEmpty()) {
                            meta.append(" (").append(s.weekNote).append(")");
                        }
                        views.setTextViewText(META_IDS[i], meta.toString());
                        views.setTextColor(META_IDS[i], inkSecondary);
                    } else {
                        views.setViewVisibility(ROW_IDS[i], View.GONE);
                    }
                }

                if (sessions.size() > ROW_IDS.length) {
                    int extra = sessions.size() - ROW_IDS.length;
                    views.setViewVisibility(R.id.widget_more, View.VISIBLE);
                    views.setTextViewText(
                        R.id.widget_more,
                        "+" + extra + " buổi học nữa — chạm để xem đủ"
                    );
                } else {
                    views.setViewVisibility(R.id.widget_more, View.GONE);
                }
            }

            appWidgetManager.updateAppWidget(widgetId, views);
        }
    }

    private static PendingIntent makeActionPendingIntent(
        Context context,
        String action,
        int requestCode
    ) {
        Intent intent = new Intent(context, TodayTimetableWidgetProvider.class);
        intent.setAction(action);
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static PendingIntent makeOpenAppPendingIntent(Context context, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.putExtra("openTab", "timetable");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
