# LONG GIỚI (DRAGON REALM) — MASTER PRODUCTION GDD v5.1

**Phiên bản:** v5.1 (Bản Chốt Sản Xuất — Production Freeze)  
**Ngày cập nhật:** 17/12/2026  
**Thể loại:** Game Web 2.5D Nuôi Rồng Sinh Thái, Lai Tạo Khắc Ấn & Chiến Thuật Vẽ Trận Pháp (Chơi cùng bạn bè)  
**Nền tảng:** Web App (Vercel + Supabase) & tùy chọn đóng gói PC Standalone (`.exe` qua Tauri)

---

## 1. Tầm Nhìn & Trụ Cột Thiết Kế

> **Năm con rồng. Một nét vẽ. Cả bầu trời đổi màu.**  
> *Long Giới* là tựa game web nuôi rồng, nơi bạn vẽ chuỗi Ngũ Hành giữa trận để tung Hợp Kích, rồi mang đội rồng của mình đi khoe và đua hạng với bạn bè.

### 1.1. Cốt truyện
Trước khi có trời và đất, chỉ có **Thái Cổ Tổ Thần**. Đêm *Thiên Vẫn*, người vỡ thành năm mảnh, và năm mảnh ấy hóa thành **Ngũ Đại Long Đế** ngủ quên dưới biển mây.  
Bạn tỉnh dậy trên một hòn đảo nhỏ với hai quả trứng và một giọng nói trong đầu: *"Tìm đủ năm người chúng ta, trước khi thứ đã giết ta tìm thấy ngươi."*

### 1.2. Vì sao người chơi ở lại?
| Khoảng thời gian | Cảm giác phải có | Thứ tạo ra nó |
| :--- | :--- | :--- |
| **3 giây** | Sướng tay | Kéo một nét, ba con rồng cùng tung chiêu |
| **3 phút** | Mình chơi khôn | Đọc ý đồ Boss, chọn đúng hệ kết chuỗi |
| **30 phút** | Thêm một con nữa | Trứng sắp nở, Khắc Ấn mới để thử, khu đảo sắp mở |
| **1 tuần** | Phải hơn thằng bạn | Bảng xếp hạng Tháp Khởi Nguyên & Thách đấu bóng |
| **Cả game** | Ta là Long Chủ | Đủ 5 Long Đế, bầu trời chiến trường chuyển Ngân Hà |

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
| **Mở trận** | $0 - 12\text{ giây}$ | Rồng tự đánh, người chơi nhặt **Linh Cầu** (+15% nộ) và dùng **Tiểu kỹ năng** |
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
Tốn $50$ nộ, tác động nhỏ — buộc người chơi chọn: cứu tình huống ngay hay giữ nộ cho chuỗi?
* **Kim:** Đánh $150\%$ ATK, giảm $20\%$ giáp mục tiêu trong $4\text{s}$.
* **Mộc:** Hồi $15\%$ máu cho rồng yếu nhất.
* **Thủy:** Ngắt **chiêu thường** *(không ngắt được chiêu tối thượng của Boss)*.
* **Hỏa:** Đánh $80\%$ ATK lên tối đa $3$ địch.
* **Thổ:** Đỡ thay toàn bộ sát thương cho một đồng đội trong $2,5\text{s}$.

> **Quy tắc UI bắt buộc:** Thanh gồng chiêu thường của địch hiển thị **màu vàng**; thanh gồng chiêu tối thượng của Boss hiển thị **màu đỏ rực** để người chơi phân biệt ngay khi nào dùng Tiểu kỹ năng Thủy và khi nào bắt buộc dùng Chuỗi kết Thủy.

### 2.5. Cơ chế Tàn Hồn (Edge-Case đã chốt)
Khi một rồng gục, nó để lại **Tàn Hồn** trên sân trong $15\text{ giây}$:
* **Không cần đầy nộ trước khi chết**, có thể dùng ngay làm **1 mắt xích cầu nối** để không bị gãy vòng Tương Sinh (không góp sát thương vào chuỗi).
* **Dùng xong 1 lần là tan biến ngay lập tức** (tránh lợi dụng 1 Tàn Hồn nối nhiều chuỗi liên tiếp).

