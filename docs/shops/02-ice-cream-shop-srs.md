# Shop SRS #02 — Scoop & Cone Creamery (`ice-cream-shop`)

- **Mã gian hàng (`buildingId`)**: `ice-cream-shop`
- **Tên hiển thị**: Ice Cream Shop *(Gợi ý thương hiệu: Scoop & Cone Creamery)*
- **Khu vực (District)**: `Food`
- **Khuôn mẫu hệ thống (Archetype)**: `FNB_SHOP`
- **Trình độ mục tiêu**: `A1–A2` (lõi MVP), mở rộng `B1`
- **Tài liệu nền tảng kế thừa**: Tuân thủ toàn bộ quy chuẩn hệ thống trong [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v1.0` · **Ngày cập nhật**: `2026-12-23`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Gọi kem tự nhiên**: Nói thành thạo số viên (*single / double / triple scoop*), hình thức đựng (*in a cup / sugar cone / waffle cone*), vị kem và topping.
2. **Xin nếm thử lịch sự**: Dùng cấu trúc đặc trưng tiệm kem *"Could I sample the pistachio?"* / *"Can I try a taste of...?"*.
3. **Mô tả hương vị & kết cấu**: Dùng tính từ tự nhiên (*creamy, rich, tangy, refreshing, crunchy, dairy-free*).
4. **Hỏi dị ứng & thanh toán**: Kiểm tra sữa/hạt (*dairy-free sorbet, nut-free*), đọc bảng giá topping tính thêm và hóa đơn.

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| Vào/ra cửa `[E]`, 10 vị/món kem + 5 topping + tùy chọn cup/cone | Tự tay múc kem bằng mini-game vật lý |
| **Avery Miller (Server)** + khách nền tự vào thử vị & mua kem | Đặt bánh kem sinh nhật tùy biến |
| 16 Object Vocab + 5 nghe lỏm nền + 8 kịch bản `A1–B1` + 2 Mini-Quests | Xe kem lưu động ngoài phố |
| Nhận cây kem / ly kem 3D cầm tay, ăn `[G]` (3 lần) & vứt ly/giấy rác | Chấm phát âm nâng cao chưa có engine thật |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Tiệm kem sáng sủa, vui tươi, quầy kính thấp dễ nhìn các khay kem màu sắc; bên 3D toàn quyền chọn phong cách & model.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance** | Portal ra/vào Maple Street | Cửa `OPEN / PUSH / PULL`, `EXIT` |
| `Z-FREEZER` | **Ice Cream Display Freezer** | Tủ kính đông chứa các khay vị kem + nhãn dị ứng | Mặt kính trong nhìn rõ tên vị & giá |
| `Z-TOPPING` | **Topping & Cone Station** | Khu chứa ốc quế, khay topping, thìa thử vị | Điểm inspect học từ vựng topping/dụng cụ |
| `Z-POS` | **Cashier Counter** | Quầy giao tiếp với Avery Miller + POS + đầu thẻ | Điểm `talk` thuận tiện, POS hướng về nhân viên |
| `Z-SEAT` | **Seating Nook (2 bàn tròn)** | Ngồi ăn kem & nghe lỏm bạn bè trò chuyện | Tối thiểu 2 ghế có `seatPos / standPos` |
| `Z-TRASH` | **Napkin & Trash Station** | Khăn giấy, thìa nhựa & thùng rác | Điểm `[E]` bỏ ly/giấy bọc nhận `+10 XP` |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-IC-01`)
`OPEN` · `PUSH / PULL` · `EXIT` · `ORDER HERE` · `FLAVORS OF THE DAY` · `FREE SAMPLES — JUST ASK!` · `CUP OR CONE` · `TOPPINGS +$0.75` · `DAIRY-FREE SORBET` · `CONTAINS NUTS` · `NAPKINS & SPOONS` · `TRASH / RECYCLE`

### 2.3 Danh sách 16 Đồ vật bắt buộc có Điểm neo (`FR-IC-02`)
- **Sản phẩm & Đựng (6)**: `ice-cream-tub`, `waffle-cone`, `sugar-cone`, `ice-cream-cup`, `sorbet-tub`, `milkshake-glass`
- **Dụng cụ & Topping (6)**: `ice-cream-scoop`, `tasting-spoon`, `sprinkles-jar`, `fudge-dispenser`, `waffle-maker`, `freezer-case`
- **Thanh toán & Tiện ích (4)**: `flavor-board`, `cash-register`, `napkin-holder`, `trash-bin`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối

```mermaid
flowchart TD
  Enter["Vào cửa [E] → Avery Miller chào"] --> Browse["Xem tủ kem & bấm [E] học 16 đồ vật\nNghe lỏm khách xin thử vị"]
  Browse --> Talk["Bấm [E] tại quầy nói chuyện với Avery"]
  Talk --> Sample{"Xin nếm thử vị?"}
  Sample -->|"Có"| Taste["Avery đưa thìa thử vị + mô tả hương vị"] --> Order
  Sample -->|"Không"| Order["Chọn: Vị · Số viên · Cup/Cone · Topping"]
  Order --> Pay["Thanh toán thẻ/tiền mặt (đủ số dư ví)"]
  Pay --> Scoop["Avery quay sang tủ kem múc & rắc topping (3s)"]
  Scoop --> Hold["Nhận cây kem/ly kem 3D cầm sát tay ArmR"]
  Hold --> Eat["Ngồi bàn hoặc vừa đi vừa ăn [G] (3 lần)\n→ Bỏ ly/giấy ở thùng rác (+10 XP)"] --> Exit["Rời quán → Exit Learning Summary"]
```

- **`FR-IC-03` — Tương tác xin thử vị (`Sample Flow`)**: Trước khi mua, người chơi có thể yêu cầu thử tối đa 2 vị miễn phí; Avery phản hồi mô tả hương vị & thành phần dị ứng của vị đó.
- **`FR-IC-04` — Sinh đúng hình dáng 3D**: Mua `cone` sinh ốc quế có đúng màu viên kem; mua `cup` sinh ly giấy kèm thìa; cầm sát tay `ArmR`, giảm dần kích thước sau mỗi lần bấm `[G]` ăn.

---

## 4. Hồ sơ NPC & Luật Nghiệp vụ (`BR-IC`)

### 4.1 NPC Chính: **Avery Miller — Ice Cream Server**
- **Tính cách**: Hoạt bát, trẻ trung (`22 tuổi`, nhân viên bán thời gian năng động), thích gợi ý cách phối 2 vị hợp nhau (*"Strawberry and dark chocolate go great together!"*), cực kiên nhẫn khi khách phân vân.
- **Giọng nói**: Giọng trẻ trung, vui vẻ (`en-US`).
- **Hành vi**: `IDLE_CLEANING` (lau quầy/kiểm tủ) → `GREETING` → `SAMPLING` (múc thìa thử) → `SCOOPING` (cúi múc kem ở tủ đông) → `SERVING`.
- **Thích ứng CEFR**:
  - `A1`: *"Hi! What flavor would you like? Cup or cone?"*
  - `A2`: *"Welcome in! Want to try a free sample before you decide?"*
  - `B1`: *"Hey! Our salted caramel just came out fresh. Are you thinking a single scoop or feeling like a double today?"*

### 4.2 NPC Phụ: **Khách nền (`Leo`, `Mia`)**
Tự bước vào nhìn tủ kem → hỏi thử 1 vị → gọi 1 cây kem → nhận kem cầm tay `ArmR` → ngồi bàn trò chuyện hoặc bước ra phố.

### 4.3 Luật Nghiệp vụ (`BR-IC`)
- **`BR-IC-01`**: Chỉ bán đúng bảng giá Mục 5; nâng lên `waffle cone` cộng `+$1.00`, mỗi topping cộng `+$0.75`, thuế `8%`.
- **`BR-IC-02`**: Giới hạn tối đa **2 lần thử vị miễn phí/lượt** (lần thứ 3 Avery cười khéo nhắc chọn món chính).
- **`BR-IC-03`**: Nếu khách báo dị ứng sữa (`lactose intolerant / dairy-free`), chỉ được gợi ý `Mango Sorbet` hoặc `Raspberry Sorbet`.

---

## 5. Danh mục Sản phẩm & Tùy chỉnh (Catalog)

