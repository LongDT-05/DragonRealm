# LONG GIỚI (DRAGON REALM) — MASTER PRODUCTION GDD v5.2

**Phiên bản:** v5.2 (Bản Chốt Sản Xuất — Production Freeze)  
**Ngày cập nhật:** 17/12/2026  
**Thể loại:** Game Web 2.5D Nuôi Rồng Sinh Thái, Lai Tạo Khắc Ấn & Chiến Thuật Vẽ Trận Pháp (Chơi cùng bạn bè)  
**Nền tảng:** Web App (Vercel + Supabase) & tùy chọn đóng gói PC Standalone (`.exe` qua Tauri)

---

## 1. Tầm Nhìn & Trụ Cột Thiết Kế

> **Năm con rồng. Một nét vẽ. Cả bầu trời đổi màu.**  
> *Long Giới* là tựa game web nuôi rồng, nơi bạn vẽ chuỗi Ngũ Hành giữa trận để tung Hợp Kích, rồi mang đội rồng của mình đi khoe và đua hạng với bạn bè.

### 1.1. Cốt truyện & Mối liên hệ với Sự kiện
* **Chính Truyện (*Thiên Vẫn Ký* — Vĩnh viễn):** Trước khi có trời và đất, chỉ có **Thái Cổ Tổ Thần**. Đêm *Thiên Vẫn*, người vỡ thành năm mảnh, hóa thành **Ngũ Đại Long Đế** ngủ quên dưới biển mây. Bạn tỉnh dậy trên một hòn đảo nhỏ với hai quả trứng và một giọng nói trong đầu: *"Tìm đủ năm người chúng ta, trước khi thứ đã giết ta tìm thấy ngươi."*
* **Ngoại Truyện Sự Kiện (*Dị Văn Long Giới* — Theo mùa):** Mỗi kỳ Sự Kiện Tổng mở ra một chương truyện ngắn (3–5 đoạn hội thoại) kể về một **Dị Long** xuất hiện do biến động khí tiết của Quần Đảo Mây. Ngoại truyện mở rộng thế giới, thưởng Xu Sự Kiện + Long Ngọc + đồ trang trí kỷ niệm, và lưu vĩnh viễn vào *Ký Ức Lễ Hội* trong Biên Niên Sử (không chặn tiến độ Chính Truyện).

### 1.2. Cách mở cốt truyện mới & Lợi ích
* **Mở khóa Chương Chính Truyện (Chương 1 $\rightarrow$ 5):** Vượt ải PvE mốc + Hạ Boss chương (*Thạch Giáp, Lôi Ưng, Kính Yêu*) + Đạt mốc Lv Long Chủ.
* **Lợi ích khi hoàn thành chương:** Nâng **trần cấp độ rồng** ($8 \rightarrow 16 \rightarrow 25 \rightarrow 30$), nhận **Mảnh Cổ Ngữ** đánh thức Long Đế, xua mây mù **mở rộng phân khu Đảo Mây / Đảo Thánh Điện**, và nhận thưởng Long Ngọc một lần trong Biên Niên Sử.

### 1.3. Ba trụ cột bất biến
1. **Game-First, Not Movie:** Phản hồi bấm dưới $0,1\text{ giây}$, đọc được tình huống trận đấu chỉ trong một cái liếc mắt. Không lạm dụng hiệu ứng mờ ảo điện ảnh.
2. **Tĩnh ở đảo, động ở trận:** Đảo Mây là không gian thư giãn, mở rộng lãnh thổ và khoe với bạn bè (bầu trời mây sáng tự nhiên); Đấu Trường là nơi căng thẳng và bùng nổ (Ngân Hà chỉ xuất hiện tại cao trào trận đấu).
3. **Dễ vào, sâu khi chơi:** Luật vẽ nối học trong 1 phút. Chọn chuỗi nào để trả lời ý đồ Boss là thứ học trong 50 giờ.

---

## 2. Combat & Cơ Chế Glyph Link

**Nguyên lý cốt lõi:** *Mắt xích cuối quyết định hiệu ứng, độ dài chuỗi quyết định độ mạnh.* Người chơi không hỏi "nối sao cho dài nhất" mà hỏi **"tôi cần kết thúc bằng hệ gì ngay lúc này?"**

### 2.1. Diễn biến một trận đấu (Trần 180 giây)
| Giai đoạn | Thời gian | Người chơi làm gì |
| :--- | :--- | :--- |
| **Chuẩn bị** | Trước trận | Xem hệ và chiêu của địch, chọn 5 rồng, đặt thứ tự ưu tiên chịu đòn |
| **Mở trận** | $0 - 12\text{ giây}$ | Rồng tự đánh, người chơi nhặt **Linh Cầu** (+$15\%$ nộ) và dùng **Tiểu kỹ năng** |
| **Giao tranh** | $12 - 90\text{ giây}$ | Đọc ý đồ địch, tung chuỗi 2–3 để phản ứng, hoặc giữ nộ chờ chuỗi dài |
| **Kết trận** | $90 - 180\text{ giây}$ | Boss vào pha cuối, người chơi dồn chuỗi 4–5 đúng cửa sổ sơ hở |

