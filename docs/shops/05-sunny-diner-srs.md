# Shop SRS #05 — Sunny Diner (`diner`)

- **Mã gian hàng (`buildingId`)**: `diner`
- **Tên hiển thị**: Sunny Diner
- **Khu vực (District)**: `Maple Street` (Nằm ngay trên trục đường chính gần `Juniper Coffee`)
- **Khuôn mẫu hệ thống (Archetype)**: `FNB_SHOP` (Full Table-Service Diner)
- **Trình độ mục tiêu**: `A2–B1` (lõi MVP), hỗ trợ `A1` và mở rộng `B2`
- **Tài liệu nền tảng kế thừa**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v1.0` · **Ngày cập nhật**: `2026-12-23`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Quy trình nhà hàng ngồi bàn trọn vẹn (Full Sit-Down Restaurant Flow)**: Từ lúc bước vào gặp Host (`"Table for one, please"` / `"A booth if available"`) → xem thực đơn → gọi đồ uống trước → gọi món chính → nhân viên hỏi thăm giữa bữa → xin hóa đơn & tính tiền tip.
2. **Làm chủ từ vựng bữa sáng & ẩm thực Diner quen thuộc**: Cách gọi độ chín của trứng (*scrambled, sunny-side up, over easy*), độ chín thịt (*medium / well-done*), chọn món ăn kèm (*hash browns, toast, pancakes*).
3. **Giao tiếp lịch sự & xử lý tình huống nhà hàng**: Xin thêm cà phê miễn phí (*coffee refill*), báo đồ ăn nguội/sai món khéo léo, hỏi tách hóa đơn (*separate checks*).

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| Vào cửa gặp Host chọn bàn/booth → Ngồi xuống → **Sam (Waiter)** phục vụ tận bàn | Đặt bàn online trước nhiều ngày |
| 12 món Diner kinh điển (All-Day Breakfast + Lunch + Drinks) + tùy chỉnh trứng/bánh mì | Hệ thống bếp mở nhiều đầu bếp |
| 18 Object Vocab + Menu bàn đọc được + 6 nghe lỏm + 10 kịch bản `A1–B2` + 3 Quests | Hệ thống thanh toán chia nhóm 6+ người |
| Bưng khay 2 tay, đặt đĩa đồ ăn + cốc cà phê lên bàn, ăn `[G]`, uống `[F]`, xin refill & tip | Chấm phát âm nâng cao |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Quán ăn bản xứ ấm cúng kiểu cổ điển/hiện đại có dãy ghế nệm **booth** sát cửa sổ và quầy bar ghế cao; bên 3D toàn quyền chọn phong cách & model.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-HOST` | **Entrance & Host Stand** | Điểm đón khách chọn `booth` hay `table` | Biển `PLEASE WAIT TO BE SEATED` + điểm `talk` |
| `Z-BOOTHS` | **Window Booths (2–3 bàn nệm)** | Chỗ ngồi chính có menu bàn, hũ si-rô, muối tiêu | `seatPos / standPos / servePos / foodPos / drinkPos` |
| `Z-COUNTER` | **Diner Bar Stools (Quầy bar ăn nhanh)** | Khu ngồi 1 người dọc quầy kiểu quầy Diner | Tối thiểu 1 ghế quầy có thể ngồi |
| `Z-PASS` | **Kitchen Pass & Coffee Station** | Cửa chuyền đồ ăn từ bếp + bình cà phê nóng của Waiter | Nơi Waiter lấy khay đồ ăn & bình rót refill |
| `Z-REG` | **Front Cashier Register** | Quầy thanh toán gần cửa ra (nếu khách muốn ra quầy trả) | POS + kẹo bạc hà miễn phí gần cửa |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-DN-01`)
`OPEN` · `PLEASE WAIT TO BE SEATED` · `ALL-DAY BREAKFAST` · `BOTTOMLESS COFFEE` · `TODAY'S BLUE PLATE SPECIAL` · `RESTROOM` · `EXIT` · `EMPLOYEES ONLY`