### 2.6. Ý đồ địch & 3 Boss MVP
| Ý đồ địch | Báo trước | Cách trả lời tốt nhất |
| :--- | :--- | :--- |
| Đánh đơn | $2\text{s}$ | Tiểu kỹ năng Thổ |
| Đánh lan | $3\text{s}$ | Chuỗi kết Thổ |
| Lên giáp | $3\text{s}$ | Chuỗi kết Kim |
| Triệu hồi quái | $3\text{s}$ | Chuỗi kết Hỏa |
| Gồng tối thượng | $5\text{s}$ | Chuỗi kết Thủy |

* **Boss 1 — Thạch Giáp:** Pha 1 ($100-50\%$ máu) lên giáp mỗi $20\text{s}$; Pha 2 ($<50\%$) lên giáp mỗi $14\text{s}$ kèm đánh lan $\rightarrow$ *Dạy người chơi chọn hệ kết chuỗi.*
* **Boss 2 — Lôi Ưng:** Pha 1 gồng tối thượng mỗi $30\text{s}$; Pha 2 gọi 3 chim non ngay trước khi gồng $\rightarrow$ *Dạy quản lý nộ (chọn dọn quái bằng Hỏa hay giữ Thủy).*
* **Boss 3 — Kính Yêu:** Pha 1 phản $40\%$ sát thương của chuỗi $\ge 4$ mắt; Pha 2 luân phiên phản chuỗi dài / phản chuỗi ngắn (báo bằng màu gương) $\rightarrow$ *Dạy đổi nhịp liên tục.*

### 2.7. Điều kiện thắng, thua & xếp sao
* **Thắng:** Hạ hết địch. **Thua:** Cả 5 rồng gục hoặc quá $180\text{ giây}$.
* **Xếp sao:** $1\star$ hoàn thành, $+1\star$ không rồng nào gục, $+1\star$ xong dưới $120\text{ giây}$.

---

## 3. Phẩm Cấp Huyết Mạch, Đội Hình & Lai Tạo Khắc Ấn

**Loại bỏ hoàn toàn cách đánh số Bậc 1 – Bậc 6.** Toàn bộ rồng trong Long Giới được phân loại gọn gàng thành **3 Phẩm Cấp Huyết Mạch**, khớp trực tiếp với 3 mức ngân sách sức mạnh:

| Phẩm Cấp | Ngân Sách Chỉ Số | Bản Chất & Đặc Quyền | Giới Hạn | Khung Thẻ UI |
| :--- | :--- | :--- | :--- | :--- |
| **Nguyên Long** | $100\%$ | Nền tảng Ngũ Hành, nạp nộ nhanh, **duy nhất mang được Khắc Ấn** (lai ra 20 biến thể) | Không giới hạn | Khung đá cổ / đồng mộc + ô gắn Ấn |
| **Dị Long** | $125\%$ | Rồng Sự Kiện & 18 loài mở rộng Giai đoạn 5; không mang Khắc Ấn nhưng có **1 Nội tại độc quyền** | Tối đa $2$ con/đội | Khung bạc ánh ngọc + icon Nội tại |
| **Long Đế** | $140\%$ | **Ngũ Đại Long Đế (Độc Bản 1/1)**; có **Thần Vực** (+$15\%$ tốc độ nạp nộ cho hệ nó sinh ra) | Sở hữu $1$/loài, không lai | Khung vàng kim hoa văn mây phát sáng |

