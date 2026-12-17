# LONG GIỚI (DRAGON REALM) — MASTER PRODUCTION GDD v5.3

**Phiên bản:** v5.3 (Final Production Freeze — Khóa Sản Xuất)  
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
* **Lợi ích khi hoàn thành chương:** Nâng **trần cấp độ rồng** ($8 \rightarrow 16 \rightarrow 25 \rightarrow 30$), nhận **Mảnh Cổ Ngữ** đánh thức Long Đế, xua mây mù **mở rộng phân khu Đảo Mây / Đảo Thánh Điện**, và nhận thưởng Long Ngọc + Chìa Khóa Bí Cảnh một lần trong Biên Niên Sử.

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
| **Mở trận** | $0 - 12\text{ giây}$ | Rồng tự đánh, người chơi nhặt **Linh Cầu** ($+15\%$ nộ) và dùng **Tiểu kỹ năng** |
| **Giao tranh** | $12 - 90\text{ giây}$ | Đọc ý đồ địch, tung chuỗi 2–3 để phản ứng, hoặc giữ nộ chờ chuỗi dài |
| **Kết trận** | $90 - 180\text{ giây}$ | Boss vào pha cuối, người chơi dồn chuỗi 4–5 đúng cửa sổ sơ hở |

### 2.2. Luật vẽ nối (Glyph Link)
1. Rồng đủ $100$ nộ mới được nối. Một chuỗi hợp lệ cần tối thiểu $2$ rồng.
2. Mắt sau phải là hệ được mắt trước sinh ra theo vòng **Tương Sinh**:  
   $$\text{Thủy} \rightarrow \text{Mộc} \rightarrow \text{Hỏa} \rightarrow \text{Thổ} \rightarrow \text{Kim} \rightarrow \text{Thủy}$$  
   Được bắt đầu từ bất kỳ hệ nào.
3. Mỗi hệ xuất hiện tối đa $1$ lần trong chuỗi. Đội có 2 rồng cùng hệ thì chọn 1.
4. Giữ chuột để vào **Bullet-Time** (thời gian chậm còn $20\%$), tối đa $4\text{ giây}$ thực, hồi lại trong $6\text{ giây}$. Thả chuột để tung chiêu.
5. **Luật Vẽ Sai Hệ:**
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

### 2.5. Cơ chế Tàn Hồn
Khi một rồng gục, nó để lại **Tàn Hồn** trên sân trong $15\text{ giây}$: **không cần đầy nộ trước khi chết**, dùng làm **1 mắt xích cầu nối** để không bị gãy vòng Tương Sinh (không góp sát thương), và **dùng xong 1 lần là tan biến ngay**.

### 2.6. Ý đồ địch, 3 Boss MVP & Điều kiện thắng thua
* **Ý đồ báo trước:** Đánh đơn ($2\text{s} \rightarrow$ Tiểu kỹ năng Thổ), Đánh lan ($3\text{s} \rightarrow$ Chuỗi Thổ), Lên giáp ($3\text{s} \rightarrow$ Chuỗi Kim), Triệu hồi quái ($3\text{s} \rightarrow$ Chuỗi Hỏa), Gồng tối thượng ($5\text{s} \rightarrow$ Chuỗi Thủy).
* **3 Boss MVP:** **Thạch Giáp** (lên giáp + đánh lan $\rightarrow$ dạy chọn hệ kết chuỗi), **Lôi Ưng** (gọi chim non trước khi gồng tối thượng $\rightarrow$ dạy quản lý nộ), **Kính Yêu** (luân phiên phản chuỗi dài/ngắn báo bằng màu gương $\rightarrow$ dạy đổi nhịp liên tục).
* **Thắng / Thua / Xếp sao:** Thắng khi hạ hết địch; thua khi cả 5 rồng gục hoặc quá $180\text{s}$. Xếp sao: $1\star$ thắng, $+1\star$ không rồng gục, $+1\star$ xong dưới $120\text{s}$.

---

## 3. Phẩm Cấp Huyết Mạch, Đội Hình & Lai Tạo Khắc Ấn

**Loại bỏ hoàn toàn cách đánh số Bậc 1 – Bậc 6.** Toàn bộ rồng phân loại thành **3 Phẩm Cấp Huyết Mạch**:

