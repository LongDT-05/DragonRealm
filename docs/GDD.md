# TÀI LIỆU THIẾT KẾ GAME (GAME DESIGN DOCUMENT - GDD)
**Tên Dự Án:** Long Giới (*Dragon Realm*)  
**Phiên bản:** 2.0 (Updated Art Bible, Cozy Island Loop, Free-Summon Arena, PvE Farming & PvP Ranked)  
**Thể loại:** Giả lập Sinh thái Đảo Mây 2.5D ("Chill" Cozy Sim), Lai tạo Khắc Ấn & Chiến thuật Đấu trường Tự do 360°  
**Nền tảng mục tiêu:** Web App độc lập & PC Standalone (Windows `.exe` qua Tauri)  

---

## 1. TỔNG QUAN DỰ ÁN & TẦM NHÌN ĐỘC LẬP (PROJECT OVERVIEW)

### 1.1. Tầm Nhìn & Giá Trị Cốt Lõi (USP)
**Long Giới — Dragon Realm** là một IP độc lập, thoát ly khỏi lối chơi thụ động và mô-típ xây chuồng thu vàng truyền thống của các dòng game nuôi rồng cũ. Game giữ lại những yếu tố gần gũi (Đảo Mây, Ngũ Hành, Lai Tạo) nhưng tái cấu trúc toàn bộ cơ chế theo hướng **sinh thái thư giãn mở (Cozy Sanctuary)** và **chiến thuật vẽ trận pháp thời gian thực**:
1. **Không chuồng trại đóng khung (Cozy Island Sanctuary):** Đảo Mây có khoảng cỏ mở rộng chiếm ~75% diện tích để đàn rồng tự do bay lượn, sinh hoạt 6 trạng thái tự nhiên và tương tác trực tiếp với địa hình. Hỗ trợ **Follow Cam** (bấm vào rồng để camera phóng to và bay theo) cùng tương tác chạm/thả thức ăn.
2. **Định Hình Mỹ Thuật 2D Game-Ready (2 Hình Thái Baby & Adult):** Tách bạch hoàn toàn hình thái (silhouette) của từng loài dựa trên 5 nền thần thoại khác biệt (không recolor). Mỗi loài có 2 hình thái hiển thị: **Baby (Sơ Sinh)** và **Adult (Trưởng Thành)**, sử dụng lưới biến dạng mềm (**2D Mesh Deformation / Sine-Wave Sway**) kết hợp **Premultiplied Alpha** đạt ổn định 60 FPS.
3. **Ngũ Đại Long Thần Độc Bản (Unique 1/1):** Cốt truyện xoay quanh 5 vị Long Thần Huyền Thoại đại diện cho 5 cực Ngũ Hành. Người chơi chỉ sở hữu tối đa **1 cá thể duy nhất** cho mỗi vị; khi xuất trận kích hoạt **Thần Vực (Divine Domain)** khuếch đại hệ Tương Sinh liền kề, và khi hội tụ đủ cả 5 vị trên đảo sẽ kích hoạt **Nghi Thức Sáng Thế**, mở ra *Thế Giới Rồng Vĩnh Hằng*.
4. **Đấu Trường Tự Do 360° & Nút Triệu Hồi Chung Miễn Phí:** Mở khóa sẵn 5 ô đội hình (cho phép mang cả 5 Long Thần vào cùng một trận). Loại bỏ hoàn toàn chi phí Linh Khí (Mana) và thời gian chờ thả từng con — chỉ dùng **1 nút "Triệu Hồi Đội Hình" duy nhất** để gọi toàn bộ 5 rồng ra sân cùng lúc (kết hợp đi bộ mặt đất và bay lượn không trung), dồn trọng tâm chiến thuật vào việc xếp vị trí tiền tuyến/không trung và tự tay vẽ vòng nối **Glyph Link**.

