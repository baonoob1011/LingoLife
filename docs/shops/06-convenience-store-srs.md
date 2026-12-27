# Shop SRS #06 — Corner Mart 24/7 (`convenience-store`)

- **Mã gian hàng (`buildingId`)**: `convenience-store`
- **Tên hiển thị**: Convenience Store *(Gợi ý thương hiệu: Corner Mart 24/7)*
- **Khu vực (District)**: `Food`
- **Khuôn mẫu hệ thống (Archetype)**: `RETAIL_SHOP`
- **Trình độ mục tiêu**: `A1–A2` (lõi MVP), mở rộng `B1`
- **Tài liệu nền tảng kế thừa**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v1.0` · **Ngày cập nhật**: `2026-12-23`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Hỏi vị trí kệ hàng (Asking for Aisles)**: Thành thạo *"Excuse me, which aisle are the batteries in?"* / *"Where can I find bottled water?"* và hiểu chỉ đường trong cửa hàng (*Aisle 2, on the top/bottom shelf, by the cooler*).
2. **Đọc nhãn sản phẩm & khuyến mãi**: Hiểu biển `BUY 1 GET 1 (BOGO)`, `2 FOR $5`, `EXPIRATION DATE`, `OUT OF STOCK`, đơn vị `oz / pack / bottle`.
3. **Thanh toán quầy tiện lợi tự nhiên**: Trả lời câu hỏi *"Need a bag?"* (túi tính phí `$0.10`), *"Would you like cash back?"*, *"Tap, insert, or swipe"*, kiểm tra tiền thối & xin hóa đơn.

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| 2–3 dãy kệ hàng + tủ mát nước uống + quầy thu ngân POS | Hệ thống tự quét mã vạch (Self-checkout) phức tạp |
| **Rowan Clark (Cashier)** + khách nền tự lấy đồ trên kệ ra quầy tính tiền | Mua bán đồ hạn chế độ tuổi (rượu/thuốc lá) |
| 10 món hàng hằng ngày (tương thích baseline `batteries`) + tính năng lấy hàng vào giỏ 3D | Quản lý kho nhập hàng nhiều nhà cung cấp |
| 16 Object Vocab + 5 nghe lỏm + 8 kịch bản `A1–B1` + 2 Mini-Quests | Chấm phát âm phoneme nâng cao |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Gọn gàng, sáng trắng sạch sẽ kiểu 7-Eleven / Corner Mart hiện đại; bên 3D tự do chọn phong cách & model.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance & Basket Rack** | Portal ra/vào + kệ giỏ xách tay (`shopping-basket`) | Biển `OPEN 24 HOURS / PUSH / PULL` |
| `Z-AISLE1` | **Aisle 1 — Snacks & Essentials** | Kệ 2 mặt chứa bánh snack, pin, bàn chải, ô dù, thẻ giá | Lối đi rộng không vướng collider; có biển `AISLE 1` |
| `Z-COOLER` | **Beverage Cooler Wall** | Tủ lạnh kính chứa nước suối, nước ép, cà phê đóng chai, sữa | Nhìn thấy chai nước bên trong; biển `COLD DRINKS` |
| `Z-CHECKOUT` | **Checkout Counter** | Quầy tính tiền với Rowan Clark, máy quét mã vạch, kệ kẹo gum | Điểm `talk`, máy quẹt thẻ phía khách |
| `Z-TRASH` | **Exit & Recycling Bin** | Thùng rác & cửa thoát | Biển `EXIT / THANK YOU` |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-CS-01`)
`OPEN 24 HOURS` · `AISLE 1: SNACKS & ESSENTIALS` · `AISLE 2: PERSONAL CARE & TECH` · `COLD DRINKS` · `2 FOR $5` · `CHECKOUT HERE` · `BAGS $0.10` · `ATM INSIDE` · `NO SMOKING` · `EXIT`

### 2.3 Danh sách 16 Đồ vật bắt buộc (`FR-CS-02`)
- **Hàng hóa (8)**: `aa-batteries`, `water-bottle`, `potato-chips`, `protein-bar`, `umbrella`, `usb-cable`, `hand-sanitizer`, `chewing-gum`
- **Cửa hàng & Thanh toán (8)**: `shopping-basket`, `price-scanner`, `drink-cooler`, `aisle-sign`, `promo-tag`, `card-reader`, `shopping-bag`, `receipt`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối

```mermaid
flowchart TD
  Enter["Vào Corner Mart [E] → Chuông cửa + Rowan chào"] --> Grab{"Tự đi nhặt hàng trên kệ\nhay hỏi Rowan tìm kệ?"}
  Grab -->|"Hỏi Rowan"| AskAisle["Hỏi: 'Which aisle are the batteries in?'\nRowan chỉ đúng kệ (Aisle 1, middle shelf)"] --> Pick
  Grab -->|"Tự đi xem"| Pick["Đi dọc kệ bấm [E] học từ vựng\nhoặc bấm [E] bỏ món vào giỏ/tay"]
  Pick --> Checkout["Mang hàng tới quầy CHECKOUT [E] gặp Rowan"]
  Checkout --> RingUp["Rowan quét từng món → Hỏi: 'Need a bag?' & 'Cash or card?'"]
  RingUp --> Pay["Thanh toán → Trừ ví + Hiện Hóa đơn (có Tax 8% + Bag fee nếu chọn)"]
  Pay --> Bag["Nhận túi đồ 3D cầm tay ArmR → Rời quán → Exit Learning Summary"]
```

---

## 4. Hồ sơ NPC & Luật Nghiệp vụ (`BR-CS`)

### 4.1 NPC Chính: **Rowan Clark — Convenience Store Cashier**
- **Tính cách**: Thẳng thắn, thực tế, hiệu quả kiểu nhân viên ca trực (`26 tuổi`), nói ngắn gọn đúng trọng tâm nhưng nhiệt tình chỉ kệ khi khách tìm không ra (*"Aisle two, right next to the phone cables!"*).
- **Thích ứng CEFR**:
  - `A1`: *"Hi! Need help finding something? Or ready to check out?"*
  - `A2`: *"Hey there! Did you find everything okay? Would you like a bag for ten cents?"*
  - `B1`: *"Evening! Those chips are actually two for five today if you wanna grab a second bag. Cash or card?"*

### 4.2 Luật Nghiệp vụ (`BR-CS`)
- **`BR-CS-01`**: Khuyến mãi `2 FOR $5` áp dụng tự động khi mua 2 gói `Potato Chips` (bình thường `$3.00`/gói → giảm `$1.00`).
- **`BR-CS-02`**: Túi đựng cộng thêm `$0.10` nếu khách đồng ý; miễn phí nếu khách từ chối (*"No bag, thanks"*).
- **`BR-CS-03`**: Thu ngân phải biết đúng số kệ (`Aisle 1`, `Aisle 2`, `Cold Drinks Cooler`) của từng sản phẩm trong Catalog — không chỉ sai vị trí.

---

## 5. Danh mục Sản phẩm (Catalog — 10 món)

| ID | Tên EN + IPA | Nghĩa VI | Giá | Vị trí kệ | Ghi chú |
| :--- | :--- | :--- | :-: | :--- | :--- |
| `batteries` | **AA Batteries (4-Pack)** `/ˈbætəriz/` | Pin tiểu AA (vỉ 4 viên) | `$3.50` | Aisle 2 | Tương thích baseline `batteries` |
| `water` | **Spring Water (16 oz)** `/sprɪŋ ˈwɔːtər/` | Nước suối chai lạnh | `$1.75` | Cold Drinks | Cold cooler |
| `chips` | **Sea Salt Potato Chips** `/pəˈteɪtoʊ tʃɪps/` | Khoai tây lát muối biển | `$3.00` | Aisle 1 | **Promo: 2 for `$5.00`** |
| `protein-bar` | **Peanut Butter Protein Bar** | Thanh năng lượng bơ đậu phộng | `$2.50` | Aisle 1 | *Contains Nuts* |
| `iced-coffee` | **Bottled Cold Brew** | Cà phê đóng chai ướp lạnh | `$3.75` | Cold Drinks | Cold cooler |
| `usb-cable` | **USB-C Charging Cable** | Dây sạc điện thoại USB-C | `$7.50` | Aisle 2 | Behind/near checkout |
| `umbrella` | **Compact Travel Umbrella** | Ô gấp gọn đi mưa | `$8.00` | Aisle 2 | Rainy day item |
| `sanitizer` | **Pocket Hand Sanitizer** | Gel rửa tay khô mini | `$2.25` | Aisle 2 | Personal care |
| `gum` | **Mint Chewing Gum** | Kẹo cao su bạc hà | `$1.50` | Checkout | Impulse rack |
| `bandages` | **Adhesive Bandages (Box)** | Hộp băng cá nhân | `$3.25` | Aisle 2 | First aid |