| ID | Tên EN + IPA | Nghĩa VI | Giá gốc (1 scoop) | Mô tả & Dị ứng |
| :--- | :--- | :--- | :-: | :--- |
| `vanilla` | **Vanilla Bean** `/vəˈnɪlə biːn/` | Vani hạt tự nhiên | `$3.20` | Creamy, classic · *Dairy* (tương thích baseline `vanilla scoop`) |
| `chocolate` | **Belgian Chocolate** `/ˈtʃɒklət/` | Sô-cô-la Bỉ đậm | `$3.50` | Rich, fudgy · *Dairy* |
| `strawberry` | **Fresh Strawberry** `/ˈstrɔːberi/` | Dâu tây tươi | `$3.50` | Sweet, fruity chunks · *Dairy* |
| `mint-chip` | **Mint Chocolate Chip** `/mɪnt tʃɪp/` | Bạc hà vụn sô-cô-la | `$3.75` | Cool, refreshing, crunchy · *Dairy* |
| `cookies-cream` | **Cookies & Cream** `/ˈkʊkiz ænd kriːm/` | Bánh quy kem | `$3.75` | Creamy with Oreo crumbs · *Dairy, Wheat* |
| `pistachio` | **Roasted Pistachio** `/pɪˈstæʃioʊ/` | Hạt dẻ cười rang | `$4.00` | Nutty, lightly salted · *Dairy, **Nuts*** |
| `salted-caramel` | **Salted Caramel** `/ˈsɔːltɪd ˈkærəməl/` | Caramen muối biển | `$3.75` | Sweet & savory swirl · *Dairy* |
| `mango-sorbet` | **Mango Sorbet** `/ˈmæŋɡoʊ sɔːrˈbeɪ/` | Kem tuyết xoài | `$3.75` | Tangy, bright · **`Dairy-Free · Vegan`** |
| `milkshake` | **Classic Milkshake** `/ˈmɪlkʃeɪk/` | Sữa lắc kem tươi | `$5.50` | Thick, whipped cream · *Dairy* |
| `sundae` | **Hot Fudge Sundae** `/ˈsʌndeɪ/` | Kem ly sốt sô-cô-la nóng | `$6.00` | 2 scoops + fudge + cherry · *Dairy* |

- **Tùy chỉnh**: `Double scoop (+$1.75)` · `Cup (Free)` / `Sugar cone (Free)` / `Waffle cone (+$1.00)` · **Toppings (`+$0.75` mỗi loại)**: `Rainbow sprinkles`, `Hot fudge`, `Crushed peanuts`, `Whipped cream`, `Fresh berries`.

---

## 6. Học Tiếng Anh Thụ động Chuyên sâu

### 6.1 Hóa đơn mẫu thật
`1x Double Scoop (Mint Chip + Vanilla) $5.50` · `+ Waffle Cone $1.00` · `+ Rainbow Sprinkles $0.75` · `Subtotal $7.25` · `Tax (8%) $0.58` · `TOTAL $7.83`.