### 1.2. Kiến Trúc Công Nghệ (Tech Stack)
* **Core Framework:** React 18 + TypeScript + Vite (tách biệt hoàn toàn lớp dữ liệu/logic game với lớp hiển thị đồ họa và HUD).
* **Rendering Engine:** **PixiJS v8** (WebGL 2D/2.5D Engine) + Custom GLSL Shaders — tối ưu hóa đạt ổn định **60 FPS** trên cấu hình tầm trung (GPU GTX 1650 Max-Q).
* **State Management & Lưu trữ độc lập:** **Zustand** + **LocalStorage** (tự động lưu cục bộ theo phiên bản `SAVE_VERSION`, hỗ trợ **Xuất / Nhập file Save `.json`** hoàn toàn độc lập, không phụ thuộc server ngoài).
* **Audio Engine:** **Howler.js** (nhạc nền tương tác đa lớp và hiệu ứng âm thanh sinh thái/chiến đấu).

### 1.3. Định Hướng Mỹ Thuật & Hiển Thị Liền Khối (Art & Visual Direction)
* **Phong cách chủ đạo:** **Hand-Painted Storybook 2.5D** — nét vẽ tay mềm mại, ấm áp, bảng màu giàu chiều sâu kết hợp hiệu ứng phát quang sinh học (*Bioluminescence*).
* **Kỹ thuật 2D Liền Khối:** Sử dụng lưới `PIXI.MeshPlane` kết hợp phương trình sóng sin để làm cánh vỗ, thân uốn lượn và nhún thở tự nhiên mà không lộ vết cắt ghép. Áp dụng **Dynamic Y-Sorting** theo tọa độ chân đế, **Contact Shadow** (bóng tiếp xúc elip co giãn theo độ cao bay) và **Rim-Tint** (ánh viền môi trường thay đổi theo thời tiết Ngày / Đêm / Mưa Bão).
* **Typography & UI:** Font **Baloo 2** (tiêu đề, cấp bậc, chỉ số) và **Nunito** (cốt truyện, mô tả kỹ năng, thông báo), giao diện thiết kế theo phong cách *Sổ Tay Thần Thoại & Bàn Giả Kim*.

---

## 2. CỐT TRUYỆN & THẾ GIỚI QUAN (LORE & WORLDBUILDING)

### 2.1. Truyền Thuyết *Khúc Khải Hoàn Của Ngũ Hành*
Thuở sơ khai, vũ trụ chỉ là một khoảng hư vô mù sương. Năm dòng năng lượng nguyên thủy đã ngưng tụ thành **Ngũ Đại Chúa Tể Long Thần**, mỗi vị cai quản một cực của Ngũ Hành (**Kim – Mộc – Thủy – Hỏa – Thổ**). Khi cả năm vị cùng cất tiếng gầm và đan xen linh khí theo vòng **Tương Sinh**, luồng ánh sáng hợp nhất của họ đã kết tinh thành **Cõi Vĩnh Hằng (*Thế Giới Rồng — Astral Sanctum*)**, nâng đỡ muôn loài rồng sinh sôi.

### 2.2. Đại Biến Cố *Thiên Vẫn* & Sứ Mệnh Người Dẫn Mạch
Sau đại biến cố *Thiên Vẫn*, đại lục vỡ vụn thành các Quần Đảo Mây trôi nổi, còn Ngũ Đại Chúa Tể phân tán linh hồn vào **5 Tầng Phong Ấn Cổ Xưa** để giữ cân bằng cho thế giới không sụp đổ.

Người chơi vào vai một **Người Dẫn Mạch (Glyph-Weaver)** thừa hưởng *Đảo Mây Khởi Nguyên*. Nhiệm vụ của bạn là nuôi dưỡng, lai tạo bầy rồng Ngũ Hành, vượt qua các thử thách tại **Đền Phong Ấn** để đánh thức từng vị Chúa Tể. Khi cả 5 vị hội tụ đủ trên đảo, họ sẽ tái hiện **Nghi Thức Sáng Thế**, mở ra cánh cổng dẫn tới **Thế Giới Rồng Vĩnh Hằng**.

---

## 3. HỆ THỐNG NGUYÊN TỐ & 6 BẬC PHÂN CẤP RỒNG

### 3.1. Quy Luật Ngũ Hành (Tương Sinh & Tương Khắc)
Game vận hành dựa trên 5 nguyên tố cốt lõi: **Kim, Mộc, Thủy, Hỏa, Thổ**.

