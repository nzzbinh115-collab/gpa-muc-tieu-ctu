package vn.ctu.gpaplanner;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.widget.RemoteViews;
import java.util.Calendar;
import java.util.List;

public class WeekTimetableWidgetProvider extends AppWidgetProvider {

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
        if (
            Intent.ACTION_DATE_CHANGED.equals(action) ||
            Intent.ACTION_TIME_CHANGED.equals(action) ||
            Intent.ACTION_TIMEZONE_CHANGED.equals(action)
        ) {
            TimetableStorage.refreshAllWidgets(context);
        }
    }

    public static void updateWidgets(
        Context context,
        AppWidgetManager appWidgetManager,
        int[] appWidgetIds
    ) {
        boolean isDark = TimetableStorage.isSystemDark(context);
        List<TimetableStorage.SessionItem> sessions =
            TimetableStorage.loadAllSessions(context);

        Bitmap bitmap = renderWeekBitmap(sessions, isDark);
        int bgRes = isDark ? R.drawable.widget_bg_dark : R.drawable.widget_bg_light;

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.putExtra("openTab", "timetable");
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(
            context,
            301,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(
                context.getPackageName(),
                R.layout.widget_week_timetable
            );
            views.setInt(R.id.week_widget_root, "setBackgroundResource", bgRes);
            views.setImageViewBitmap(R.id.week_grid_image, bitmap);
            views.setOnClickPendingIntent(R.id.week_widget_root, openPi);
            appWidgetManager.updateAppWidget(widgetId, views);
        }
    }

    private static Bitmap renderWeekBitmap(
        List<TimetableStorage.SessionItem> sessions,
        boolean isDark
    ) {
        boolean hasSunday = false;
        for (TimetableStorage.SessionItem s : sessions) {
            if (s.dayOfWeek == 8) {
                hasSunday = true;
                break;
            }
        }
        int numDays = hasSunday ? 7 : 6; // T2..T7 or T2..CN
        int numPeriods = 10;

        int width = 920;
        int height = 740;
        Bitmap bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);

        int bgColor = isDark ? Color.parseColor("#14171B") : Color.parseColor("#FFFFFF");
        int gridColor = isDark ? Color.parseColor("#252A33") : Color.parseColor("#ECEEF2");
        int noonDividerColor = isDark ? Color.parseColor("#3B4252") : Color.parseColor("#D1D5DB");
        int inkPrimary = isDark ? Color.parseColor("#F3F4F6") : Color.parseColor("#111315");
        int inkMuted = isDark ? Color.parseColor("#8B93A2") : Color.parseColor("#6B7280");
        int todayPillBg = isDark ? Color.parseColor("#F3F4F6") : Color.parseColor("#18181B");
        int todayPillText = isDark ? Color.parseColor("#111315") : Color.parseColor("#FFFFFF");

        canvas.drawColor(bgColor);

        float axisW = 54f;
        float headerH = 52f;
        float colW = (width - axisW) / numDays;
        float rowH = (height - headerH) / numPeriods;

        int todayVnDay = TimetableStorage.calendarToVnDay(Calendar.getInstance());

        Paint linePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        linePaint.setColor(gridColor);
        linePaint.setStrokeWidth(1.5f);

        Paint noonPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        noonPaint.setColor(noonDividerColor);
        noonPaint.setStrokeWidth(2.8f);

        Paint headerTextPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        headerTextPaint.setTextSize(24f);
        headerTextPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        headerTextPaint.setTextAlign(Paint.Align.CENTER);

        Paint axisPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        axisPaint.setColor(inkMuted);
        axisPaint.setTextSize(21f);
        axisPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        axisPaint.setTextAlign(Paint.Align.CENTER);

        Paint pillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        pillPaint.setColor(todayPillBg);

        // Draw day headers & vertical grid lines
        for (int c = 0; c < numDays; c++) {
            int vnDay = 2 + c;
            float left = axisW + c * colW;
            float centerX = left + colW / 2f;

            canvas.drawLine(left, 0, left, height, linePaint);

            if (vnDay == todayVnDay) {
                RectF pill = new RectF(centerX - 30f, 8f, centerX + 30f, headerH - 8f);
                canvas.drawRoundRect(pill, 18f, 18f, pillPaint);
                headerTextPaint.setColor(todayPillText);
            } else {
                headerTextPaint.setColor(inkPrimary);
            }
            canvas.drawText(TimetableStorage.vnDayShort(vnDay), centerX, headerH / 2f + 9f, headerTextPaint);
        }

        // Draw horizontal grid lines & period numbers 1..10
        canvas.drawLine(0, headerH, width, headerH, linePaint);
        for (int p = 1; p <= numPeriods; p++) {
            float top = headerH + (p - 1) * rowH;
            float bottom = top + rowH;
            canvas.drawText(String.valueOf(p), axisW / 2f, top + rowH / 2f + 8f, axisPaint);
            canvas.drawLine(0, bottom, width, bottom, p == 5 ? noonPaint : linePaint);
        }

        // Draw session blocks
        Paint cardBgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        Paint cardTextPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        cardTextPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        cardTextPaint.setTextSize(19f);

        Paint roomPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        roomPaint.setTextSize(16f);

        for (TimetableStorage.SessionItem s : sessions) {
            int colIdx = s.dayOfWeek - 2;
            if (colIdx < 0 || colIdx >= numDays) continue;

            float left = axisW + colIdx * colW + 4f;
            float right = axisW + (colIdx + 1) * colW - 4f;
            float top = headerH + (s.startPeriod - 1) * rowH + 4f;
            float bottom = headerH + (s.startPeriod - 1 + s.periodCount) * rowH - 4f;

            cardBgPaint.setColor(TimetableStorage.getCardBgColor(s.color, isDark));
            RectF rect = new RectF(left, top, right, bottom);
            canvas.drawRoundRect(rect, 12f, 12f, cardBgPaint);

            // Left color accent strip
            Paint accentPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            accentPaint.setColor(TimetableStorage.getSwatchColor(s.color));
            canvas.drawRoundRect(new RectF(left, top + 6f, left + 6f, bottom - 6f), 4f, 4f, accentPaint);

            int textColor = TimetableStorage.getCardTextColor(s.color, isDark);
            cardTextPaint.setColor(textColor);
            roomPaint.setColor(textColor);
            roomPaint.setAlpha(210);

            float maxTextW = right - left - 18f;
            float textX = left + 12f;
            String label = s.name != null && !s.name.isEmpty() ? s.name : s.code;
            String truncated = ellipsize(label, cardTextPaint, maxTextW);
            canvas.drawText(truncated, textX, top + 25f, cardTextPaint);

            if (s.room != null && !s.room.isEmpty() && s.periodCount >= 2) {
                String roomText = ellipsize(s.room, roomPaint, maxTextW);
                canvas.drawText(roomText, textX, bottom - 12f, roomPaint);
            }
        }

        return bmp;
    }

    private static String ellipsize(String text, Paint paint, float maxWidth) {
        if (text == null) return "";
        if (paint.measureText(text) <= maxWidth) return text;
        int len = paint.breakText(text, true, Math.max(10f, maxWidth - 14f), null);
        return text.substring(0, Math.max(0, len)) + "…";
    }
}
