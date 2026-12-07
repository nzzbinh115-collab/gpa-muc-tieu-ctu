import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

interface DownloadProgressEvent {
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
}

interface AppUpdaterPluginInterface {
  cleanupCachedApks(): Promise<{ cleaned: boolean }>;
  downloadAndInstall(options: {
    url: string;
  }): Promise<{ status: 'installer_opened' | 'permission_required' }>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressEvent) => void
  ): Promise<PluginListenerHandle>;
}

const AppUpdater = registerPlugin<AppUpdaterPluginInterface>('AppUpdater');

export function isNativeUpdaterSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function cleanupCachedUpdateApks(): Promise<void> {
  if (!isNativeUpdaterSupported()) return;
  try {
    await AppUpdater.cleanupCachedApks();
  } catch {
    // Ignore cleanup errors silently
  }
}

export async function downloadAndInstallApk(
  url: string,
  onProgress: (percent: number) => void
): Promise<'installer_opened' | 'permission_required'> {
  let listener: PluginListenerHandle | null = null;
  try {
    listener = await AppUpdater.addListener('downloadProgress', (ev) => {
      if (typeof ev.progress === 'number') {
        onProgress(Math.max(0, Math.min(100, ev.progress)));
      }
    });
    const res = await AppUpdater.downloadAndInstall({ url });
    return res.status;
  } finally {
    if (listener) {
      await listener.remove().catch(() => {});
    }
  }
}