| Phẩm Cấp | Ngân Sách Chỉ Số | Bản Chất & Đặc Quyền | Giới Hạn | Khung Thẻ UI |
| :--- | :--- | :--- | :--- | :--- |
| **Nguyên Long** | $100\%$ | Nền tảng Ngũ Hành, nạp nộ nhanh, **duy nhất mang được Khắc Ấn** (20 biến thể) | Không giới hạn | Khung đá cổ / đồng mộc + ô Ấn |
| **Dị Long** | $125\%$ | Rồng Sự Kiện & 18 loài mở rộng giai đoạn sau; có **1 Nội tại độc quyền** | Tối đa $2$ con/đội | Khung bạc ánh ngọc + icon Nội tại |
| **Long Đế** | $140\%$ | **Ngũ Đại Long Đế (Độc Bản 1/1)**; có **Thần Vực** ($+15\%$ tốc nộ hệ nó sinh ra) | Sở hữu $1$/loài, không lai | Khung vàng kim hoa văn mây phát sáng |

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

## 5. Kinh Tế, Phụ Bản Tài Nguyên, Boss Đợt & Hoạt Động Hằng Ngày

### 5.1. Phân Tầng Tài Nguyên + Chìa Khóa Bí Cảnh
| Tài Nguyên | Phân Loại | Mức Độ Cày | Độ Hiếm | Nạp Được? | Nguồn Nhận Chính | Nơi Tiêu Chính | Lưu Trữ |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Tinh Hoa** | Core Grind | **Rất cao** | Phổ thông | Không | Đảo ($30\%$), Phụ Bản, Boss Đợt, Tuần Tra, Daily | Lên cấp rồng, lai Khắc Ấn, nâng Trụ, mở đảo | Local + Backup Supabase |
| **Linh Quả** | Nuôi dưỡng | **TB – Cao** | Phổ thông | Không | Trụ Mộc, Phụ Bản, Boss Đợt, Daily, bạn tặng | Cho ăn, Hưng Phấn, tiến hóa Adult | Local + Backup Supabase |
| **Chìa Khóa Bí Cảnh** | Phí mở thêm lượt Phụ Bản | **Đều đặn** | Phổ thông | **Có (trần 2/ngày)** | Daily ($2$/ngày), Boss Đợt ($1-2$/ngày), Điểm danh ($4$/tuần), Shop Sự Kiện | Mở thêm lượt nhận thưởng / Càn Quét ở 4 Phụ Bản *(trần túi 20 chìa)* | Local + Backup Supabase |
| **Mảnh Sự Kiện** | Tích lũy | **Trung bình** | **Hiếm** | **Có (giới hạn)** | Shop Sự Kiện, Boss Đợt, Tháp, Rương Daily 100đ, Điểm danh ngày 7 | Đổi **Dị Long** ($100$ mảnh = chắc chắn, không hết hạn) | **Supabase** |
| **Long Ngọc** | **Tài nguyên NẠP** | **Rất thấp** | **Rất hiếm** | **Có (Giftcode)** | Giftcode Admin, mốc Lv, Điểm danh, Daily, Giải đố, First-Clear Phụ Bản, Boss Đợt | Mua Mảnh Sự Kiện (tối đa $65$/kỳ), Skin, Trang trí đảo, Chìa Bí Cảnh ($30$ Ngọc) | **Supabase** |
| **Mảnh Cổ Ngữ** | Khóa tiến độ | **Không farm lặp** | **Cực hiếm** | **KHÔNG** | Hạ Boss & thử thách cốt truyện lần đầu | Đánh thức **5 Long Đế** | Local + Backup Supabase |

### 5.2. Hệ Thống 4 Phụ Bản Tài Nguyên (6 Tầng/Phụ Bản = 24 Ải MVP)
Tái sử dụng $100\%$ asset quái & đấu trường sẵn có (chỉ đổi ánh sáng sân đấu và luật chơi). 6 tầng độ khó mở dần theo Lv Long Chủ (`Lv 4, 8, 12, 16, 22, 28`), **Thưởng Vượt Lần Đầu (First-Clear):** Tinh Hoa + **$15$ Long Ngọc/tầng** (tổng $360$ Long Ngọc miễn phí ở MVP).

