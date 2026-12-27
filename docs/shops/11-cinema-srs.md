# Shop SRS #11 — CGV Cinemas (`cinema`)

- **Mã gian hàng (`buildingId`)**: `cinema`
- **Tên hiển thị**: CGV Cinemas
- **Khu vực (District)**: `Garden`
- **Khuôn mẫu hệ thống (Archetype)**: `SERVICE_DESK` + `FNB_SHOP` (Box Office bán vé + Quầy bắp nước Concession + Soát vé vào phòng chiếu)
- **Trình độ mục tiêu**: `A1–A2` (lõi MVP), mở rộng `B1–B2`
- **Trạng thái hiện tại trong team**: **Đã triển khai nền (Active)** — tài liệu này là bản chuẩn BA để đồng bộ đầy đủ nghiệp vụ, học tiếng Anh & QA nghiệm thu
- **Tài liệu nền tảng kế thừa**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v2.0` · **Ngày cập nhật**: `2026-12-24`

---

## Phạm vi v2.0 được chủ dự án duyệt

- FR-CN-03 / AC-CN-03 — Sảnh CGV, logo nguyên bản có nguồn, quầy vé và đồ ăn, kiosk, khu chờ, hành lang, chỉ dẫn và ba phòng chiếu. Kiểm tra ảnh thực tế và va chạm, giữ nguyên ngoại thất và portal.
- FR-CN-04 / BR-CN-04 / AC-CN-04 — Mỗi phòng 40–60 ghế cấu hình được. Máy chủ xác nhận giao dịch theo suất và ghế. Hai lượt mua đồng thời chỉ một thành công. Vé và quyền ngồi tách biệt. Đứng lên hoặc mất kết nối giải phóng ghế vật lý, giữ vé hợp lệ.
- FR-CN-05 / BR-CN-05 / AC-CN-05 — YouTube IFrame hoặc video cục bộ được cấp phép. Máy chủ phát mốc thời gian qua WebSocket theo phòng. Kiểm tra vào muộn, reconnect, sửa lệch, gỡ player khi rời phòng và cách ly sự kiện. Đo tải 20 kết nối trước khi công bố khả năng hỗ trợ.
- FR-CN-06 / AC-CN-06 — Nhân viên theo vai trò, hội thoại tách theo người chơi, kiểm vé, đặt đồ ăn, nhận vật phẩm và học từ vựng. Giữ danh mục, giá và kịch bản thuộc BR-CN-01–03. Video mẫu phải được cấu hình riêng với danh mục bán vé.
- Loại trừ thay đổi tòa nhà khác, giao thông, auth, điều khiển chung và quy tắc nền tảng.

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Mua vé xem phim tại quầy vé (Box Office)**: Thành thạo hỏi suất chiếu (*showtimes*), chọn phim theo thể loại (*action, comedy, sci-fi, animation*), chọn số lượng vé (*two adult tickets, one student ticket*), chọn vị trí ghế (*middle row, aisle seat, not too close to the front*).
2. **Gọi bắp nước rạp chiếu phim (Concession Stand)**: Gọi cỡ bắp (*small / medium / large popcorn*), tùy chọn bơ (*extra butter / no butter*), combo bắp nước & kẹo.
3. **Đọc hiểu thông tin rạp thật**: Đọc bảng `NOW SHOWING`, phân loại độ tuổi phim (`G`, `PG`, `PG-13`, `R`), giờ chiếu (`matinee` = suất chiếu sớm giá rẻ), số phòng (`Theater 2`), số ghế (`Row G, Seat 8`).
4. **Hội thoại xã giao sau/trước giờ chiếu**: Hỏi đường tới đúng phòng chiếu (*"Which theater is Starlight Odyssey in?"*), xin lỗi đổi ghế hoặc trò chuyện ngắn nhận xét phim (*reviewing a movie*).

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| Sảnh rạp: Quầy vé (`Box Office`), Quầy bắp nước (`Concession`), Cổng soát vé (`Ticket Check`), Khu áp phích phim & ghế chờ | Phân phối lại nội dung hoặc vượt hạn chế nhúng |
| **Sky Clark (Usher / Ticket Clerk)** + khách nền tự mua vé, mua bắp, đi về phía phòng chiếu | Mở rộng ngoài 3 phòng hoặc vượt mục tiêu 20 người |
| 4 bộ phim đang chiếu + 6 món bắp nước (tương thích baseline `movie ticket` `$9.00`) | Thanh toán thẻ thành viên tích điểm theo năm |
| 18 Object Vocab + 5 nghe lỏm + 9 kịch bản `A1–B2` + 3 Quests + cầm vé/bắp nước 3D | Chấm phát âm nâng cao |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Sảnh rạp chiếu phim ấm rực rỡ với bảng giờ chiếu điện tử, poster phim dọc tường và quầy bắp rang bơ thơm lừng; bên 3D tự do chọn phong cách, màu sắc & model.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance & Poster Wall** | Portal ra/vào + 4 khung poster phim `NOW SHOWING` có tên, thể loại & nhãn `PG/PG-13` | Đọc rõ tên phim & suất chiếu |
| `Z-BOX` | **Box Office / Ticket Counter** | Quầy mua vé, chọn suất & ghế với Sky Clark | Điểm `talk`, bảng suất chiếu `SHOWTIMES` phía trên |
| `Z-CONC` | **Concession Stand (Quầy Bắp Nước)** | Máy nổ bắp rang bơ, máy nước ngọt, tủ kẹo | Điểm tương tác mua bắp nước & học từ vựng |
| `Z-GATE` | **Ticket Check & Hallway Entrance** | Điểm soát vé vào `Theater 1 / 2 / 3` | Biển `THEATERS 1–3 · TICKETS REQUIRED` |
| `Z-LOUNGE` | **Lobby Waiting Area & Trash** | Ghế ngồi chờ giờ chiếu + thùng rác vứt hộp bắp rỗng | Tối thiểu 2 ghế ngồi được + thùng rác `[E]` |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-CN-01`)
`OPEN` · `NOW SHOWING` · `BOX OFFICE · TICKETS` · `SHOWTIMES` · `CONCESSIONS · POPCORN & DRINKS` · `MATINEE SPECIAL $9.00` · `THEATERS 1–3 →` · `PLEASE SILENCE CELL PHONES` · `RESTROOM` · `TRASH / RECYCLE` · `EXIT`

