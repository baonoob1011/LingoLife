# Shop SRS #10 — Maple Visitor Center (`information-center`)

- **Mã gian hàng (`buildingId`)**: `information-center`
- **Tên hiển thị**: Information Center *(Gợi ý thương hiệu: Maple Visitor Center)*
- **Khu vực (District)**: `Market`
- **Khuôn mẫu hệ thống (Archetype)**: `SERVICE_DESK`
- **Trình độ mục tiêu**: `A1–A2` (lõi MVP), mở rộng `B1–B2`
- **Tài liệu nền tảng kế thừa**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v1.0` · **Ngày cập nhật**: `2026-12-23`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Hỏi & hiểu chỉ đường thực tế trong thành phố (Asking & Understanding Directions)**: Thành thạo *"How do I get to...?"*, *"Is it within walking distance?"*, *"Go two blocks, turn left at the intersection, it's right across from..."*.
2. **Hỏi thông tin du lịch & đi lại**: Hỏi giờ mở cửa (*opening hours*), tuyến xe buýt/taxi (*Maple Taxi / Bus Stop*), địa điểm ăn uống/tham quan gợi ý (*must-see spots, hidden gems*).
3. **Vai trò "Cầu nối mở rộng thành phố"**: Giúp người chơi sử dụng chính bản đồ thật của **Maple Town (35 địa điểm across 4 khu)** để hỏi đường tới bất kỳ gian hàng nào khác!

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| Quầy lễ tân hướng dẫn + Bản đồ thành phố cỡ lớn đọc được + Kệ tờ rơi + Khu ghế chờ | Đặt vé tour du lịch liên bang phức tạp |
| **Riley Miller (Guide)** + du khách nền hỏi đường & xem bản đồ | Hệ thống hướng dẫn viên đi bộ theo người chơi ngoài phố |
| 8 dịch vụ/tài liệu miễn phí (tương thích baseline `city map`) + nhận Bản đồ cầm tay | Chấm phát âm nâng cao |
| 16 Object Vocab + 5 nghe lỏm + 8 kịch bản `A1–B2` + 2 Mini-Quests | — |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Sáng sủa, chào đón như một phòng thông tin du lịch thành phố nhỏ với bản đồ lớn trung tâm và kệ brochure nhiều màu; bên 3D tự do chọn phong cách & model.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance** | Portal ra/vào | Biển `WELCOME TO MAPLE TOWN · INFORMATION` |
| `Z-MAP` | **Large City Map Wall** | Bảng bản đồ 4 khu (`Maple Street`, `Food`, `Market`, `Garden`) | Đủ lớn & nét để đọc tên các khu vực |
| `Z-DESK` | **Visitor Info Desk** | Quầy giao tiếp chính với Riley Miller, đặt xấp bản đồ phát miễn phí | Điểm `talk`, điểm lấy bản đồ cầm tay |
| `Z-RACK` | **Brochure & Events Wall** | Kệ tờ rơi sự kiện, lịch chiếu phim, tuyến xe buýt, gợi ý ẩm thực | Các điểm inspect học từ vựng du lịch |
| `Z-LOUNGE` | **Waiting Sofa Corner** | Chỗ ngồi xem bản đồ & nghỉ chân | Tối thiểu 2 ghế có `seatPos / standPos` |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-ICN-01`)
`WELCOME TO MAPLE TOWN` · `INFORMATION DESK` · `FREE CITY MAPS` · `LOCAL EVENTS & BROCHURES` · `PUBLIC TRANSIT & TAXI INFO` · `FOUR DISTRICTS: MAPLE · FOOD · MARKET · GARDEN` · `FREE WI-FI` · `RESTROOM` · `EXIT`

### 2.3 Danh sách 16 Đồ vật bắt buộc (`FR-ICN-02`)
- **Tài liệu & Chỉ dẫn (8)**: `city-map`, `brochure-rack`, `event-poster`, `bus-schedule`, `district-map-wall`, `landmark-photo`, `coupon-booklet`, `weather-display`
- **Không gian & Dịch vụ (8)**: `info-desk`, `welcome-sign`, `compass-plaque`, `lost-and-found-box`, `charging-station`, `waiting-sofa`, `postcards-stand`, `trash-bin`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối

```mermaid
flowchart TD
  Enter["Vào Maple Visitor Center [E] → Riley Miller chào đón"] --> Map["Xem bản đồ tường 4 khu · Bấm [E] học 16 từ vựng du lịch"]
  Map --> Talk["Tới Information Desk [E] gặp Riley"]
  Talk --> Ask{"Hỏi gì?"}
  Ask -->|"Xin bản đồ"| GiveMap["Riley tặng miễn phí City Map 3D cầm tay ArmR"]
  Ask -->|"Hỏi đường tới quán khác"| Dir["Riley chỉ đường thật theo đúng tọa độ 4 khu\n(VD: Food District, Garden District, gọi Maple Taxi)"]
  Ask -->|"Hỏi gợi ý ăn/chơi"| Tips["Riley gợi ý Juniper Coffee, Bakery, Cinema, Public Park…"]
  GiveMap --> Exit["Rời quán → Mở đường khám phá tiếp thành phố + Exit Summary"]
  Dir --> Exit
  Tips --> Exit
```

---

## 4. Hồ sơ NPC & Luật Nghiệp vụ (`BR-ICN`)

### 4.1 NPC Chính: **Riley Miller — City Information Guide**
- **Tính cách**: Am hiểu địa phương, nhiệt tình, vui vẻ (`34 tuổi`), thuộc lòng từng con phố và 35 địa điểm của Maple Town, luôn giải thích chỉ đường từng bước rõ ràng (*"First..., then..., you can't miss it!"*).
- **Thích ứng CEFR**:
  - `A1`: *"Hello! Welcome to Maple Town! Would you like a free city map?"*
  - `A2`: *"Hi there! Looking for directions to a specific shop, or want some local food recommendations?"*
  - `B1`: *"Welcome! If you're heading over to the Garden District for the Cinema, it's just a quick ride in a Maple Taxi—or a nice five-minute walk."*
  - `B2`: *"Hey, glad you stopped by! Honestly, if you've only got an afternoon here, grab an iced latte at Juniper Coffee, swing by the Bakery, and catch a matinee at the Cinema."*

### 4.2 Luật Nghiệp vụ (`BR-ICN`)
- **`BR-ICN-01` (Dữ liệu bản đồ thật)**: Mọi câu chỉ đường của Riley phải khớp **đúng tên khu vực (`Maple Street`, `Food`, `Market`, `Garden`)** của cả 35 địa điểm trong `city/index.json` — không chỉ sai khu.
- **`BR-ICN-02` (Miễn phí dịch vụ thông tin)**: `City Map`, `Transit Guide`, `Events Brochure`, `Lost & Found` đều `$0.00`; chỉ bán `Souvenir Postcard` (`$1.50`) nếu người chơi chọn mua bưu thiếp kỷ niệm.

---

## 5. Danh mục Tài liệu & Dịch vụ (Catalog — 8 mục)

| ID | Tên EN + IPA | Nghĩa VI | Giá | Ghi chú |
| :--- | :--- | :--- | :-: | :--- |
| `city-map` | **Foldable City Map** `/ˈsɪti mæp/` | Bản đồ giấy gấp thành phố | Free | Tương thích baseline `city map` · Cầm tay 3D |
| `food-guide` | **Maple Food District Guide** | Cẩm nang quán ăn khu Food | Free | Giới thiệu Bakery, Fast Food, Pizza, Ice Cream |
| `bus-schedule` | **Bus & Taxi Transit Guide** | Lịch xe buýt & cách gọi taxi | Free | Giải thích cách gọi `Maple Taxi` |
| `events-brochure` | **Weekend Events Brochure** `/broʊˈʃʊr/` | Tờ rơi sự kiện cuối tuần | Free | Cinema, Public Park, Library |
| `walking-route` | **Historic Walking Tour Pamphlet** | Lộ trình đi bộ tham quan | Free | 4 điểm dừng nổi bật |
| `lost-found` | **Lost & Found Inquiry** | Trình báo/tìm đồ thất lạc | Free | Kịch bản mô tả đồ bị mất (`B1`) |
| `postcard` | **Maple Street Postcard** | Bưu thiếp kỷ niệm thành phố | `$1.50` | Quà lưu niệm nhỏ |
| `wifi-pass` | **Public Wi-Fi & Charging Info** | Thông tin Wi-Fi & trạm sạc | Free | Mạng `MapleVisitor` |

---

## 6. Học Tiếng Anh Thụ động & Chủ động (`A1 → B2`)