### 2.2. Luật vẽ nối (Glyph Link)
1. Rồng đủ $100$ nộ mới được nối. Một chuỗi hợp lệ cần tối thiểu $2$ rồng.
2. Mắt sau phải là hệ được mắt trước sinh ra theo vòng **Tương Sinh**:  
   $$\text{Thủy} \rightarrow \text{Mộc} \rightarrow \text{Hỏa} \rightarrow \text{Thổ} \rightarrow \text{Kim} \rightarrow \text{Thủy}$$  
   Được bắt đầu từ bất kỳ hệ nào.
3. Mỗi hệ xuất hiện tối đa $1$ lần trong chuỗi. Đội có 2 rồng cùng hệ thì chọn 1.
4. Giữ chuột để vào **Bullet-Time** (thời gian chậm còn $20\%$), tối đa $4\text{ giây}$ thực, hồi lại trong $6\text{ giây}$. Thả chuột để tung chiêu.
5. **Luật Vẽ Sai Hệ (Edge-Case đã chốt):**
   * Nếu đã nối đúng $\ge 2$ mắt rồi quẹt trúng mắt sai hệ: **chuỗi các mắt đúng trước đó tự động tung chiêu ngay lập tức**; riêng con bị nối sai mất $50$ nộ và choáng $1,5\text{ giây}$.
   * Nếu mới nối $1$ mắt rồi quẹt sai (chưa đủ tối thiểu 2 mắt): chuỗi bị hủy, con bị nối sai mất $50$ nộ và choáng $1,5\text{ giây}$, con đầu tiên giữ nguyên nộ.
6. Tung chiêu xong, mọi rồng tham gia chuỗi về $0$ nộ.

### 2.3. Hiệu ứng kết chuỗi (Quyết định bởi mắt cuối)
| Kết bằng | Sát thương | Hiệu ứng kèm | Dùng khi | Giới hạn |
| :--- | :--- | :--- | :--- | :--- |
| **Kim** | $100\%$, đơn mục tiêu | Phá $100\%$ giáp trong $6\text{s}$ | Boss lên giáp, cần kết liễu | Phí khi quái đông |
| **Hỏa** | $70\%$, mọi địch | Thiêu đốt $4\text{s}$ | Quái đông | Yếu trước Boss đơn |
| **Thủy** | $60\%$, đơn mục tiêu | Ngắt chiêu (kể cả tối thượng), đóng băng $2\text{s}$ | Boss đang gồng chiêu | Boss miễn đóng băng $10\text{s}$ sau đó |
| **Thổ** | $40\%$, đơn mục tiêu | Khiên $25\%$ máu cả đội $6\text{s}$, khiêu khích | Sắp ăn đòn lớn | Khiên không cộng dồn |
| **Mộc** | $30\%$, đơn mục tiêu | Hồi $25\%$ máu cả đội | Đội sắp gục | Lần hồi sau trong cùng trận giảm còn $70\%$ lần trước |

### 2.4. Tiểu kỹ năng ở mốc 50 nộ
* **Kim:** Đánh $150\%$ ATK, giảm $20\%$ giáp mục tiêu trong $4\text{s}$.
* **Mộc:** Hồi $15\%$ máu cho rồng yếu nhất.
* **Thủy:** Ngắt **chiêu thường** *(không ngắt được chiêu tối thượng của Boss)*.
* **Hỏa:** Đánh $80\%$ ATK lên tối đa $3$ địch.
* **Thổ:** Đỡ thay toàn bộ sát thương cho một đồng đội trong $2,5\text{s}$.

> **Quy tắc UI bắt buộc:** Thanh gồng chiêu thường của địch hiển thị **màu vàng**; thanh gồng chiêu tối thượng của Boss hiển thị **màu đỏ rực**.

### 2.5. Cơ chế Tàn Hồn (Edge-Case đã chốt)
Khi một rồng gục, nó để lại **Tàn Hồn** trên sân trong $15\text{ giây}$: **không cần đầy nộ trước khi chết**, dùng làm **1 mắt xích cầu nối** để không bị gãy vòng Tương Sinh (không góp sát thương), và **dùng xong 1 lần là tan biến ngay**.

### 2.6. Ý đồ địch, 3 Boss MVP & Điều kiện thắng thua
* **Ý đồ báo trước:** Đánh đơn ($2\text{s}$ $\rightarrow$ Tiểu kỹ năng Thổ), Đánh lan ($3\text{s}$ $\rightarrow$ Chuỗi Thổ), Lên giáp ($3\text{s}$ $\rightarrow$ Chuỗi Kim), Triệu hồi quái ($3\text{s}$ $\rightarrow$ Chuỗi Hỏa), Gồng tối thượng ($5\text{s}$ $\rightarrow$ Chuỗi Thủy).
* **3 Boss MVP:** **Thạch Giáp** (lên giáp + đánh lan $\rightarrow$ dạy chọn hệ kết chuỗi), **Lôi Ưng** (gọi chim non trước khi gồng tối thượng $\rightarrow$ dạy quản lý nộ), **Kính Yêu** (luân phiên phản chuỗi dài/ngắn báo bằng màu gương $\rightarrow$ dạy đổi nhịp liên tục).
* **Thắng / Thua / Xếp sao:** Thắng khi hạ hết địch; thua khi cả 5 rồng gục hoặc quá $180\text{s}$. Xếp sao: $1\star$ thắng, $+1\star$ không rồng gục, $+1\star$ xong dưới $120\text{s}$.

