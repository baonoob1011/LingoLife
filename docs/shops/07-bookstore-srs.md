# Shop SRS #07 — Oakleaf Bookstore (`bookstore`)

- **Mã gian hàng (`buildingId`)**: `bookstore`
- **Tên hiển thị**: Bookstore *(Gợi ý thương hiệu: Oakleaf Bookstore)*
- **Khu vực (District)**: `Food`
- **Khuôn mẫu hệ thống (Archetype)**: `RETAIL_SHOP`
- **Trình độ mục tiêu**: `A2–B1` (lõi MVP), hỗ trợ `A1` và mở rộng `B2`
- **Tài liệu nền tảng kế thừa**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v1.0` · **Ngày cập nhật**: `2026-12-23`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Giao tiếp tìm sách theo thể loại & sở thích**: Phân biệt **fiction / non-fiction**, **paperback / hardcover**, **bestseller / mystery / sci-fi / travel / self-help / graded readers**.
2. **Hỏi tư vấn quà tặng & dịch vụ nhà sách**: Nhờ nhân viên giới thiệu sách theo gu người đọc, hỏi gói quà (*gift wrap*) và hóa đơn quà tặng (*gift receipt* — che giá tiền!).
3. **Đọc hiểu bìa sách & biển mục**: Đọc *Staff Picks* (thẻ ghi chú giới thiệu sách ngắn của nhân viên), *New Releases*, *20% Off*.

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| 4 kệ thể loại + bàn `Staff Picks` + góc ghế đọc thử + quầy thu ngân | Đọc nguyên toàn văn cuốn sách 200 trang trong game |
| **Rowan Miller (Bookseller)** + khách nền tự duyệt kệ & ngồi đọc sách | Đặt in sách theo yêu cầu |
| 10 đầu sách thật (tương thích baseline `paperback`) + thẻ giới thiệu ngắn (`blurb`) | Hệ thống bán sách cũ đổi điểm |
| 16 Object Vocab + 5 nghe lỏm + 8 kịch bản `A1–B2` + 2 Quests + cầm sách/túi sách 3D | Chấm phát âm nâng cao |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Ấm áp, yên tĩnh kiểu hiệu sách độc lập với kệ gỗ và ghế bành đọc sách; bên 3D tự do chọn phong cách & model.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance** | Portal ra/vào | Biển `OPEN / PUSH / PULL / EXIT` |
| `Z-PICKS` | **Staff Picks & Bestsellers Table** | Bàn trưng bày sách nổi bật ngay giữa lối vào | Các cuốn sách có điểm inspect xem `blurb` & giá |
| `Z-SHELVES` | **4 Genre Bookshelves** | Kệ *Fiction*, *Non-Fiction*, *Travel & Lifestyle*, *English Learners* | Biển phân loại thể loại rõ ràng |
| `Z-READ` | **Reading Corner (2 ghế êm)** | Cho phép người chơi ngồi đọc lướt tóm tắt sách | `seatPos / standPos` |
| `Z-DESK` | **Bookseller Counter & Gift Wrap** | Quầy thanh toán với Rowan Miller, máy tra cứu tồn kho & giấy gói quà | Điểm `talk`, máy tính tra sách hướng về Rowan |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-BS-01`)
`OPEN` · `STAFF PICKS` · `NEW RELEASES` · `FICTION` · `NON-FICTION` · `TRAVEL & LIFESTYLE` · `ENGLISH LEARNERS` · `PAPERBACKS & HARDCOVERS` · `COMPLIMENTARY GIFT WRAP` · `CHECKOUT & INFO`

### 2.3 Danh sách 16 Đồ vật bắt buộc (`FR-BS-02`)
- **Sách & Đọc (8)**: `paperback-book`, `hardcover-book`, `travel-guide`, `mystery-novel`, `english-dictionary`, `bookmark`, `staff-pick-card`, `reading-chair`
- **Hiệu sách & Dịch vụ (8)**: `bookshelf`, `bestseller-table`, `lookup-computer`, `gift-wrap-roll`, `tote-bag`, `price-sticker`, `cash-register`, `gift-receipt`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối

```mermaid
flowchart TD
  Enter["Vào Oakleaf Bookstore [E] → Rowan Miller chào nhẹ nhàng"] --> Browse["Duyệt bàn Staff Picks & 4 kệ thể loại\nBấm [E] đọc tóm tắt ngắn (blurb) & học 16 từ vựng"]
  Browse --> Talk["Tới quầy INFO/CHECKOUT [E] nói chuyện với Rowan"]
  Talk --> Need{"Mục đích?"}
  Need -->|"Hỏi tư vấn"| Rec["Kể gu đọc / mua tặng ai → Rowan gợi ý đúng đầu sách + chỉ kệ"]
  Need -->|"Mua ngay"| Buy["Chọn sách · Paperback/Hardcover · Gói quà / Gift Receipt"]
  Rec --> Buy
  Buy --> Pay["Thanh toán → Nhận túi sách 3D cầm tay ArmR"]
  Pay --> Read{"Ngồi đọc thử\nhay rời quán?"}
  Read -->|"Ngồi góc đọc"| Lounge["Ngồi ghế Reading Corner xem review sách"] --> Exit["Rời quán → Exit Learning Summary"]
  Read -->|"Về ngay"| Exit
```

---

## 4. Hồ sơ NPC & Luật Nghiệp vụ (`BR-BS`)

### 4.1 NPC Chính: **Rowan Miller — Bookseller**
- **Tính cách**: Tinh tế, yêu sách, nói chuyện nhẹ nhàng thông minh (`31 tuổi`), rất thích hỏi gu đọc của khách (*"What's the last book you really enjoyed?"*) rồi gợi ý cực trúng ý, luôn sẵn sàng gói quà miễn phí.
- **Thích ứng CEFR**:
  - `A1`: *"Hi! Looking for a story book or an English study book?"*
  - `A2`: *"Welcome to Oakleaf! Let me know if you're looking for a specific title or want a recommendation."*
  - `B1`: *"Hey there! Are you in the mood for a fast-paced mystery, or something relaxing like a travel memoir?"*
  - `B2`: *"Welcome in! If you like character-driven fiction, our new Staff Pick on the front table is a real page-turner."*

### 4.2 Luật Nghiệp vụ (`BR-BS`)
- **`BR-BS-01`**: Gói quà (`Gift Wrap`) và `Gift Receipt` đều **miễn phí** (`$0.00`); bản `Hardcover` cộng `+$6.00` so với bản `Paperback`.
- **`BR-BS-02`**: Nếu khách hỏi cuốn sách đang `inStock = false`, Rowan đề xuất **đặt giữ giúp (special order)** trong 3 ngày hoặc gợi ý cuốn cùng thể loại có sẵn trên kệ.

---

## 5. Danh mục Sản phẩm (Catalog — 10 đầu sách)

| ID | Tên sách (EN) | Thể loại | Định dạng | Giá | Tóm tắt tiếng Anh ngắn (Blurb) |
| :--- | :--- | :--- | :--- | :-: | :--- |
| `paperback-mystery` | **Midnight on Maple Street** | Fiction · Mystery | Paperback | `$6.00` | Tương thích baseline `paperback` · *A cozy small-town mystery.* |
| `scifi-novel` | **Stars Over Oregon** | Fiction · Sci-Fi | Paperback | `$9.50` | *A hopeful journey across distant worlds.* |
| `short-stories` | **Easy Everyday Short Stories** | English Learners | Paperback | `$8.00` | *12 everyday stories written for A2–B1 learners.* |
| `phrasal-verbs` | **Everyday Phrasal Verbs** | English Learners | Paperback | `$11.00` | *Master 150 real-life expressions used in everyday life.* |
| `travel-usa` | **Scenic Road Trips** | Travel & Lifestyle | Paperback | `$12.50` | *Hidden cafes, national parks, and scenic highways.* |
| `cookbook` | **Sunday Morning Baking** | Non-Fiction · Food | Hardcover | `$16.00` | *Simple homemade pies, pancakes, and sourdough.* |
| `memoir` | **Coffee & Rain in Seattle** | Non-Fiction · Memoir | Paperback | `$10.50` | *A warm story about starting fresh in a new city.* |
| `habit-guide` | **Tiny Daily Habits** | Non-Fiction · Self-Help | Hardcover | `$15.00` | *Practical science for building lasting study routines.* |
| `bookmark-set` | **Brass Leaf Bookmark** | Accessory | Item | `$2.50` | *A sleek keepsake for avid readers.* |
| `tote-bag` | **Oakleaf Canvas Tote Bag** | Accessory | Item | `$7.00` | *Reusable cotton book tote.* |

---

