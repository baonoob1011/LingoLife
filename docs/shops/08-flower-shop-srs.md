# Shop SRS #08 — Bloom & Stem Florist (`flower-shop`)

- **Mã gian hàng (`buildingId`)**: `flower-shop`
- **Tên hiển thị**: Flower Shop *(Gợi ý thương hiệu: Bloom & Stem Florist)*
- **Khu vực (District)**: `Market`
- **Khuôn mẫu hệ thống (Archetype)**: `RETAIL_SHOP`
- **Trình độ mục tiêu**: `A1–A2` (lõi MVP), mở rộng `B1–B2`
- **Tài liệu nền tảng kế thừa**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v1.0` · **Ngày cập nhật**: `2026-12-23`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Gọi tên các loài hoa, màu sắc & cách gói**: Thành thạo *roses, sunflowers, tulips, lilies, eucalyptus*, phân biệt *a single stem* (1 cành) vs *a bouquet* (bó hoa) vs *a potted plant* (chậu cây).
2. **Chọn hoa theo dịp & ngân sách (Occasion & Budget)**: Nói rõ dịp tặng (*birthday, anniversary, thank you, get well soon, housewarming*) và đặt mức giá trần (*"Something bright under $15"*).
3. **Viết lời chúc ngắn tiếng Anh (Gift Card Message)**: Thực hành tự viết hoặc đọc 1 câu chúc ngắn bằng tiếng Anh để người bán kẹp vào bó hoa!
4. **Hỏi cách chăm sóc hoa**: Hỏi *"How often should I water this?"* / *"Does it need direct sunlight?"* — từ vựng chăm sóc đời thường cực hay.

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| 10 loài hoa/bó hoa/chậu cây + tùy chọn giấy gói, ruy-băng & thiệp lời chúc | Cắm hoa nghệ thuật kéo thả từng cành |
| **Jordan Clark (Florist)** + khách nền tự vào mua bó hoa cầm tay | Giao hoa tận địa chỉ ngoài bản đồ |
| 16 Object Vocab + 5 nghe lỏm + 8 kịch bản `A1–B2` + 2 Quests + cầm bó hoa 3D | Chấm phát âm nâng cao |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Nhiều ánh sáng tự nhiên, tươi mát với xô hoa nhiều màu, chậu cây và bàn gói hoa giấy kraft; bên 3D tự do sáng tạo thẩm mỹ & model.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance** | Portal ra/vào | Biển `OPEN / FRESH FLOWERS DAILY / EXIT` |
| `Z-BUCKETS` | **Fresh Cut Flower Buckets** | Khu trưng bày hoa cắt cành có thẻ tên loài hoa & giá | Nhìn rõ màu sắc các loại hoa để học từ |
| `Z-PLANTS` | **Potted Plants Corner** | Kệ chậu cây mini, sen đá, lan chậu & nhãn chăm sóc | Có nhãn `LOW LIGHT / PET-FRIENDLY` |
| `Z-WRAP` | **Florist Wrapping Counter** | Quầy gói hoa & POS của Jordan Clark, có giấy gói, ruy-băng, thiệp | Điểm `talk` + điểm đặt bó hoa hoàn chỉnh |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-FL-01`)
`OPEN` · `FRESH FLOWERS DAILY` · `BUILD YOUR OWN BOUQUET` · `SEASONAL STEMS` · `POTTED PLANTS` · `PET-FRIENDLY OPTIONS` · `FREE GIFT CARD INCLUDED` · `ORDER & WRAPPING` · `EXIT`

### 2.3 Danh sách 16 Đồ vật bắt buộc (`FR-FL-02`)
- **Hoa & Cây (7)**: `red-roses`, `sunflowers`, `tulips`, `white-lilies`, `eucalyptus`, `potted-succulent`, `orchid-pot`
- **Nghề hoa & Đóng gói (9)**: `bouquet`, `flower-bucket`, `ceramic-vase`, `watering-can`, `pruning-shears`, `kraft-paper`, `satin-ribbon`, `gift-card`, `cash-register`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối

```mermaid
flowchart TD
  Enter["Vào Bloom & Stem [E] → Jordan Clark chào"] --> Browse["Ngắm xô hoa & kệ cây · Bấm [E] học 16 từ vựng"]
  Browse --> Talk["Tới quầy gói hoa [E] nói chuyện với Jordan"]
  Talk --> Pick["Chọn dịp tặng / Loài hoa / Bó hay Chậu + Ngân sách"]
  Pick --> Card["Chọn giấy gói & Viết/nói 1 lời chúc ngắn lên thiệp tiếng Anh"]
  Card --> Wrap["Thanh toán → Jordan bó hoa tại bàn gói (3s)"]
  Wrap --> Hold["Nhận Bó hoa / Chậu cây 3D cầm sát tay ArmR"]
  Hold --> Exit["Cầm bó hoa bước ra Maple Town → Exit Learning Summary"]
```

---

## 4. Hồ sơ NPC & Luật Nghiệp vụ (`BR-FL`)

### 4.1 NPC Chính: **Jordan Clark — Florist**
- **Tính cách**: Nghệ sĩ, dịu dàng, giàu cảm xúc (`30 tuổi`), thích lắng nghe câu chuyện đằng sau bó hoa (*"Who's the lucky person?"*), luôn nhắc khách mẹo chăm hoa tươi lâu và cực để tâm vụ an toàn cho thú cưng.
- **Thích ứng CEFR**:
  - `A1`: *"Hi! What flowers do you like? Roses or sunflowers?"*
  - `A2`: *"Welcome! Are you shopping for a birthday, a thank-you gift, or just brightening up your home?"*
  - `B1`: *"Hey there! Our tulips just arrived this morning. Do you have a color palette or budget in mind?"*
  - `B2`: *"Welcome in! If you're putting together a custom bouquet, pairing sunflowers with a bit of eucalyptus looks effortless and smells amazing."*

### 4.2 Luật Nghiệp vụ (`BR-FL`)
- **`BR-FL-01`**: Thiệp lời chúc (`Gift Card`) và gói bột dưỡng hoa (`Flower Food`) luôn miễn phí; nâng cấp thêm bình gốm (`Ceramic Vase`) cộng `+$6.00`.
- **`BR-FL-02`**: Nếu khách nhắc nhà có **mèo (`cat`)**, Jordan **bắt buộc cảnh báo không dùng `White Lilies`** và gợi ý `Sunflowers`, `Roses` hoặc `Orchid` (an toàn cho mèo!).

---

## 5. Danh mục Sản phẩm (Catalog — 10 món)

| ID | Tên EN + IPA | Nghĩa VI | Giá | Dịp phù hợp / Lưu ý |
| :--- | :--- | :--- | :-: | :--- |
| `seasonal-bouquet` | **Seasonal Mixed Bouquet** `/buˈkeɪ/` | Bó hoa tươi theo mùa | `$9.20` | Tương thích baseline `bouquet` · Bright & cheerful |
| `sunflower-bunch` | **Bright Sunflower Bunch** `/ˈsʌnflaʊər/` | Bó hoa hướng dương | `$8.50` | Thank you / Get well · **Pet-friendly** |
| `red-roses` | **Classic Red Roses (Half Dozen)** | Bó 6 bông hồng đỏ | `$14.00` | Anniversary / Romance · **Pet-friendly** |
| `tulip-wrap` | **Spring Tulip Wrap** `/ˈtuːlɪp/` | Bó hoa tulip mùa xuân | `$10.00` | Birthday / Spring |
| `white-lilies` | **Fragrant White Lilies** `/ˈlɪliz/` | Bó hoa loa kèn trắng | `$11.50` | Elegant · **⚠ Toxic to cats** |
| `single-rose` | **Single Stem Rose** | 1 cành hồng gói ruy-băng | `$3.00` | Quick sweet gesture |
| `succulent` | **Potted Mini Succulent** `/ˈsʌkjələnt/` | Chậu sen đá mini | `$6.50` | Desk / Housewarming · Low maintenance |
| `orchid` | **White Orchid Pot** `/ˈɔːrkɪd/` | Chậu hoa lan trắng | `$15.00` | Elegant gift · **Pet-friendly** |
| `eucalyptus-add` | **Fresh Eucalyptus Sprigs** | Lá khuynh diệp thơm thêm vào bó | `$2.50` | Add-on greenery |
| `ceramic-vase` | **Handmade Ceramic Vase** `/veɪs/` | Bình cắm hoa gốm thủ công | `$6.00` | Optional add-on |

---

## 6. Học Tiếng Anh Thụ động & Chủ động (`A1 → B2`)

