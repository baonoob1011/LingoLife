# Shop SRS #03 — Maple Burger Co. (`fast-food`)

- **Mã gian hàng (`buildingId`)**: `fast-food`
- **Tên hiển thị**: Fast Food *(Gợi ý thương hiệu: Maple Burger Co.)*
- **Khu vực (District)**: `Food`
- **Khuôn mẫu hệ thống (Archetype)**: `FNB_SHOP`
- **Trình độ mục tiêu**: `A1–A2` (lõi MVP), mở rộng `B1–B2`
- **Trạng thái hiện tại trong team**: **Đã triển khai nền (Active)** — tài liệu này là bản chuẩn BA để đồng bộ đầy đủ nghiệp vụ, học tiếng Anh & QA nghiệm thu
- **Tài liệu nền tảng kế thừa**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v1.0` · **Ngày cập nhật**: `2026-12-23`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Gọi món nhanh chuẩn chuỗi Fast Food**: Thành thạo gọi lẻ (*just the burger*) vs gọi combo (*make it a combo / meal #1*), đổi kích cỡ (*upsize to large*), chọn nước & khoai đi kèm.
2. **Tùy biến thành phần cực thực tế**: Bỏ/thêm nguyên liệu (*no pickles, no onions, extra cheese, sauce on the side*).
3. **Giao tiếp tốc độ nhanh ở quầy & nhận số đơn**: Hiểu câu hỏi liên tiếp của thu ngân (*"For here or to go?"*, *"What to drink with that?"*, *"Any sauces?"*), nghe gọi số thứ tự (*"Order number 24!"*).
4. **Xử lý sự cố thường gặp**: Quên bỏ tương cà/khăn giấy, nhầm món trong túi, hoặc tự lấy nước ở máy rót (`self-serve fountain`).

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| Vào/ra cửa `[E]`, 10 món chính/combo/side/nước + tùy biến bỏ/thêm nguyên liệu | Làn lái xe mua mang đi (Drive-Thru) bằng ô tô |
| **Avery Davis (Cashier)** + khách nền tự xếp hàng, bưng khay ngồi ăn | Mini-game chiên khoai / lật thịt |
| 18 Object Vocab + biển menu số combo + 5 nghe lỏm + 9 kịch bản `A1–B2` + 3 Quests | Giao đồ ăn qua app |
| Khay đồ ăn 3D (`tray` cầm 2 tay) hoặc túi giấy mang đi, ăn `[G]` / uống `[F]` / đổ khay rác | Chấm phát âm phoneme nếu chưa có engine thật |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Năng động, sáng rõ, quầy gọi món có bảng menu sáng hiển thị rõ các số Combo (`#1, #2, #3`); bên 3D tự do chọn phong cách, màu sắc và model.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance** | Portal ra/vào | Biển `OPEN / PUSH / PULL / EXIT` |
| `Z-QUEUE` | **Order Queue & Menu Wall** | Hàng chờ & bảng menu combo nhìn rõ từ xa | Chừa đủ khoảng trống đứng đọc bảng menu |
| `Z-POS` | **Cashier Counter** | Quầy gọi món & thanh toán với Avery Davis | Điểm `talk`, POS hướng về thu ngân |
| `Z-PICK` | **Pickup & Order Screen** | Quầy nhận khay/túi + màn hình số đơn (`NOW SERVING`) | Điểm neo `pickupAnchor` cho khay/túi |
| `Z-FOUNTAIN` | **Self-Serve Soda & Sauce Station** | Máy rót nước đá, nắp, ống hút, gói tương cà/mù tạt | Điểm `[E]` lấy thêm sốt/nước refill |
| `Z-DINE` | **Dining Booths & Tables** | Khu ngồi ăn bằng khay (tối thiểu 3 ghế ngồi được) | `seatPos / standPos / foodPos / drinkPos` |
| `Z-TRASH` | **Tray Return & Trash Station** | Thùng rác có nóc đặt khay rỗng | Điểm `[E]` dọn khay/bỏ rác nhận `+10 XP` |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-FF-01`)
`OPEN` · `ORDER HERE` · `PICK UP HERE` · `NOW SERVING` · `COMBO MEALS` · `SELF-SERVE DRINKS · FREE REFILLS` · `KETCHUP · MUSTARD · NAPKINS` · `PLEASE PLACE TRAYS ON TOP` · `RESTROOM` · `EMPLOYEES ONLY`

### 2.3 Danh sách 18 Đồ vật bắt buộc (`FR-FF-02`)
- **Đồ ăn & Đồ uống (6)**: `burger`, `french-fries`, `chicken-nuggets`, `soda-cup`, `sauce-packet`, `food-tray`
- **Quầy & Thiết bị (6)**: `combo-menu-board`, `order-screen`, `pos-terminal`, `fryer-station`, `soda-fountain`, `ice-dispenser`
- **Gói & Khu ăn (6)**: `takeout-bag`, `receipt`, `straw-dispenser`, `napkin-station`, `dining-booth`, `tray-trash-bin`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối

```mermaid
flowchart TD
  Enter["Vào Fast Food [E] → Avery Davis chào nhanh"] --> Read["Đọc bảng Combo #1-#4 / Inspect 18 đồ vật"]
  Read --> Order["Tới ORDER HERE [E]: Gọi món lẻ hoặc Combo\nTùy chỉnh: no onions / extra cheese / size / drink / sauce"]
  Order --> Pay["Thanh toán → Nhận số đơn (VD: Order #24) + Hóa đơn"]
  Pay --> Wait["Đứng chờ tại PICK UP\n(Màn hình NOW SERVING nháy số #24)"]
  Wait --> Pickup["Bấm [E] nhận Khay 3D (ăn tại chỗ) hoặc Túi giấy (mang đi)"]
  Pickup --> Fountain["(Tùy chọn) Ghé Soda/Sauce Station lấy tương cà / refill nước"]
  Fountain --> Dine["Ngồi bàn ăn [G] burger/fries & uống [F] soda"]
  Dine --> BusTray["Đem khay ra Tray Return [E] đặt khay & đổ rác (+10 XP)"]
  BusTray --> Exit["Rời quán → Exit Learning Summary"]