### 3.1. Danh sách 10 loài khóa cứng cho MVP
Đội hình gồm **5 rồng bất kỳ** (không khóa số ô `ground` hay `air`). Dạng di chuyển là ưu/nhược điểm chiến thuật:
* **Ground:** $+30\%$ máu gốc và chắn đòn cận chiến cho đồng đội.
* **Air:** Né hoàn toàn đòn cận chiến nhưng chịu $+25\%$ sát thương từ chiêu diện rộng.

| Hệ | Nguyên Long (MVP) | Long Đế (MVP — Độc Bản 1/1) | Vai trò | Di chuyển (Nguyên / Đế) |
| :--- | :--- | :--- | :--- | :--- |
| **Kim** | Kim Long | Bạch Đế Kim Hoàng Long | Phá giáp | `ground` / `ground` |
| **Mộc** | Mộc Long | Thanh Đế Mộc Linh Long | Hồi phục | `ground` / `air` |
| **Thủy** | Thủy Long | Hắc Đế Huyền Thủy Long | Khống chế | `air` / `air` |
| **Hỏa** | Hỏa Long | Xích Đế Viêm Hoàng Long | Diện rộng | `ground` / `air` |
| **Thổ** | Thổ Long | Hoàng Đế Côn Luân Long | Đỡ đòn | `ground` / `ground` |

### 3.2. Lai Tạo Khắc Ấn (Không Gacha)
* Chọn 2 **Nguyên Long Adult** khác hệ: 1 con làm **Mẫu** (quyết định loài và hệ con non), 1 con làm **Ấn** (truyền 1 Khắc Ấn). Bố mẹ không mất.
* Tiêu hao Tinh Hoa, ấp $2\text{ phút}$ (lần đầu $10\text{ giây}$). Kết quả chắc chắn $100\%$.
* **Khắc Ấn kích hoạt khi con rồng đó là mắt xích cuối của chuỗi:**
  * *Ấn Kim:* Đòn kết bỏ qua $30\%$ giáp.
  * *Ấn Mộc:* Hồi $10\%$ máu cho đồng đội yếu nhất.
  * *Ấn Thủy:* Làm chậm mục tiêu $3\text{s}$.
  * *Ấn Hỏa:* Thiêu đốt $4\text{s}$.
  * *Ấn Thổ:* Tạo khiên $15\%$ máu cho tuyến trước.
* Tạo ra $5 \times 4 = 20$ biến thể chiến thuật mà chỉ cần 5 icon + particle, không cần vẽ thêm sprite rồng.

---

## 4. Đảo Mây, Mở Rộng Lãnh Thổ & Hành Trình

### 4.1. Cơ chế Đảo Mây & Không Gian Chill
* **Bầu trời mặc định:** Luôn giữ bầu trời mây sáng tự nhiên (Ngày Nắng / Đêm Trăng / Mưa Bão). **Cấm tuyệt đối nền Ngân Hà và thời tiết vũ trụ trên Đảo Mây.**
* **Long Quật (Kho Rồng):** Chứa không giới hạn rồng sưu tầm. Người chơi chủ động chọn rồng ưng ý thả ra đảo cho thoáng mắt; rồng cất trong kho vẫn mang đi đánh trận bình thường.
* **Tiện ích ngắm cảnh:** Nút **Ẩn HUD** (chụp ảnh/ngắm rồng), tự chọn ánh sáng (Sáng / Hoàng hôn / Đêm trăng), click vuốt ve rồng thả tim.
* **Quy tắc vận hành trên đảo:**
  * *Tinh Hoa:* Mỗi rồng Adult tạo $20\text{ Tinh Hoa/giờ} + 2$ mỗi $5$ cấp. Baby không sản sinh.
  * *Độ No:* Giảm từ $100 \rightarrow 0$ trong $8\text{ giờ}$. Về $0$ chỉ ngừng sản sinh Tinh Hoa, không chết và không giảm chỉ số.
  * *Cho ăn:* $1$ Linh Quả hồi $25$ Độ No. Cho ăn từ dưới $50$ lên đầy kích hoạt **Hưng Phấn** ($+20\%$ Tinh Hoa trong $5\text{ phút}$).
  * *Tiến hóa:* Baby lên Adult khi ăn đủ $12$ Linh Quả (con đầu tiên trong hướng dẫn chỉ cần $3$).
  * *Lên cấp:* Giá từ cấp $n$ lên $n+1$ là $50 \times n$ Tinh Hoa. Cấp tối đa MVP là $30$, khóa trần theo chặng hành trình ($8, 16, 25, 30$).
  * *5 Trụ Nguyên Tố:* Mỗi trụ $5$ bậc, mỗi bậc cho rồng cùng hệ $+2\%$ máu. Trụ Mộc tự trồng thêm Linh Quả.

