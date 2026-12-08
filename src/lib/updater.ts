export const GITHUB_REPO = 'nzzbinh115-collab/gpa-muc-tieu-ctu';
export const RELEASES_API_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const APP_VERSION: string =
  (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim() || '1.0.0';

export interface ReleaseInfo {
  version: string;
  tagName: string;
  title: string;
  notes: string[];
  apkUrl: string;
  releaseUrl: string;
  publishedAt: string;
}

export interface UpdateCheckResult {
  status: 'update_available' | 'up_to_date' | 'error';
  currentVersion: string;
  release: ReleaseInfo | null;
}

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '');
}

/**
 * Trả về ngày hiện tại theo giờ máy dạng YYYY-MM-DD
 */
export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Tự kiểm tra tối đa 1 lần mỗi ngày (khi mở app)
 */
export function shouldAutoCheckToday(
  lastCheckDate: string,
  todayKey = getLocalDateKey()
): boolean {
  return lastCheckDate !== todayKey;
}

/**
 * Nút "Để sau" hoãn hộp thoại tới ngày hôm sau
 */
export function shouldShowUpdateModalToday(
  snoozedDate: string,
  todayKey = getLocalDateKey()
): boolean {
  return snoozedDate !== todayKey;
}

/**
 * So sánh 2 chuỗi phiên bản dạng x.y.z:
 * > 0 nếu a > b, < 0 nếu a < b, 0 nếu bằng nhau
 */
export function compareVersions(a: string, b: string): number {
  const pa = normalizeVersion(a)
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const pb = normalizeVersion(b)
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va !== vb) return va - vb;
  }
  return 0;
}

export function extractReleaseNotes(body: string): string[] {
  return body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => line.replace(/^[-*•]\s+/, '').trim())
    .filter(Boolean);
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

export function parseGitHubRelease(raw: unknown): ReleaseInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as GitHubReleaseResponse;
  if (!r.tag_name) return null;

  const version = normalizeVersion(r.tag_name);
  const assets = Array.isArray(r.assets) ? r.assets : [];
  const apkAsset = assets.find(
    (a) =>
      typeof a.name === 'string' &&
      a.name.toLowerCase().endsWith('.apk') &&
      typeof a.browser_download_url === 'string'
  );

  const releaseUrl =
    r.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`;
  const apkUrl = apkAsset?.browser_download_url || releaseUrl;

  return {
    version,
    tagName: r.tag_name,
    title: r.name?.trim() || `Phiên bản ${version}`,
    notes: extractReleaseNotes(r.body || ''),
    apkUrl,
    releaseUrl,
    publishedAt: r.published_at || '',
  };
}

export async function checkForAppUpdate(
  currentVersion = APP_VERSION
): Promise<UpdateCheckResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(RELEASES_API_URL, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      return { status: 'error', currentVersion, release: null };
    }

    const json: unknown = await res.json();
    const release = parseGitHubRelease(json);
    if (!release) {
      return { status: 'error', currentVersion, release: null };
    }

    const hasUpdate = compareVersions(release.version, currentVersion) > 0;
    return {
      status: hasUpdate ? 'update_available' : 'up_to_date',
      currentVersion,
      release,
    };
  } catch {
    return { status: 'error', currentVersion, release: null };
  } finally {
    clearTimeout(timeoutId);
  }
}