- **5 Đoạn Nghe lỏm nền**:
  1. **Xin bản đồ (`A1`)**: *"Hi, could I grab a free city map?"* → *"Of course! Here you go—we're right here in the Market District."* (`grab a ...`)
  2. **Hỏi đường (`A2`)**: *"How do I get to the Public Library from here?"* → *"Head straight toward Maple Street—it's right across from the Bakery."* (`right across from`)
  3. **Hỏi khoảng cách (`A2`)**: *"Is the Cinema within walking distance?"* → *"Totally—about a five-minute walk, or you can hail a Maple Taxi."* (`within walking distance`, `hail a taxi`)
  4. **Gợi ý ăn uống (`B1`)**: *"Any good spots for breakfast nearby?"* → *"You can't go wrong with Sunny Diner or Juniper Coffee!"* (`You can't go wrong with...`)
  5. **Đồ thất lạc (`B1–B2`)**: *"Did anyone turn in a black umbrella?"* → *"Let me check our lost and found box—yes, is this yours?"* (`turn in`, `lost and found`).
- **8 Kịch bản (`A1 → B2`)**:
  1. `icn-get-map` (**`A1`**): Xin 1 bản đồ thành phố miễn phí (`city map`) và hỏi vị trí hiện tại.
  2. `icn-directions-food` (**`A1`**): Hỏi đường đi từ Market sang khu `Food` (Bakery / Fast Food).
  3. `icn-opening-hours` (**`A2`**): Hỏi giờ mở cửa của `Cinema`, `Library` hoặc `Juniper Coffee`.
  4. `icn-walking-or-taxi` (**`A2`**): Hỏi xem tới `Garden District` nên đi bộ hay gọi taxi (`within walking distance?`).
  5. `icn-recommend-day` (**`A2`**): Nhờ Riley gợi ý lịch trình nửa ngày ăn uống + tham quan quanh Maple Town.
  6. `icn-lost-item` (**`B1`**): Mô tả món đồ bị đánh rơi (màu sắc, kích cỡ, nơi nghi để quên) để hỏi quầy `Lost & Found`.
  7. `icn-transit-help` (**`B1`**): Hỏi cách đón xe buýt ở `Bus Stop` hoặc bắt `Maple Taxi` cho người mới tới lần đầu.
  8. `icn-local-culture` (**`B2`**): Hỏi về các sự kiện cuối tuần, điểm check-in ít người biết (*hidden gems*) và mẹo du lịch địa phương.
- **2 Mini-Quests**: *Town Explorer* (xin `City Map` ở đây rồi đi đúng tới 1 địa điểm Riley chỉ đường) & *Lost & Found Hero* (mô tả chính xác món đồ bị mất bằng ít nhất 2 tính từ).

---

## 7. Micro-Grammar, Bẫy Phát âm & Cụm từ Bản xứ
- **Grammar**: *Imperatives & Prepositions for directions* (`go straight`, `turn left at`, `across from`, `on the corner of`) · *How far / How long does it take?*.
- **Bẫy phát âm (6 từ)**: **Brochure** `/broʊˈʃʊr/` (**broh-SHOOR**) · **Itinerary** `/aɪˈtɪnəreri/` · **Schedule** `/ˈskedʒuːl/` (đọc là **SKED-jool**, không đọc *she-điu*) · **District** `/ˈdɪstrɪkt/` · **Intersection** `/ˌɪntərˈsekʃən/` · **Souvenir** `/ˌsuːvəˈnɪr/`.
- **Cụm bản xứ**: *within walking distance*, *you can't miss it*, *right across from*, *hail a taxi*, *hidden gem*, *turn in (a lost item)*, *stop by*.

---

## 8. Hợp đồng Dữ liệu & Nghiệm thu (`AC-ICN`)
- Tương thích ngược `Registry.java` (`information-center`, `city map`, `0`).
- **`AC-ICN-01`**: Given người chơi hỏi đường tới bất kỳ địa điểm nào trong Top 11 → When Riley trả lời → Then nêu chính xác khu vực (`Maple Street / Food / Market / Garden`) khớp `city/index.json` (`BR-ICN-01`).
- **`AC-ICN-02`**: Given người chơi xin `city map` → When hoàn tất → Then ví trừ `$0.00` và người chơi nhận bản đồ 3D cầm tay + `+10 XP`.

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #10 (`information-center`). |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for this existing scene. This data/render slice does not change or newly complete any shop-specific FR/AC; learning and interaction criteria keep their existing status. Live two-account verification remains pending. |