* **Vòng Tương Sinh (Dùng cho Cộng Hưởng Đảo & Vẽ Trận Pháp Hợp Kích):**
  $$\text{Thủy} \rightarrow \text{Mộc} \rightarrow \text{Hỏa} \rightarrow \text{Thổ} \rightarrow \text{Kim} \rightarrow \text{Thủy}$$
* **Vòng Tương Khắc (Tăng $+25\%$ sát thương trực tiếp & phá Giáp Nguyên Tố Boss):**
  $$\text{Kim} \rightarrow \text{Mộc} \rightarrow \text{Thổ} \rightarrow \text{Thủy} \rightarrow \text{Hỏa} \rightarrow \text{Kim}$$

### 3.2. Bảng Phân Cấp 6 Bậc Rồng (Tăng Tiến Tác Dụng & Tốc Độ Tích Nộ)
| Bậc | Tên Phân Cấp | Nguồn Nhận & Giới Hạn | Tác Dụng Trên Đảo Mây | Tác Dụng & Tốc Độ Tích Nộ Trong Đấu Trường |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Cơ Bản** *(Basic)* | Lai tạo được; sở hữu không giới hạn. | Sinh hoạt 6 trạng thái tự nhiên và tạo **Tinh Hoa Cơ Bản**. *Không biến đổi địa hình.* | Đánh thường đơn mục tiêu. **Tích nộ siêu nhanh (4–5s)**, đóng vai trò mắt xích dẫn mạch cho Trận Pháp. |
| **2** | **Tinh Anh** *(Elite)* | Lai tạo được; sở hữu không giới hạn. | Tạo Tinh Hoa nhanh hơn ($+30\%$) và tỏa hào quang nhẹ quanh nơi nghỉ. | Mở khóa **1 Kỹ Năng Chủ Động**. **Tích nộ nhanh (5–6s)**. |
| **3** | **Quý Hiếm** *(Rare)* | Lai tạo được; sở hữu không giới hạn. | Kích hoạt **Tia Nối Tương Sinh** khi đặt gần rồng tương sinh trên đảo, tăng tốc độ sản xuất Tinh Hoa. | Kỹ năng để lại **Vùng Nguyên Tố** trên mặt sân (băng làm chậm, lửa đốt nhẹ). **Tích nộ trung bình (7–8s)**. |
| **4** | **Cổ Đại** *(Ancient)* | **Không thể lai tạo** (nhận qua Đền Phong Ấn); sở hữu nhiều cá thể. | **Biến đổi địa hình xung quanh** (`elemental_decals.png`) khi ngủ và sinh ra nguyên liệu cổ ngữ. | Mở khóa **Nội Tại Cộng Hưởng**: hấp thụ Vùng Nguyên Tố của đồng đội khi đi/bay ngang qua để cường hóa đòn đánh. **Tích nộ 10–12s**. |
| **5** | **Sử Thi** *(Epic)* | **Không thể lai tạo** (nhận qua Đền Phong Ấn); sở hữu nhiều cá thể. | Tỏa trường nguyên tố rộng, biến đổi mạnh địa hình và tăng tỷ lệ đột biến khi lai tạo trên đảo. | Sở hữu **2 Kỹ Năng Diện Rộng + Buff Đồng Minh**; khuếch đại gấp đôi bán kính nổ khi nối Trận Pháp. **Tích nộ 13–15s**. |
| **6** | **Huyền Thoại** *(Long Thần)* | **Không thể lai tạo**; **ĐỘC BẢN (Unique 1/1)** — tối đa **1 con/loài** (tổng 5 vị). | Hội tụ đủ 5 Long Thần trên đảo kích hoạt **Nghi Thức Sáng Thế**: bầu trời hóa ngân hà, hiện trận pháp Ngũ Hành, 5 cột sáng và mở **Cổng Thế Giới Rồng**. | Kích hoạt **Thần Vực (Divine Domain)** khuếch đại hệ Tương Sinh liền kề. **Tích nộ chậm (16–18s)** để cân bằng sức mạnh; nối đủ 5 vị tung tuyệt kỹ **Sáng Thế Thiên Địa** (thuộc tính **Hỗn Mang** bỏ qua khắc chế). |

