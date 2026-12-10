import { describe, it, expect } from 'vitest';
import { formatCourseGridName } from './courseDisplay';

describe('formatCourseGridName', () => {
  it('abbreviates repeated CTU prefixes and political courses cleanly', () => {
    expect(formatCourseGridName('Giáo dục quốc phòng và An ninh 1 (*)')).toBe('GDQP-AN 1');
    expect(formatCourseGridName('Giáo dục thể chất 2 (*)')).toBe('GDTC 2');
    expect(formatCourseGridName('Anh văn căn bản 1 (*)')).toBe('AVCB 1');
    expect(formatCourseGridName('Anh văn tăng cường 3 (*)')).toBe('AVTC 3');
    expect(formatCourseGridName('Pháp văn căn bản 2 (*)')).toBe('PVCB 2');
    expect(formatCourseGridName('Pháp văn tăng cường 1 (*)')).toBe('PVTC 1');
    expect(formatCourseGridName('Triết học Mác - Lênin')).toBe('Triết học MLN');
    expect(formatCourseGridName('Kinh tế chính trị Mác - Lênin')).toBe('KTCT MLN');
    expect(formatCourseGridName('Chủ nghĩa xã hội khoa học')).toBe('CNXH khoa học');
    expect(formatCourseGridName('Lịch sử Đảng Cộng sản Việt Nam')).toBe('Lịch sử Đảng');
    expect(formatCourseGridName('Tư tưởng Hồ Chí Minh')).toBe('Tư tưởng HCM');
    expect(formatCourseGridName('Phương pháp nghiên cứu khoa học')).toBe('PP NCKH');
  });

  it('abbreviates common Vietnamese academic phrases while keeping core physics nouns intact', () => {
    expect(formatCourseGridName('Thực hành Năng lực số ứng dụng (*)')).toBe(
      'TH. Năng lực số ứng dụng'
    );
    expect(formatCourseGridName('Thực tập Vật lý điện tử')).toBe('TT. Vật lý điện tử');
    expect(formatCourseGridName('Cảm biến và ứng dụng')).toBe('Cảm biến & ƯD');
    expect(formatCourseGridName('Hóa học đại cương')).toBe('Hóa học ĐC');
    expect(formatCourseGridName('Các phương pháp phân tích không hủy mẫu')).toBe(
      'PP phân tích không hủy mẫu'
    );
    expect(formatCourseGridName('Luận văn tốt nghiệp - VLKT')).toBe(
      'Luận văn tốt nghiệp'
    );
    // Out-of-major courses without matching phrases remain unchanged
    expect(formatCourseGridName('Kinh tế vi mô')).toBe('Kinh tế vi mô');
  });
});