### 4.2. Mở Rộng Lãnh Thổ (Cày Tài Nguyên + Vượt Thử Thách)
* **MVP — Đảo Mây Khởi Nguyên (3 phân khu xua tan mây mù dần):**
  1. **Khu Trung Tâm** *(mở sẵn)*: Thả tối đa $6$ rồng, có Đài Lai Tạo.
  2. **Khu Trụ Nguyên Tố** *(Lv Long Chủ 5 + hạ Boss Thạch Giáp + 500 Tinh Hoa)*: Mở khu đặt 5 Trụ Nguyên Tố, nâng sức chứa lên $10$ rồng, mở $4$ ô trang trí.
  3. **Mỏm Đá Long Mạch** *(Lv Long Chủ 12 + hạ Boss Lôi Ưng + 1.500 Tinh Hoa)*: Nâng sức chứa lên $14$ rồng, mở thêm $6$ ô trang trí và góc ngắm cảnh.
* **Giai đoạn mở rộng (Quần Đảo Mây — dùng chung trường `islandId`):**
  * **Đảo Thánh Điện (Long Đỉnh)** *(Có Long Đế đầu tiên + Lv 18 + 3.000 Tinh Hoa)*: Đảo đá cổ trang nghiêm chuyên trưng 5 Long Đế & Dị Long (sức chứa riêng $10$ rồng).
  * **Đảo Bốn Mùa** *(Vượt tầng 15 Tháp + Lv 25 + 5.000 Tinh Hoa)*: Đổi được chủ đề cảnh quan (Rừng Hoa, Đêm Đom Đóm, Tuyết Rơi).

### 4.3. Hành trình 6–8 giờ & Cao trào Ngân Hà
| Mốc | Mở khóa | Người chơi học được |
| :--- | :--- | :--- |
| **Phút 0–3** | Chuỗi 2: Thủy $\rightarrow$ Mộc | Vẽ để ra chiêu |
| **Phút 10** | *Thiên Vẫn Ký:* 1 trận mượn đủ 5 Long Đế, thấy Ngân Hà | Mục tiêu cảm xúc của cả game |
| **Giờ 1** | Lai Khắc Ấn, mở Khu Trụ, Boss Thạch Giáp | Chọn hệ kết chuỗi |
| **Giờ 2–3** | Long Đế thứ 1, mở Mỏm Đá, Boss Lôi Ưng | Giữ chuỗi chờ thời điểm |
| **Giờ 4–5** | Long Đế 2–4, Boss Kính Yêu | Dài không phải lúc nào cũng tốt |
| **Giờ 6–8** | Long Đế thứ 5, trận cuối | Sở hữu thật khoảnh khắc đã nếm ở phút 10 |

* **Luật Ngân Hà:** Đủ $5$ Long Đế trong đội cho phép dùng **Sáng Thế Thiên Địa** $1$ lần/trận ngay sau khi hoàn thành một chuỗi $5$. Bầu trời đấu trường chuyển sang **Ngân Hà** (`astral_sky_bg.png`) tại đúng khoảnh khắc đó (không đổi từ đầu trận).

---

## 5. Kinh Tế, Lv Long Chủ & Hệ Thống Giữ Chân Dài Hạn