### 2.3 Danh sách 18 Đồ vật bắt buộc (`FR-CN-02`)
- **Vé & Phim (6)**: `movie-ticket`, `movie-poster`, `showtime-board`, `seat-map-screen`, `rating-badge`, `ticket-scanner`
- **Bắp nước (6)**: `popcorn-machine`, `popcorn-bucket`, `soda-cup`, `candy-box`, `nachos-tray`, `butter-pump`
- **Sảnh rạp (6)**: `box-office-counter`, `velvet-rope`, `theater-sign`, `lobby-bench`, `napkin-station`, `trash-bin`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối

```mermaid
flowchart TD
  Enter["Vào Maple Cinema [E] → Sky Clark chào"] --> Posters["Xem 4 Poster NOW SHOWING & Bảng Showtimes\nBấm [E] học 18 từ vựng rạp phim"]
  Posters --> Box["Tới Box Office [E] gặp Sky Clark:\nChọn Phim · Suất chiếu · Số vé · Vị trí ghế (Row/Aisle)"]
  Box --> Ticket["Thanh toán → Nhận Vé 3D cầm tay (Movie Ticket)\n+ Hóa đơn ghi rõ Theater # & Seat #"]
  Ticket --> Snack{"Mua thêm bắp nước\nở Concession?"}
  Snack -->|"Có"| BuySnack["Gọi Popcorn (size, extra butter/no butter) + Soda\n→ Cầm hộp bắp 3D ăn thử [G]"] --> Gate
  Snack -->|"Không"| Gate["Đi tới cổng soát vé / Khu ghế chờ → Hỏi đường vào đúng Theater #"]
  Gate --> Exit["Bỏ rác (+10 XP) & Rời rạp → Exit Learning Summary"]
```

---

## 4. Hồ sơ NPC & Luật Nghiệp vụ (`BR-CN`)

### 4.1 NPC Chính: **Sky Clark — Cinema Ticket Clerk & Usher**
- **Tính cách**: Mọt phim chính hiệu, nhiệt tình, vui vẻ (`25 tuổi`), hay chia sẻ nhận xét không spoiler (*"No spoilers, I promise—the ending is awesome!"*), chỉ dẫn phòng chiếu tận tình và hay nhắc khách mua combo bắp nước tiết kiệm hơn mua lẻ.
- **Thích ứng CEFR**:
  - `A1`: *"Hi! Which movie would you like to see? How many tickets?"*
  - `A2`: *"Welcome to Maple Cinema! Looking for the 3:00 PM matinee or the evening show? Where do you like to sit?"*
  - `B1`: *"Hey there! Starlight Odyssey starts in fifteen minutes in Theater Two. Want middle-row seats, and can I get you a popcorn combo?"*
  - `B2`: *"Welcome in! Just a heads-up, the 7:15 comedy's almost sold out—only a couple aisle seats left near the back. Still want to grab one?"*

### 4.2 NPC Phụ: **Khách xem phim nền (`Daniel`, `Chloe`)**
Tự bước vào đứng xem poster phim → mua vé tại quầy → ghé quầy bắp lấy hộp bắp rang bơ cầm tay `ArmR` → đi về hướng hành lang phòng chiếu.