| Tên Phụ Bản | Tài Nguyên Rơi Chính | Luật Chơi & Thử Thách Riêng | Hệ Kết Chuỗi Ưu Tiên |
| :--- | :--- | :--- | :--- |
| **1. Linh Tuyền Diệm Hỏa** | **Tinh Hoa** (lượng lớn) | **Dọn Sóng (3 đợt quái đông trong $90\text{s}$):** Quét sạch càng nhanh càng tốt để lấy $3\star$ | **Hỏa** (diện rộng) |
| **2. Vườn Quả Bàn Thạch** | **Linh Quả** (lượng lớn) | **Phá Giáp Cổ Thụ:** Quái hộ vệ giáp dày, tự chạy trốn sau $75\text{s}$ nếu không kết liễu kịp | **Kim** (phá $100\%$ giáp) |
| **3. Hẻm Núi Bão Tố** | **XP Long Chủ** + **Tinh Hoa** + *Tỷ lệ rơi Long Ngọc ($5-10$)* | **Trụ Vững $60\text{s}$:** Quái tinh anh liên tục gồng đánh lan mạnh; thắng khi sống sót hoặc hạ hết | **Thổ** + **Mộc** + **Thủy** |
| **4. Mạch Ngũ Hành** *(Xoay vòng theo thứ)* | **Tinh Hoa** + **Linh Quả** + **Điểm Nâng Trụ đúng hệ** | **Thứ 2 $\rightarrow$ Thứ 6:** Mỗi ngày mở 1 hệ ($+25\%$ chỉ số hệ đó). **Thứ 7 & CN:** Mở tự do cả 5 hệ | Xoay đội hình theo ngày |

* **Phí Phụ Bản (Không dùng Stamina):** Đánh thử thua **không mất lượt hay chìa**; chỉ trừ khi thắng nhận thưởng hoặc bấm **Càn Quét** (mở Càn Quét sau khi đạt $3\star$). Mỗi phụ bản có **$2$ lượt miễn phí/ngày** (tổng $8$ lượt/ngày, reset `00:00`). Muốn đi thêm tiêu **$1$ Chìa Khóa Bí Cảnh / lượt** (Shop Long Ngọc giới hạn mua tối đa $2$ chìa/ngày với giá $30$ Long Ngọc/chìa).

### 5.3. Boss Đợt Hằng Ngày (Boss Biển Mây — 3 Khung Giờ/Ngày)
* **3 Đợt rộng rãi:** **Trưa (`11:30–13:30`)**, **Chiều (`17:30–19:30`)**, **Tối (`20:30–22:30`)**.
* **Luật đánh:** Mỗi người có **$3$ lượt miễn phí/ngày** (trải đều hoặc dồn vào đợt tiện nhất). Mỗi lượt tối đa **$90\text{s}$**, tính tổng sát thương gây ra lên Boss.
* **Xoay vòng Boss:** MVP xoay vòng 3 Hóa Thân Hỗn Mang: *Thạch Giáp Hỗn Mang* (Trưa), *Lôi Ưng Bão Tố* (Chiều), *Kính Yêu Huyễn Ảnh* (Tối). Mở rộng thêm 2 Boss mới cho đủ 5 hệ Ngũ Hành.
* **3 Tầng Phần Thưởng:**
  1. *Mốc Sát Thương ($1 \rightarrow 5$, nhận ngay sau mỗi lượt):* Tinh Hoa, Linh Quả, XP Long Chủ.
  2. *Rương Hạ Gục Đợt (chung nhóm bạn trên Supabase):* $10-15$ Long Ngọc + $1-2$ Mảnh Sự Kiện *(khi có sự kiện)* + $1-2$ Chìa Khóa Bí Cảnh + Tinh Hoa.
  3. *Đua Top Sát Thương Đợt (Top 1–3):* Tinh Hoa + $10$ Long Ngọc + huy hiệu/vương miện tạm thời đến đợt kế tiếp.