## 6. Học Tiếng Anh Thụ động & Chủ động (`A1 → B2`)

- **5 Đoạn Nghe lỏm nền**:
  1. **Kệ sách (`A2`)**: *"Do you have this novel in paperback?"* → *"Let me check—yes, right on the bottom shelf, six dollars."* (`in paperback`)
  2. **Tư vấn (`A2–B1`)**: *"I'm looking for a gift for my sister—she loves mysteries."* → *"Ooh, Midnight on Maple Street is a huge Staff Pick!"* (`Staff Pick`)
  3. **Gói quà (`B1`)**: *"Could you gift-wrap this and include a gift receipt?"* → *"Happily! No price shown, and she can exchange it anytime."* (`gift receipt`)
  4. **Góc đọc (`B1–B2`)**: *"Have you read this one? Is it any good?"* → *"Totally—I couldn't put it down!"* (`couldn't put it down` = hay đến mức không đặt xuống được!).
  5. **Đặt hàng (`B2`)**: *"Looks like we're out of the hardcover, but I can order it in for you by Friday."* (`order it in`).
- **8 Kịch bản (`A1 → B2`)**:
  1. `bs-buy-paperback` (**`A1`**): Mua 1 cuốn `paperback` cơ bản và hỏi giá.
  2. `bs-find-section` (**`A1`**): Hỏi khu sách học tiếng Anh (`English Learners section`) ở đâu.
  3. `bs-ask-recommend` (**`A2`**): Nói thể loại mình thích (`mystery / travel / short stories`) và nhờ Rowan giới thiệu.
  4. `bs-paperback-vs-hard` (**`A2`**): So sánh bản `paperback` và `hardcover` để chọn bản nhẹ/rẻ hơn.
  5. `bs-gift-wrap` (**`A2`**): Mua sách tặng sinh nhật bạn, nhờ gói quà miễn phí (`gift-wrap`) + xin `gift receipt`.
  6. `bs-out-of-stock` (**`B1`**): Cuốn muốn tìm hết hàng → hỏi đặt trước (`special order`) và bao lâu có.
  7. `bs-exchange-book` (**`B1`**): Đem 1 cuốn sách kèm `gift receipt` ra đổi sang thể loại khác.
  8. `bs-book-chat` (**`B2`**): Thảo luận nhanh về 1 cuốn sách hay (*page-turner, plot twist, character-driven*).
- **2 Mini-Quests**: *Staff Pick Explorer* (đọc 3 thẻ `Staff Picks` & chọn mua 1 cuốn) & *Thoughtful Gift* (mua sách + bookmark, yêu cầu gói quà + gift receipt).

---

## 7. Micro-Grammar, Bẫy Phát âm & Cụm từ Bản xứ
- **Grammar**: *Defining preferences* (`I'm into ...`, `I'm in the mood for ...`) · *Indirect questions* (`Could you tell me where the travel section is?`).
- **Bẫy phát âm (6 từ)**: **Genre** `/ˈʒɑːnrə/` (**ZHAHN-rə**, không đọc *gen-re*!) · **Memoir** `/ˈmemwɑːr/` (**MEM-wahr**) · **Author** `/ˈɔːθər/` · **Mystery** `/ˈmɪstəri/` · **Receipt** `/rɪˈsiːt/` · **Aisle / Section** `/ˈsekʃən/`.
- **Cụm bản xứ**: *page-turner* (sách cuốn hút), *couldn't put it down*, *in paperback*, *staff pick*, *gift receipt*, *in the mood for*, *bookworm* (mọt sách).

---

## 8. Hợp đồng Dữ liệu & Nghiệm thu (`AC-BS`)
- Tương thích ngược `Registry.java` (`bookstore`, `paperback`, `600`).
- **`AC-BS-01`**: Given người chơi hỏi sách học tiếng Anh mức A2 → When Rowan phản hồi → Then gợi ý chính xác `Easy Everyday Short Stories` (`$8.00`) hoặc `Everyday Phrasal Verbs` (`$11.00`).
- **`AC-BS-02`**: Given người chơi yêu cầu gói quà + `gift receipt` → When hoàn tất → Then phí gói quà = `$0.00` (`BR-BS-01`) và hóa đơn quà tặng không hiển thị giá tiền.

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #07 (`bookstore`). |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for this existing scene. This data/render slice does not change or newly complete any shop-specific FR/AC; learning and interaction criteria keep their existing status. Live two-account verification remains pending. |