### 4.3 Luật Nghiệp vụ (`BR-CN`)
- **`BR-CN-01` (Giá vé theo suất & đối tượng)**: Suất sáng/chiều (`Matinee`) = **`$9.00`** (tương thích baseline `movie ticket` `900`); suất tối (`Evening`) = `$12.50`; vé sinh viên (`Student Ticket`) giảm `$2.00` so với suất tối.
- **`BR-CN-02` (Lịch chiếu thật 100%)**: Sky Clark chỉ bán vé cho đúng **4 bộ phim**, đúng giờ chiếu, đúng phân loại độ tuổi (`G / PG / PG-13`) và đúng phòng (`Theater 1–3`) trong Mục 5.
- **`BR-CN-03` (Không spoil & Chống bán quá chỗ)**: Trong kịch bản `Almost Sold Out`, hàng giữa được đánh dấu hết ghế để người học luyện thương lượng chọn *aisle seat* hoặc đổi sang suất chiếu kế tiếp.

---

## 5. Danh mục Phim đang chiếu & Quầy Bắp nước (Catalog)

### 5.1 Bảng Phim (`NOW SHOWING` — 4 phim)
| ID | Tên phim (EN) | Thể loại | Độ tuổi | Suất chiếu | Phòng | Mô tả ngắn (EN) |
| :--- | :--- | :--- | :-: | :--- | :-: | :--- |
| `starlight` | **Starlight Odyssey** | Sci-Fi · Adventure | `PG-13` | `2:30 PM`, `7:00 PM` | Theater 1 | *A daring crew searches for a new home across the stars.* |
| `maple-comedy` | **Roommates on Maple** | Comedy | `PG-13` | `3:15 PM`, `7:15 PM` | Theater 2 | *Two opposite neighbors accidentally swap apartments.* |
| `little-fox` | **The Little Baker Fox** | Animation · Family | `G` | `1:45 PM`, `4:30 PM` | Theater 3 | *A cheerful fox dreams of winning the town bake-off.* |
| `midnight-train` | **Last Train North** | Mystery · Thriller | `PG-13` | `5:00 PM`, `8:30 PM` | Theater 1 | *A detective races to solve a puzzle before the final stop.* |

### 5.2 Vé & Quầy Bắp nước (Concession Catalog)
| ID | Tên EN + IPA | Nghĩa VI | Giá | Tùy chỉnh |
| :--- | :--- | :--- | :-: | :--- |
| `matinee-ticket` | **Matinee Movie Ticket** `/ˌmætəˈneɪ ˈtɪkɪt/` | Vé suất sớm (trước 4PM) | `$9.00` | Tương thích baseline `movie ticket` · Chọn hàng/ghế |
| `evening-ticket` | **Evening Movie Ticket** | Vé suất tối | `$12.50` | Student discount `-$2.00` |
| `popcorn` | **Fresh Buttered Popcorn** `/ˈpɒpkɔːrn/` | Bắp rang bơ nóng | `$5.50` | Small / Medium (`+$1`) / Large (`+$2`) · Extra/No butter |
| `movie-combo` | **Popcorn & Soda Combo** | Combo 1 Bắp vừa + 1 Nước vừa | `$8.50` | Tiết kiệm `$1.25` so với mua lẻ |
| `soda-large` | **Fountain Soda** | Nước ngọt ly lớn | `$3.75` | Cola / Sprite / Lemonade · Light ice |
| `candy-box` | **Theater Candy Box** | Hộp kẹo rạp chiếu phim | `$3.50` | Chocolate bites / Gummy bears |
| `nachos` | **Nachos with Cheese Sauce** `/ˈnɑːtʃoʊz/` | Bánh bắp giòn chấm phô mai | `$6.00` | Extra jalapeños (`on the side`) |

---

## 6. Học Tiếng Anh Thụ động Chuyên sâu

### 6.1 Năm Đoạn Nghe lỏm nền (Spatial Ambient Listening)
1. **Poster Wall (`A1–A2`)**: *"Which movie do you wanna see—the sci-fi one or the comedy?"* → *"Let's do the comedy, I need a good laugh!"* (`need a good laugh`)
2. **Box Office (`A2`)**: *"Two tickets for the 3:15 show, please—somewhere in the middle."* → *"Row G, seats seven and eight. Enjoy the movie!"* (`Row G, seats 7 & 8`)
3. **Concession (`A2`)**: *"Can I get a medium popcorn with extra butter?"* → *"You got it! Want to add a drink and make it a combo?"* (`extra butter`)
4. **Cổng soát vé (`B1`)**: *"Excuse me, which way is Theater Two?"* → *"Straight down the hall, second door on your left."* (`second door on your left`)
5. **Sảnh chờ (`B1–B2`)**: *"Hurry up, the trailers are already starting!"* → *"Relax, trailers take like fifteen minutes!"* (`trailers` = phim giới thiệu chiếu trước phim chính).