### 2.3 Danh sách 18 Đồ vật bắt buộc (`FR-DN-02`)
- **Món ăn & Đồ bàn (7)**: `pancake-stack`, `eggs-bacon-plate`, `club-sandwich`, `coffee-mug`, `maple-syrup`, `salt-pepper`, `table-menu`
- **Dụng cụ ăn & Phục vụ (6)**: `coffee-pot`, `serving-tray`, `cutlery-set`, `check-folder`, `napkin-dispenser`, `ketchup-bottle`
- **Không gian Diner (5)**: `host-stand`, `diner-booth`, `bar-stool`, `pie-dome`, `cash-register`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối

```mermaid
flowchart TD
  Enter["Vào Sunny Diner [E] → Host đón ở cửa"] --> SeatPick["Chọn 'Table for one' + Booth hay Table\n(Tương thích test cơ bản hiện có!)"]
  SeatPick --> Sit["Đi tới Booth/Table bấm [E] ngồi xuống"]
  Sit --> Waiter["Sam (Waiter) bước tới bàn chào & mời đồ uống trước"]
  Waiter --> Order["Mở Table Service Studio [E]:\nGọi đồ uống + món chính (độ chín trứng / bánh mì / ăn kèm)"]
  Order --> Serve["Sam vào bếp lấy khay → Bưng 2 tay đặt đĩa đồ ăn & cốc cà phê lên bàn"]
  Serve --> Eat["Ăn [G] · Uống [F] · Sam quay lại hỏi thăm & mời Coffee Refill"]
  Eat --> Check["Xin hóa đơn ('Could I get the check?') → Chọn Tip (0/15/18/20%) & Thanh toán"]
  Check --> Exit["Đứng dậy [Space] → Rời quán → Exit Learning Summary"]
```

---

## 4. Hồ sơ NPC & Luật Nghiệp vụ (`BR-DN`)

### 4.1 NPC Chính: **Sam Morales — Diner Waiter**
- **Tính cách**: Duyên dáng, chu đáo, kinh nghiệm phục vụ lâu năm (`32 tuổi`), nhớ chi tiết nhỏ của khách, hay dùng cách nói ấm áp, thân thiện (*"How are we doing over here?"*, *"Can I freshen up your coffee?"*, *"Take your time, no rush at all."*).
- **Thích ứng CEFR**:
  - `A1`: *"Hi! Ready to order? Pancakes or eggs?"*
  - `A2`: *"Welcome! Can I start you off with coffee or orange juice while you look at the menu?"*
  - `B1`: *"How would you like your eggs done—scrambled or sunny-side up? And white, wheat, or sourdough toast?"*
  - `B2`: *"Everything tasting alright over here? Let me top off that mug for you—and holler whenever you're ready for the check."*

### 4.2 Luật Nghiệp vụ (`BR-DN`)
- **`BR-DN-01` (Tương thích ngược)**: Tương tác tại cửa/quầy vẫn giữ nhận diện số người (`1–8`) và lựa chọn `booth / table` như bài thoại lõi hiện có trong `Practice.tsx`.
- **`BR-DN-02` (Free Coffee Refill)**: Khi khách đã gọi `Diner Drip Coffee`, mọi yêu cầu `refill / top-up` đều có giá `$0.00` (nạp đầy lại 3 ngụm trên bàn!).
- **`BR-DN-03` (Hóa đơn & Tip minh bạch)**: Hóa đơn hiển thị rõ `Subtotal`, `Tax (8%)`, tùy chọn `Tip (0% / 15% / 18% / 20%)` kèm giải thích ngắn quy tắc chọn tip để người học hiểu mà không bị ép buộc.

---

## 5. Danh mục Sản phẩm (Catalog — 12 món)