### 3.3. Danh Tính Chính Thức & Mỹ Thuật Ngũ Đại Long Thần (Bậc 6 - Độc Bản 1/1)
1. **Bạch Đế Kim Hoàng Long** *(Hệ Kim — Thần Trật Tự & Phán Xét)*
   * **Hình thái Trưởng thành (`metal_sovereign.png`):** Thánh Long phương Tây uy nghi, giáp bạch kim viền vàng ròng đính ngọc xanh lơ, đôi cánh kiếm phiến sắc bén, hào quang bánh răng thiên văn.
   * **Hình thái Baby (`metal_sovereign_baby.png`):** Rồng con trắng bạc mũm mĩm, chỉ đeo yếm cổ bạch kim nhỏ, mầm sừng ngắn và cánh bé xíu.
   * **Vai trò:** **Tiền Tuyến (Đi bộ / Áp sát)** — chắn đòn, phản sát thương; Thần Vực khuếch đại hệ **Thủy**. Trên đảo làm hiện phiến đá cổ ngữ vàng khi ngủ.
2. **Thanh Đế Mộc Linh Long** *(Hệ Mộc — Thần Sinh Mệnh & Thời Gian)*
   * **Hình thái Trưởng thành (`wood_sovereign.png`):** Linh hươu cổ thụ (Kirin-Drake), cặp gạc đại thụ nở hoa linh lan hồng treo lồng đèn linh khí, cánh lá phát quang.
   * **Hình thái Baby (`wood_sovereign_baby.png`):** Nai rồng con đốm lá, gạc mới nhú chồi non với 2 nụ hoa hồng và 1 chiếc lồng đèn tí hon.
   * **Vai trò:** **Không Trung (Bay lượn)** — hồi phục diện rộng, trói rễ; Thần Vực khuếch đại hệ **Hỏa**. Trên đảo làm nở thảm hoa linh lan phát sáng khi ngủ.
3. **Hắc Đế Huyền Thủy Long** *(Hệ Thủy — Thần Không Gian & Hư Không)*
   * **Hình thái Trưởng thành (`water_sovereign.png`):** Thần Long phương Đông dáng rắn uốn lượn (Oriental Leviathan), vảy xanh chàm đậm, sừng pha lê băng lam, dải lụa nước bán trong suốt.
   * **Hình thái Baby (`water_sovereign_baby.png`):** Rồng nước con ngắn đòn mập mạp, sừng mầm pha lê tím, ngồi nghịch trong vòng sóng nước nhỏ.
   * **Vai trò:** **Không Trung (Bay lượn)** — khống chế đóng băng, làm chậm; Thần Vực khuếch đại hệ **Mộc**. Trên đảo tạo mảng tinh thể băng lam trên suối khi ngủ.
4. **Xích Đế Viêm Hoàng Long** *(Hệ Hỏa — Thần Khởi Nguyên & Tái Sinh)*
   * **Hình thái Trưởng thành (`fire_sovereign.png`):** Long Phượng (Phoenix-Dragon), thân điểu hình đen than phối đỏ chu sa, sải rộng đôi cánh lửa mặt trời, đuôi lông vũ phượng hoàng.
   * **Hình thái Baby (`fire_sovereign_baby.png`):** Chim phượng hoàng non lông tơ bông xù đen than – đỏ cam, đôi cánh nhỏ khép gọn bên sườn, 2 cọng lông đuôi phượng mới nhú.
   * **Vai trò:** **Không Trung (Bay lượn)** — sát thương bùng nổ diện rộng; Thần Vực khuếch đại hệ **Thổ**. Trên đảo tạo khe đá dung nham âm ỉ khi ngủ.
5. **Hoàng Đế Côn Luân Long** *(Hệ Thổ — Thần Thực Tại & Trọng Lực)*
   * **Hình thái Trưởng thành (`earth_sovereign.png`):** Cự Long Địa Mạch (Colossal Behemoth), thân hình khổng lồ như núi đá sa thạch, bụng ngọc lục bảo, lưng mọc cụm tinh thể hổ phách vàng.
   * **Hình thái Baby (`earth_sovereign_baby.png`):** Rồng đất con tròn lẳn như hòn cuội, bụng ngọc lục bảo, sừng cụt và vài mầm tinh thể hổ phách nhỏ trên đầu/lưng.
   * **Vai trò:** **Tiền Tuyến (Đi bộ / Áp sát)** — khiên địa mạch siêu bền, làm choáng; Thần Vực khuếch đại hệ **Kim**. Trên đảo làm mọc cụm thạch anh hổ phách khi ngủ.