---

## 3. Phẩm Cấp Huyết Mạch, Đội Hình & Lai Tạo Khắc Ấn

**Loại bỏ hoàn toàn cách đánh số Bậc 1 – Bậc 6.** Toàn bộ rồng phân loại thành **3 Phẩm Cấp Huyết Mạch**:

| Phẩm Cấp | Ngân Sách Chỉ Số | Bản Chất & Đặc Quyền | Giới Hạn | Khung Thẻ UI |
| :--- | :--- | :--- | :--- | :--- |
| **Nguyên Long** | $100\%$ | Nền tảng Ngũ Hành, nạp nộ nhanh, **duy nhất mang được Khắc Ấn** (20 biến thể) | Không giới hạn | Khung đá cổ / đồng mộc + ô Ấn |
| **Dị Long** | $125\%$ | Rồng Sự Kiện & 18 loài mở rộng Giai đoạn 5; có **1 Nội tại độc quyền** | Tối đa $2$ con/đội | Khung bạc ánh ngọc + icon Nội tại |
| **Long Đế** | $140\%$ | **Ngũ Đại Long Đế (Độc Bản 1/1)**; có **Thần Vực** (+$15\%$ tốc nộ hệ nó sinh ra) | Sở hữu $1$/loài, không lai | Khung vàng kim hoa văn mây phát sáng |

### 3.1. Danh sách 10 loài MVP & Dạng di chuyển
Đội hình gồm **5 rồng bất kỳ**. **Ground:** $+30\%$ máu gốc và chắn đòn cận chiến. **Air:** Né đòn cận chiến nhưng chịu $+25\%$ sát thương diện rộng.

| Hệ | Nguyên Long (MVP) | Long Đế (MVP — Độc Bản 1/1) | Vai trò | Di chuyển (Nguyên / Đế) |
| :--- | :--- | :--- | :--- | :--- |
| **Kim** | Kim Long | Bạch Đế Kim Hoàng Long | Phá giáp | `ground` / `ground` |
| **Mộc** | Mộc Long | Thanh Đế Mộc Linh Long | Hồi phục | `ground` / `air` |
| **Thủy** | Thủy Long | Hắc Đế Huyền Thủy Long | Khống chế | `air` / `air` |
| **Hỏa** | Hỏa Long | Xích Đế Viêm Hoàng Long | Diện rộng | `ground` / `air` |
| **Thổ** | Thổ Long | Hoàng Đế Côn Luân Long | Đỡ đòn | `ground` / `ground` |

### 3.2. Lai Tạo Khắc Ấn (Không Gacha)
Chọn 2 **Nguyên Long Adult** khác hệ (1 **Mẫu** quyết định loài/hệ + 1 **Ấn** truyền Khắc Ấn; bố mẹ không mất), trả Tinh Hoa, ấp $2\text{ phút}$ (lần đầu $10\text{s}$), kết quả chắc chắn $100\%$. Khắc Ấn kích hoạt khi con đó là mắt cuối của chuỗi (*Ấn Kim:* bỏ qua $30\%$ giáp; *Ấn Mộc:* hồi $10\%$ máu con yếu nhất; *Ấn Thủy:* làm chậm $3\text{s}$; *Ấn Hỏa:* thiêu đốt $4\text{s}$; *Ấn Thổ:* khiên $15\%$ máu tuyến trước).

---

## 4. Luồng Newbie, Đảo Mây & Mở Rộng Lãnh Thổ

### 4.1. Newbie mới vào game nhận gì? (Phút 0)
* **2 Quả Trứng Cổ:** Nở ngay trong 3 phút hướng dẫn thành **Thủy Long Baby** và **Mộc Long Baby** (cặp hệ mở đầu vòng Tương Sinh $\text{Thủy} \rightarrow \text{Mộc}$).
* **Tài nguyên khởi động:** $150$ Tinh Hoa + $10$ Linh Quả (đủ tiến hóa ngay 1 bé lên Adult vì con đầu tiên chỉ cần $3$ Linh Quả) + $50$ Long Ngọc.
* **Công trình mở sẵn:** Khu Trung Tâm Đảo Mây (thả tối đa $6$ rồng) + **Long Quật** (kho lưu trữ không giới hạn).

### 4.2. Nguồn nhận rồng & Thứ tự xuất hiện (Không Gacha)
1. **Chặng 1 (40 phút đầu — Đủ bộ 5 Nguyên Long qua Ải 1–5):**
   * *Phút 0:* **Thủy Long** & **Mộc Long** (dạy kéo nối chuỗi 2).
   * *Phút 5–10 (Ải 2):* Nhặt Trứng Cổ **Thổ Long** (dạy chắn đòn tuyến trước & khiên Thổ). Ngay sau đó ở phút 10 là trận **Thiên Vẫn Ký** cho mượn đủ 5 Long Đế thấy Ngân Hà để gieo mục tiêu.
   * *Phút 15–20 (Ải 4):* Nhặt Trứng Cổ **Hỏa Long** (dạy dọn quái đông & chuỗi 4 mắt).
   * *Phút 30–40 (Ải 5):* Nhặt Trứng Cổ **Kim Long** (dạy phá $100\%$ giáp ngay trước khi gặp Boss Thạch Giáp).