| ID | Tên EN + IPA | Nghĩa VI | Giá | Tùy chỉnh bắt buộc / gợi ý |
| :--- | :--- | :--- | :-: | :--- |
| `pancakes` | **Buttermilk Pancakes (Stack of 3)** `/ˈpænkeɪks/` | 3 lớp bánh kếp si-rô phong | `$8.50` | Maple syrup · Whipped butter · Blueberries |
| `classic-breakfast` | **Two Eggs & Bacon Plate** `/eɡz ænd ˈbeɪkən/` | Trứng, thịt xông khói & bánh mì | `$9.95` | **Độ chín trứng** (scrambled/sunny-side up/over easy) + **Toast** |
| `omelette` | **Veggie Cheese Omelette** `/ˈɒmlət/` | Trứng cuộn rau củ phô mai | `$10.50` | Kèm `hash browns` · *Vegetarian* |
| `french-toast` | **Cinnamon French Toast** `/frentʃ toʊst/` | Bánh mì nướng kiểu Pháp | `$9.00` | Powdered sugar · Maple syrup |
| `club-sandwich` | **Turkey Club Sandwich** `/klʌb ˈsænwɪtʃ/` | Bánh mì kẹp 3 tầng gà tây | `$11.50` | Kèm `fries` hoặc `side salad` |
| `grilled-cheese` | **Grilled Cheese & Tomato Soup** | Bánh mì kẹp phô mai nướng & súp cà chua | `$9.50` | *Vegetarian* |
| `diner-burger` | **Sunny Classic Melt** | Burger bò nướng hành phô mai | `$11.95` | Độ chín thịt (`medium / well-done`) |
| `hash-browns` | **Crispy Hash Browns** `/hæʃ braʊnz/` | Khoai tây bào áp chảo giòn | `$3.75` | Side dish |
| `apple-pie-slice` | **Homemade Apple Pie** | Miếng bánh táo nhà làm | `$5.25` | `A la mode` (thêm 1 viên kem vani `+$1.50`) |
| `drip-coffee` | **Diner Drip Coffee (Bottomless)** | Cà phê phin rót miễn phí | `$3.00` | **Free refills** · Cream & sugar |
| `orange-juice` | **Fresh Orange Juice** | Nước cam vắt tươi | `$3.75` | Small / Large |
| `iced-tea` | **Fresh Brewed Iced Tea** | Trà đá | `$2.75` | Sweetened / Unsweetened · Lemon |

---

## 6. Học Tiếng Anh Thụ động Chuyên sâu

### 6.1 Kho 18 Từ vựng Đồ vật (Tóm tắt)
1. `pancake-stack` (**Pancakes** — *a short stack / full stack*) · 2. `eggs-bacon-plate` (**Scrambled / Sunny-side up eggs**) · 3. `club-sandwich` (**Club sandwich**) · 4. `coffee-mug` (**Coffee mug** — *top off my mug*) · 5. `maple-syrup` (**Maple syrup** `/ˈmeɪpəl ˈsɪrəp/` — si-rô phong) · 6. `salt-pepper` (**Salt & pepper shakers**) · 7. `table-menu` (**Menu** — *look over the menu*) · 8. `coffee-pot` (**Coffee carafe / pot** — bình rót refill) · 9. `serving-tray` (**Tray**) · 10. `cutlery-set` (**Silverware / Utensils** `/ˈsɪlvərwer/` — dao nĩa) · 11. `check-folder` (**Check presenter** — kẹp hóa đơn) · 12. `napkin-dispenser` (**Napkin**) · 13. `ketchup-bottle` (**Ketchup bottle**) · 14. `host-stand` (**Host stand**) · 15. `diner-booth` (**Booth** `/buːθ/` — bàn ghế nệm) · 16. `bar-stool` (**Counter stool** — ghế quầy bar) · 17. `pie-dome` (**Pie display dome** — lồng kính đựng bánh pie) · 18. `cash-register` (**Cashier**).

### 6.2 Sáu Đoạn Nghe lỏm nền
1. **Host Stand (`A1`)**: *"Hi, table for two?"* → *"Yes, could we get a booth by the window?"* (`a booth by the window`)
2. **Gọi trứng (`A2`)**: *"How would you like your eggs?"* → *"Over easy, please, with sourdough toast."* (`over easy`)
3. **Rót thêm cà phê (`A2`)**: *"Can I top off your coffee?"* → *"Oh yes, thank you! That hits the spot."* (`top off`, `hit the spot`)
4. **Hỏi thăm giữa bữa (`B1`)**: *"How's everything tasting so far?"* → *"Delicious! Could we just get a little more maple syrup?"* (`so far`)
5. **Xin tính tiền (`B1`)**: *"Whenever you get a chance, could we grab the check?"* → *"No rush—I'll drop it right off."* (`drop it off`)
6. **Bánh pie (`B2`)**: *"Want that apple pie warmed up a la mode?"* → *"You read my mind!"* (`a la mode`, `You read my mind!`).

