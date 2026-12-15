// Biên Niên Sử Ngũ Long — cốt truyện 5 vị Long Thần & Nghi Thức Sáng Thế (Long Giới — Dragon Realm).
import type { Element } from './dragons';

export interface Chapter { speciesId: string; element: Element; epithet: string; story: string }

export const PROLOGUE =
  'Thuở Hỗn Mang chưa phân, Long Giới chỉ là một vòng xoáy tinh tú mờ ảo. Từ vòng xoáy ấy, Năm Hạt Giống Nguyên Thủy rơi xuống: ' +
  'mỗi hạt nở thành một vị Long Thần, nắm giữ một cực của Ngũ Hành và một quy luật của vũ trụ.';

export const CHAPTERS: Chapter[] = [
  {
    speciesId: 'hac_de_huyen_thuy_long', element: 'thuy', epithet: 'Chương I — Hắc Đế Huyền Thủy Long (Thần Không Gian & Hư Không)',
    story: 'Hắc Đế Huyền Thủy Long thức dậy đầu tiên trong đáy vực hư không với dáng hình Thần Long phương Đông uốn lượn và sừng pha lê băng lam. ' +
      'Thủy sinh Mộc — dòng nước không gian ấy nuôi dưỡng hạt giống của Thanh Đế, và Thần Vực Hư Không của ngài luôn khuếch đại sức mạnh hệ Mộc.',
  },
  {
    speciesId: 'thanh_de_moc_linh_long', element: 'moc', epithet: 'Chương II — Thanh Đế Mộc Linh Long (Thần Sinh Mệnh & Thời Gian)',
    story: 'Nơi giọt nước chạm vào khoảng không, Thanh Đế Mộc Linh Long mang dáng hình Linh Hươu Cổ Thụ hé mắt, cặp gạc nở hoa linh lan treo lồng đèn linh khí. ' +
      'Mộc sinh Hỏa — từ cành đại thụ chạm vào ánh chớp thời gian, tia lửa đầu tiên bùng lên, và Thần Vực Sinh Mệnh của ngài khuếch đại hệ Hỏa.',
  },
  {
    speciesId: 'xich_de_viem_hoang_long', element: 'hoa', epithet: 'Chương III — Xích Đế Viêm Hoàng Long (Thần Khởi Nguyên & Tái Sinh)',
    story: 'Xích Đế Viêm Hoàng Long sinh ra từ ngọn lửa khởi nguyên với thân hình Long Phượng đen than phối đỏ chu sa và đôi cánh lửa mặt trời. ' +
      'Hỏa sinh Thổ — lớp tro tàn tinh khiết ngưng tụ thành đại địa, và Thần Vực Khởi Nguyên của ngài khuếch đại hệ Thổ.',
  },
  {
    speciesId: 'hoang_de_con_luan_long', element: 'tho', epithet: 'Chương IV — Hoàng Đế Côn Luân Long (Thần Thực Tại & Trọng Lực)',
    story: 'Hoàng Đế Côn Luân Long trấn giữ trung tâm Long Giới, thân hình Cự Long Địa Mạch sa thạch với bụng ngọc lục bảo và lưng mọc tinh thể hổ phách vàng. ' +
      'Thổ sinh Kim — trong lòng núi sâu, ngài ấp ủ mạch bạch kim thuần khiết, và Thần Vực Thực Tại của ngài khuếch đại hệ Kim.',
  },
  {
    speciesId: 'bach_de_kim_hoang_long', element: 'kim', epithet: 'Chương V — Bạch Đế Kim Hoàng Long (Thần Trật Tự & Phán Xét)',
    story: 'Bạch Đế Kim Hoàng Long là Thánh Long phương Tây uy nghi khoác giáp bạch kim viền vàng ròng đính ngọc xanh lơ, cầm trịch trật tự và phán xét tối cao. ' +
      'Kim sinh Thủy — hơi sương ngưng trên đôi cánh kiếm phiến hóa thành dòng nước hư không, khép kín vòng Tương Sinh và Thần Vực Phán Xét khuếch đại hệ Thủy.',
  },
];

export const EPILOGUE =
  'Khi cả năm vị Long Thần cùng hiện diện trên Đảo Mây, vòng Tương Sinh hoàn chỉnh: Thủy → Mộc → Hỏa → Thổ → Kim → Thủy. ' +
  'Bầu trời mở ra thành dải ngân hà, Cổng Thế Giới Rồng hiện hình — đó là Nghi Thức Sáng Thế. ' +
  'Trên chiến trường, nối đủ 5 Long Thần theo đúng chiều Tương Sinh sẽ gọi ra tuyệt kỹ Sáng Thế Thiên Địa mang thuộc tính Hỗn Mang, bỏ qua mọi khắc chế.';

export const TIER_STORY: Record<string, string> = {
  basic: 'Rồng Cơ Bản (Kim, Mộc, Thủy, Hỏa, Thổ) — tích nộ siêu nhanh (4–5s) dẫn mạch Trận Pháp.',
  elite: 'Rồng Tinh Anh — tạo Tinh Hoa +30%, mở khóa 1 kỹ năng chủ động, tích nộ 5–6s.',
  rare: 'Rồng Quý Hiếm — nối tia Tương Sinh trên đảo, để lại Vùng Nguyên Tố, tích nộ 7–8s.',
  ancient: 'Rồng Cổ Đại — biến đổi địa hình khi ngủ, hấp thụ Vùng Nguyên Tố, tích nộ 10–12s.',
  epic: 'Rồng Sử Thi — song hệ uy lực, khuếch đại gấp đôi bán kính nổ Trận Pháp, tích nộ 13–15s.',
  legendary: 'Ngũ Đại Long Thần Độc Bản (1/1) — sở hữu Thần Vực & tuyệt kỹ Sáng Thế Thiên Địa (Hỗn Mang), tích nộ 16–18s.',
};