```

---

## 4. Hồ sơ NPC & Luật Nghiệp vụ (`BR-FF`)

### 4.1 NPC Chính: **Avery Davis — Fast Food Cashier**
- **Tính cách**: Nhanh nhẹn, dứt khoát, thân thiện kiểu thu ngân giờ cao điểm (`24 tuổi`), quen hỏi chuỗi câu nối (*upsell* nhẹ nhàng kiểu *"Want to make that a combo?"* hoặc *"Would you like any dipping sauce?"*), nhưng vẫn sẵn sàng nói chậm lại ngay nếu người học chọn mức `A1` hoặc nhờ *"Could you repeat that?"*.
- **Giọng nói**: Giọng rõ ràng, nhịp nhanh vừa (`en-US`).
- **Thích ứng CEFR**:
  - `A1`: *"Hi! What would you like? Burger or chicken?"*
  - `A2`: *"Welcome to Maple Burger! Would you like to make that a combo with fries and a drink?"*
  - `B1`: *"Hey, what can I get started for you? Any customizations—like no pickles or extra sauce—and will that be for here or to go?"*
  - `B2`: *"Afternoon! Ready whenever you are—if you're hungry, our Crispy Chicken Combo's flying out of the kitchen today."*

### 4.2 NPC Phụ: **Khách nền (`Jake`, `Sofia`)**
Tự vào xếp hàng → gọi combo #1/#2 → qua `PICK UP` bưng khay bằng 2 tay (`tray` pose) → ngồi bàn ăn → tự đem khay ra thùng rác rồi rời đi.

### 4.3 Luật Nghiệp vụ (`BR-FF`)
- **`BR-FF-01`**: Giá Combo = rẻ hơn mua lẻ 3 món (`Burger + Fries + Soda`); upsize từ Medium lên Large cộng `+$1.25`; 2 gói sốt đầu miễn phí, từ gói thứ 3 tính `+$0.50`.
- **`BR-FF-02`**: Không tự bịa món ngoài Catalog Mục 5; mọi tùy chỉnh (`no onions`, `extra cheese`, `no ice`) phải hiển thị rõ trên phiếu hóa đơn.
- **`BR-FF-03`**: Khi ăn tại chỗ (`for here`), sinh **Khay 3D (`food-tray`)** đặt được lên bàn; khi mang đi (`to go`), sinh **Túi giấy (`takeout-bag`)** cầm tay `ArmR`.

---

## 5. Danh mục Sản phẩm (Catalog — 10 món)

| ID | Tên EN + IPA | Nghĩa VI | Giá | Ghi chú / Dị ứng |
| :--- | :--- | :--- | :-: | :--- |
| `classic-burger` | **Classic Cheeseburger** `/ˈtʃiːzbɜːrɡər/` | Burger bò phô mai | `$4.95` | Tương thích baseline `burger` · *Wheat, Dairy* |
| `crispy-chicken` | **Crispy Chicken Sandwich** `/ˈkrɪspi ˈtʃɪkən/` | Burger gà giòn | `$5.50` | Spicy or Regular · *Wheat* |
| `veggie-burger` | **Garden Veggie Burger** `/ˈvedʒi ˈbɜːrɡər/` | Burger rau củ chay | `$5.25` | *Vegetarian* · *Wheat, Soy* |
| `nuggets-6` | **6-Piece Chicken Nuggets** `/ˈnʌɡɪts/` | 6 miếng gà viên | `$4.50` | Kèm 1 sốt chấm · *Wheat* |
| `combo-1` | **#1 Classic Burger Combo** `/ˈkɒmboʊ/` | Combo #1 (Burger + Khoai + Nước) | `$8.95` | Size M (Large `+$1.25`) |
| `combo-2` | **#2 Crispy Chicken Combo** `/ˈkɒmboʊ/` | Combo #2 (Gà giòn + Khoai + Nước) | `$9.50` | Size M (Large `+$1.25`) |
| `fries` | **French Fries** `/frentʃ fraɪz/` | Khoai tây chiên | `$2.75` | Small / Medium / Large · *Vegan* |
| `onion-rings` | **Crispy Onion Rings** `/ˈʌnjən rɪŋz/` | Hành tây chiên vòng | `$3.25` | Đổi thay khoai `+$0.75` |
| `soda` | **Fountain Soda** `/ˈfaʊntən ˈsoʊdə/` | Nước ngọt rót máy | `$2.25` | Cola / Lemon-Lime / Iced Tea · Free refill |
| `apple-pie` | **Warm Apple Pie** `/ˈæpəl paɪ/` | Bánh táo chiên nóng | `$1.95` | Dessert add-on · *Wheat* |

- **Tùy chỉnh**: `No onions`, `No pickles`, `Extra cheese (+$0.75)`, `Light ice / No ice`, **Dipping sauces**: `Ketchup`, `Ranch`, `BBQ`, `Honey Mustard`.

---

## 6. Học Tiếng Anh Thụ động Chuyên sâu

### 6.1 Kho 18 Từ vựng Đồ vật (Tóm tắt chuẩn 7 cột)
| # | Object ID | Từ EN + IPA | Nghĩa VI | Câu ví dụ | Cụm thực tế |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `burger` | **Cheeseburger** `/ˈtʃiːzbɜːrɡər/` | Burger phô mai | *Can I get a cheeseburger with no pickles?* | *hold the pickles / no onions* |
| 2 | `french-fries` | **French fries** `/frentʃ fraɪz/` | Khoai tây chiên | *Swap the fries for onion rings, please.* | *a side of fries* |
| 3 | `chicken-nuggets` | **Chicken nuggets** `/ˈnʌɡɪts/` | Gà viên chiên | *I'll take a six-piece nuggets with BBQ sauce.* | *six-piece / ten-piece* |
| 4 | `soda-cup` | **Fountain drink** `/ˈfaʊntən drɪŋk/` | Nước ngọt máy rót | *You can fill your fountain drink at the machine.* | *free refill* |
| 5 | `sauce-packet` | **Condiment packet** `/ˈkɒndɪmənt/` | Gói tương chấm | *Could I grab a few ketchup packets?* | *dipping sauce* |
| 6 | `food-tray` | **Serving tray** `/ˈsɜːrvɪŋ treɪ/` | Khay đựng thức ăn | *Carry your serving tray to an open booth.* | *bus your tray* |
| 7 | `combo-menu-board` | **Combo menu** `/ˈkɒmboʊ ˈmenjuː/` | Bảng thực đơn combo | *Number one is our most popular combo meal.* | *make it a combo* |
| 8 | `order-screen` | **Order status screen** `/ˈɔːrdər skriːn/` | Màn hình số thứ tự | *Watch the order screen for number twenty-four.* | *now serving* |
| 9 | `pos-terminal` | **Cashier screen** `/kæˈʃɪr skriːn/` | Máy tính tiền | *The cashier rings up your meal on the screen.* | *ring up an order* |
| 10 | `fryer-station` | **Deep fryer** `/diːp ˈfraɪər/` | Bếp chiên ngập dầu | *Fresh fries just came out of the deep fryer.* | *crispy and piping hot* |
| 11 | `soda-fountain` | **Soda fountain** `/ˈsoʊdə ˈfaʊntən/` | Máy rót nước ngọt | *Press your cup against the soda fountain lever.* | *self-serve fountain* |
| 12 | `ice-dispenser` | **Ice dispenser** `/aɪs dɪˈspensər/` | Vòi lấy đá viên | *Use the ice dispenser before pouring your cola.* | *light ice / no ice* |
| 13 | `takeout-bag` | **Takeout bag** `/ˈteɪkaʊt bæɡ/` | Túi mang đi | *Is everything packed in the takeout bag?* | *to go / takeout* |
| 14 | `receipt` | **Order receipt** `/rɪˈsiːt/` | Phiếu số & hóa đơn | *Keep your receipt—your order number is at the top.* | *order number* |
| 15 | `straw-dispenser` | **Straw dispenser** `/strɔː dɪˈspensər/` | Hộp lấy ống hút | *Grab a lid and straw from the dispenser.* | *lid and straw* |
| 16 | `napkin-station` | **Napkin station** `/ˈnæpkɪn/` | Kệ khăn giấy | *Grab extra napkins for messy burgers.* | *grab some napkins* |
| 17 | `dining-booth` | **Booth** `/buːθ/` | Bàn ghế nệm sát tường | *Let's grab that empty booth by the window.* | *grab a booth* |
| 18 | `tray-trash-bin` | **Tray return bin** `/treɪ rɪˈtɜːrn/` | Thùng rác & chỗ để khay | *Dump your trash and stack the tray on top.* | *place trays on top* |

### 6.2 Năm Đoạn Nghe lỏm nền
1. **Quầy gọi món (`A1`)**: *"Can I get a number one combo, medium?"* → *"Sure! What to drink?"* → *"Sprite, light ice."* (`light ice`)
2. **Tùy chỉnh (`A2`)**: *"Hold the onions and pickles on the burger, please."* → *"Got it—no onions, no pickles."* (`hold the ...` = bỏ món gì ra!)
3. **Khu máy nước (`A2`)**: *"Excuse me, is this refill free?"* → *"Yep, free refills while you're dining in!"* (`dining in`)
4. **Quầy nhận đồ (`B1`)**: *"Order twenty-four! Crispy chicken combo!"* → *"That's me! Could I get a ranch sauce too?"* (`That's me!`)
5. **Bàn ăn (`B1`)**: *"Wait, they gave me fries instead of onion rings."* → *"Just take your receipt back up—they'll swap it right out."* (`swap it out`)