### 6.2 Kho 16 Từ vựng Đồ vật (Object Vocabulary)
| # | Object ID | Từ EN + IPA | Loại | Nghĩa VI | Câu ví dụ | Cụm thực tế | Từ liên quan |
| :-: | :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| 1 | `ice-cream-tub` | **Flavor tub** `/ˈfleɪvər tʌb/` | n | Khay kem lớn | *Each flavor tub is chilled in the freezer case.* | *pick a flavor* | batch, scoop, chilled |
| 2 | `waffle-cone` | **Waffle cone** `/ˈwɒfəl koʊn/` | n | Ốc quế tổ ong lớn | *We bake our waffle cones fresh every afternoon.* | *in a waffle cone* | crispy, cone, homemade |
| 3 | `sugar-cone` | **Sugar cone** `/ˈʃʊɡər koʊn/` | n | Ốc quế giòn nhỏ | *A single scoop fits nicely in a sugar cone.* | *cup or cone?* | crunchy, sweet, cone |
| 4 | `ice-cream-cup` | **Ice cream cup** `/kʌp/` | n | Ly đựng kem | *Can I get mine in a cup so it doesn't drip?* | *in a cup, please* | bowl, spoon, mess-free |
| 5 | `sorbet-tub` | **Sorbet** `/sɔːrˈbeɪ/` | n | Kem trái cây không sữa | *Mango sorbet is completely dairy-free and refreshing.* | *dairy-free sorbet* | vegan, fruity, tangy |
| 6 | `milkshake-glass` | **Milkshake** `/ˈmɪlkʃeɪk/` | n | Sữa lắc kem | *He ordered a thick chocolate milkshake with whipped cream.* | *blend a milkshake* | smoothie, straw, thick |
| 7 | `ice-cream-scoop` | **Scoop** `/skuːp/` | n/v | Muỗng múc / 1 viên kem | *I'll have a double scoop of vanilla and strawberry.* | *single / double scoop* | scoop out, portion |
| 8 | `tasting-spoon` | **Tasting spoon** `/ˈteɪstɪŋ spuːn/` | n | Thìa nhỏ nếm thử | *She handed me a pink tasting spoon for the pistachio.* | *try a sample* | sample, taste, try |
| 9 | `sprinkles-jar` | **Sprinkles** `/ˈsprɪŋkəlz/` | n (pl) | Cốm màu rắc kem | *Kids always love rainbow sprinkles on top.* | *add sprinkles on top* | toppings, garnish, colorful |
| 10 | `fudge-dispenser` | **Hot fudge** `/hɒt fʌdʒ/` | n | Sốt sô-cô-la nóng | *Drizzle some hot fudge over the vanilla ice cream.* | *hot fudge sundae* | syrup, caramel, drizzle |
| 11 | `waffle-maker` | **Waffle iron** `/ˈwɒfəl ˈaɪərn/` | n | Máy ép bánh ốc quế | *That sweet smell comes from the waffle iron.* | *freshly pressed* | batter, crispy, warm |
| 12 | `freezer-case` | **Display freezer** `/ˈfriːzər keɪs/` | n | Tủ đông trưng bày | *Lean in to see all ten flavors in the display freezer.* | *keep frozen* | melt, chilled, temperature |
| 13 | `flavor-board` | **Flavor board** `/ˈfleɪvər bɔːrd/` | n | Bảng danh sách vị | *Check the flavor board for today's seasonal specials.* | *flavor of the day* | menu, seasonal, special |
| 14 | `cash-register` | **Register** `/ˈredʒɪstər/` | n | Quầy tính tiền | *You can tap your phone right at the register.* | *ring you up* | pay, card, change |
| 15 | `napkin-holder` | **Napkin** `/ˈnæpkɪn/` | n | Khăn giấy | *Grab extra napkins—ice cream melts fast in the sun!* | *it's melting* | drip, sticky, wipe |
| 16 | `trash-bin` | **Trash bin** `/træʃ bɪn/` | n | Thùng rác | *Drop your tasting spoon in the small trash bin.* | *toss it in* | recycle, clean up |

### 6.3 Năm Đoạn Nghe lỏm nền (Spatial Ambient Listening)
1. **Tủ kem (`A1`)**: *"Can I sample the salted caramel?"* → *"Of course! Here you go—super creamy with a hint of sea salt."* → *Cụm hay*: **`a hint of ...`** (thoảng nhẹ vị…).
2. **Quầy chọn (`A1`)**: *"Double scoop in a waffle cone, please—one mint chip, one chocolate."* → *"Awesome combo! Any toppings on that?"* → *Cụm hay*: **`Awesome combo!`** (Phối vị đỉnh quá!).
3. **Dị ứng sữa (`A2`)**: *"Do you have anything dairy-free?"* → *"Yep! Our mango sorbet is 100% vegan and super refreshing."* → *Cụm hay*: **`dairy-free`**, **`refreshing`**.
4. **Bàn ngồi (`A2–B1`)**: *"Hurry up and eat it, it's dripping down the cone!"* → *"Haha, pass me a napkin!"* → *Cụm hay*: **`dripping down`** (chảy ròng ròng), **`pass me ...`**.
5. **Cuối quầy (`B1`)**: *"Wait, is there an extra charge for the waffle cone?"* → *"Yeah, waffle cones are a dollar extra, sugar cones are free."* → *Cụm hay*: **`an extra charge`** (phụ thu).

---

## 7. Chương trình Học Chủ động (`A1 → B1`)