2. **Chặng 2 (Giờ 1 — Lv 3):** Mở **Đài Lai Tạo Khắc Ấn** tạo 20 biến thể Nguyên Long.
3. **Chặng 3 (Giờ 2–8 — Đền Phong Ấn, thứ tự thức tỉnh 5 Long Đế bằng Mảnh Cổ Ngữ):**
   * *Giờ 2 (Hạ Thạch Giáp):* **Hoàng Đế Côn Luân Long** (Thổ).
   * *Giờ 3 (Hạ Lôi Ưng):* **Hắc Đế Huyền Thủy Long** (Thủy).
   * *Giờ 4 (Mở Mỏm Đá & Tháp):* **Thanh Đế Mộc Linh Long** (Mộc).
   * *Giờ 5–6 (Hạ Kính Yêu):* **Xích Đế Viêm Hoàng Long** (Hỏa).
   * *Giờ 6–8 (Cột mốc cuối MVP):* **Bạch Đế Kim Hoàng Long** (Kim) $\rightarrow$ Đủ 5 vị, tự tay kích hoạt **Sáng Thế Thiên Địa** và chuyển bầu trời chiến trường sang **Ngân Hà** (`astral_sky_bg.png`).
4. **Chặng 4 (Song song theo lịch):** **Dị Long** nhận tại **Đền Sự Kiện** bằng $100$ Mảnh Sự Kiện.

### 4.3. Cơ chế Đảo Mây & Mở Rộng Lãnh Thổ
* **Bầu trời & Không gian chill:** Luôn giữ bầu trời mây sáng tự nhiên (Ngày Nắng / Đêm Trăng / Mưa Bão), **cấm nền Ngân Hà trên Đảo Mây**. Có nút **Ẩn HUD**, chọn ánh sáng (Sáng/Hoàng hôn/Đêm trăng), vuốt ve thả tim, và **Long Quật** để chọn rồng thả ra đảo cho thoáng mắt.
* **Quy tắc sinh thái:** Rồng Adult tạo $20\text{ Tinh Hoa/giờ} + 2$ mỗi $5$ cấp. Độ No giảm $100 \rightarrow 0$ trong $8\text{h}$ (về $0$ chỉ ngừng sinh Tinh Hoa). $1$ Linh Quả hồi $25$ Độ No (ăn từ $<50$ lên đầy kích hoạt **Hưng Phấn** $+20\%$ Tinh Hoa trong $5\text{ phút}$). Tiến hóa Adult tốn $12$ Linh Quả. Lên cấp $n \rightarrow n+1$ tốn $50 \times n$ Tinh Hoa. 5 Trụ Nguyên Tố ($5$ bậc, $+2\%$ máu hệ tương ứng/bậc; Trụ Mộc trồng thêm Linh Quả).
* **Mở rộng lãnh thổ (Cày tài nguyên + Vượt thử thách):**
  * *MVP — Đảo Mây Khởi Nguyên (3 phân khu xua mây mù):* **Khu Trung Tâm** (mở sẵn, $6$ rồng) $\rightarrow$ **Khu Trụ Nguyên Tố** (Lv 5 + hạ Thạch Giáp + $500$ Tinh Hoa $\rightarrow$ $10$ rồng, 4 ô trang trí) $\rightarrow$ **Mỏm Đá Long Mạch** (Lv 12 + hạ Lôi Ưng + $1.500$ Tinh Hoa $\rightarrow$ $14$ rồng, thêm 6 ô trang trí).
  * *Sau MVP (Quần Đảo Mây — dùng chung `islandId`):* **Đảo Thánh Điện** (Có Long Đế đầu tiên + Lv 18 + $3.000$ Tinh Hoa, chứa riêng $10$ rồng) & **Đảo Bốn Mùa** (Tầng 15 Tháp + Lv 25 + $5.000$ Tinh Hoa, đổi chủ đề Rừng Hoa / Đêm Đom Đóm / Tuyết Rơi).

---

## 5. Kinh Tế, Lv Long Chủ & Hoạt Động Hằng Ngày Cho Dân Cày Chay

### 5.1. Phân Tầng 5 Tài Nguyên + XP Long Chủ
| Tài Nguyên | Phân Loại | Mức Độ Cày | Độ Hiếm | Nạp Được? | Nguồn Nhận Chính | Nơi Tiêu Chính | Lưu Trữ |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Tinh Hoa** | Core Grind | **Rất cao** | Phổ thông | Không | Đảo ($30\%$), thắng trận ($70\%$), Bí Cảnh, Tuần Tra, Daily | Lên cấp rồng, lai Khắc Ấn, nâng Trụ, mở đảo | Local + Backup Supabase |
| **Linh Quả** | Nuôi dưỡng | **TB – Cao** | Phổ thông | Không | Trụ Mộc, Bí Cảnh, Tuần Tra, Daily, bạn tặng | Cho ăn, Hưng Phấn, tiến hóa Adult | Local + Backup Supabase |
| **Mảnh Sự Kiện** | Tích lũy | **Trung bình** | **Hiếm** | **Có (giới hạn)** | Shop Sự Kiện, Tháp, Rương Daily 100đ, Điểm danh ngày 7 | Đổi **Dị Long** ($100$ mảnh = chắc chắn, không hết hạn) | **Supabase** |
| **Long Ngọc** | **Tài nguyên NẠP** | **Rất thấp** | **Rất hiếm** | **Có (Giftcode)** | Giftcode Admin, mốc Lv chẵn, Điểm danh, Daily, Giải đố, Thành tựu | Mua Mảnh Sự Kiện (tối đa $65$/kỳ), Skin, Trang trí đảo | **Supabase** |
| **Mảnh Cổ Ngữ** | Khóa tiến độ | **Không farm lặp** | **Cực hiếm** | **KHÔNG** | Hạ Boss & thử thách cốt truyện lần đầu | Đánh thức **5 Long Đế** | Local + Backup Supabase |
| **XP Long Chủ** | Cấp tài khoản | Đều đặn | — | Không | Daily, vượt ải lần đầu, tiến hóa, lai tạo, nâng Trụ | Tự động tăng **Lv Long Chủ** | Local + Backup Supabase |

