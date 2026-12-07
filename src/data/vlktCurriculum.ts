export interface CurriculumCourse {
  code: string;
  name: string;
  credits: number;
  isConditional: boolean;
  group: 'ĐC' | 'CSN' | 'CN';
}

/**
 * Chương trình đào tạo ngành Vật lý kỹ thuật (7520401) - Đại học Cần Thơ
 * QĐ 3268/QĐ-ĐHCT ngày 23/06/2026 — Tổng 141 TC (24 TC điều kiện (*), 117 TC tính GPA)
 */
export const VLKT_PROGRAM_TOTAL_CREDITS = 141;
export const VLKT_PROGRAM_GPA_CREDITS = 117;

export const VLKT_CURRICULUM: readonly CurriculumCourse[] = [
  // Khối kiến thức Giáo dục đại cương (1–36)
  { code: 'QP010E', name: 'Giáo dục quốc phòng và An ninh 1 (*)', credits: 2, isConditional: true, group: 'ĐC' },
  { code: 'QP011E', name: 'Giáo dục quốc phòng và An ninh 2 (*)', credits: 2, isConditional: true, group: 'ĐC' },
  { code: 'QP012', name: 'Giáo dục quốc phòng và An ninh 3 (*)', credits: 2, isConditional: true, group: 'ĐC' },
  { code: 'QP013', name: 'Giáo dục quốc phòng và An ninh 4 (*)', credits: 2, isConditional: true, group: 'ĐC' },
  { code: 'TC100', name: 'Giáo dục thể chất 1 (*)', credits: 1, isConditional: true, group: 'ĐC' },
  { code: 'TC100', name: 'Giáo dục thể chất 2 (*)', credits: 1, isConditional: true, group: 'ĐC' },
  { code: 'TC100', name: 'Giáo dục thể chất 3 (*)', credits: 1, isConditional: true, group: 'ĐC' },
  { code: 'XH023', name: 'Anh văn căn bản 1 (*)', credits: 4, isConditional: true, group: 'ĐC' },
  { code: 'XH024', name: 'Anh văn căn bản 2 (*)', credits: 3, isConditional: true, group: 'ĐC' },
  { code: 'XH025', name: 'Anh văn căn bản 3 (*)', credits: 3, isConditional: true, group: 'ĐC' },
  { code: 'XH031', name: 'Anh văn tăng cường 1 (*)', credits: 4, isConditional: true, group: 'ĐC' },
  { code: 'XH032', name: 'Anh văn tăng cường 2 (*)', credits: 3, isConditional: true, group: 'ĐC' },
  { code: 'XH033', name: 'Anh văn tăng cường 3 (*)', credits: 3, isConditional: true, group: 'ĐC' },
  { code: 'FL001', name: 'Pháp văn căn bản 1 (*)', credits: 4, isConditional: true, group: 'ĐC' },
  { code: 'FL002', name: 'Pháp văn căn bản 2 (*)', credits: 3, isConditional: true, group: 'ĐC' },
  { code: 'FL003', name: 'Pháp văn căn bản 3 (*)', credits: 3, isConditional: true, group: 'ĐC' },
  { code: 'FL007', name: 'Pháp văn tăng cường 1 (*)', credits: 4, isConditional: true, group: 'ĐC' },
  { code: 'FL008', name: 'Pháp văn tăng cường 2 (*)', credits: 3, isConditional: true, group: 'ĐC' },
  { code: 'FL009', name: 'Pháp văn tăng cường 3 (*)', credits: 3, isConditional: true, group: 'ĐC' },
  { code: 'CT003', name: 'Năng lực số ứng dụng (*)', credits: 1, isConditional: true, group: 'ĐC' },
  { code: 'CT004', name: 'Thực hành Năng lực số ứng dụng (*)', credits: 2, isConditional: true, group: 'ĐC' },
  { code: 'ML014', name: 'Triết học Mác - Lênin', credits: 3, isConditional: false, group: 'ĐC' },
  { code: 'ML016', name: 'Kinh tế chính trị Mác - Lênin', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'ML018', name: 'Chủ nghĩa xã hội khoa học', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'ML019', name: 'Lịch sử Đảng Cộng sản Việt Nam', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'ML021', name: 'Tư tưởng Hồ Chí Minh', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'KL010E', name: 'Pháp luật đại cương và quyền con người', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'ML007', name: 'Logic học đại cương', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'XH028', name: 'Xã hội học đại cương', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'XH011E', name: 'Cơ sở văn hóa Việt Nam', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'XH012', name: 'Tiếng Việt thực hành', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'XH014', name: 'Văn bản và lưu trữ học đại cương', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'KN001E', name: 'Kỹ năng mềm', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'KN002E', name: 'Đổi mới sáng tạo và khởi nghiệp', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'TN001', name: 'Vi - Tích phân A1', credits: 3, isConditional: false, group: 'ĐC' },
  { code: 'TN013', name: 'Đại số tuyến tính', credits: 2, isConditional: false, group: 'ĐC' },
  { code: 'TN019', name: 'Hóa học đại cương', credits: 3, isConditional: false, group: 'ĐC' },
  { code: 'TN020', name: 'TT. Hóa học đại cương', credits: 1, isConditional: false, group: 'ĐC' },

  // Khối kiến thức Cơ sở ngành (37–54)
  { code: 'TN463E', name: 'Cơ học', credits: 3, isConditional: false, group: 'CSN' },
  { code: 'TN258', name: 'TT. Cơ học', credits: 1, isConditional: false, group: 'CSN' },
  { code: 'TN259', name: 'Nhiệt học', credits: 2, isConditional: false, group: 'CSN' },
  { code: 'TN260', name: 'TT. Nhiệt học', credits: 1, isConditional: false, group: 'CSN' },
  { code: 'TN261', name: 'Điện từ học', credits: 3, isConditional: false, group: 'CSN' },
  { code: 'TN262', name: 'TT. Điện từ học', credits: 1, isConditional: false, group: 'CSN' },
  { code: 'TN263', name: 'Quang học', credits: 3, isConditional: false, group: 'CSN' },
  { code: 'TN264', name: 'TT. Quang học', credits: 1, isConditional: false, group: 'CSN' },
  { code: 'TN265', name: 'Kỹ thuật điện', credits: 2, isConditional: false, group: 'CSN' },
  { code: 'TN266', name: 'TT. Kỹ thuật điện', credits: 1, isConditional: false, group: 'CSN' },
  { code: 'TN267', name: 'Toán cho vật lý', credits: 3, isConditional: false, group: 'CSN' },
  { code: 'TN088E', name: 'Cơ học lượng tử ứng dụng', credits: 3, isConditional: false, group: 'CSN' },
  { code: 'TN270', name: 'Vật lý hạt nhân và nguyên tử', credits: 2, isConditional: false, group: 'CSN' },
  { code: 'TN271', name: 'Điện động lực học', credits: 2, isConditional: false, group: 'CSN' },
  { code: 'TN272', name: 'Vật lý chất rắn', credits: 3, isConditional: false, group: 'CSN' },
  { code: 'TN273E', name: 'Vật lý thống kê', credits: 3, isConditional: false, group: 'CSN' },
  { code: 'TN274', name: 'Anh văn chuyên môn - VLKT', credits: 2, isConditional: false, group: 'CSN' },
  { code: 'XH019', name: 'Pháp văn chuyên môn - KH&CN', credits: 2, isConditional: false, group: 'CSN' },

  // Khối kiến thức Chuyên ngành (55–98)
  { code: 'TN275', name: 'Vật lý tính toán', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN276', name: 'TT. Vật lý tính toán', credits: 1, isConditional: false, group: 'CN' },
  { code: 'TN576', name: 'Vật lý điện tử', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN577', name: 'Thực tập Vật lý điện tử', credits: 1, isConditional: false, group: 'CN' },
  { code: 'TN279E', name: 'Xử lý tín hiệu', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN280', name: 'Nhập môn khoa học vật liệu', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN281', name: 'TT. Công nghệ chế tạo vật liệu', credits: 1, isConditional: false, group: 'CN' },
  { code: 'TN282E', name: 'Quang học ứng dụng', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN283', name: 'TT. Quang ứng dụng', credits: 1, isConditional: false, group: 'CN' },
  { code: 'TN284E', name: 'Quang phổ học và ứng dụng', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN285', name: 'TT. Quang phổ học', credits: 1, isConditional: false, group: 'CN' },
  { code: 'TN286', name: 'Cảm biến và ứng dụng', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN287', name: 'TT. Cảm biến', credits: 1, isConditional: false, group: 'CN' },
  { code: 'TN288E', name: 'Phương pháp nghiên cứu khoa học', credits: 1, isConditional: false, group: 'CN' },
  { code: 'TN289', name: 'Vật lý tinh thể', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN290E', name: 'Lý sinh học', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN291', name: 'TT. Lý sinh học', credits: 1, isConditional: false, group: 'CN' },
  { code: 'TN292', name: 'Các phương pháp phân tích không hủy mẫu', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN419', name: 'Vật liệu cấu trúc nano', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN293', name: 'Thực tập thực tế - VLKT', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN294', name: 'Kỹ thuật laser', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN295', name: 'Quang điện tử', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN296', name: 'Mô phỏng quang học', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN297', name: 'Quang phổ Raman', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN428', name: 'Kỹ thuật phân tích huỳnh quang', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN298', name: 'Vật lý plasma và ứng dụng', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN398', name: 'Vật lý bán dẫn', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN399', name: 'Vật lý màng mỏng', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN430', name: 'Vật liệu huỳnh quang', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN420', name: 'Vật liệu composit và polyme', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN421E', name: 'Vật liệu từ', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN466', name: 'Niên luận - VLKT', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN423', name: 'Luận văn tốt nghiệp - VLKT', credits: 10, isConditional: false, group: 'CN' },
  { code: 'TN424', name: 'Tiểu luận tốt nghiệp - VLKT', credits: 4, isConditional: false, group: 'CN' },
  { code: 'TN578', name: 'Thực tập cơ sở - VLKT', credits: 6, isConditional: false, group: 'CN' },
  { code: 'TN425E', name: 'Quang học phi tuyến', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN429', name: 'Nhiệt động học và sự chuyển pha', credits: 2, isConditional: false, group: 'CN' },
  { code: 'CN239', name: 'Công nghệ các chất hoạt động bề mặt', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN400', name: 'Kỹ thuật tạo màng mỏng', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN431E', name: 'Vật lý địa cầu', credits: 2, isConditional: false, group: 'CN' },
  { code: 'TN434E', name: 'Vật lý môi trường', credits: 3, isConditional: false, group: 'CN' },
  { code: 'TN542', name: 'Vật liệu tích trữ và biến đổi năng lượng', credits: 2, isConditional: false, group: 'CN' },
  { code: 'KC363', name: 'Năng lượng tái tạo và quản lý', credits: 2, isConditional: false, group: 'CN' },
  { code: 'MT150E', name: 'Hóa môi trường ứng dụng', credits: 2, isConditional: false, group: 'CN' },
] as const;

/**
 * Chuẩn hóa chuỗi tiếng Việt (bỏ dấu, thường hóa) để tìm kiếm nhanh theo tên/mã môn
 */
export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function searchCurriculum(query: string, limit = 8): CurriculumCourse[] {
  const q = normalizeVietnamese(query);
  if (!q) return VLKT_CURRICULUM.slice(0, limit);

  const scored: { course: CurriculumCourse; score: number }[] = [];
  for (const course of VLKT_CURRICULUM) {
    const codeNorm = normalizeVietnamese(course.code);
    const nameNorm = normalizeVietnamese(course.name);
    let score = 0;

    if (codeNorm === q) score = 100;
    else if (codeNorm.startsWith(q)) score = 80;
    else if (nameNorm.startsWith(q)) score = 70;
    else if (codeNorm.includes(q)) score = 60;
    else if (nameNorm.includes(q)) score = 50;

    if (score > 0) {
      scored.push({ course, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.course);
}