### 7.1 Cẩm nang 60 giây & Lỗi hay mắc
- **4 bước**: Xin thử vị (`Could I sample...?`) → Chọn viên & vị (`A double scoop of...`) → Chọn đựng & topping (`In a waffle cone with sprinkles`) → Thanh toán.
- ❌ *"I want two ice cream."* → ✅ *"Could I get a double scoop, please?"*
- ❌ *"Give me try."* → ✅ *"Could I try a sample of pistachio?"*

### 7.2 Bộ 8 Kịch bản Thực tế (`A1 → B1`)
1. `ic-basic-scoop` (**`A1`**): Gọi 1 viên kem `vanilla scoop` trong ly hay ốc quế.
2. `ic-sample-first` (**`A1`**): Xin thử 2 vị trước khi chốt mua 1 vị mình thích.
3. `ic-double-combo` (**`A2`**): Phối 2 vị (`double scoop`) + chọn `waffle cone` + 1 topping.
4. `ic-dairy-free` (**`A2`**): Báo bị dị ứng sữa (`lactose intolerant`) → hỏi và chọn `Mango Sorbet`.
5. `ic-nut-check` (**`A2`**): Tránh dị ứng hạt (`pistachio` & `crushed peanuts`) khi chọn sundae.
6. `ic-milkshake` (**`A2`**): Gọi `Milkshake` hoặc `Hot Fudge Sundae` và tùy chỉnh không kem tươi (`no whipped cream`).
7. `ic-extra-charge` (**`B1`**): Hỏi rõ phụ thu (`waffle cone`, `toppings`) để giữ tổng hóa đơn dưới `$6.00`.
8. `ic-melting-cup` (**`B1`**): Kem đang chảy quá nhanh → quay lại xin thêm 1 chiếc ly giấy (`Could I get an extra cup and some napkins?`).

### 7.3 Hai Mini-Quests
- **Sweet Tooth under `$6` (`A2`)**: Gọi được kem có ít nhất 1 topping mà tổng sau thuế vẫn dưới `$6.00`.
- **Sample Critic (`B1`)**: Xin thử 2 vị và dùng ít nhất 2 tính từ mô tả hương vị (`creamy`, `tangy`, `rich`) khi chọn món cuối.

---

## 8. Micro-Grammar, Bẫy Phát âm & Cụm từ Bản xứ
- **Grammar**: *Prepositions of containers* (**in** a cup / **in** a waffle cone / **on** top) · *Polite permission* (`Could I sample...?`).
- **Bẫy phát âm (6 từ)**: **Sorbet** `/sɔːrˈbeɪ/` (`t` câm!) · **Pistachio** `/pɪˈstæʃioʊ/` (`ch` đọc `/ʃ/`) · **Caramel** `/ˈkærəməl/` · **Chocolate** `/ˈtʃɒklət/` (2 âm tiết, không đọc *chô-cô-lết*) · **Waffle** `/ˈwɒfəl/` · **Sundae** `/ˈsʌndeɪ/` (đồng âm với *Sunday*).
- **Cụm bản xứ**: *try a sample*, *on top*, *a hint of*, *melt in your mouth*, *sweet tooth*, *brain freeze* (buốt óc khi ăn kem lạnh!).

---

## 9. Hợp đồng Dữ liệu & Nghiệm thu (`AC-IC`)
- Tương thích ngược `Registry.java` (`ice-cream-shop`, `vanilla scoop`, `320`).
- **`AC-IC-01`**: Given người chơi xin thử vị lần 1 & 2 → When hỏi thử lần 3 → Then Avery nhắc khéo chọn món chính theo `BR-IC-02`.
- **`AC-IC-02`**: Given người chơi chọn `Double Scoop (Mango Sorbet + Strawberry)` trong `Waffle Cone` + `Sprinkles` → When thanh toán → Then giá tính đúng `$5.50 + $1.00 + $0.75 + 8% tax` và sinh đúng cây kem 2 viên cầm sát tay `ArmR`.
- **`AC-IC-03`**: Given người chơi báo dị ứng sữa → When Avery gợi ý → Then chỉ gợi ý `Mango Sorbet` (không gợi ý vị chứa sữa).

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #02 (`ice-cream-shop`). |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for this existing scene. This data/render slice does not change or newly complete any shop-specific FR/AC; learning and interaction criteria keep their existing status. Live two-account verification remains pending. |