### 5.1. Phân Tầng 5 Tài Nguyên + XP Long Chủ
| Tài Nguyên | Phân Loại | Mức Độ Cày | Độ Hiếm | Nạp Được? | Nguồn Nhận Chính | Nơi Tiêu Chính | Lưu Trữ |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Tinh Hoa** | Core Grind | **Rất cao** | Phổ thông | Không | Đảo (30%), thắng trận (70%), Daily, Điểm danh | Lên cấp rồng, lai Khắc Ấn, nâng 5 Trụ, mở đảo | Local + Backup Supabase |
| **Linh Quả** | Nuôi dưỡng | **TB – Cao** | Phổ thông | Không | Trụ Mộc, thắng trận, Daily, Điểm danh, bạn tặng | Cho ăn, Hưng Phấn, tiến hóa Baby $\rightarrow$ Adult | Local + Backup Supabase |
| **Mảnh Sự Kiện** | Tích lũy | **Trung bình** | **Hiếm** | **Có (giới hạn)** | Nhiệm vụ/Boss sự kiện, Tháp, Rương Daily 100đ, Điểm danh ngày 7 | Đổi **Dị Long** (100 mảnh = chắc chắn nhận, không hết hạn) | **Supabase** |
| **Long Ngọc** | **Tài nguyên NẠP** | **Rất thấp** | **Rất hiếm** | **Có (Giftcode)** | Giftcode Admin, mốc Lv chẵn, Điểm danh, Daily, Top Tháp | Mua Mảnh Sự Kiện (tối đa 65/sự kiện), Skin, Trang trí đảo | **Supabase** |
| **Mảnh Cổ Ngữ** | Khóa tiến độ | **Không farm lặp** | **Cực hiếm (Hữu hạn)** | **Tuyệt đối KHÔNG** | Hạ Boss & thử thách cốt truyện lần đầu | Đánh thức **5 Long Đế** | Local + Backup Supabase |
| **XP Long Chủ** | Cấp tài khoản | Đều đặn | — | Không | Daily, vượt ải lần đầu, tiến hóa, lai tạo, nâng Trụ | Tự động tăng **Lv Long Chủ** | Local + Backup Supabase |

### 5.2. Hệ Thống Cấp Độ Người Chơi (Lv Long Chủ: 1–30)
* **Quà lên cấp:** Mỗi cấp thưởng Tinh Hoa + Linh Quả. Các mốc chẵn (**Lv 5, 10, 15, 20, 25, 30**) thưởng thêm $100 - 200$ Long Ngọc + Khung Avatar / Danh hiệu.
* **Mở khóa tính năng:** Lv 3 (Đài Lai Tạo), Lv 6 (Thăm Đảo & Thách Đấu Bóng), Lv 10 (Tháp Khởi Nguyên & Boss Tuần), Lv 15 (Đền Sự Kiện).
* **Tiện ích QoL cho dân chill:**
  * Trần tích lũy Tinh Hoa trên đảo: $4\text{h}$ (Lv 1) $\rightarrow$ $6\text{h}$ (Lv 12) $\rightarrow$ $8\text{h}$ (Lv 22).
  * Trần kho Linh Quả: $99$ (Lv 1) $\rightarrow$ $150$ (Lv 10) $\rightarrow$ $200$ (Lv 20).

### 5.3. Quà Tân Thủ 7 Ngày (Nhận 1 Lần Duy Nhất)
* **Ngày 1:** 300 Tinh Hoa + 15 Linh Quả.
* **Ngày 2:** 1 **Hỏa Long** (Nguyên Long).
* **Ngày 3:** 150 Long Ngọc + 1 Đồ trang trí đảo tân thủ.
* **Ngày 4:** 500 Tinh Hoa + 25 Linh Quả.
* **Ngày 5:** 1 **Kim Long** (Nguyên Long).
* **Ngày 6:** 15 Mảnh Sự Kiện *(dẫn vào Đền Sự Kiện xem tiến độ 15/100)*.
* **Ngày 7:** **Skin Tân Thủ độc quyền** (cho 1 Nguyên Long) + 300 Long Ngọc.

