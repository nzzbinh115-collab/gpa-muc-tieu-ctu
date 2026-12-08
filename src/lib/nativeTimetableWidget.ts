import { Capacitor, registerPlugin } from '@capacitor/core';
import type { TimetableSession } from './timetable';

interface TimetableWidgetPluginInterface {
  syncTimetable(options: { itemsJson: string }): Promise<{ synced: boolean }>;
  consumePendingTab(): Promise<{ tab: string }>;
}

const TimetableWidget = registerPlugin<TimetableWidgetPluginInterface>('TimetableWidget');

function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function syncTimetableToWidget(
  sessions: TimetableSession[]
): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await TimetableWidget.syncTimetable({
      itemsJson: JSON.stringify(sessions),
    });
  } catch {
    // Ignore silently if widget bridge unavailable
  }
}

export async function consumePendingWidgetTab(): Promise<string> {
  if (!isAndroidNative()) return '';
  try {
    const res = await TimetableWidget.consumePendingTab();
    return res?.tab || '';
  } catch {
    return '';
  }
}