---

## 6. Học Tiếng Anh Thụ động & Chủ động (`A1 → B1`)

- **5 Đoạn Nghe lỏm nền**:
  1. **Kệ hàng (`A1`)**: *"Excuse me, where are the AA batteries?"* → *"Aisle two, middle shelf, right by the charging cables."* (`middle shelf`)
  2. **Khuyến mãi (`A2`)**: *"Heads up, those chips are two for five today!"* → *"Oh nice, let me grab another bag."* (`Heads up` = báo trước cho bạn biết!)
  3. **Quầy tính tiền (`A2`)**: *"Did you find everything alright?"* → *"Yes, thanks! No bag needed—I'll toss it in my backpack."* (`No bag needed`)
  4. **Hỏi ATM (`A2–B1`)**: *"Is there an ATM in here?"* → *"Yep, right in the back corner next to the drink cooler."* (`back corner`)
  5. **Đổi tiền lẻ (`B1`)**: *"Could you break a twenty for me?"* → *"Sure, how do you want it—fives and ones?"* (`break a twenty` = đổi tờ 20 đô ra tiền lẻ!).
- **8 Kịch bản (`A1 → B1`)**:
  1. `cs-find-item` (**`A1`**): Hỏi tìm `AA batteries` ở kệ nào, đi lấy và thanh toán.
  2. `cs-quick-snack` (**`A1`**): Mua 1 chai nước lạnh + 1 gói khoai tây chiên.
  3. `cs-bag-question` (**`A1`**): Trả lời câu hỏi *"Need a bag?"* và thanh toán bằng thẻ không chạm (`tap`).
  4. `cs-promo-deal` (**`A2`**): Hỏi rõ khuyến mãi `2 for $5` và lấy thêm gói thứ 2 để tiết kiệm.
  5. `cs-rainy-day` (**`A2`**): Trời sắp mưa — hỏi mua ô gấp (`umbrella`) và hỏi giá trước khi trả.
  6. `cs-break-bill` (**`B1`**): Trả bằng tờ `$20` và nhờ đổi thêm tiền lẻ (`break a twenty` / `change in ones`).
  7. `cs-price-check` (**`B1`**): Quét ra giá khác thẻ niêm yết → hỏi lịch sự thu ngân kiểm tra lại (`price check`).
  8. `cs-out-of-stock` (**`B1`**): Loại dây sạc muốn mua hết hàng → hỏi khi nào có lại (`restock`) hoặc chọn món thay thế.
- **2 Mini-Quests**: *Aisle Navigator* (tìm đúng 3 món ở 3 khu khác nhau theo chỉ dẫn của Rowan) & *Smart Shopper* (tận dụng ưu đãi `2 for $5` và từ chối túi nhựa tiết kiệm `$0.10`).

---

## 7. Micro-Grammar, Bẫy Phát âm & Cụm từ Bản xứ
- **Grammar**: *Prepositions of location in stores* (**in** Aisle 2, **on** the top shelf, **next to** the cooler) · *Quantifiers* (`a pack of`, `a bottle of`, `a box of`).
- **Bẫy phát âm (6 từ)**: **Aisle** `/aɪl/` (đọc là **AIL** — cả `s` lẫn `e` câm!) · **Batteries** `/ˈbætəriz/` · **Sanitizer** `/ˈsænɪtaɪzər/` · **Receipt** `/rɪˈsiːt/` · **Coupon** `/ˈkuːpɒn/` · **Umbrella** `/ʌmˈbrelə/`.
- **Cụm bản xứ**: *which aisle?*, *heads up*, *break a twenty*, *cash back*, *price check*, *restock*, *I have my own bag*.

---

## 8. Hợp đồng Dữ liệu & Nghiệm thu (`AC-CS`)
- Tương thích ngược `Registry.java` (`convenience-store`, `batteries`, `350`).
- **`AC-CS-01`**: Given người chơi mua 2 gói `Potato Chips` → When tính tiền → Then hệ thống tự áp ưu đãi `2 for $5.00` thay vì `$6.00` (`BR-CS-01`).
- **`AC-CS-02`**: Given người chơi hỏi vị trí `AA batteries` → When Rowan trả lời → Then chỉ chính xác `Aisle 2` khớp vị trí 3D trong cửa hàng.

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #06 (`convenience-store`). |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for this existing scene. This data/render slice does not change or newly complete any shop-specific FR/AC; learning and interaction criteria keep their existing status. Live two-account verification remains pending. |
