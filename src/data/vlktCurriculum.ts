export type ElectiveGroupId =
  | 'PE' // Giáo dục thể chất (3 TC)
  | 'LANG' // Ngoại ngữ căn bản/tăng cường (10 TC)
  | 'GEN_EL' // Tự chọn đại cương (2 TC)
  | 'CORE_EL' // Ngoại ngữ chuyên môn (2 TC)
  | 'SPEC_EL' // Tự chọn chuyên ngành (10 TC)
  | 'GRAD'; // Tốt nghiệp 10 TC (Nhánh LVTN 10 TC hoặc TLTN 4 TC + TTCS 6 TC / thay thế)

export interface CurriculumCourse {
  code: string;
  name: string;
  credits: number;
  isConditional: boolean;
  group: 'ĐC' | 'CSN' | 'CN';
  isRequired: boolean;
  electiveGroup?: ElectiveGroupId;
  prerequisites?: readonly string[];
  corequisites?: readonly string[];
  minCreditsRequired?: number;
  suggestedTerm?: number; // 1..11 theo kế hoạch dạy học mẫu
}

/**
 * Chương trình đào tạo ngành Vật lý kỹ thuật (7520401) - Đại học Cần Thơ
 * QĐ 3268/QĐ-ĐHCT ngày 23/06/2026 — Tổng 141 TC (24 TC điều kiện (*), 117 TC tính GPA)
 * Bắt buộc: 104 TC | Tự chọn: 37 TC (PE 3 + LANG 10 + GEN_EL 2 + CORE_EL 2 + SPEC_EL 10 + GRAD 10)
 */
export const VLKT_PROGRAM_TOTAL_CREDITS = 141;
export const VLKT_PROGRAM_GPA_CREDITS = 117;
export const VLKT_REQUIRED_CREDITS = 104;

export const ELECTIVE_GROUP_TARGETS: readonly {
  id: ElectiveGroupId;
  label: string;
  targetCredits: number;
  note?: string;
}[] = [
  { id: 'PE', label: 'Thể chất (*)', targetCredits: 3 },
  { id: 'LANG', label: 'Ngoại ngữ (*)', targetCredits: 10 },
  { id: 'GEN_EL', label: 'Tự chọn ĐC', targetCredits: 2 },
  { id: 'CORE_EL', label: 'NN chuyên môn', targetCredits: 2 },
  { id: 'SPEC_EL', label: 'Tự chọn CN', targetCredits: 10 },
  {
    id: 'GRAD',
    label: 'Tốt nghiệp',
    targetCredits: 10,
    note: 'LVTN (10 TC) hoặc TLTN (4 TC) + TTCS (6 TC) / HP thay thế',
  },
] as const;