### 5.2. Hệ Thống Cấp Độ Người Chơi (Lv Long Chủ: 1–30)
* **Quà lên cấp:** Mỗi cấp thưởng Tinh Hoa + Linh Quả; mốc chẵn (**Lv 5, 10, 15, 20, 25, 30**) thưởng thêm $100 - 200$ Long Ngọc + Khung Avatar / Danh hiệu.
* **Mở khóa tính năng:** Lv 3 (Đài Lai Tạo), Lv 6 (Thăm Đảo, Thách Đấu Bóng & Tuần Tra), Lv 10 (Tháp Khởi Nguyên, Bí Cảnh & Boss Tuần), Lv 15 (Đền Sự Kiện).
* **Tiện ích QoL cho dân chill:** Trần tích Tinh Hoa trên đảo tăng $4\text{h}$ (Lv 1) $\rightarrow$ $6\text{h}$ (Lv 12) $\rightarrow$ $8\text{h}$ (Lv 22). Trần kho Linh Quả tăng $99 \rightarrow 150$ (Lv 10) $\rightarrow$ $200$ (Lv 20).

### 5.3. Quà Tân Thủ 7 Ngày (Nhận 1 Lần Duy Nhất)
* **Ngày 1:** 300 Tinh Hoa + 15 Linh Quả.
* **Ngày 2:** **1 Trứng Nguyên Long Tự Chọn** *(mang sẵn 1 Khắc Ấn ngẫu nhiên)*.
* **Ngày 3:** 150 Long Ngọc + 1 Đồ trang trí đảo tân thủ.
* **Ngày 4:** 500 Tinh Hoa + 25 Linh Quả.
* **Ngày 5:** **1 Trứng Nguyên Long Tự Chọn** *(mang sẵn Khắc Ấn tự chọn)*.
* **Ngày 6:** 15 Mảnh Sự Kiện *(dẫn vào Đền Sự Kiện xem tiến độ 15/100)*.
* **Ngày 7:** **Skin Tân Thủ độc quyền** (cho 1 Nguyên Long) + 300 Long Ngọc.

### 5.4. Điểm Danh Hằng Ngày (Chu Kỳ 7 Ngày Lặp Lại)
* **Ngày 1:** 150 Tinh Hoa | **Ngày 2:** 8 Linh Quả | **Ngày 3:** 250 Tinh Hoa | **Ngày 4:** 12 Linh Quả | **Ngày 5:** 40 Long Ngọc | **Ngày 6:** 400 Tinh Hoa + 10 Linh Quả | **Ngày 7:** **5 Mảnh Sự Kiện** + 60 Long Ngọc.

### 5.5. Nhiệm Vụ Hằng Ngày (5 Nhiệm Vụ Nhẹ = 100 Điểm Năng Động)
1. Thu hoạch Tinh Hoa trên Đảo Mây 1 lần (+20đ).
2. Cho rồng ăn 3 Linh Quả (+20đ).
3. Hoàn thành 2 trận bất kỳ (+20đ).
4. Tung thành công 3 chuỗi Glyph Link (+20đ).
5. Thăm đảo 1 người bạn và để lại 1 Linh Quả *(hoặc nâng cấp rồng/Trụ 1 lần)* (+20đ).

* **Rương 40đ:** 150 Tinh Hoa + 5 Linh Quả + 100 XP | **Rương 70đ:** 250 Tinh Hoa + 10 Linh Quả + 150 XP | **Rương 100đ:** **30 Long Ngọc** + 200 XP *(+2 Mảnh Sự Kiện trong kỳ sự kiện)*.

### 5.6. Gói Hoạt Động 1 Ngày Vừa Đủ (15–25 Phút) & Cơ Chế Cày Chay Thỏa Mãn
Để người chơi không bị "hết việc làm sau 5 phút" nhưng cũng không mệt mỏi vì cày quá nặng, mỗi ngày có thêm **4 hoạt động nhẹ** cực thân thiện với dân cày chay:

1. **Bí Cảnh Tài Nguyên (2 lượt miễn phí/ngày — Có nút Càn Quét):**
   * Xoay vòng theo thứ: **Thứ 2 / 4 / 6** mở *Suối Tinh Hoa*; **Thứ 3 / 5 / 7** mở *Vườn Linh Quả*; **Chủ Nhật** mở cả hai. Đạt $3\star$ một lần là mở nút **Càn Quét 1 chạm**, giúp dân bận rộn thu tài nguyên trong 10 giây.
2. **Tuần Tra Biển Mây (AFK Dispatch — 2 chuyến/ngày, 4 giờ/chuyến):**
   * Cử $3$ rồng đang nằm nghỉ trong **Long Quật** đi tuần tra (tạo giá trị thực cho những con rồng dư không thả lên đảo). Hoàn thành chuyến mang về **Tinh Hoa, Linh Quả**, và có tỷ lệ nhỏ nhặt được **10 Long Ngọc** hoặc **1 Mảnh Sự Kiện**.
3. **Giải Đố Trận Pháp Hằng Ngày (1 màn/ngày — ~2 phút):**
   * Một màn chơi chiến thuật ngắn với **đội hình cấp sẵn công bằng 100%** (không phụ thuộc lực chiến hay nạp tiền). Người chơi chỉ cần nhìn ý đồ Boss và vẽ đúng 2–3 chuỗi Glyph Link để thắng $\rightarrow$ thưởng ngay **20 Long Ngọc** + **100 Tinh Hoa**.
4. **Biên Niên Sử & Thành Tựu Dài Hạn (Nguồn Long Ngọc cày chay):**
   * Thưởng Long Ngọc một lần cho các cột mốc tự nhiên: sưu tầm đủ 20 biến thể Khắc Ấn, nối chuỗi 5 thành công $50$ lần, ngắt chiêu tối thượng $30$ lần, thăm đảo bạn bè $30$ ngày...

> **Tổng kết nhịp 1 ngày (15–25 phút):** Điểm danh & thu đảo (2p) $\rightarrow$ Cử 2 chuyến Tuần Tra (1p) $\rightarrow$ Càn quét 2 lượt Bí Cảnh (1p) $\rightarrow$ Đánh 1 màn Giải Đố Trận Pháp (2p) $\rightarrow$ Đánh 2–3 trận Boss Sự Kiện / Tháp / Thách Đấu Bóng (10–15p) $\rightarrow$ Nhận sạch Rương Daily & Thăm đảo bạn bè (2p).

---

## 6. Chỉ Số & Cân Bằng (Baseline Để Playtest)

### 6.1. Chỉ số gốc (Nguyên Long, Adult, cấp 1 — đã gồm thưởng `ground`)
| Rồng | Máu | ATK | Giáp | Nhịp đánh (s) | Đầy nộ (s) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Kim Long | $900$ | $48$ | $30$ | $1,7$ | $13$ |
| Mộc Long | $1.000$ | $34$ | $25$ | $1,6$ | $11$ |
| Thủy Long | $750$ | $40$ | $15$ | $1,5$ | $11$ |
| Hỏa Long | $800$ | $46$ | $20$ | $1,6$ | $12$ |
| Thổ Long | $1.250$ | $32$ | $45$ | $1,9$ | $13$ |

### 6.2. Công thức & Đường cong độ khó
* **Đòn thường:** $\text{ATK} \times 0,5$ | **Đòn chuỗi:** $\text{ATK}_{\text{tb}} \times \text{Hệ số độ dài} \times \text{Tỷ lệ hệ kết}$.
* **Khắc hệ:** $\times 1,25$ | **Bị khắc:** $\times 0,8$ | **Giảm sát thương bởi giáp:** $\frac{100}{100 + \text{Giáp}}$ | **Mỗi cấp:** $+4\%$ Máu & ATK (tối đa cấp $30$).
* **Hệ số độ dài:** $2\text{ mắt} = 6,0$ | $3\text{ mắt} = 9,9$ | $4\text{ mắt} = 14,0$ | $5\text{ mắt} = 18,5$.
* **Sáng Thế Thiên Địa:** Hệ số $30$ lên mọi địch, bỏ qua giáp và khắc hệ, $1$ lần/trận; **chặn trần sát thương tối đa bằng $40\%$ Max HP của Boss**.
* **Thời lượng & Tỷ lệ thắng lần đầu mục tiêu:** Ải thường ($60-90\text{s}$, $85-90\%$), Thạch Giáp ($100-120\text{s}$, $60\%$, Lv 8), Lôi Ưng ($120-140\text{s}$, $45\%$, Lv 16), Kính Yêu ($130-160\text{s}$, $35\%$, Lv 25), Tháp tầng cao ($150-180\text{s}$, $<20\%$, Lv 30).

---

## 7. Sự Kiện Tổng (14 Ngày), Meta Mùa, Lịch Lễ VN & Giftcode

### 7.1. Cấu trúc Sự Kiện Tổng (14 Ngày) & Cơ chế "Nhử" Dị Long
* **Triết lý:** Nạp để sở hữu sớm hơn, không phải để mạnh hơn. Không VIP, không buff chỉ số, không gacha.
* **3 Mảnh ghép Sự Kiện Tổng:**
  1. *Nhiệm Vụ Sự Kiện (Hằng ngày + Cả kỳ):* Kiếm **Xu Sự Kiện** theo chủ đề lễ.
  2. *Boss Sự Kiện:* Chính **Dị Long** chủ đề đứng làm Boss để người chơi trực tiếp chứng kiến sức mạnh của nó.
  3. *Cửa Hàng Sự Kiện (Event Shop):* Dùng **Xu Sự Kiện** tự do đổi **Mảnh Sự Kiện** (cày đều đổi tối đa $\sim 35$ mảnh/kỳ), Tinh Hoa, Linh Quả, Skin và Đồ trang trí Đảo Mây theo mùa.