### 5.4. Điểm Danh Hằng Ngày (Chu Kỳ 7 Ngày Lặp Lại)
| Ngày | Phần Thưởng | Ngày | Phần Thưởng |
| :--- | :--- | :--- | :--- |
| **Ngày 1** | 150 Tinh Hoa | **Ngày 5** | 40 Long Ngọc |
| **Ngày 2** | 8 Linh Quả | **Ngày 6** | 400 Tinh Hoa + 10 Linh Quả |
| **Ngày 3** | 250 Tinh Hoa | **Ngày 7** | **5 Mảnh Sự Kiện** + 60 Long Ngọc |
| **Ngày 4** | 12 Linh Quả | | |

### 5.5. Nhiệm Vụ Hằng Ngày (Daily Quests — 5–10 Phút/Ngày)
5 nhiệm vụ nhẹ, mỗi nhiệm vụ $+20$ Điểm Năng Động (tổng $100$ điểm):
1. Thu hoạch Tinh Hoa trên Đảo Mây 1 lần.
2. Cho rồng ăn 3 Linh Quả.
3. Hoàn thành 2 trận bất kỳ.
4. Tung thành công 3 chuỗi Glyph Link.
5. Thăm đảo 1 người bạn và để lại 1 Linh Quả *(hoặc nâng cấp rồng/Trụ 1 lần)*.

* **Rương 40đ:** 150 Tinh Hoa + 5 Linh Quả + 100 XP Long Chủ.
* **Rương 70đ:** 250 Tinh Hoa + 10 Linh Quả + 150 XP Long Chủ.
* **Rương 100đ:** 30 Long Ngọc + 200 XP Long Chủ *(+2 Mảnh Sự Kiện trong kỳ sự kiện)*.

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

### 6.2. Công thức chiến đấu
* **Đòn thường:** $\text{ATK} \times 0,5$
* **Đòn chuỗi:** $\text{ATK}_{\text{tb chuỗi}} \times \text{Hệ số độ dài} \times \text{Tỷ lệ hệ kết}$
* **Khắc hệ:** $\times 1,25$ | **Bị khắc:** $\times 0,8$
* **Sát thương nhận vào:** $\text{Sát thương} \times \frac{100}{100 + \text{Giáp}}$
* **Tăng trưởng cấp:** $+4\%$ Máu và ATK mỗi cấp (tối đa cấp $30$).
* **Hệ số độ dài chuỗi:** $2\text{ mắt} = 6,0$ | $3\text{ mắt} = 9,9$ | $4\text{ mắt} = 14,0$ | $5\text{ mắt} = 18,5$.
* **Sáng Thế Thiên Địa (Edge-Case đã chốt):** Hệ số $30$ lên mọi địch, bỏ qua giáp và khắc hệ, dùng $1$ lần/trận. **Chặn trần sát thương tối đa bằng $40\%$ Max HP của Boss** để không kết liễu Boss từ trên $40\%$ máu.

### 6.3. Đường cong độ khó & Quy tắc chỉnh Playtest
* **Thời lượng & Tỷ lệ thắng lần đầu mục tiêu:** Ải thường ($60-90\text{s}$, $85-90\%$), Thạch Giáp ($100-120\text{s}$, $60\%$, Lv 8), Lôi Ưng ($120-140\text{s}$, $45\%$, Lv 16), Kính Yêu ($130-160\text{s}$, $35\%$, Lv 25), Tháp tầng cao ($150-180\text{s}$, $<20\%$, Lv 30).
* **Kỷ luật chỉnh cân bằng:** Mỗi lần chỉ đổi $1$ biến, không quá $15\%$.

---

## 7. Dị Long Sự Kiện, Nạp & Giftcode (Supabase)