* **Danh sách 23 loài rồng còn lại (Bậc 1–5):**
  * **Bậc 1 — Cơ Bản (5 loài):** *Kim Long, Mộc Long, Thủy Long, Hỏa Long, Thổ Long*.
  * **Bậc 2 — Tinh Anh (5 loài):** Các biến thể trưởng thành mang giáp/vân nguyên tố của 5 hệ.
  * **Bậc 3 — Quý Hiếm (5 loài):** Các loài thuần khiết dẫn truyền linh khí tương sinh.
  * **Bậc 4 — Cổ Đại (5 loài):** *Thái Cổ Kim Long, Cổ Thụ Linh Long, Uyên Hải Băng Long, Địa Tâm Viêm Long, Nham Thạch Cự Long*.
  * **Bậc 5 — Sử Thi (3 loài):** **Hắc Long Băng Tinh** *(Song hệ Thủy – Kim, biểu tượng sử thi đóng băng mặt suối)*, *Phượng Hoàng Lửa Tinh Tú (Hỏa – Mộc)*, *Lôi Đình Trọng Giáp Long (Kim – Thổ)*.

---

## 4. CHI TIẾT CÁC HỆ THỐNG GAMEPLAY (CORE MECHANICS)

### 4.1. Đảo Mây Sinh Thái Mở (`IslandEngine`)
* **Không gian & Tối ưu hiệu năng:** Quần đảo trôi nổi góc nhìn 2.5D (`main_floating_island.png`) với ~75% diện tích cỏ mở thoáng, đúng 5 trụ đá Ngũ Hành, lớp nền trời (`sky_backdrop.png`) và các cụm mây trôi parallax (`parallax_clouds.png`). Hệ thống giới hạn hiển thị tối đa **24 rồng** trực tiếp trên sân (ưu tiên bậc cao nhất) để giữ vững 60 FPS.
* **6 Trạng Thái Sinh Hoạt Tự Nhiên (FSM) & Chuyển Đổi Hình Thái:**
  * Rồng luân chuyển mượt giữa 6 trạng thái: `Idle`, `Walk`, `Run`, `Fly`, `Eat`, `Sleep`.
  * Người chơi có thể chuyển đổi hiển thị giữa hình thái **Baby** và **Adult** cho từng chú rồng trên đảo, bấm chọn rồng để bật **Follow Cam** (camera phóng to nhẹ và bay theo) hoặc thả thức ăn/vuốt ve.
* **Sự Kiện Nghi Thức Sáng Thế Trên Đảo:** Khi sở hữu và đưa đủ **5 Chúa Tể Huyền Thoại** lên đảo, nền trời chuyển sang bầu trời ngân hà (`astral_sky_bg.png`), mặt đảo hiện **Trận Pháp Ngũ Hành** với 5 cột ánh sáng và mở khóa **Cổng Thế Giới Rồng**.

### 4.2. Đài Lai Tạo Khắc Ấn (`AlchemyModal`) & Đền Phong Ấn (`EventSanctumModal`)
* **Đài Lai Tạo:** Chỉ dùng để nhân giống và nâng cấp rồng từ **Bậc 1 đến Bậc 3** dựa trên sự kết hợp hệ của bố mẹ và **thời tiết trên đảo** (*Ngày Nắng, Đêm Trăng, Mưa Bão*).
* **Đền Phong Ấn Sự Kiện:** Nơi duy nhất đánh thức rồng **Bậc 4 (Cổ Đại), Bậc 5 (Sử Thi)** và **Bậc 6 (Ngũ Đại Long Thần Độc Bản 1/1)** bằng **Mảnh Cổ Ngữ**, **Tinh Hoa Ngũ Hành** và mốc vượt ải PvE.