* **KHÔNG cho chơi thử Dị Long — Dùng 4 lớp nhử:** (1) Công khai chỉ số, hệ, dạng di chuyển, Nội tại & 1 dòng gợi ý đội hình; (2) **Lộ diện dần** theo tiến độ mảnh (`0/100` bóng đen + truyền thuyết $\rightarrow$ `35/100` lộ mắt & màu $\rightarrow$ `70/100` lộ toàn thân); (3) Chạm trán làm Boss Sự Kiện; (4) Nhìn thấy trên đảo/đội hình bóng của bạn bè.
* **Sở hữu lại Dị Long nếu bỏ lỡ sự kiện:** Mảnh Sự Kiện **không hết hạn, dùng chung mọi sự kiện**; mọi Dị Long cũ **ở lại Đền Sự Kiện vĩnh viễn** để đổi bất cứ lúc nào khi gom đủ $100$ mảnh (không giảm giá phá giá người nạp sớm). Ngoài ra, dịp lễ lớn (Tết, 2/9) mở mục **Tự Chọn Tâm Điểm** cho chọn 1 Dị Long cũ làm Boss phụ.

### 7.2. Cơ chế Meta Theo Sự Kiện (Không Pay-to-Win)
Mỗi kỳ Sự Kiện Tổng kích hoạt **1 Thiên Thời Mùa (Seasonal Meta Law)** áp dụng trong **Boss Sự Kiện** và **Tháp Khởi Nguyên (Bảng Tự Do)**. Luật luôn **buff theo cơ chế hoặc hệ nguyên tố** (ví dụ: *"Thiêu Đốt +$40\%$ sát thương & hồi $10\%$ nộ"*), giúp Dị Long mới tỏa sáng rực rỡ nhất nhưng người cày chay vẫn hoàn toàn theo được Meta bằng **Nguyên Long + Khắc Ấn** hoặc **Long Đế** cùng hệ.

### 7.3. Lịch 8 Sự Kiện Tổng Theo Lịch Thật Việt Nam (14 Ngày/Kỳ)
| Thời Điểm | Chủ Đề Sự Kiện | Dị Long Chủ Đề (Gợi Ý) | Meta Của Kỳ | Xu Sự Kiện & Quà Đảo Mây |
| :--- | :--- | :--- | :--- | :--- |
| **Tháng 1–2** *(Tết Nguyên Đán)* | **Long Khai Xuân** | **Xuân Viêm Long** *(Hỏa — Nổ pháo hoa lan)* | Bùng nổ sát thương diện rộng & chuỗi 4–5 | **Bao Lì Xì** • Cây Mai/Đào, Đèn Lồng Đỏ |
| **Đầu Tháng 3** *(8/3)* | **Sắc Hoa Long Giới** | **Mẫu Đơn Linh Long** *(Mộc — Hồi máu + ATK)* | Hồi phục bền bỉ & chuyển máu thừa thành khiên | **Cánh Hoa** • Vườn Hoa Hồng, Cổng Hoa |
| **Tháng 4** *(Giỗ Tổ & 30/4)* | **Hào Khí Non Sông** | **Lạc Sơn Thạch Long** *(Thổ — Giáp cổ & phản)* | Đỡ đòn tuyến trước & phá giáp Boss | **Trống Đồng** • Tượng Trống Đồng, Cờ Hội |
| **Tháng 6** *(Hè / Đoan Ngọ)* | **Hải Triều Hạ Chí** | **Băng Hải Long** *(Thủy — Đóng băng giảm nộ)* | Ngắt chiêu liên tục & khống chế | **Trái Mùa Hè** • Hồ Sen, Thác Băng |
| **Đầu Tháng 9** *(2/9)* | **Kim Tinh Khải Hoàn** | **Kim Tinh Thần Long** *(Kim — Xuyên giáp)* | Sát thương đơn mục tiêu & tốc độ đánh | **Sao Vàng** • Đài Pháo Hoa, Cổng Khải Hoàn |
| **Tháng 9–10** *(Trung Thu)* | **Đêm Trăng Long Lân** | **Nguyệt Lân Long** *(Thủy/Kim — Buff chuỗi)* | Đổi nhịp chuỗi ngắn/dài linh hoạt | **Đèn Lồng** • Cây Đa, Đèn Kéo Quân |
| **Cuối Tháng 10** *(Halloween)* | **Đêm Hội Tàn Hồn** | **U Linh Ma Long** *(Hỏa/Thổ — Cường hóa Tàn Hồn)* | Tận dụng **Tàn Hồn** (tồn tại lâu hơn & cộng sát thương) + Thiêu đốt | **Kẹo Bí Ngô** • Đèn Bí Ngô, Cây Khô Ma Quái |
| **Cuối Tháng 12** *(Noel / Giáng Sinh)* | **Tuyết Vũ Long Giới** | **Tuyết Tinh Thánh Long** *(Thủy/Kim — Khiên băng)* | Đóng băng lan & cộng dồn Khiên bảo vệ cả đội | **Bông Tuyết** • Cây Thông Noel, Người Tuyết, Đèn Sao |

