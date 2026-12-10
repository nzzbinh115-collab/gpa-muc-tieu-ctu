/**
 * Hàm rút gọn tên học phần CHỈ dùng ở tầng hiển thị trên thẻ nhỏ (Lưới Lộ trình học & Lưới TKB).
 * Dữ liệu gốc, tìm kiếm, Bảng điểm và thẻ Xem nhanh luôn giữ nguyên tên đầy đủ.
 */
export function formatCourseGridName(rawName: string): string {
  let s = rawName.trim();
  if (!s) return '';

  // Bỏ hậu tố (*) và - VLKT trên thẻ lưới gọn
  s = s.replace(/\s*\(\*\)\s*/g, ' ').replace(/\s*-\s*VLKT\b/gi, '');

  // Nhóm lý luận chính trị (khớp chính xác trước)
  if (/^triết học mác\s*-?\s*lênin/i.test(s)) return 'Triết học MLN';
  if (/^kinh tế chính trị mác\s*-?\s*lênin/i.test(s)) return 'KTCT MLN';
  if (/^chủ nghĩa xã hội khoa học/i.test(s)) return 'CNXH khoa học';
  if (/^lịch sử (đảng cộng sản|đcs) việt nam/i.test(s)) return 'Lịch sử Đảng';
  if (/^tư tưởng hồ chí minh/i.test(s)) return 'Tư tưởng HCM';
  if (/^phương pháp nghiên cứu khoa học/i.test(s)) return 'PP NCKH';

  // Các cụm chuẩn hóa viết HOA đồng nhất
  s = s
    .replace(/Giáo dục quốc phòng và An ninh/gi, 'GDQP-AN')
    .replace(/Giáo dục thể chất/gi, 'GDTC')
    .replace(/Anh văn căn bản/gi, 'AVCB')
    .replace(/Anh văn tăng cường/gi, 'AVTC')
    .replace(/Pháp văn căn bản/gi, 'PVCB')
    .replace(/Pháp văn tăng cường/gi, 'PVTC')
    .replace(/Thực hành\s+/gi, 'TH. ')
    .replace(/Thực tập\s+/gi, 'TT. ')
    .replace(/Các phương pháp\s+/gi, 'PP ')
    .replace(/Phương pháp\s+/gi, 'PP ')
    .replace(/\s+và ứng dụng/gi, ' & ƯD')
    .replace(/(^|\s)đại cương(?=\s|$)/gi, '$1ĐC');

  return s.replace(/\s{2,}/g, ' ').trim();
}