### 4.3. Đấu Trường Tự Do 360°, Nút Triệu Hồi Chung & Vẽ Trận Pháp (`Arena360Engine`)
* **Không Gian Đấu Trường Rộng Mở (`storm_arena_bg.png`):** Mặt sân đá cổ phẳng rộng chiếm ~75% khung hình, đủ không gian cho 10 rồng vừa dàn trận đi bộ vừa bay lượn.
* **Đội Hình 5 Ô & Nút Triệu Hồi Chung Miễn Phí Năng Lượng (`SummonAllBtn`):**
  * Mở khóa sẵn **5 ô đội hình**; người chơi tự do xếp bất kỳ 5 rồng nào (kể cả mang đủ **5 vị Long Thần**).
  * Bỏ hoàn toàn thanh Linh Khí (Mana) và thời gian chờ thả từng con. Chỉ có **1 nút "Triệu Hồi Đội Hình" duy nhất** (miễn phí năng lượng) để triệu hồi toàn bộ 5 rồng ra sân cùng lúc. Sau khi xuất trận, nút chuyển thành **Hiệu Triệu Tập Hợp** (hồi chiêu 8s) để gọi đàn rồng gom về trung tâm khi bị tản mác.
* **Phân Vai Đi Bộ & Bay Lượn (Hybrid Ground & Air AI):**
  * **2 Ô Tiền Tuyến (Đi bộ mặt đất):** Rồng sải bước/chạy bộ trên mặt đá kèm bóng tiếp xúc sát chân và bụi đất, áp sát chắn đòn.
  * **3 Ô Không Trung (Bay lượn):** Rồng chao lượn theo quỹ đạo sóng sin trên tầng không với bóng đổ thu nhỏ bên dưới, thả kỹ năng tầm xa.
* **Cơ Chế Vẽ Trận Pháp (Bullet-Time Glyph Link) & Phản Phệ:**
  * Rồng Bậc 1–3 tích nộ nhanh (4–5s), trong khi Long Thần Bậc 6 tích nộ chậm (16–18s). Khi rồng đầy nộ (sáng vòng vàng), người chơi nhấn giữ chuột làm chậm thời gian (**Bullet-Time**) và vẽ đường nối đúng chiều **Tương Sinh** ($\text{Thủy} \rightarrow \text{Mộc} \rightarrow \text{Hỏa} \rightarrow \text{Thổ} \rightarrow \text{Kim}$).
  * Nối đủ 5 vị kích hoạt tuyệt kỹ **Sáng Thế Thiên Địa** (thuộc tính **Hỗn Mang**); vẽ sai chiều hoặc ngắt quãng bị **Phản Phệ** (mất nộ và choáng đội hình 2 giây).

### 4.4. Hệ Thống PvE: Thám Hiểm, Săn Boss & Farm Tài Nguyên
1. **Thám Hiểm Quần Đảo Bão Tố (Vượt ải & Càn Quét Farm):** Gồm 5 vùng nguyên tố độ khó tăng dần. Khi vượt ải đạt **3 Sao** (không rồng tử trận + kích hoạt ít nhất 1 lần Glyph Link), mở khóa nút **Càn Quét (Sweep)** để farm nhanh *Tinh Hoa Ngũ Hành* và *Thức Ăn Linh Khí*.
2. **Đền Phong Ấn Cổ Xưa (Săn Boss Thần Thú):** Đấu với Boss đơn mục tiêu có **Thanh Giáp Nguyên Tố**. Người chơi phải dùng rồng hệ Tương Khắc đánh vỡ giáp hoặc canh lúc Boss tụ lực đỏ để vẽ nhanh **Glyph Link** ngắt chiêu (**Interrupt**), nhận *Mảnh Cổ Ngữ* thức tỉnh rồng Bậc 4–6.
3. **Cổng Thế Giới Rồng (Endgame Raid):** Mở khóa sau khi hoàn thành *Nghi Thức Sáng Thế* trên Đảo Mây. Thử thách dành riêng cho đội hình 5 Long Thần đối đầu Thực Thể Hư Không để nhận *Tinh Thể Sáng Thế* (phần thưởng $\times 3$).