---

## 7. Chương trình Học Chủ động (`A1 → B2`)

### 7.1 Cẩm nang 60s & Lỗi người Việt hay mắc
- ❌ *"I don't eat onion."* (dài dòng khi gọi) → ✅ *"No onions, please."* / *"Hold the onions."*
- ❌ *"Change fries to onion rings."* → ✅ *"Can I swap the fries for onion rings?"*
- ❌ *"Big size."* → ✅ *"Make it a large, please."*

### 7.2 Bộ 9 Kịch bản (`A1 → B2`)
1. `ff-basic-burger` (**`A1`**): Gọi 1 `Classic Cheeseburger` lẻ & chọn `for here / to go`.
2. `ff-make-combo` (**`A1`**): Gọi `#1 Classic Burger Combo`, chọn size & nước uống.
3. `ff-customize` (**`A2`**): Gọi burger bỏ hành/dưa chuột (`no onions, no pickles`) + thêm phô mai (`extra cheese`).
4. `ff-swap-side` (**`A2`**): Đổi khoai chiên sang `Onion Rings` và chọn sốt chấm (`ranch / BBQ`).
5. `ff-veggie` (**`A2`**): Tìm món ăn chay (`Garden Veggie Burger`) và xác nhận không có thịt.
6. `ff-upsell-decline` (**`A2–B1`**): Thu ngân mời mua thêm bánh táo hoặc nâng size lớn → từ chối lịch sự (*"No thanks, I'm good with just the medium!"*).
7. `ff-missing-item` (**`B1`**): Kiểm tra túi thấy thiếu khoai tây chiên hoặc thiếu sốt → quay lại quầy báo lịch sự kèm số đơn.
8. `ff-group-order` (**`B1`**): Gọi đơn cho 2 người (1 combo gà giòn + 1 burger chay + chia chung 6-piece nuggets) và hỏi tổng tiền.
9. `ff-fast-cashier` (**`B2`**): Chế độ giờ cao điểm — thu ngân nói tốc độ tự nhiên `1.02x`, người chơi nghe kỹ và trả lời trôi chảy hoặc nhờ nhắc lại tự nhiên.