### 5.4. Lv Long Chủ, Quà Tân Thủ, Điểm Danh & Hoạt Động Cày Chay Hằng Ngày
* **Lv Long Chủ (1–30):** Mỗi cấp thưởng Tinh Hoa + Linh Quả; mốc chẵn (`5, 10, 15, 20, 25, 30`) thưởng thêm $100-200$ Long Ngọc + Khung Avatar. Mở khóa: Lv 3 (Đài Lai Tạo), Lv 4 (Phụ Bản), Lv 6 (Thăm Đảo, Thách Đấu Bóng & Tuần Tra), Lv 10 (Tháp Khởi Nguyên, Boss Đợt & Boss Tuần), Lv 15 (Đền Sự Kiện). Tăng trần tích Tinh Hoa trên đảo ($4\text{h} \rightarrow 6\text{h} \rightarrow 8\text{h}$) và kho Linh Quả ($99 \rightarrow 150 \rightarrow 200$).
* **Quà Tân Thủ 7 Ngày (1 lần duy nhất):** Ngày 1 ($300$ Tinh Hoa + $15$ Linh Quả), Ngày 2 (Trứng Nguyên Long tự chọn mang sẵn Ấn ngẫu nhiên), Ngày 3 ($150$ Long Ngọc + Trang trí đảo), Ngày 4 ($500$ Tinh Hoa + $25$ Linh Quả), Ngày 5 (Trứng Nguyên Long tự chọn + Ấn tự chọn), Ngày 6 ($15$ Mảnh Sự Kiện), Ngày 7 (**Skin Tân Thủ độc quyền** + $300$ Long Ngọc).
* **Điểm Danh 7 Ngày (Lặp lại hàng tuần):** Ngày 1 ($150$ Tinh Hoa), Ngày 2 ($8$ Linh Quả + **$2$ Chìa Bí Cảnh**), Ngày 3 ($250$ Tinh Hoa), Ngày 4 ($12$ Linh Quả), Ngày 5 ($40$ Long Ngọc + **$2$ Chìa Bí Cảnh**), Ngày 6 ($400$ Tinh Hoa + $10$ Linh Quả), Ngày 7 (**$5$ Mảnh Sự Kiện** + $60$ Long Ngọc).
* **Nhiệm Vụ Hằng Ngày (5 nhiệm vụ nhẹ = 100đ):** Thu Tinh Hoa đảo, Cho ăn 3 Linh Quả, Hoàn thành 2 trận bất kỳ, Tung 3 chuỗi Glyph Link, Thăm đảo bạn bè *(hoặc nâng rồng/Trụ)*.
  * *Rương 40đ:* $150$ Tinh Hoa + $5$ Linh Quả + **$1$ Chìa Bí Cảnh** + $100$ XP.
  * *Rương 70đ:* $250$ Tinh Hoa + $10$ Linh Quả + **$1$ Chìa Bí Cảnh** + $150$ XP.
  * *Rương 100đ:* **$30$ Long Ngọc** + $200$ XP *(+$2$ Mảnh Sự Kiện trong kỳ sự kiện)*.
* **Hoạt động cày chay bổ trợ:** **Tuần Tra Biển Mây** (cử 3 rồng dư trong Long Quật đi AFK 4h, 2 chuyến/ngày kiếm Tinh Hoa, Linh Quả, tỷ lệ rơi Long Ngọc/Mảnh Sự Kiện) & **Giải Đố Trận Pháp Hằng Ngày** (1 màn công bằng 100% dùng đội cấp sẵn, thưởng $20$ Long Ngọc + $100$ Tinh Hoa).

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

---

## 7. Sự Kiện Tổng (14 Ngày), Meta Mùa, Lịch 8 Lễ Hội VN & Giftcode

### 7.1. Cấu trúc Sự Kiện Tổng & Cơ chế "Nhử" Dị Long
* **Triết lý:** Nạp để sở hữu sớm hơn, không phải để mạnh hơn. Không VIP, không buff chỉ số, không gacha.
* **3 Mảnh ghép:** (1) *Nhiệm Vụ Sự Kiện* kiếm **Xu Sự Kiện**; (2) *Boss Sự Kiện* do chính Dị Long chủ đề đóng vai; (3) *Cửa Hàng Sự Kiện* dùng Xu đổi **Mảnh Sự Kiện** (tối đa $\sim 35$ mảnh/kỳ), Tinh Hoa, Linh Quả, Chìa Bí Cảnh (tối đa $10$/kỳ), Skin & Đồ trang trí đảo.
* **KHÔNG cho chơi thử Dị Long — Dùng 4 lớp nhử:** Công khai chỉ số/Nội tại/gợi ý đội hình; **Lộ diện dần** theo tiến độ mảnh (`0/100` bóng đen $\rightarrow$ `35/100` lộ mắt & màu $\rightarrow$ `70/100` lộ toàn thân); gặp ở Boss Sự Kiện; thấy trên đảo/bóng bạn bè.
* **Bỏ lỡ sự kiện vẫn sở hữu lại được:** Mảnh Sự Kiện **không hết hạn, dùng chung mọi kỳ**; mọi Dị Long cũ **ở lại Đền Sự Kiện vĩnh viễn** đổi bằng $100$ mảnh. Dịp lễ lớn (Tết, 2/9) mở mục **Tự Chọn Tâm Điểm**.