---

## 7. Chương trình Học Chủ động (`A1 → B2`)
- **9 Kịch bản**:
  1. `cn-buy-ticket` (**`A1`**): Mua 1 `movie ticket` cơ bản — nói tên phim và giờ chiếu.
  2. `cn-pick-seats` (**`A1`**): Chọn vị trí ghế mong muốn (*middle row*, *aisle seat*, *near the back*).
  3. `cn-popcorn-combo` (**`A2`**): Mua bắp rang bơ (chọn size, *extra butter / no butter*) và nâng lên combo nước.
  4. `cn-ask-showtimes` (**`A2`**): Hỏi phim nào sắp chiếu gần nhất (`next showing`) và giá vé `matinee` vs buổi tối.
  5. `cn-student-discount` (**`A2`**): Hỏi rạp có giảm giá vé sinh viên không (*"Do you offer a student discount?"*).
  6. `cn-sold-out-seats` (**`B1`**): Hàng giữa đã kín → thương lượng chọn ghế lối đi (`aisle seat`) hoặc chuyển sang suất chiếu tiếp theo.
  7. `cn-find-theater` (**`B1`**): Cầm vé hỏi nhân viên soát vé phòng `Theater 2` đi hướng nào và phim dài bao lâu (`runtime`).
  8. `cn-wrong-time` (**`B1`**): Mua nhầm giờ suất chiếu → quay lại quầy nhờ đổi sang suất khác lịch sự (*"Could I exchange this for the 7:00 PM showing?"*).
  9. `cn-movie-review` (**`B2`**): Trò chuyện với Sky Clark đánh giá bộ phim hay/dở (không spoil) bằng tính từ phong phú (*plot twist, soundtrack, gripping, heartwarming*).
- **3 Mini-Quests**: *Matinee Saver* (mua vé suất sớm `$9.00` + combo bắp nước tiết kiệm) · *Seat Strategist* (chọn đúng ghế lối đi khi hàng giữa hết) · *Box Office Clerk* (đóng vai nhân viên bán đúng 3 lượt vé).

---

## 8. Micro-Grammar, Bẫy Phát âm & Cụm từ Bản xứ
- **Grammar**: *Time prepositions* (**at** 7:00 PM, **in** fifteen minutes, **for** the 3:15 show) · *Location inside room* (**in** the middle row, **on** the aisle, **near** the back).
- **Bẫy phát âm (6 từ)**: **Theater** `/ˈθiːətər/` (âm `/θ/` thè lưỡi!) · **Aisle** `/aɪl/` (**AIL**, `s` câm!) · **Matinee** `/ˌmætəˈneɪ/` · **Comedy** `/ˈkɒmədi/` · **Genre** `/ˈʒɑːnrə/` · **Popcorn** `/ˈpɒpkɔːrn/`.
- **Cụm bản xứ**: *go to the movies*, *matinee*, *aisle seat*, *sold out*, *trailers / previews*, *no spoilers!*, *catch a movie* (đi xem phim).

---

## 9. Hợp đồng Dữ liệu & Nghiệm thu (`AC-CN`)
- Tương thích ngược `Registry.java` (`cinema`, `movie ticket`, `900`).
- **`AC-CN-01`**: Given người chơi mua 1 vé suất sớm `Starlight Odyssey` (`2:30 PM`) → When thanh toán → Then trừ đúng `$9.00` (theo `BR-CN-01`), vé ghi đúng `Theater 1` + số ghế và gắn vào tay `ArmR`.
- **`AC-CN-02`**: Given hàng giữa hết ghế trong kịch bản `cn-sold-out-seats` → When Sky Clark phản hồi → Then báo rõ các ghế còn trống (`aisle seat` hoặc suất sau) và cho phép người chơi đổi lựa chọn hợp lệ.

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #11 (`cinema`) chuẩn hóa phần team đang phát triển. |
| v2.0 | 2026-12-24 | Chủ dự án duyệt nội thất CGV, đặt ghế và đồng bộ phim. Done một phần FR-CN-03–04: nhận diện sảnh, đèn, quầy, bố trí 3 × 60 ghế và test va chạm. AC-CN-03–04 Partial. FR-CN-01–02, 05–06 và AC-CN-01–02, 05–06 Pending kiểm chứng đầy đủ. |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for the existing cinema scene. This data/render slice does not change or newly complete any shop-specific FR/AC; cinema FR-CN/AC-CN status remains as documented above. Live two-account verification remains pending. |