### 4.5. Hệ Thống PvP Xếp Hạng (Đấu Trường Thiên Đỉnh — Ranked Arena)
* **6 Bậc Rank (Mùa 30 ngày):** *Linh Hồn Khởi Nguyên (Bronze)* $\rightarrow$ *Người Dẫn Mạch (Silver)* $\rightarrow$ *Khắc Ấn Sư (Gold)* $\rightarrow$ *Long Kỵ Sĩ (Platinum)* $\rightarrow$ *Thánh Long Sứ (Diamond)* $\rightarrow$ *Chí Tôn Long Giới (Top 100 Grandmaster)*.
* **Luật Thi Đấu & Cân Bằng Meta:**
  * **Đội Hình Thủ / Công:** Người chơi thiết lập sẵn 5 rồng phòng thủ kèm thứ tự ưu tiên nối Glyph Link cho AI. Khi khiêu chiến, đối thủ lộ 3/5 rồng chủ lực và ẩn 2 vị trí chiến thuật.
  * **Quy Luật Thiên Đỉnh Theo Tuần (Weekly Celestial Law):** Mỗi tuần áp dụng một hiệu ứng môi trường ngẫu nhiên (ví dụ: *Tăng 30% tốc độ nạp nộ hệ Kim & Thủy* hoặc *Giới hạn tối đa 2 rồng Bậc 6*) để khuyến khích xoay tua toàn bộ 28 loài rồng.
  * **Đấu Trí Trận Pháp (Glyph Clash) & Thiên Phạt (Sudden Death):** Khi hai đội cùng đầy nộ, bên nào kéo chuột vẽ xong vòng nối Tương Sinh nhanh hơn sẽ áp chế và ngắt chiêu đối phương. Sau **60 giây**, đấu trường nổi sấm sét giảm hồi máu và tăng sát thương toàn sân để phân định thắng thua dứt khoát.

---

## 5. CẤU TRÚC THƯ MỤC & LỘ TRÌNH PHÁT TRIỂN

### 5.1. Kiến Trúc Thư Mục Dự Án
```text
LongGioi/
├── docs/
│   └── GDD.md                                  # Tài liệu thiết kế game chính thức (v2.0)
├── public/
│   └── assets/
│       ├── dragons/
│       │   ├── adult/                          # metal_sovereign.png ... earth_sovereign.png
│       │   └── baby/                           # metal_sovereign_baby.png ... earth_sovereign_baby.png
│       └── environment/
│           ├── island/                         # main_floating_island.png, sky_backdrop.png, parallax_clouds.png, elemental_decals.png, astral_sky_bg.png
│           └── arena/                          # storm_arena_bg.png
├── src/
│   ├── data/
│   │   └── dragons.ts                          # Dữ liệu 28 loài rồng, 2 hình thái Baby/Adult, movementType & Ngũ Hành
│   ├── store/
│   │   └── useGameStore.ts                     # Quản lý state Zustand, Save/Load LocalStorage & JSON
│   ├── core/
│   │   ├── IslandEngine.ts                     # Logic sinh thái đảo, 6 trạng thái AI, Follow Cam & Nghi Thức Sáng Thế
│   │   └── Arena360Engine.ts                   # Logic đấu trường 360°, Nút Triệu Hồi Chung, Hybrid Ground/Air AI, Glyph Link & PvP Rank
│   ├── renderer/
│   │   ├── IslandCanvas.tsx                    # Render PixiJS 2.5D Đảo Mây, Parallax, Y-Sorting, Mesh Animation
│   │   └── Arena360Canvas.tsx                  # Render Đấu Trường 360° rộng mở, vẽ đường nối ánh sáng & VFX nổ
│   └── ui/
│       ├── HUD.tsx                             # Giao diện chính, Biên Niên Sử Ngũ Long, Chế độ PvE/PvP Rank, Save/Load
│       ├── AlchemyModal.tsx                    # Giao diện Đài Lai Tạo Khắc Ấn (Bậc 1 -> 3)
│       └── EventSanctumModal.tsx               # Giao diện Đền Phong Ấn (Bậc 4 -> 6 Độc Bản)
└── index.html                                  # Entry point chuẩn UTF-8