### 7.3 Ba Mini-Quests
- **Combo Saver (`A2`)**: So sánh giá mua lẻ và chọn Combo tiết kiệm nhất dưới `$10`.
- **Clean Citizen (`A1`)**: Ăn xong trên khay và tự dọn khay đúng thùng `Tray Return Bin`.
- **Peak Hour Cashier (`B1–B2`)**: Đóng vai thu ngân nhận 3 đơn liên tiếp không nhầm tùy chỉnh (`no pickles / swap fries`).

---

## 8. Micro-Grammar, Bẫy Phát âm & Cụm từ Bản xứ
- **Grammar**: *Imperative shortcuts in fast-food ordering* (`Hold the pickles`, `Make it a large`) · *Swap A for B* (`Can I swap the fries for onion rings?`).
- **Bẫy phát âm (6 từ)**: **Burger** `/ˈbɜːrɡər/` (âm `/ɜːr/` cong lưỡi) · **Nuggets** `/ˈnʌɡɪts/` (`NUG-its`) · **Ketchup** `/ˈketʃəp/` · **Mustard** `/ˈmʌstərd/` · **Onion** `/ˈʌnjən/` (`UN-yən`, không đọc *ô-ni-ơn*) · **Combo** `/ˈkɒmboʊ/`.
- **Cụm bản xứ**: *make it a combo*, *hold the pickles*, *swap A for B*, *upsize*, *free refills*, *That's me!* (khi nghe gọi số), *I'm all set* (đủ rồi, cảm ơn).

---

## 9. Hợp đồng Dữ liệu & Nghiệm thu (`AC-FF`)
- Tương thích ngược `Registry.java` (`fast-food`, `burger`, `495`).
- **`AC-FF-01`**: Given người chơi gọi `#1 Classic Burger Combo` + `Large` + `no onions` → When thanh toán → Then hóa đơn hiện đúng `$8.95 + $1.25 + 8% tax` kèm ghi chú `No onions` và hiển thị số đơn ở màn `NOW SERVING`.
- **`AC-FF-02`**: Given người chơi chọn `For here` → When nhận ở `PICK UP` → Then cầm **Khay 3D (`food-tray`)** đặt lên bàn ăn và dọn được tại `Tray Return Bin` (+10 XP).
- **`AC-FF-03`**: Given người chơi từ chối upsell (`"No thanks, I'm good"`) → When gửi câu → Then Avery tôn trọng lựa chọn và chuyển ngay sang bước thanh toán.

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #03 (`fast-food`) chuẩn hóa phần team đang phát triển. |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for this existing scene. This data/render slice does not change or newly complete any shop-specific FR/AC; learning and interaction criteria keep their existing status. Live two-account verification remains pending. |