### 7.2. Meta Theo Sự Kiện & Lịch 8 Lễ Hội Việt Nam (14 Ngày/Kỳ)
Mỗi kỳ kích hoạt **1 Thiên Thời Mùa** áp dụng trong Boss Sự Kiện và Tháp Khởi Nguyên (Bảng Tự Do), **buff theo cơ chế/hệ** để cả người cày chay dùng Nguyên Long + Khắc Ấn vẫn theo được Meta:

| Thời Điểm | Chủ Đề Sự Kiện | Dị Long Chủ Đề (Gợi Ý) | Meta Của Kỳ | Xu Sự Kiện & Quà Đảo Mây |
| :--- | :--- | :--- | :--- | :--- |
| **Tháng 1–2** *(Tết Nguyên Đán)* | **Long Khai Xuân** | **Xuân Viêm Long** *(Hỏa)* | Sát thương lan & chuỗi 4–5 | **Bao Lì Xì** • Mai/Đào, Đèn Lồng |
| **Đầu Tháng 3** *(8/3)* | **Sắc Hoa Long Giới** | **Mẫu Đơn Linh Long** *(Mộc)* | Hồi phục & chuyển máu thừa thành khiên | **Cánh Hoa** • Vườn Hoa Hồng |
| **Tháng 4** *(Giỗ Tổ & 30/4)* | **Hào Khí Non Sông** | **Lạc Sơn Thạch Long** *(Thổ)* | Đỡ đòn tuyến trước & phá giáp | **Trống Đồng** • Tượng Trống Đồng |
| **Tháng 6** *(Hè / Đoan Ngọ)* | **Hải Triều Hạ Chí** | **Băng Hải Long** *(Thủy)* | Ngắt chiêu liên tục & khống chế | **Trái Mùa Hè** • Hồ Sen, Thác Băng |
| **Đầu Tháng 9** *(2/9)* | **Kim Tinh Khải Hoàn** | **Kim Tinh Thần Long** *(Kim)* | Đơn mục tiêu & tốc độ đánh | **Sao Vàng** • Đài Pháo Hoa |
| **Tháng 9–10** *(Trung Thu)* | **Đêm Trăng Long Lân** | **Nguyệt Lân Long** *(Thủy/Kim)* | Đổi nhịp chuỗi ngắn/dài | **Đèn Lồng** • Cây Đa, Đèn Kéo Quân |
| **Cuối Tháng 10** *(Halloween)* | **Đêm Hội Tàn Hồn** | **U Linh Ma Long** *(Hỏa/Thổ)* | Cường hóa **Tàn Hồn** + Thiêu đốt | **Kẹo Bí Ngô** • Đèn Bí Ngô, Cây Khô |
| **Cuối Tháng 12** *(Noel / Giáng Sinh)* | **Tuyết Vũ Long Giới** | **Tuyết Tinh Thánh Long** *(Thủy/Kim)* | Đóng băng lan & cộng dồn Khiên | **Bông Tuyết** • Cây Thông, Người Tuyết |

### 7.3. Bảng giá Long Ngọc & Giftcode (Supabase)
* **Giá Long Ngọc:** 15 Mảnh Sự Kiện ($300$), 65 Mảnh Sự Kiện ($1.200$ — trần/sự kiện), Chìa Bí Cảnh ($30$ — tối đa $2$/ngày), Skin rồng ($2.000$), Trang trí đảo ($300 - 1.500$).
* **Giftcode & Bảo mật:** Long Ngọc phát qua **Giftcode Admin** (tuân thủ Nghị định 147/2024). Lưu `giftcodes`, `giftcode_redemptions` (`UNIQUE(user_id, code)`), Long Ngọc, Mảnh Sự Kiện và **bản sao lưu JSON của file Save** trên **Supabase** qua RPC transaction.

---

## 8. Chơi Cùng Bạn Bè (Async Social)

