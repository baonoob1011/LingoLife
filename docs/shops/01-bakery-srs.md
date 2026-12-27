# Shop SRS #01 — Maple Hearth Bakery (`bakery`)

- **Mã gian hàng (`buildingId`)**: `bakery`
- **Tên hiển thị**: Bakery *(Gợi ý tên thương hiệu đầy đủ: Maple Hearth Bakery)*
- **Khu vực (District)**: `Food` (Kề cận Maple Street)
- **Khuôn mẫu hệ thống (Archetype)**: `FNB_SHOP`
- **Trình độ mục tiêu**: `A1–A2` (lõi MVP), mở rộng `B1–B2`
- **Tài liệu nền tảng kế thừa**: Tuân thủ toàn bộ quy chuẩn hệ thống, CEFR, XP, bảo mật và kỹ thuật trong [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v1.0` · **Ngày cập nhật**: `2026-12-23`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
Sau khi hoàn thành trải nghiệm tại **Bakery**, người học có thể tự tin trong tiệm bánh ngoài đời thực:
1. **Gọi đúng tên & số lượng bánh**: Phân biệt cách gọi đếm được (*a croissant, two muffins*) và không đếm được / đơn vị định lượng (*a loaf of sourdough, a slice of cake, half a dozen*).
2. **Tùy chỉnh dịch vụ chuẩn bản xứ**: Yêu cầu làm nóng bánh (*warmed up*), cắt lát bánh mì (*sliced*), phết bơ/kem phô mai (*with cream cheese on the side*), đóng hộp làm quà (*boxed up*) hay gói túi mang đi (*to go*).
3. **Hỏi thành phần & dị ứng an toàn**: Hỏi bánh có chứa hạt (*nuts*), sữa (*dairy*), trứng hay gluten không (*gluten-free / vegan*).
4. **Đọc hiểu môi trường thật**: Đọc biển báo, thẻ giá, nhãn dị ứng, bảng *Fresh Out of the Oven* và hóa đơn tính tiền (*Subtotal, Tax, Total, Change*).
5. **Xử lý tình huống phát sinh**: Món muốn mua vừa hết hàng, chọn món thay thế, tính toán ngân sách hoặc phát hiện đóng nhầm bánh trong túi.

### 1.2 Phạm vi MVP (In-Scope vs. Out-of-Scope)
| In-Scope (Bắt buộc có ở MVP) | Out-of-Scope (Để đợt mở rộng sau) |
| :--- | :--- |
| Vào/ra cửa bằng `[E]`, collider kín, khôi phục vị trí ngoài phố | Tự tay nhào bột / mini-game nướng bánh phức tạp |
| 10 sản phẩm bánh thật + tùy chọn làm nóng / cắt lát / đóng gói | Đặt bánh sinh nhật thiết kế theo yêu cầu nhiều ngày |
| 1 NPC chính (**Avery Clark**) + 1 luồng khách nền tự vào mua bánh | Hệ thống giao hàng shipper ra khỏi tiệm |
| 18 Object Vocabulary + biển báo EN + hóa đơn mẫu + 5 đoạn nghe lỏm | Chấm phát âm phoneme chuyên sâu nếu chưa có engine thật |
| 9 kịch bản giao tiếp `A1–B2` + 3 Mini-Quests + hành động cầm túi/ăn bánh 3D | Thanh toán đa loại ngoại tệ |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí (Atmosphere Brief — tham khảo, không bắt buộc)**: Không gian tiệm bánh buổi sáng ấm áp, sạch sẽ, ánh sáng dễ nhìn vào tủ bánh; bên 3D tự do chọn phong cách kiến trúc, màu sắc, chất liệu và model.

### 2.1 Các khu vực chức năng bắt buộc (Functional Zones)
| Zone ID | Khu vực | Chức năng nghiệp vụ | Yêu cầu kỹ thuật tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance (Lối vào)** | Cửa ra/vào portal Maple Street, điểm spawn & exit | Spawn thông thoáng; biển cửa `OPEN / PUSH / PULL` |
| `Z-WAIT` | **Waiting Line (Hàng chờ)** | Nơi khách NPC & người chơi đứng xem tủ bánh trước khi gọi | Đường đi đủ rộng không kẹt giữa khách và người chơi |
| `Z-CASE` | **Pastry Display Case (Tủ trưng bày bánh)** | Trưng bày các khay bánh có nhãn tên & giá để quan sát/học từ | Mặt kính trong nhìn rõ bánh & nhãn; có collider chặn xuyên |
| `Z-POS` | **Order & Cashier Station (Quầy gọi món & Thu ngân)** | Điểm tương tác chính với Avery, có máy POS, đầu quẹt thẻ, hũ tip | Điểm `talk` đứng thuận tiện trước quầy; màn POS hướng về Avery |
| `Z-PREP` | **Warming & Packaging Area (Khu làm nóng & đóng gói)** | Nơi Avery quay sang dùng kẹp gắp, lò hâm nóng, máy cắt bánh & bỏ vào túi giấy | Có khoảng trống sau quầy để Avery di chuyển giữa POS ↔ Lò ↔ Tủ bánh |
| `Z-PICK` | **Pickup Counter (Quầy nhận bánh)** | Nơi đặt túi giấy / hộp bánh của khách & người chơi | Có điểm neo đặt túi/hộp bánh `pickupAnchor` + vòng sáng nhận biết |
| `Z-SEAT` | **Tasting Corner (Góc ăn tại chỗ — 1–2 bàn nhỏ)** | Cho phép người chơi ngồi xuống thưởng thức bánh tại quán | Tối thiểu 2 ghế có `seatPos / standPos / foodPos` |
| `Z-TRASH` | **Trash & Napkin Station (Góc khăn giấy & thùng rác)** | Lấy khăn giấy và vứt vỏ túi/giấy gói sau khi ăn xong | Có collider + điểm tương tác `[E]` lấy khăn / bỏ rác |

### 2.2 Biển báo Tiếng Anh bắt buộc trong môi trường (`FR-BK-01`)
*(Chỉ hiển thị tiếng Anh tự nhiên — không in chữ tiếng Việt lên biển 3D)*
- Cửa ra vào: `OPEN` · `PUSH / PULL` · `EXIT`
- Quầy & hàng chờ: `ORDER HERE` · `PLEASE WAIT HERE` · `PICK UP HERE`
- Bảng thực đơn & khuyến mãi: `FRESHLY BAKED DAILY` · `TODAY'S SPECIALS` · `BAKERY MENU`
- Nhãn trong tủ bánh: tên từng món + giá (`$3.25`…) + nhãn dị ứng (`CONTAINS NUTS`, `DAIRY-FREE`, `VEGAN`, `WARMED ON REQUEST`)
- Khu phụ trợ: `NAPKINS & UTENSILS` · `TRASH / RECYCLE` · `EMPLOYEES ONLY`

### 2.3 Danh sách 18 Đồ vật bắt buộc có Điểm neo tương tác (`FR-BK-02`)
| Nhóm | Object ID bắt buộc | Vai trò trong Gameplay / Học tập |
| :--- | :--- | :--- |
| **Bánh trưng bày (6)** | `croissant`, `sourdough-loaf`, `cinnamon-roll`, `blueberry-muffin`, `bagel`, `apple-tart` | `[E]` Inspect học từ vựng (IPA/ví dụ); xuất hiện đúng món khi mua |
| **Dụng cụ tiệm bánh (5)** | `display-case`, `pastry-tongs`, `baking-tray`, `bread-slicer`, `warming-oven` | `[E]` Inspect học từ vựng nghề bánh; Avery thao tác ở lò/tủ khi chuẩn bị đơn |
| **Đóng gói & Thanh toán (5)** | `paper-bag`, `pastry-box`, `price-tag`, `cash-register`, `receipt-printer` | `[E]` Inspect; `paper-bag` / `pastry-box` gắn vào tay `ArmR` khi nhận đồ |
| **Tiện ích (2)** | `napkin-dispenser`, `trash-bin` | `[E]` Lấy khăn giấy / bỏ vỏ túi nhận `+10 XP` |

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối & Nhánh Ngoại lệ

### 3.1 Sơ đồ luồng nghiệp vụ chính (Core Loop)

```mermaid
flowchart TD
  Enter["Bước vào Bakery bằng phím E\n(Chuông cửa + Avery chào)"] --> Explore["Tự do quan sát:\nĐọc biển / Bấm E xem 18 vật thể\nNghe lỏm khách nền"]
  Explore --> Approach["Tới quầy ORDER HERE\nbấm E nói chuyện với Avery"]
  Approach --> Ask["Chọn kịch bản A1-B2 hoặc gọi tự do\n(Loại bánh · Số lượng · Nóng/Cắt lát · Gói đi/Ăn tại quán)"]
  Ask --> CheckStock{"Món còn hàng\n& đủ tiền ví?"}
  CheckStock -->|"Hết hàng"| Recovery["Avery xin lỗi, gợi ý món tương đương\n(Recovery Flow)"] --> Ask
  CheckStock -->|"Không đủ tiền"| Budget["Avery báo tổng tiền, gợi ý đổi món rẻ hơn"] --> Ask
  CheckStock -->|"Hợp lệ"| Pay["Xác nhận đơn & Thanh toán\n(Thẻ / Tiền mặt → tạo Hóa đơn)"]
  Pay --> Prep["Avery quay sang tủ/lò:\nGắp bánh → Hâm nóng/Cắt lát → Đóng túi/hộp"]
  Prep --> Callout["Đặt túi/hộp lên PICK UP\n& gọi tên người chơi"]
  Callout --> Pickup["Người chơi bấm E nhận túi bánh\n(Gắn thật vào tay 3D)"]
  Pickup --> Consume{"Ăn tại quán\nhay mang đi?"}
  Consume -->|"Ăn tại quán"| Sit["Ngồi bàn Tasting Corner\nBấm G ăn bánh (3 miếng) → Bỏ rác (+10 XP)"]
  Consume -->|"Mang đi"| CarryOut["Cầm túi bánh bước ra Maple Street"]
  Sit --> Exit["Rời quán → Hiện Thẻ Tổng kết học tập\n(Exit Learning Summary)"]
  CarryOut --> Exit
```

### 3.2 Yêu cầu chức năng chi tiết (`FR-BK`)
- **`FR-BK-03` — Chào tự động theo buổi**: Sau tiếng chuông cửa, Avery chào bằng giọng tiếng Anh tự nhiên theo khung giờ (`Morning / Noon / Evening`) kèm banner EN + nút dịch VI / Replay.
- **`FR-BK-04` — Chuẩn bị đơn 3D có trạng thái thật**: Sau khi chốt đơn, hệ thống tạo `BakeryOrder` (danh sách món, `warmedUp: boolean`, `sliced: boolean`, `packaging: "bag" | "box" | "plate"`, `totalCents`). Avery thực sự di chuyển sang khu tủ bánh / lò hâm nóng (2.5–3.5 giây), rồi đặt đúng vật phẩm (`paper-bag` cho 1–3 món mang đi, `pastry-box` cho hộp 6 cái, `plate` cho ăn tại chỗ) tại `PICK UP`.
- **`FR-BK-05` — Cầm nắm, Ăn thử & Vứt rác**: Người chơi bấm `[E]` ở `PICK UP` để cầm túi/đĩa bánh trên tay, có thể bấm `[G]` để ăn từng miếng (3 lần ăn → hết bánh + hiện vỏ giấy) và bấm `[E]` tại thùng rác để vứt vỏ nhận `+10 XP`.
- **`FR-BK-06` — Xem hóa đơn thật**: Sau khi thanh toán, người chơi có thể bấm xem **Digital Receipt** (hiện đúng tên món, số lượng, `Subtotal`, `Tax 8%`, `Total`, phương thức thanh toán) để luyện kỹ năng đọc hóa đơn tiếng Anh.

---

## 4. Hồ sơ NPC, Tính cách & Luật Ứng xử (`BR-BK`)

### 4.1 NPC Chính: **Avery Clark — Baker & Cashier**
- **Hồ sơ nhân vật (Persona)**:
  - **Vai trò**: Chủ tiệm kiêm thợ bánh ca sáng (`28 tuổi`, nhân viên bản xứ thân thiện).
  - **Tính cách**: Ấm áp, tràn đầy năng lượng buổi sáng, rất tự hào về các mẻ bánh nướng thủ công (*"just pulled these out of the oven!"*), kiên nhẫn với khách nước ngoài đang học tiếng Anh, hay chủ động hỏi gợi ý làm nóng bánh hoặc cắt lát.
  - **Phong cách nói**: Thân thiện, tự nhiên kiểu tiệm bánh thân thiện (*"Morning! Smells great in here today, right?"*, *"You got it!"*, *"Let me box those up for you."*).
  - **Hồ sơ giọng nói (TTS)**: Giọng nữ bản xứ ấm áp, rõ phụ âm cuối (`en-US`, tốc độ thay đổi theo CEFR).
- **Máy trạng thái hành vi (State Machine)**:
  - `IDLE_TENDING`: Đứng quầy hoặc thỉnh thoảng kiểm tra khay bánh phía sau tủ.
  - `GREETING`: Khi người chơi bước vào cửa, quay mặt hướng về cửa, vẫy tay nhẹ và chào.
  - `TAKING_ORDER`: Đứng sau POS, hướng về khách/người chơi, gật đầu khi nghe, thao tác bấm POS khi chốt đơn.
  - `PREPARING`: Đi sang tủ bánh / lò hâm nóng (`warming-oven` hoặc `bread-slicer`), thao tác hai tay (`prepare` pose) trong 2.5–3.5 giây.
  - `HANDING_OVER`: Mang túi/hộp bánh đặt lên `PICK UP`, gọi tên người nhận.
- **Thích ứng ngôn ngữ của Avery theo CEFR (Ví dụ thực tế)**:
  - **`A1`**: *"Hi! Welcome! What pastry would you like? We have croissants and muffins."*
  - **`A2`**: *"Good morning! What can I get for you today? Would you like your croissant warmed up?"*
  - **`B1`**: *"Hey there! We just pulled a fresh batch of cinnamon rolls out of the oven. Looking for something sweet or savory today?"*
  - **`B2`**: *"Morning! You caught us at the best time—the sourdough's still crackly and warm. Grabbing a quick bite or picking up a box for the office?"*

### 4.2 NPC Phụ: **Khách mua bánh tự động (Background Customers — `Noah`, `Maya`, `Elena`)**
- **Mục đích**: Làm tiệm bánh sống động như thật và tạo nguồn **Ambient Listening** tự nhiên.
- **Vòng lặp hành vi**: Bước vào cửa (chuông cửa) → Dừng trước tủ bánh quan sát (2s) → Xếp hàng ở `ORDER HERE` → Gọi 1 món ngắn với Avery → Chờ Avery lấy túi bánh → Nhận túi giấy cầm sát tay `ArmR` → 50% ngồi xuống bàn ăn 1 lát rồi bỏ rác, 50% cầm túi đi thẳng ra cửa.
- **Luật ưu tiên (`BR-BK-01`)**: Khi người chơi bấm `[E]` nói chuyện với Avery, Avery **luôn ưu tiên người chơi ngay lập tức**; khách nền tạm đứng đợi lịch sự sau vạch `PLEASE WAIT HERE`, không bao giờ tranh thoại hay gây kẹt lối đi.

### 4.3 Luật Nghiệp vụ Bắt buộc (Business Rules)
- **`BR-BK-02` (Dữ liệu thật 100%)**: Avery chỉ được bán đúng 10 món trong Mục 5 với đúng giá niêm yết và đúng thông tin dị ứng. Nếu người chơi gọi món không có (vd: *"Can I get sushi?"*), Avery từ chối vui vẻ và gợi ý món có thật trong tủ.
- **`BR-BK-03` (Luật Hết hàng theo kịch bản)**: Trong kịch bản `Sold Out` (hoặc khung giờ tối), đúng 1 món (vd: *Cinnamon Roll*) được đánh dấu `inStock = false` trong phiên đó để ép người học luyện kỹ năng hỏi & chọn món thay thế.
- **`BR-BK-04` (Thuế & Ví tiền)**: Giá hiển thị trên thẻ bánh chưa gồm thuế bang (`Sales Tax 8%` — áp dụng thuế tiêu dùng cơ bản). Tổng thanh toán trên hóa đơn = `Subtotal + Tax (8%)`, kiểm tra đủ số dư ví trước khi hoàn tất giao dịch.
- **`BR-BK-05` (Không sửa lỗi giữa chừng)**: Nếu người chơi nói *"I want two croissant warm"* (thiếu `s` và cấu trúc chưa tự nhiên), Avery vẫn hiểu & trả lời bình thường, sau đó cuối hội thoại hệ thống mới hiện thẻ gợi ý: *"✨ Cách nói tự nhiên hơn: Could I get two croissants warmed up, please?"*.

---

## 5. Danh mục Sản phẩm & Tùy chỉnh (Rich Catalog — 10 món)

| ID | Tên tiếng Anh + IPA | Nghĩa tiếng Việt | Giá | Mô tả hương vị (EN) | Dị ứng (Allergens) | Tùy chỉnh hỗ trợ | Vật phẩm 3D |
| :--- | :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| `croissant` | **Butter Croissant** `/krwɑːˈsɑːnt/` | Bánh sừng bò bơ | `$3.25` | Flaky, buttery, golden layers | Wheat, Dairy, Egg | Warmed up · Quantity | Túi giấy / Đĩa |
| `sourdough` | **Sourdough Loaf** `/ˈsaʊərdoʊ loʊf/` | Ổ bánh mì men chua | `$6.00` | Crusty outside, tangy & chewy | Wheat (`Vegan`) | Sliced / Whole · Half loaf | Túi giấy dài |
| `cinnamon-roll` | **Cinnamon Roll** `/ˈsɪnəmən roʊl/` | Bánh cuộn quế phủ kem | `$4.00` | Soft, sweet, cream cheese glaze | Wheat, Dairy, Egg | Warmed up · Extra glaze | Túi giấy / Đĩa |
| `blueberry-muffin` | **Blueberry Muffin** `/ˈbluːberi ˈmʌfɪn/` | Bánh muffin việt quất | `$3.50` | Moist crumb, fresh blueberries | Wheat, Dairy, Egg | Warmed up · Cut in half | Túi giấy / Đĩa |
| `bagel` | **Everything Bagel** `/ˈbeɪɡəl/` | Bánh mì vòng hạt mè | `$4.50` | Chewy, savory sesame & garlic | Wheat, Sesame | Toasted · Cream cheese / Butter | Giấy gói / Đĩa |
| `choc-cookie` | **Chocolate Chip Cookie** `/ˈtʃɒklət tʃɪp ˈkʊki/` | Bánh quy sô-cô-la | `$2.75` | Crisp edges, gooey chocolate | Wheat, Dairy, Egg | Warmed up · Quantity | Túi giấy |
| `almond-danish` | **Almond Danish** `/ˈɑːmənd ˈdeɪnɪʃ/` | Bánh ngàn lớp hạnh nhân | `$4.25` | Sweet almond paste, toasted nuts | Wheat, Dairy, **Nuts** | Warmed up | Túi giấy / Đĩa |
| `apple-tart` | **Apple Tart** `/ˈæpəl tɑːrt/` | Bánh tart táo quế | `$4.75` | Caramelized apples, crisp crust | Wheat, Dairy | Warmed up · Fork included | Hộp nhỏ / Đĩa |
| `gf-brownie` | **Gluten-Free Brownie** `/ˈɡluːtən friː ˈbraʊni/` | Bánh brownie không gluten | `$4.25` | Rich dark fudge, fudgy texture | Egg, Dairy (**Gluten-Free**) | Warmed up | Túi giấy |
| `pastry-box` | **Assorted Box of 6** `/əˈsɔːrtɪd bɒks/` | Hộp 6 bánh tự chọn | `$18.00` | Mix & match any 6 pastries | Varies by pick | Gift ribbon · Napkins | Hộp bánh (`pastry-box`) |

---

## 6. Học Tiếng Anh Thụ động Chuyên sâu (Deep Passive Learning)

### 6.1 Đọc hiểu tài liệu thật trong quán (Environmental Reading)
Ngoài hệ thống biển báo ở Mục 2.2, người chơi có thể bấm xem **Hóa đơn mẫu (Receipt View)** sau khi mua để làm quen từ vựng thanh toán:
```text
      MAPLE HEARTH BAKERY
    142 Food Ave · Maple Town
---------------------------------
2x Butter Croissant         $6.50
   + Warmed up
1x Sourdough Loaf (Sliced)  $6.00
---------------------------------
Subtotal                   $12.50
Sales Tax (8%)              $1.00
TOTAL                      $13.50
Paid: Contactless Card     $13.50
Thank you! Freshly baked daily.
```

### 6.2 Kho 18 Từ vựng Đồ vật (Object Vocabulary — gắn từng vật thể 3D)

| # | Object ID | Từ EN + IPA | Loại | Nghĩa VI | Câu ví dụ trong tiệm bánh | Cụm giao tiếp thực tế | Từ liên quan |
| :-: | :--- | :--- | :-: | :--- | :--- | :--- | :--- |
| 1 | `croissant` | **Croissant** `/krwɑːˈsɑːnt/` | n | Bánh sừng bò | *The butter croissants are still warm from the oven.* | *a flaky butter croissant* | pastry, flaky, buttery |
| 2 | `sourdough-loaf` | **Sourdough loaf** `/ˈsaʊərdoʊ loʊf/` | n | Ổ bánh mì men chua | *Could you slice this sourdough loaf for me?* | *a loaf of bread / half a loaf* | crust, slice, baguette |
| 3 | `cinnamon-roll` | **Cinnamon roll** `/ˈsɪnəmən roʊl/` | n | Bánh cuộn quế | *She ordered a warm cinnamon roll with glaze.* | *fresh cinnamon roll* | icing, glaze, sweet |
| 4 | `blueberry-muffin` | **Muffin** `/ˈmʌfɪn/` | n | Bánh nướng xốp | *A blueberry muffin goes great with morning coffee.* | *cut it in half* | cupcake, crumb, berry |
| 5 | `bagel` | **Bagel** `/ˈbeɪɡəl/` | n | Bánh mì vòng | *I'd like an everything bagel toasted with cream cheese.* | *toasted with cream cheese* | spread, sesame, savory |
| 6 | `apple-tart` | **Apple tart** `/ˈæpəl tɑːrt/` | n | Bánh tart táo | *The apple tart has a crisp, buttery crust.* | *a slice of pie / fruit tart* | filling, crust, dessert |
| 7 | `display-case` | **Display case** `/dɪˈspleɪ keɪs/` | n | Tủ kính trưng bày | *Take a look at the pastries inside the display case.* | *in the display case* | shelf, showcase, counter |
| 8 | `pastry-tongs` | **Pastry tongs** `/ˈpeɪstri tɒŋz/` | n (pl) | Kẹp gắp bánh | *The baker uses pastry tongs to pick up each roll.* | *a pair of tongs* | grab, handle, hygienic |
| 9 | `baking-tray` | **Baking tray** `/ˈbeɪkɪŋ treɪ/` | n | Khay nướng bánh | *A fresh baking tray of cookies just came out.* | *fresh off the tray* | sheet pan, batch, oven |
| 10 | `bread-slicer` | **Bread slicer** `/bred ˈslaɪsər/` | n | Máy cắt lát bánh mì | *We can run your loaf through the bread slicer.* | *Would you like it sliced?* | thick slice, thin slice, loaf |
| 11 | `warming-oven` | **Warming oven** `/ˈwɔːrmɪŋ ˈʌvən/` | n | Lò hâm nóng bánh | *I'll pop your croissant in the warming oven for a minute.* | *warmed up / toasted* | bake, heat up, crispy |
| 12 | `paper-bag` | **Paper bag** `/ˈpeɪpər bæɡ/` | n | Túi giấy | *Do you want these in separate paper bags?* | *in one bag / separate bags* | to go, wrap up, carry |
| 13 | `pastry-box` | **Pastry box** `/ˈpeɪstri bɒks/` | n | Hộp đựng bánh | *Six pastries fit neatly inside a pastry box.* | *box it up* | dozen, assorted, gift |
| 14 | `price-tag` | **Price tag** `/ˈpraɪs tæɡ/` | n | Thẻ ghi giá | *Each tray has a small price tag and allergen label.* | *check the price* | cost, label, tax |
| 15 | `cash-register` | **Cash register** `/ˈkæʃ ˈredʒɪstər/` | n | Máy tính tiền / POS | *Please pay at the cash register on the right.* | *ring it up / pay by card* | checkout, card reader, change |
| 16 | `receipt-printer` | **Receipt** `/rɪˈsiːt/` | n | Hóa đơn thanh toán | *Would you like your receipt in the bag?* | *Can I get a receipt?* | subtotal, sales tax, total |
| 17 | `napkin-dispenser` | **Napkin** `/ˈnæpkɪn/` | n | Khăn giấy ăn | *Grab a few extra napkins—the glaze is sticky!* | *extra napkins* | tissue, wipe, utensils |
| 18 | `trash-bin` | **Trash / Recycling bin** `/træʃ bɪn/` | n | Thùng rác / tái chế | *Please toss your empty paper bag in the recycling bin.* | *throw away / toss out* | recycle, compost, wrapper |

### 6.3 Nghe lỏm tự nhiên — 5 Đoạn Hội thoại nền Đa lượt (Spatial Ambient Listening)
*(Nội dung tĩnh cache sẵn, âm lượng tăng giảm theo khoảng cách 3D — 0 LLM calls)*

1. **Vùng Tủ bánh (`Z-CASE`) — Hỏi bánh mới ra lò (`A1–A2`)**:
   - **Customer**: *"Mmm, what smells so good right now?"* *(Chà, món gì mà thơm quá vậy?)*
   - **Avery**: *"Just pulled a tray of cinnamon rolls out of the oven!"* *(Mình vừa lấy một khay bánh cuộn quế ra khỏi lò luôn!)*
   - **Customer**: *"Oh, I definitely have to grab one of those."* *(Ồ, chắc chắn mình phải lấy một cái rồi.)*
   - *Cụm bản xứ học được*: **`pulled ... out of the oven`** (vừa ra lò), **`grab one`** (lấy/mua nhanh một cái).
2. **Vùng Quầy thu ngân (`Z-POS`) — Nhờ cắt lát bánh mì (`A2`)**:
   - **Customer**: *"Hi! Could I get a loaf of sourdough, please?"* *(Chào bạn! Cho mình một ổ bánh mì men chua nhé?)*
   - **Avery**: *"Sure thing! Would you like that sliced or whole?"* *(Được ngay! Bạn muốn cắt lát hay để nguyên ổ?)*
   - **Customer**: *"Sliced, please—medium thick if possible."* *(Cắt lát giúp mình nhé — dày vừa phải nếu được.)*
   - *Cụm bản xứ học được*: **`sliced or whole`** (cắt lát hay nguyên ổ), **`Sure thing!`** (Chắc chắn rồi!).
3. **Vùng Hàng chờ (`Z-WAIT`) — Hỏi về dị ứng hạt (`A2–B1`)**:
   - **Guest A**: *"Does the almond danish have nuts on top?"* *(Bánh almond danish có hạt ở trên không?)*
   - **Guest B**: *"Yeah, it's packed with sliced almonds. Try the blueberry muffin instead—it's nut-free."* *(Có đó, nhiều hạnh nhân lát lắm. Thử muffin việt quất đi, không có hạt đâu.)*
   - *Cụm bản xứ học được*: **`packed with ...`** (đầy ắp…), **`nut-free`** (không chứa hạt).
4. **Vùng Quầy nhận đồ (`Z-PICK`) — Quên hỏi hâm nóng (`B1`)**:
   - **Avery**: *"Here's your toasted bagel with cream cheese on the side!"* *(Bagel nướng kèm kem phô mai để riêng của bạn đây!)*
   - **Customer**: *"Awesome, thanks! Could I grab a plastic knife and a couple napkins?"* *(Tuyệt quá, cảm ơn! Cho mình xin con dao nhựa với vài tờ khăn giấy nhé?)*
   - **Avery**: *"Right over by the napkin station—help yourself!"* *(Ngay bên góc khăn giấy đó — bạn cứ tự nhiên lấy nhé!)*
   - *Cụm bản xứ học được*: **`on the side`** (để riêng ra ngoài), **`help yourself`** (cứ tự nhiên lấy).
5. **Vùng Bàn ăn (`Z-SEAT`) — Hai người bạn khen bánh (`B1–B2`)**:
   - **Friend A**: *"Whoa, this croissant is super flaky. Worth walking over for!"* *(Chà, bánh sừng bò này giòn tan nhiều lớp thật. Đáng công đi bộ sang ghê!)*
   - **Friend B**: *"Right? Next time let's split a box of six so we can try the apple tart too."* *(Đúng không? Lần tới chia nhau hộp 6 cái để thử luôn tart táo nữa.)*
   - *Cụm bản xứ học được*: **`worth ... for`** (đáng công…), **`split a box`** (chia chung một hộp).

---

## 7. Chương trình Học Chủ động Chuyên sâu (Active Curriculum — `A1 → B2`)

### 7.1 Cẩm nang *"Hiểu tiệm bánh trong 60 giây"* (`① Hiểu quán`)
- **Quy trình 4 bước ngoài đời thật**:
  1. **Xem tủ bánh & hỏi nhanh**: *"What's fresh right now?"* / *"What's in this one?"*
  2. **Gọi món & số lượng**: *"Could I get two butter croissants and a loaf of sourdough?"*
  3. **Trả lời câu hỏi tùy chỉnh của thợ bánh**: *"Yes, warmed up please"* / *"Sliced, please"* / *"To go, all in one bag."*
  4. **Thanh toán & nhận đồ**: *"I'll pay by card. Could I get a receipt?"*
- **5 nhóm Khung câu xương sống (Sentence Frames)**:
  - *Gọi món*: `Could I get [number] [pastry], please?` · `I'll take a [pastry] to go.`
  - *Tùy chỉnh*: `Could you warm that up for me?` · `Can I have it sliced / toasted?` · `With [spread] on the side.`
  - *Hỏi nguyên liệu*: `Does this contain [nuts / dairy / gluten]?` · `Do you have anything [vegan / gluten-free]?`
  - *Đổi món / Ngân sách*: `What would you recommend instead?` · `How much is everything altogether?`
  - *Thanh toán / Xử lý*: `Can I tap my card?` · `Sorry, I think I got the wrong pastry.`
- **4 Lỗi người Việt hay mắc & Cách nâng cấp**:
  - ❌ *"Give me two croissant."* → ✅ *"Could I get two croissants, please?"* (lịch sự + thêm `s` số nhiều)
  - ❌ *"Make it hot."* → ✅ *"Could you warm it up, please?"* (người bản xứ dùng `warm it up`, không dùng `make it hot`)
  - ❌ *"I want bread."* → ✅ *"I'd like a loaf of sourdough, please."* (gọi đúng tên + đơn vị)
  - ❌ *"How much money?"* → ✅ *"How much is that / What's my total?"*

### 7.2 Bộ 9 Kịch bản Giao tiếp Thực tế (`A1 → B2`)

| # | ID | Tên kịch bản | CEFR | Mục tiêu học | Tình huống & Nhánh xử lý (Happy Path + Recovery) | Câu nâng cấp tự nhiên (Naturalness Upgrade) |
| :-: | :--- | :--- | :-: | :--- | :--- | :--- |
| 1 | `bk-order-basic` | **First Morning Pastry** | `A1` | Gọi 1 loại bánh + nói *for here / to go* | Avery chào → Người chơi gọi bánh (có Idea Cards: Croissant / Muffin / Cookie) → Chọn ăn tại quán hay mang đi → Nhận túi bánh 3D. *Recovery*: nếu quên nói tên bánh, Avery gợi 3 món trên khay. | *"Could I get a butter croissant to go, please?"* |
| 2 | `bk-warm-slice` | **Warmed Up & Sliced** | `A1` | Dùng đúng từ *warmed up* & *sliced* | Mua 1 bánh ngọt + 1 ổ `sourdough`. Avery hỏi *"Warmed up?"* và *"Sliced or whole?"*. Trạng thái đơn cập nhật thật và hiện lên hóa đơn. | *"Yes, warmed up please, and could you slice the sourdough?"* |
| 3 | `bk-bagel-custom` | **Custom Breakfast Bagel** | `A2` | Gọi đồ mặn + tùy biến *toasted / on the side* | Gọi `Everything Bagel`, chọn nướng giòn (`toasted`), chọn phết `cream cheese` hay `butter`, để chung hay để riêng (`on the side`). | *"I'd like an everything bagel toasted, with cream cheese on the side."* |
| 4 | `bk-allergens` | **Allergy & Dietary Check** | `A2` | Hỏi thành phần dị ứng & chọn món an toàn | Bạn đi cùng dị ứng hạt (`nut allergy`) hoặc không ăn gluten (`gluten-free`). Người chơi phải hỏi Avery về thành phần rồi chọn món đúng (`Gluten-Free Brownie` hoặc `Blueberry Muffin`). *Recovery*: nếu lỡ chọn `Almond Danish`, Avery cảnh báo ngay có hạnh nhân! | *"Does the blueberry muffin contain any nuts? My friend has a nut allergy."* |
| 5 | `bk-sold-out` | **Just Sold Out!** | `A2` | Phản ứng khi món muốn mua vừa hết & hỏi gợi ý | Người chơi gọi `Cinnamon Roll` nhưng Avery báo *"Sorry, we just sold the last one!"*. Người chơi hỏi *"What do you recommend instead?"* và đổi sang món khác. | *"No worries! What else is fresh out of the oven?"* |
| 6 | `bk-gift-box` | **Assorted Gift Box of 6** | `B1` | Phối nhiều món vào hộp quà + hỏi tổng giá & thuế | Mua `Assorted Box of 6` (`$18.00`) tặng đồng nghiệp: chọn 2–3 loại bánh phối hợp, nhờ đóng hộp gọn + thêm khăn giấy, hỏi tổng sau thuế. | *"Could I put together a box of six—two croissants, two muffins, and two cookies?"* |
| 7 | `bk-cash-change` | **Pay by Cash & Check Receipt** | `A2` | Thanh toán tiền mặt, hỏi tiền thối & xin hóa đơn | Thanh toán bằng tờ `$20` ảo, kiểm tra số tiền thối (`change`), xin hóa đơn (`receipt`) và đọc kiểm tra mục `Sales Tax`. | *"Here's a twenty. Could I get a receipt in the bag, please?"* |
| 8 | `bk-wrong-item` | **Wrong Pastry in the Bag** | `B1` | Phản ánh lịch sự khi nhận nhầm món | Người chơi kiểm tra túi bánh phát hiện có `Almond Danish` thay vì `Apple Tart`. Quay lại nói lịch sự với Avery để đổi đúng món (Avery xin lỗi và tặng thêm câu *"Sorry about that, let me swap that right out!"*). | *"Excuse me, I think there was a mix-up—I ordered the apple tart, not the almond danish."* |
| 9 | `bk-small-talk` | **Morning Small Talk with the Baker** | `B2` | Trò chuyện tự nhiên về nghề bánh & khu phố | Hỏi Avery tiệm mở cửa mấy giờ, món nào khó làm nhất (`sourdough starter`), khen bánh ngon và trò chuyện thoải mái trước khi rời đi. | *"This sourdough is incredible—how long do you ferment the starter?"* |

### 7.3 Ba Thử thách Nhập vai Mở rộng (Mini-Quests / Role-play)
1. **Budget Breakfast (`A2`)**: Trong ví chỉ dùng tối đa **`$10.00` (đã gồm 8% thuế)** — người chơi phải xem bảng giá, tự tính nhẩm và gọi được ít nhất **2 món khác nhau** (vd: Croissant `$3.25` + Muffin `$3.50` + thuế = `$7.29`).
2. **Allergy Detective (`B1`)**: Kiểm tra nhãn trong tủ bánh + hỏi Avery để mua đúng **1 món Vegan** (`Sourdough Loaf`) và **1 món Gluten-Free** (`Gluten-Free Brownie`) mà không dính món chứa hạt/sữa.
3. **Morning Bakery Shift (`B1–B2` — Đóng vai nhân viên)**: Đảo vai đứng sau quầy 3 lượt phục vụ khách NPC vào mua bánh (nghe khách gọi → xác nhận làm nóng/cắt lát → báo giá đúng!).

---

## 8. Trọng tâm Ngữ pháp, Bẫy Phát âm & Cụm từ Bản xứ

### 8.1 Ba điểm Micro-Grammar học ngay tại tiệm bánh
1. **Danh từ đếm được vs. Đơn vị định lượng (Countable & Partitives)**:
   - Đếm trực tiếp: *a croissant / two muffins / three cookies*.
   - Dùng đơn vị cho bánh mì/bánh lớn: ***a loaf of** sourdough*, ***a slice of** bread*, ***half a dozen** pastries*, ***a box of** six*.
2. **Cấu trúc nhờ vả bị động với `have / get something + V3` (Causative)**:
   - *"Can I **get that warmed up**?"* (Tôi nhờ làm nóng cái đó được không?)
   - *"I'd like **to have it sliced**, please."* (Tôi muốn nhờ cắt lát sẵn.)
3. **Lịch sự hóa câu yêu cầu (`Could I / Would you mind`)**:
   - *"Could I get..."* · *"Would you mind putting them in separate bags?"*

### 8.2 Tám Bẫy Phát âm Người Việt hay sai (Pronunciation Traps)
| Từ | IPA Chuẩn bản xứ | Lỗi người Việt hay đọc | Mẹo đọc tự nhiên |
| :--- | :--- | :--- | :--- |
| **Croissant** | `/krwɑːˈsɑːnt/` | *"cờ-roi-xăng"* | Nhấn âm 2: **krwa-SAHNT** (âm `oi` đọc thành `wa`) |
| **Sourdough** | `/ˈsaʊərdoʊ/` | *"sua-đau"* | **SAU-ơ-đâu** (`gh` câm hoàn toàn!) |
| **Receipt** | `/rɪˈsiːt/` | *"ri-xíp"* (bật âm `p`) | **rì-SIIT** — **âm `p` câm hoàn toàn** |
| **Almond** | `/ˈɑːmənd/` | *"an-mân"* | **AH-mần** — **âm `l` câm** trong giao tiếp thông dụng |
| **Cinnamon** | `/ˈsɪnəmən/` | *"xi-na-mon"* | **SI-nơ-mần** (nhấn mạnh âm đầu, 2 âm sau lướt nhẹ `ə`) |
| **Pastry** | `/ˈpeɪstri/` | *"pát-tri"* | **PAY-stri** (âm `/eɪ/` như *pay*, không phải `/æ/`) |
| **Bagel** | `/ˈbeɪɡəl/` | *"ba-gen"* | **BAY-gồ** (âm `/eɪ/` như *bay*) |
| **Gluten** | `/ˈɡluːtən/` | *"gờ-lu-ten"* | **GLOO-tần** (nhấn âm 1, âm 2 nuốt nhẹ `tən`) |

### 8.3 Tám Cụm từ / Thành ngữ hay nghe trong tiệm bánh
1. **`Fresh out of the oven`** — Vừa mới ra lò, còn nóng hổi.
2. **`Warmed up`** — Hâm nóng lên trước khi ăn.
3. **`On the side`** — Để nước sốt/bơ/kem phô mai riêng ra ngoài.
4. **`Box it up`** — Đóng gọn vào hộp để mang đi.
5. **`Mix and match`** — Chọn phối nhiều loại bánh khác nhau trong cùng 1 hộp.
6. **`Sold out / Just sold the last one`** — Hết hàng / Vừa bán cái cuối cùng rồi.
7. **`A baker's dozen`** — 13 cái (mua 12 tặng 1).
8. **`Grab a quick bite`** — Mua/ăn nhanh thứ gì đó lót dạ.

---

## 9. Hợp đồng Dữ liệu & Kết nối Backend (`FR-BK-07`)

- **API & Tương thích ngược**:
  - Giữ tương thích với bảng `city_visits` (`ride/entity/CityVisitEntity.java`) và `Registry.java` (`bakery` hiện đang có `item = croissant, price = 325`).
  - Mở rộng sang `ShopCatalogService` & `SharedNpcConversationEngine` (Spring Boot 3 tầng):
    - `GET /api/shops/bakery/config`: Trả về Catalog 10 món, giá, tồn kho, allergen, NPC profile của Avery.
    - `POST /api/shops/bakery/chat`: Gửi `{ scenarioId, cefrLevel, message, sessionId }` → trả về `{ replyEn, replyVi, action: { type: "CREATE_ORDER" | "NONE", items[], warmedUp, sliced, packaging, totalCents }, feedback }`.
    - `POST /api/shops/bakery/progress`: Lưu trạng thái từ vựng (`Encountered/Recognized/Practiced/Mastered`), XP, kịch bản hoàn thành và hóa đơn.
- **Khởi tạo XP gợi ý**:
  - Mở thẻ Object Vocab mới: `+5 XP` · Hoàn thành 1 kịch bản: `+25–40 XP` (thêm `+10 XP` nếu nói câu tự nhiên) · Bỏ vỏ túi đúng thùng rác: `+10 XP` · Hoàn thành Mini-Quest: `+50 XP`.

---

## 10. Tiêu chí Nghiệm thu MVP (`AC` & Definition of Done)

### 10.1 Acceptance Criteria chuẩn `Given / When / Then`
- **`AC-BK-01` (Vào/ra & Chuông chào)**:
  - **Given** người chơi đứng trước cửa `Bakery` ngoài khu Food,
  - **When** nhấn `E` để bước vào,
  - **Then** không chớp màn hình đen, âm thanh chuông cửa vang lên, Avery quay mặt chào theo đúng buổi trong ngày, và khi nhấn `E` ở cửa thoát, người chơi trở lại đúng tọa độ + hướng nhìn ngoài phố.
- **`AC-BK-02` (Học từ vựng đồ vật & Không chấm thuộc ảo)**:
  - **Given** người chơi đang ở trong `Bakery`,
  - **When** nhìn vào `Bread Slicer` trong tầm gần và nhấn `E`,
  - **Then** mở thẻ hiển thị `Bread slicer`, IPA `/bred ˈslaɪsər/`, audio US, nghĩa VI, câu ví dụ, và trạng thái ghi nhận là `Encountered` (không nhảy lên `Mastered`).
- **`AC-BK-03` (Đặt hàng thật gắn 3D & Hóa đơn)**:
  - **Given** người chơi có tối thiểu `$15.00` trong ví và nói/gõ *"Could I get two butter croissants warmed up and a sliced sourdough loaf, please?"*,
  - **When** xác nhận thanh toán thẻ,
  - **Then** ví trừ đúng `$13.50` (`$12.50` + 8% thuế), hóa đơn hiển thị đúng 2 món + tùy chọn, Avery di chuyển sang lò/tủ chuẩn bị rồi đặt túi giấy lên `PICK UP` và gọi người chơi ra bấm `E` cầm trên tay.
- **`AC-BK-04` (Chống ảo giác & Luật dị ứng)**:
  - **Given** người chơi hỏi *"Is the almond danish nut-free?"* hoặc gọi *"Give me a sushi roll"*,
  - **When** Avery phản hồi,
  - **Then** Avery khẳng định rõ `Almond Danish` **có chứa hạnh nhân** (gợi ý món an toàn như `Blueberry Muffin`), và từ chối lịch sự món không có trong Catalog mà không tự bịa giá.
- **`AC-BK-05` (Ngăn chặn xung đột khách nền)**:
  - **Given** khách NPC nền đang bước tới quầy gọi bánh,
  - **When** người chơi bấm `E` nói chuyện với Avery,
  - **Then** Avery phục vụ người chơi trước, khách nền đứng chờ gọn gàng không chồng lên người chơi và không nói đè tiếng.

### 10.2 Checklist Ký Nghiệm thu (Definition of Done)
- **Team 3D Art**:
  - [ ] Đủ 8 khu chức năng (`Z-ENT` → `Z-TRASH`), collider kín 100%, không xuyên tường/tủ/bàn.
  - [ ] Đủ 18 vật thể có điểm neo inspect rõ ràng; túi giấy/hộp bánh/đĩa gắn chuẩn bàn tay không lơ lửng.
  - [ ] Toàn bộ biển báo tiếng Anh sắc nét, không bị cắt mép; tổng dung lượng asset `<= 8 MB`.
- **Team Frontend**:
  - [ ] Đủ 18 Object Vocab, 5 đoạn Spatial Ambient Listening, cẩm nang 60s, 9 kịch bản `A1–B2` (có Idea Cards & Recovery), 3 Mini-Quests và màn hình Exit Summary.
  - [ ] Cầm túi bánh 3D, ngồi ăn `[G]`, xem hóa đơn và vứt rác `[E]` hoạt động mượt, 0 lỗi console/WebGL.
- **Team Backend & QA**:
  - [ ] API Catalog/Chat/Progress chạy đúng kiến trúc 3 tầng, không lộ API key ở FE, pass đủ `AC-BK-01` → `AC-BK-05` và bộ test tự động.

---

## 11. Lịch sử thay đổi (Changelog)

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP chuẩn BA đầu tiên cho `Bakery` (`#01` trong Top 10 Wave 1). |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for this existing scene. This data/render slice does not change or newly complete any shop-specific FR/AC; learning and interaction criteria keep their existing status. Live two-account verification remains pending. |