### 7.1. Triết lý vận hành
* **Nạp để sở hữu sớm hơn, không phải để mạnh hơn.** Không VIP, không buff chỉ số, không gacha.
* Mỗi sự kiện dài $14\text{ ngày}$, có $1$ **Dị Long** chủ đề đổi bằng $100$ Mảnh Sự Kiện:
  * *Cày chay đều:* ~35 mảnh/sự kiện $\rightarrow$ có sau 3 sự kiện.
  * *Nạp ít:* 35 cày + 15 mua $\rightarrow$ có sau 2 sự kiện.
  * *Nạp đủ:* 35 cày + 65 mua (trần mua tối đa/sự kiện) $\rightarrow$ có ngay sự kiện đầu.
* Mảnh Sự Kiện không hết hạn, dùng chung mọi sự kiện; Dị Long cũ ở lại Đền Sự Kiện vĩnh viễn.

### 7.2. Cơ chế "Nhử" Dị Long (KHÔNG cho chơi thử)
Thay vì cho cầm đánh thử làm mất sự tò mò, dùng 4 lớp kích thích khao khát sở hữu:
1. **Công khai Chỉ số & Nội tại:** Hiển thị đầy đủ chỉ số, hệ, dạng di chuyển, mô tả Nội tại độc quyền và 1 dòng gợi ý đội hình.
2. **Lộ diện dần (Silhouette Reveal):** `0/100` mảnh hiện bóng đen + viền phát sáng + truyền thuyết; `35/100` lộ mắt và màu sắc; `70/100` lộ toàn thân.
3. **Chạm trán ở phe địch:** Xuất hiện làm **Boss Sự Kiện** để người chơi thấy trực tiếp sức mạnh của nó.
4. **Social Proof:** Nhìn thấy trên đảo bạn bè khi *Thăm đảo* hoặc đối đầu trong *Thách đấu bóng*.

### 7.3. Bảng giá Long Ngọc & Giftcode (Supabase)
* **Giá Long Ngọc:** 15 Mảnh Sự Kiện ($300$), 65 Mảnh Sự Kiện ($1.200$), Skin rồng ($2.000$), Trang trí đảo ($300 - 1.500$).
* **Vận hành Giftcode & Bảo mật:**
  * Long Ngọc phát qua **Giftcode Admin** (không gắn cổng thanh toán để tuân thủ pháp lý Nghị định 147/2024).
  * 2 loại mã: **Global Code** (1 lần/tài khoản) và **Single-Use Code** (1 lần duy nhất cho 1 người).
  * Lưu `giftcodes`, `giftcode_redemptions` (ràng buộc `UNIQUE(user_id, code)`), Long Ngọc, Mảnh Sự Kiện và **bản sao lưu JSON của file Save** trên **Supabase** qua RPC transaction để vừa chống sửa F12 vừa chống mất rồng khi xóa cache trình duyệt.

---

## 8. Chơi Cùng Bạn Bè (Async Social)

* **Tháp Khởi Nguyên:** Đổi luật hàng tuần (chỉ Nguyên Long, cấm hệ Hỏa, chuỗi tối đa 3...). 2 bảng xếp hạng: **Tự Do** và **Chân Long** *(không dùng Dị Long)*.
* **Thách Đấu Bóng (Edge-Case đã chốt):** Đấu 5v5 với đội hình bạn bè do AI điều khiển. AI biết tự tung chuỗi Glyph Link nhưng **bắt buộc có cảnh báo trước $3\text{ giây}$** để người chơi kịp bật khiên Thổ / đóng băng Thủy. Áp dụng **Sudden Death** (tăng sát thương, giảm hồi máu) từ giây thứ $90$ để trận đấu kết thúc gọn trong $60 - 120\text{ giây}$.
* **Thăm Đảo:** Xem đảo, rồng, skin của bạn bè và để lại 1 Linh Quả mỗi ngày.
* **Boss Tuần:** Cả nhóm bạn góp sát thương vào 1 thanh máu chung; hạ được thì mọi thành viên đều có quà.