export const VLKT_CURRICULUM: readonly CurriculumCourse[] = [
  // Khối kiến thức Giáo dục đại cương (1–36)
  { code: 'QP010E', name: 'Giáo dục quốc phòng và An ninh 1 (*)', credits: 2, isConditional: true, group: 'ĐC', isRequired: true, suggestedTerm: 3 },
  { code: 'QP011E', name: 'Giáo dục quốc phòng và An ninh 2 (*)', credits: 2, isConditional: true, group: 'ĐC', isRequired: true, suggestedTerm: 3 },
  { code: 'QP012', name: 'Giáo dục quốc phòng và An ninh 3 (*)', credits: 2, isConditional: true, group: 'ĐC', isRequired: true, suggestedTerm: 3 },
  { code: 'QP013', name: 'Giáo dục quốc phòng và An ninh 4 (*)', credits: 2, isConditional: true, group: 'ĐC', isRequired: true, suggestedTerm: 3 },
  { code: 'TC100', name: 'Giáo dục thể chất 1 (*)', credits: 1, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'PE', suggestedTerm: 2 },
  { code: 'TC100', name: 'Giáo dục thể chất 2 (*)', credits: 1, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'PE', suggestedTerm: 4 },
  { code: 'TC100', name: 'Giáo dục thể chất 3 (*)', credits: 1, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'PE', suggestedTerm: 5 },
  { code: 'XH023', name: 'Anh văn căn bản 1 (*)', credits: 4, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', suggestedTerm: 2 },
  { code: 'XH024', name: 'Anh văn căn bản 2 (*)', credits: 3, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', corequisites: ['XH023'], suggestedTerm: 4 },
  { code: 'XH025', name: 'Anh văn căn bản 3 (*)', credits: 3, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', corequisites: ['XH024'], suggestedTerm: 5 },
  { code: 'XH031', name: 'Anh văn tăng cường 1 (*)', credits: 4, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', corequisites: ['XH025'] },
  { code: 'XH032', name: 'Anh văn tăng cường 2 (*)', credits: 3, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', corequisites: ['XH031'] },
  { code: 'XH033', name: 'Anh văn tăng cường 3 (*)', credits: 3, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', corequisites: ['XH032'] },
  { code: 'FL001', name: 'Pháp văn căn bản 1 (*)', credits: 4, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG' },
  { code: 'FL002', name: 'Pháp văn căn bản 2 (*)', credits: 3, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', corequisites: ['FL001'] },
  { code: 'FL003', name: 'Pháp văn căn bản 3 (*)', credits: 3, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', corequisites: ['FL002'] },
  { code: 'FL007', name: 'Pháp văn tăng cường 1 (*)', credits: 4, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', corequisites: ['FL003'] },
  { code: 'FL008', name: 'Pháp văn tăng cường 2 (*)', credits: 3, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', corequisites: ['FL007'] },
  { code: 'FL009', name: 'Pháp văn tăng cường 3 (*)', credits: 3, isConditional: true, group: 'ĐC', isRequired: false, electiveGroup: 'LANG', corequisites: ['FL008'] },
  { code: 'CT003', name: 'Năng lực số ứng dụng (*)', credits: 1, isConditional: true, group: 'ĐC', isRequired: true, suggestedTerm: 2 },
  { code: 'CT004', name: 'Thực hành Năng lực số ứng dụng (*)', credits: 2, isConditional: true, group: 'ĐC', isRequired: true, corequisites: ['CT003'], suggestedTerm: 2 },
  { code: 'ML014', name: 'Triết học Mác - Lênin', credits: 3, isConditional: false, group: 'ĐC', isRequired: true, suggestedTerm: 2 },
  { code: 'ML016', name: 'Kinh tế chính trị Mác - Lênin', credits: 2, isConditional: false, group: 'ĐC', isRequired: true, prerequisites: ['ML014'], suggestedTerm: 3 },
  { code: 'ML018', name: 'Chủ nghĩa xã hội khoa học', credits: 2, isConditional: false, group: 'ĐC', isRequired: true, prerequisites: ['ML016'], suggestedTerm: 4 },
  { code: 'ML019', name: 'Lịch sử Đảng Cộng sản Việt Nam', credits: 2, isConditional: false, group: 'ĐC', isRequired: true, prerequisites: ['ML018'], suggestedTerm: 5 },
  { code: 'ML021', name: 'Tư tưởng Hồ Chí Minh', credits: 2, isConditional: false, group: 'ĐC', isRequired: true, prerequisites: ['ML019'], suggestedTerm: 6 },
  { code: 'KL010E', name: 'Pháp luật đại cương và quyền con người', credits: 2, isConditional: false, group: 'ĐC', isRequired: true, suggestedTerm: 1 },
  { code: 'ML007', name: 'Logic học đại cương', credits: 2, isConditional: false, group: 'ĐC', isRequired: false, electiveGroup: 'GEN_EL', suggestedTerm: 2 },
  { code: 'XH028', name: 'Xã hội học đại cương', credits: 2, isConditional: false, group: 'ĐC', isRequired: false, electiveGroup: 'GEN_EL' },
  { code: 'XH011E', name: 'Cơ sở văn hóa Việt Nam', credits: 2, isConditional: false, group: 'ĐC', isRequired: false, electiveGroup: 'GEN_EL' },
  { code: 'XH012', name: 'Tiếng Việt thực hành', credits: 2, isConditional: false, group: 'ĐC', isRequired: false, electiveGroup: 'GEN_EL' },
  { code: 'XH014', name: 'Văn bản và lưu trữ học đại cương', credits: 2, isConditional: false, group: 'ĐC', isRequired: false, electiveGroup: 'GEN_EL' },
  { code: 'KN001E', name: 'Kỹ năng mềm', credits: 2, isConditional: false, group: 'ĐC', isRequired: false, electiveGroup: 'GEN_EL' },
  { code: 'KN002E', name: 'Đổi mới sáng tạo và khởi nghiệp', credits: 2, isConditional: false, group: 'ĐC', isRequired: false, electiveGroup: 'GEN_EL' },
  { code: 'TN001', name: 'Vi - Tích phân A1', credits: 3, isConditional: false, group: 'ĐC', isRequired: true, suggestedTerm: 1 },
  { code: 'TN013', name: 'Đại số tuyến tính', credits: 2, isConditional: false, group: 'ĐC', isRequired: true, suggestedTerm: 3 },
  { code: 'TN019', name: 'Hóa học đại cương', credits: 3, isConditional: false, group: 'ĐC', isRequired: true, suggestedTerm: 1 },
  { code: 'TN020', name: 'TT. Hóa học đại cương', credits: 1, isConditional: false, group: 'ĐC', isRequired: true, corequisites: ['TN019'], suggestedTerm: 1 },

  // Khối kiến thức Cơ sở ngành (37–54)
  { code: 'TN463E', name: 'Cơ học', credits: 3, isConditional: false, group: 'CSN', isRequired: true, suggestedTerm: 1 },
  { code: 'TN258', name: 'TT. Cơ học', credits: 1, isConditional: false, group: 'CSN', isRequired: true, corequisites: ['TN463E'], suggestedTerm: 1 },
  { code: 'TN259', name: 'Nhiệt học', credits: 2, isConditional: false, group: 'CSN', isRequired: true, suggestedTerm: 2 },
  { code: 'TN260', name: 'TT. Nhiệt học', credits: 1, isConditional: false, group: 'CSN', isRequired: true, corequisites: ['TN259'], suggestedTerm: 2 },
  { code: 'TN261', name: 'Điện từ học', credits: 3, isConditional: false, group: 'CSN', isRequired: true, suggestedTerm: 4 },
  { code: 'TN262', name: 'TT. Điện từ học', credits: 1, isConditional: false, group: 'CSN', isRequired: true, corequisites: ['TN261'], suggestedTerm: 4 },
  { code: 'TN263', name: 'Quang học', credits: 3, isConditional: false, group: 'CSN', isRequired: true, suggestedTerm: 4 },
  { code: 'TN264', name: 'TT. Quang học', credits: 1, isConditional: false, group: 'CSN', isRequired: true, corequisites: ['TN263'], suggestedTerm: 5 },
  { code: 'TN265', name: 'Kỹ thuật điện', credits: 2, isConditional: false, group: 'CSN', isRequired: true, prerequisites: ['TN261'], suggestedTerm: 5 },
  { code: 'TN266', name: 'TT. Kỹ thuật điện', credits: 1, isConditional: false, group: 'CSN', isRequired: true, corequisites: ['TN265'], suggestedTerm: 6 },
  { code: 'TN267', name: 'Toán cho vật lý', credits: 3, isConditional: false, group: 'CSN', isRequired: true, prerequisites: ['TN001'], suggestedTerm: 6 },
  { code: 'TN088E', name: 'Cơ học lượng tử ứng dụng', credits: 3, isConditional: false, group: 'CSN', isRequired: true, corequisites: ['TN267'], suggestedTerm: 7 },
  { code: 'TN270', name: 'Vật lý hạt nhân và nguyên tử', credits: 2, isConditional: false, group: 'CSN', isRequired: true, suggestedTerm: 5 },
  { code: 'TN271', name: 'Điện động lực học', credits: 2, isConditional: false, group: 'CSN', isRequired: true, prerequisites: ['TN261', 'TN267'], suggestedTerm: 7 },
  { code: 'TN272', name: 'Vật lý chất rắn', credits: 3, isConditional: false, group: 'CSN', isRequired: true, prerequisites: ['TN267'], suggestedTerm: 7 },
  { code: 'TN273E', name: 'Vật lý thống kê', credits: 3, isConditional: false, group: 'CSN', isRequired: true, prerequisites: ['TN267'], suggestedTerm: 8 },
  { code: 'TN274', name: 'Anh văn chuyên môn - VLKT', credits: 2, isConditional: false, group: 'CSN', isRequired: false, electiveGroup: 'CORE_EL', suggestedTerm: 7 },
  { code: 'XH019', name: 'Pháp văn chuyên môn - KH&CN', credits: 2, isConditional: false, group: 'CSN', isRequired: false, electiveGroup: 'CORE_EL' },

  // Khối kiến thức Chuyên ngành (55–98)
  { code: 'TN275', name: 'Vật lý tính toán', credits: 3, isConditional: false, group: 'CN', isRequired: true, suggestedTerm: 6 },
  { code: 'TN276', name: 'TT. Vật lý tính toán', credits: 1, isConditional: false, group: 'CN', isRequired: true, corequisites: ['TN275'], suggestedTerm: 6 },
  { code: 'TN576', name: 'Vật lý điện tử', credits: 2, isConditional: false, group: 'CN', isRequired: true, prerequisites: ['TN265'], suggestedTerm: 9 },
  { code: 'TN577', name: 'Thực tập Vật lý điện tử', credits: 1, isConditional: false, group: 'CN', isRequired: true, corequisites: ['TN576'], suggestedTerm: 9 },
  { code: 'TN279E', name: 'Xử lý tín hiệu', credits: 2, isConditional: false, group: 'CN', isRequired: true, suggestedTerm: 6 },
  { code: 'TN280', name: 'Nhập môn khoa học vật liệu', credits: 3, isConditional: false, group: 'CN', isRequired: true, suggestedTerm: 5 },
  { code: 'TN281', name: 'TT. Công nghệ chế tạo vật liệu', credits: 1, isConditional: false, group: 'CN', isRequired: true, corequisites: ['TN280'], suggestedTerm: 6 },
  { code: 'TN282E', name: 'Quang học ứng dụng', credits: 2, isConditional: false, group: 'CN', isRequired: true, prerequisites: ['TN263'], suggestedTerm: 7 },
  { code: 'TN283', name: 'TT. Quang ứng dụng', credits: 1, isConditional: false, group: 'CN', isRequired: true, corequisites: ['TN282E'], suggestedTerm: 8 },
  { code: 'TN284E', name: 'Quang phổ học và ứng dụng', credits: 2, isConditional: false, group: 'CN', isRequired: true, prerequisites: ['TN263'], suggestedTerm: 8 },
  { code: 'TN285', name: 'TT. Quang phổ học', credits: 1, isConditional: false, group: 'CN', isRequired: true, corequisites: ['TN284E'], suggestedTerm: 8 },
  { code: 'TN286', name: 'Cảm biến và ứng dụng', credits: 3, isConditional: false, group: 'CN', isRequired: true, prerequisites: ['TN261', 'TN263'], suggestedTerm: 8 },
  { code: 'TN287', name: 'TT. Cảm biến', credits: 1, isConditional: false, group: 'CN', isRequired: true, corequisites: ['TN286'], suggestedTerm: 8 },
  { code: 'TN288E', name: 'Phương pháp nghiên cứu khoa học', credits: 1, isConditional: false, group: 'CN', isRequired: true, suggestedTerm: 4 },
  { code: 'TN289', name: 'Vật lý tinh thể', credits: 3, isConditional: false, group: 'CN', isRequired: true, prerequisites: ['TN272'], suggestedTerm: 9 },
  { code: 'TN290E', name: 'Lý sinh học', credits: 2, isConditional: false, group: 'CN', isRequired: true, suggestedTerm: 9 },
  { code: 'TN291', name: 'TT. Lý sinh học', credits: 1, isConditional: false, group: 'CN', isRequired: true, corequisites: ['TN290E'], suggestedTerm: 9 },
  { code: 'TN292', name: 'Các phương pháp phân tích không hủy mẫu', credits: 2, isConditional: false, group: 'CN', isRequired: true, prerequisites: ['TN280'], suggestedTerm: 8 },
  { code: 'TN419', name: 'Vật liệu cấu trúc nano', credits: 3, isConditional: false, group: 'CN', isRequired: true, prerequisites: ['TN280'], suggestedTerm: 9 },
  { code: 'TN293', name: 'Thực tập thực tế - VLKT', credits: 2, isConditional: false, group: 'CN', isRequired: true, suggestedTerm: 9 },
  { code: 'TN294', name: 'Kỹ thuật laser', credits: 3, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN284E'], suggestedTerm: 10 },
  { code: 'TN295', name: 'Quang điện tử', credits: 3, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN263'] },
  { code: 'TN296', name: 'Mô phỏng quang học', credits: 3, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN284E'] },
  { code: 'TN297', name: 'Quang phổ Raman', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN284E'] },
  { code: 'TN428', name: 'Kỹ thuật phân tích huỳnh quang', credits: 3, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN284E'] },
  { code: 'TN298', name: 'Vật lý plasma và ứng dụng', credits: 3, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN284E'] },
  { code: 'TN398', name: 'Vật lý bán dẫn', credits: 3, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN280'], suggestedTerm: 10 },
  { code: 'TN399', name: 'Vật lý màng mỏng', credits: 3, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN280'] },
  { code: 'TN430', name: 'Vật liệu huỳnh quang', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN280'] },
  { code: 'TN420', name: 'Vật liệu composit và polyme', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN280'], suggestedTerm: 10 },
  { code: 'TN421E', name: 'Vật liệu từ', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL', prerequisites: ['TN280'], suggestedTerm: 10 },
  { code: 'TN466', name: 'Niên luận - VLKT', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'SPEC_EL' },
  { code: 'TN423', name: 'Luận văn tốt nghiệp - VLKT', credits: 10, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD', minCreditsRequired: 105, suggestedTerm: 11 },
  { code: 'TN424', name: 'Tiểu luận tốt nghiệp - VLKT', credits: 4, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD', minCreditsRequired: 105 },
  { code: 'TN578', name: 'Thực tập cơ sở - VLKT', credits: 6, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD' },
  { code: 'TN425E', name: 'Quang học phi tuyến', credits: 3, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD' },
  { code: 'TN429', name: 'Nhiệt động học và sự chuyển pha', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD' },
  { code: 'CN239', name: 'Công nghệ các chất hoạt động bề mặt', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD' },
  { code: 'TN400', name: 'Kỹ thuật tạo màng mỏng', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD' },
  { code: 'TN431E', name: 'Vật lý địa cầu', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD' },
  { code: 'TN434E', name: 'Vật lý môi trường', credits: 3, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD' },
  { code: 'TN542', name: 'Vật liệu tích trữ và biến đổi năng lượng', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD' },
  { code: 'KC363', name: 'Năng lượng tái tạo và quản lý', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD' },
  { code: 'MT150E', name: 'Hóa môi trường ứng dụng', credits: 2, isConditional: false, group: 'CN', isRequired: false, electiveGroup: 'GRAD' },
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