- **5 Đoạn Nghe lỏm nền**:
  1. **Chọn hoa (`A1`)**: *"Could I get a bouquet of sunflowers, please?"* → *"Of course! Would you like kraft paper or a ribbon?"* (`kraft paper`)
  2. **Hỏi dịp (`A2`)**: *"It's my mom's birthday—she loves bright colors."* → *"Tulips and sunflowers will look gorgeous together!"* (`gorgeous`)
  3. **An toàn thú cưng (`A2–B1`)**: *"Wait, are lilies okay if she has a cat?"* → *"Good catch! Lilies are toxic to cats—let's go with orchids or roses instead."* (`Good catch!`)
  4. **Chăm cây (`B1`)**: *"How often do I water this succulent?"* → *"Just once every two weeks—don't overwater it!"* (`overwater`)
  5. **Viết thiệp (`B1–B2`)**: *"What would you like me to write on the card?"* → *"Just 'Thinking of you—hope this brightens your day!'"* (`brightens your day`).
- **8 Kịch bản (`A1 → B2`)**:
  1. `fl-buy-bouquet` (**`A1`**): Mua 1 bó `Seasonal Mixed Bouquet` cơ bản.
  2. `fl-by-occasion` (**`A1`**): Nói dịp sinh nhật/cảm ơn để Jordan gợi ý loài hoa phù hợp.
  3. `fl-budget` (**`A2`**): Đặt ngân sách dưới `$10` để chọn hoa đẹp vừa túi tiền.
  4. `fl-write-card` (**`A2`**): Tự viết/đọc 1 lời chúc tiếng Anh ngắn kẹp vào bó hoa (*Happy Birthday / Thank you so much / Get well soon*).
  5. `fl-plant-care` (**`A2`**): Mua chậu `Succulent` hoặc `Orchid` và hỏi cách tưới nước + ánh sáng.
  6. `fl-pet-safe` (**`B1`**): Tặng bạn nuôi mèo → hỏi kiểm tra loài an toàn & tránh hoa `lilies`.
  7. `fl-custom-mix` (**`B1`**): Phối bó hoa riêng (ví dụ hoa hướng dương + lá `eucalyptus` + bình gốm `vase`).
  8. `fl-apology-gift` (**`B2`**): Nhờ Jordan tư vấn bó hoa tinh tế để xin lỗi hoặc chúc mừng đồng nghiệp lên chức.
- **2 Mini-Quests**: *Card Poet* (tự soạn lời chúc tiếng Anh tự nhiên dài ≥ 6 từ) & *Pet-Safe Florist* (chọn đúng hoa an toàn cho gia đình nuôi mèo).

---

## 7. Micro-Grammar, Bẫy Phát âm & Cụm từ Bản xứ
- **Grammar**: *Frequency expressions* (`once a week`, `every two weeks`) · *Purpose with `for`* (`a bouquet for my mom's birthday`).
- **Bẫy phát âm (6 từ)**: **Bouquet** `/buˈkeɪ/` (**boo-KAY**, `t` câm!) · **Vase** `/veɪs/` (giao tiếp thông dụng đọc **VAYS**) · **Orchid** `/ˈɔːrkɪd/` (**OR-kid**, `ch` đọc `/k/`!) · **Succulent** `/ˈsʌkjələnt/` · **Eucalyptus** `/ˌjuːkəˈlɪptəs/` · **Tulip** `/ˈtuːlɪp/`.
- **Cụm bản xứ**: *brighten someone's day*, *trim the stems*, *in full bloom*, *green thumb* (mát tay trồng cây!), *good catch*, *low maintenance*.

---

## 8. Hợp đồng Dữ liệu & Nghiệm thu (`AC-FL`)
- Tương thích ngược `Registry.java` (`flower-shop`, `bouquet`, `920`).
- **`AC-FL-01`**: Given người chơi nói nhà người nhận có nuôi mèo và hỏi mua `White Lilies` → When Jordan trả lời → Then cảnh báo độc với mèo và gợi ý hoa an toàn (`BR-FL-02`).
- **`AC-FL-02`**: Given người chơi hoàn tất đặt bó hoa + lời chúc → When nhận ở quầy → Then bó hoa 3D gắn chuẩn tay `ArmR` kèm thẻ lời chúc đã viết.

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #08 (`flower-shop`). |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for this existing scene. This data/render slice does not change or newly complete any shop-specific FR/AC; learning and interaction criteria keep their existing status. Live two-account verification remains pending. |