---

## 9. Art, Animation & Kỹ Thuật

### 9.1. Art Bible (Crisp 2.5D Stylized Game Art)
* **Tách 3 lớp Figure–Ground:** Background (trời/mây) không viền, dịu; Midground (đảo/cỏ) dịu hơn rồng ~25%, riêng vật thể bấm được có viền rõ; Foreground (rồng/UI) viền tối đậm đồng nhất + **Cel-Shading 2–3 mảng màu cứng**.
* **PNG sạch tuyệt đối:** Khổ `1024x1024`, góc 3/4 quay trái, **cấm vẽ chết hào quang/khói mờ vào PNG** (VFX do PixiJS render riêng).

### 9.2. Bài Test Animation (Cổng Kiểm Duyệt Bắt Buộc)
Làm **Hỏa Long** (`ground`, 4 chân) đủ 6 động tác (`idle`, `walk`, `run`, `attack`, `hit`, `ko`) bằng *Single-Sprite + Mesh/Procedural*. Nếu chân trượt nhìn thấy được ở kích thước thật trong PixiJS, chuyển ngay sang **Cutout Rig (Spine / DragonBones)** cho nhóm `ground` trước khi sản xuất hàng loạt.

### 9.3. Danh Mục Asset MVP & Kiến Trúc Kỹ Thuật
* **Asset MVP:** 20 sprite rồng (10 loài × Baby/Adult), 3 quái thường (đổi màu theo hệ), 3 Boss, 5 Trụ Nguyên Tố, 1 Đảo Mây (3 phân khu), 1 Đấu Trường thường, 1 trời Ngân Hà, 5 Icon Khắc Ấn.
* **Kỹ thuật:** React + TypeScript + Vite + PixiJS v8 + Zustand + Vercel + Supabase.
  * Combat thuần logic (headless, fixed timestep, seeded RNG) chạy unit test & giả lập 10.000 trận cân bằng.
  * Data-driven hoàn toàn trong `src/data/`.
  * File save có `schemaVersion` + hàm `migrate` ngay từ ngày đầu.
  * Ngân sách hiệu năng: **60 FPS** ổn định trên laptop GPU tích hợp.

---

## 10. Lộ Trình Phát Triển 5 Giai Đoạn

| Giai đoạn | Nội dung cốt lõi | Điều kiện nghiệm thu (Pass Gate) |
| :--- | :--- | :--- |
| **1. Lõi Combat** | Glyph Link (mắt cuối quyết định hiệu ứng + Tàn Hồn), 3 quái, Boss Thạch Giáp bằng hình khối tạm (Greybox) | Người chơi thử tự muốn bấm đánh thêm trận nữa |
| **2. Đảo & Rồng** | Nuôi, cho ăn, tiến hóa, lai Khắc Ấn, Long Quật, mở phân khu đảo, **Bài test Animation Hỏa Long** | Vòng Đảo $\rightarrow$ Trận $\rightarrow$ Đảo chạy trọn, animation không trượt chân |
| **3. Hành Trình** | Đủ 10 loài MVP, 3 Boss, Thiên Vẫn Ký, Ngân Hà, Lv Long Chủ, Quà 7 ngày, Điểm danh, Daily | Chơi mượt từ phút 0 đến khi sở hữu Long Đế thứ 5 |
| **4. Online Nhẹ** | Supabase (Save backup, Giftcode, Long Ngọc), Sự kiện 14 ngày (Dị Long silhouette), Tháp, Thách đấu bóng | Chạy trọn 1 kỳ sự kiện 14 ngày cùng nhóm bạn |
| **5. Mở Rộng** | 18 loài Dị Long/Cổ Long mới, Đảo Thánh Điện, Đảo Bốn Mùa, Boss mới, âm thanh hoàn thiện | Triển khai theo phản hồi thực tế sau Giai đoạn 4 |