### 7.4. Bảng giá Long Ngọc & Giftcode (Supabase)
* **Giá Long Ngọc:** 15 Mảnh Sự Kiện ($300$), 65 Mảnh Sự Kiện ($1.200$ — trần mua tối đa/sự kiện), Skin rồng ($2.000$), Trang trí đảo ($300 - 1.500$).
* **Giftcode & Bảo mật:** Long Ngọc phát qua **Giftcode Admin** (không gắn cổng thanh toán để tuân thủ Nghị định 147/2024). Gồm **Global Code** (1 lần/tài khoản) và **Single-Use Code** (1 lần/1 người). Lưu `giftcodes`, `giftcode_redemptions` (`UNIQUE(user_id, code)`), Long Ngọc, Mảnh Sự Kiện và **bản sao lưu JSON của file Save** trên **Supabase** qua RPC transaction.

---

## 8. Chơi Cùng Bạn Bè (Async Social)

* **Tháp Khởi Nguyên:** Đổi luật hàng tuần. 2 bảng xếp hạng: **Tự Do** (áp dụng Meta mùa) và **Chân Long** *(không dùng Dị Long)*.
* **Thách Đấu Bóng:** Đấu 5v5 với đội hình bạn bè do AI điều khiển. AI biết tung chuỗi Glyph Link nhưng **bắt buộc cảnh báo trước $3\text{s}$**; kích hoạt **Sudden Death** từ giây $90$ để kết thúc gọn trong $60 - 120\text{s}$.
* **Thăm Đảo:** Xem đảo, rồng, skin của bạn bè và để lại $1$ Linh Quả mỗi ngày.
* **Boss Tuần:** Cả nhóm bạn góp sát thương vào 1 thanh máu chung; hạ được thì mọi người đều có quà.

---

## 9. Art, Animation & Kỹ Thuật

* **Art Bible (Crisp 2.5D Stylized Game Art):** Tách 3 lớp Figure–Ground (Background không viền dịu; Midground dịu hơn rồng $\sim 25\%$, vật thể bấm được có viền rõ; Foreground viền tối đậm + **Cel-Shading 2–3 mảng màu cứng**). PNG `1024x1024` sạch nền, góc 3/4 quay trái, **cấm vẽ chết VFX vào PNG**.
* **Bài Test Animation:** Làm **Hỏa Long** (`ground`, 4 chân) đủ 6 động tác (`idle`, `walk`, `run`, `attack`, `hit`, `ko`) bằng *Single-Sprite + Mesh/Procedural*. Nếu chân trượt nhìn thấy được ở kích thước thật, chuyển sang **Cutout Rig (Spine / DragonBones)** cho nhóm `ground` trước khi sản xuất hàng loạt.
* **Kỹ thuật:** React + TypeScript + Vite + PixiJS v8 + Zustand + Vercel + Supabase. Combat thuần logic (headless, fixed timestep, seeded RNG) để giả lập $10.000$ trận cân bằng; data-driven hoàn toàn trong `src/data/`; file save có `schemaVersion` + `migrate`; giữ ổn định **60 FPS** trên laptop GPU tích hợp.

---

## 10. Lộ Trình Phát Triển 5 Giai Đoạn

| Giai đoạn | Nội dung cốt lõi | Điều kiện nghiệm thu (Pass Gate) |
| :--- | :--- | :--- |
| **1. Lõi Combat** | Glyph Link (mắt cuối quyết định hiệu ứng + Tàn Hồn), 3 quái, Boss Thạch Giáp bằng hình khối tạm (Greybox) | Người chơi thử tự muốn bấm đánh thêm trận nữa |
| **2. Đảo & Rồng** | Nuôi, cho ăn, tiến hóa, lai Khắc Ấn, Long Quật, mở phân khu đảo, **Bài test Animation Hỏa Long** | Vòng Đảo $\rightarrow$ Trận $\rightarrow$ Đảo chạy trọn, animation không trượt chân |
| **3. Hành Trình** | Đủ 10 loài MVP, 3 Boss, Thiên Vẫn Ký, Ngân Hà, Lv Long Chủ, Quà 7 ngày, Điểm danh, Daily, Bí Cảnh, Tuần Tra, Giải Đố | Chơi mượt từ phút 0 đến Long Đế thứ 5; nhịp 1 ngày 15–25 phút cuốn hút |
| **4. Online Nhẹ** | Supabase (Save backup, Giftcode, Long Ngọc), Sự kiện tổng 14 ngày (Shop Xu + Dị Long silhouette + Meta mùa), Tháp, Thách đấu bóng | Chạy trọn 1 kỳ sự kiện 14 ngày cùng nhóm bạn |
| **5. Mở Rộng** | 18 loài Dị Long/Cổ Long mới, Đảo Thánh Điện, Đảo Bốn Mùa, lịch 8 lễ hội VN, Boss mới, âm thanh hoàn thiện | Triển khai theo phản hồi thực tế sau Giai đoạn 4 |
