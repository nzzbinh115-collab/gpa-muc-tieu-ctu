import { describe, it, expect } from 'vitest';
import {
  compareVersions,
  extractReleaseNotes,
  getLocalDateKey,
  parseGitHubRelease,
  shouldAutoCheckToday,
  shouldShowUpdateModalToday,
} from './updater';

describe('App Update Checker', () => {
  it('compares semantic versions numerically', () => {
    expect(compareVersions('1.0.10', '1.0.9')).toBeGreaterThan(0);
    expect(compareVersions('v1.0.8', '1.0.7')).toBeGreaterThan(0);
    expect(compareVersions('1.0.7', 'v1.0.7')).toBe(0);
    expect(compareVersions('1.0.6', '1.0.7')).toBeLessThan(0);
    expect(compareVersions('1.1.0', '1.0.99')).toBeGreaterThan(0);
  });

  it('extracts clean bullet lines from markdown release body', () => {
    const notes = extractReleaseNotes(
      '## Có gì mới\n- Thêm chế độ tối Night Mode\n* Lưu đánh giá môn học\n\n- Tự động báo bản cập nhật mới'
    );
    expect(notes).toEqual([
      'Thêm chế độ tối Night Mode',
      'Lưu đánh giá môn học',
      'Tự động báo bản cập nhật mới',
    ]);
  });

  it('parses GitHub release JSON and locates direct APK asset URL', () => {
    const parsed = parseGitHubRelease({
      tag_name: 'v1.0.8',
      name: 'GPA Mục Tiêu CTU v1.0.8',
      body: '- Thu gọn học kỳ cũ\n- Tự động báo cập nhật',
      html_url: 'https://github.com/nzzbinh115-collab/gpa-muc-tieu-ctu/releases/tag/v1.0.8',
      published_at: '2026-12-08T06:00:00Z',
      assets: [
        {
          name: 'GPA-Muc-Tieu-CTU-v1.0.8.apk',
          browser_download_url:
            'https://github.com/nzzbinh115-collab/gpa-muc-tieu-ctu/releases/download/v1.0.8/GPA-Muc-Tieu-CTU-v1.0.8.apk',
        },
      ],
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.version).toBe('1.0.8');
    expect(parsed?.apkUrl).toContain('GPA-Muc-Tieu-CTU-v1.0.8.apk');
    expect(parsed?.notes).toHaveLength(2);
  });

  it('throttles auto-check to once per day and snoozes modal until next day', () => {
    const today = getLocalDateKey(new Date(2026, 11, 8));
    const yesterday = getLocalDateKey(new Date(2026, 11, 7));

    expect(shouldAutoCheckToday('', today)).toBe(true);
    expect(shouldAutoCheckToday(yesterday, today)).toBe(true);
    expect(shouldAutoCheckToday(today, today)).toBe(false);

    expect(shouldShowUpdateModalToday('', today)).toBe(true);
    expect(shouldShowUpdateModalToday(yesterday, today)).toBe(true);
    expect(shouldShowUpdateModalToday(today, today)).toBe(false);
  });
});