---

## 7. Chương trình Học Chủ động (`A1 → B2`)
- **10 Kịch bản**:
  1. `dn-get-seated` (**`A1`**): Chào Host, báo số người (`Table for one`) & chọn `booth / table`.
  2. `dn-drink-first` (**`A1`**): Gọi đồ uống trước khi xem xong menu (*"Just coffee for now, I need another minute."*).
  3. `dn-order-eggs` (**`A2`**): Gọi `Two Eggs & Bacon Plate` — chọn đúng độ chín trứng & loại bánh mì nướng.
  4. `dn-pancakes-syrup` (**`A2`**): Gọi `Buttermilk Pancakes` + hỏi thêm si-rô/bơ để riêng.
  5. `dn-coffee-refill` (**`A2`**): Xin Sam rót thêm cà phê miễn phí (`Could I get a refill?`).
  6. `dn-dietary-sub` (**`B1`**): Đổi `fries` sang `side salad` hoặc chọn món chay (`Omelette / Grilled Cheese`).
  7. `dn-cold-food` (**`B1`**): Phản ánh lịch sự khi món súp/bánh bị nguội (*"Excuse me, my soup is a bit lukewarm—could you warm it up?"*).
  8. `dn-dessert-alamode` (**`B1`**): Gọi tráng miệng `Apple Pie a la mode` sau bữa chính.
  9. `dn-check-tip` (**`B1`**): Xin hóa đơn (`Could I get the check?`), chọn tip & thanh toán thẻ/tiền mặt.
  10. `dn-full-brunch` (**`B2`**): Trọn gói 1 bữa Brunch 5 bước từ vào cửa → gọi món → refill → xử lý thêm đồ → thanh toán & cảm ơn.
- **3 Mini-Quests**: *Egg Master* (gọi đúng độ chín trứng & bánh mì) · *Bottomless Refill* (uống hết cà phê, xin refill miễn phí & thưởng thức tiếp) · *Gracious Tipper* (đọc hóa đơn và tính đúng tip 15%/20%).

---

## 8. Micro-Grammar, Bẫy Phát âm & Cụm từ Bản xứ
- **Grammar**: *Polite stalling* (`I need a couple more minutes`) · *Passive participles for food prep* (`scrambled`, `toasted`, `grilled`, `poached`).
- **Bẫy phát âm (7 từ)**: **Booth** `/buːθ/` (âm `/θ/` thè lưỡi) · **Syrup** `/ˈsɪrəp/` (`SIR-əp`) · **Omelette** `/ˈɒmlət/` (2 âm tiết!) · **Bacon** `/ˈbeɪkən/` · **Silverware** `/ˈsɪlvərwer/` · **Check** `/tʃek/` · **Menu** `/ˈmenjuː/`.
- **Cụm bản xứ**: *top off / freshen up your coffee*, *how's everything tasting?*, *a la mode*, *hit the spot*, *no rush*, *on the house*, *doggy bag / to-go box*.

---

## 9. Hợp đồng Dữ liệu & Nghiệm thu (`AC-DN`)
- **`AC-DN-01`**: Given người chơi bước vào Diner → When chọn `booth` và ngồi xuống → Then Sam tự tiến tới bàn chào và mở Table Service đầy đủ 12 món.
- **`AC-DN-02`**: Given người chơi đã gọi `Diner Drip Coffee` và uống cạn 3 ngụm → When yêu cầu refill → Then ví trừ `$0.00` (`BR-DN-02`) và cốc cà phê trên bàn đầy lại 3 ngụm.
- **`AC-DN-03`**: Given người chơi xin `check` và chọn tip `18%` → When thanh toán → Then hóa đơn hiển thị tách bạch `Subtotal`, `Tax (8%)`, `Tip (18%)`, `Total` và trừ chính xác vào ví.

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #05 (`diner`). |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for this existing scene. This data/render slice does not change or newly complete any shop-specific FR/AC; learning and interaction criteria keep their existing status. Live two-account verification remains pending. |