* **Tháp Khởi Nguyên:** Đổi luật hàng tuần. 2 bảng xếp hạng: **Tự Do** (áp dụng Meta mùa) và **Chân Long** *(không dùng Dị Long)*.
* **Thách Đấu Bóng:** Đấu 5v5 với đội hình bạn bè do AI điều khiển (AI cảnh báo chuỗi trước $3\text{s}$; **Sudden Death** từ giây $90$ để gọn trong $60-120\text{s}$).
* **Thăm Đảo:** Xem đảo, rồng, skin của bạn bè và để lại $1$ Linh Quả mỗi ngày.
* **Boss Tuần:** Cả nhóm bạn góp sát thương vào 1 thanh máu chung; hạ được thì ai cũng có quà.

---

## 9. Art, Animation & Kỹ Thuật

* **Art Bible (Crisp 2.5D Stylized Game Art):** Tách 3 lớp Figure–Ground (Background không viền dịu; Midground dịu hơn rồng $\sim 25\%$, vật thể bấm được có viền rõ; Foreground viền tối đậm + **Cel-Shading 2–3 mảng màu cứng**). PNG `1024x1024` sạch nền, góc 3/4 quay trái, **cấm vẽ chết VFX vào PNG**.
* **Bài Test Animation (Cổng kiểm duyệt trước khi vẽ hàng loạt):** Làm **Hỏa Long** (`ground`, 4 chân) đủ 6 động tác (`idle`, `walk`, `run`, `attack`, `hit`, `ko`) bằng *Single-Sprite + Mesh/Procedural*. Nếu chân trượt nhìn thấy được ở kích thước thật, chuyển sang **Cutout Rig (Spine / DragonBones)** cho nhóm `ground` ngay lập tức.
* **Kỹ thuật:** React + TypeScript + Vite + PixiJS v8 + Zustand + Vercel + Supabase. Combat thuần logic (headless, fixed timestep, seeded RNG); data-driven hoàn toàn trong `src/data/`; file save có `schemaVersion` + `migrate`; giữ ổn định **60 FPS** trên laptop GPU tích hợp.

---

## 10. Lộ Trình Phát Triển (Ưu Tiên Bộ Asset Đẹp Trước — Asset-First)

| Giai đoạn | Nội dung cốt lõi | Điều kiện nghiệm thu (Pass Gate) |
| :--- | :--- | :--- |
| **1. Golden Reference & Test Anim** | Vẽ 3 mẫu chuẩn Game 2.5D: **Đảo Mây Khởi Nguyên**, **Hỏa Long Adult**, **Bạch Đế**. Chạy **Bài test Animation 6 động tác** cho Hỏa Long trên PixiJS | Nhìn ra đúng chất game 2.5D sắc nét; Hỏa Long không trượt chân |
| **2. Sản Xuất Bộ Asset MVP** | Hoàn thiện đủ 20 sprite rồng (10 loài Baby + Adult), 5 Trụ Nguyên Tố, 3 quái thường, 3 Boss, 1 Đấu Trường thường, 1 Trời Ngân Hà, 5 Icon Khắc Ấn | Toàn bộ bộ asset đồng nhất 100% nét viền, màu sắc và tỷ lệ |
| **3. Lõi Combat & Phụ Bản** | Dựng Combat Glyph Link (mắt cuối quyết định hiệu ứng + Tàn Hồn), 3 Boss cốt truyện, 4 Phụ Bản Tài Nguyên (24 tầng + Càn Quét + Chìa Bí Cảnh) | Trận đấu phản hồi $<0,1\text{s}$, chơi thử tự muốn bấm đánh tiếp |
| **4. Đảo Mây & Hành Trình** | Nuôi, cho ăn, tiến hóa, lai Khắc Ấn, Long Quật, mở 3 phân khu đảo, Thiên Vẫn Ký, Ngân Hà, Lv Long Chủ, Quà 7 ngày, Điểm danh, Daily, Tuần Tra, Giải Đố | Chơi mượt từ phút 0 đến Long Đế thứ 5; nhịp 1 ngày 15–25 phút cuốn hút |
| **5. Online Nhẹ & Mở Rộng** | Supabase (Save backup, Giftcode, Long Ngọc), Boss Đợt 3 khung giờ, Sự kiện tổng 14 ngày (Shop Xu + Dị Long + Meta mùa), Tháp, Thách đấu bóng; sau đó mở rộng 18 Dị Long/Cổ Long, Đảo Thánh Điện, Đảo Bốn Mùa & 8 lễ hội VN | Chạy trọn 1 kỳ sự kiện 14 ngày cùng nhóm bạn |
