# Shop SRS #04 — Brick Oven Pizza House (`pizza-house`)

- **Mã gian hàng (`buildingId`)**: `pizza-house`
- **Tên hiển thị**: Pizza House *(Gợi ý thương hiệu: Brick Oven Pizza House)*
- **Khu vực (District)**: `Food`
- **Khuôn mẫu hệ thống (Archetype)**: `FNB_SHOP` (Hỗ trợ cả **Quầy bán từng lát** & **Ngồi bàn gọi nguyên bánh**)
- **Trình độ mục tiêu**: `A1–A2` (lõi MVP), mở rộng `B1–B2`
- **Tài liệu nền tảng kế thừa**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v1.0` · **Ngày cập nhật**: `2026-12-23`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Phân biệt gọi theo lát vs nguyên bánh**: Dùng thành thạo *by the slice* (mua 1–2 lát ăn nhanh) vs *a whole pie* (gọi cả cái 12"/16" ngồi ăn chung hoặc mang về).
2. **Tùy biến đế bánh & nhân (Crust & Toppings)**: Gọi *thin crust / thick crust / gluten-free crust*, *half pepperoni, half cheese* (nửa vị này nửa vị kia — cực phổ biến trong thực tế!).
3. **Giao tiếp tại bàn & đóng hộp thừa**: Xin gia vị (*parmesan, red pepper flakes*), xin hộp mang phần ăn dư về (*to-go box*).

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| Quầy gọi lát pizza nhanh + Khu bàn ăn gọi nguyên bánh (dùng lại cơ chế `TableService`) | Mini-game tung đế bột pizza |
| **Avery Wells (Chef)** đứng lò nướng/quầy + **Server** phục vụ bàn + khách nền | Giao pizza tới nhà bằng xe máy |
| 10 món (lát pizza, nguyên bánh, món phụ, nước) + tùy chọn nửa-nửa & đế bánh | Chia hóa đơn cho 6+ người phức tạp |
| 16 Object Vocab + 5 nghe lỏm + 8 kịch bản `A1–B2` + 2 Mini-Quests | Chấm phát âm nâng cao |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Ấm cúng kiểu tiệm pizza lò gạch, nhìn thấy quầy trưng bày các lát pizza lớn và khu lò nướng phía sau; bên 3D tự do chọn thẩm mỹ & model.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance** | Portal ra/vào | Biển `OPEN / PUSH / PULL / EXIT` |
| `Z-SLICE` | **Slice Display & Counter** | Tủ kính giữ nóng các lát pizza + POS gọi nhanh với Avery Wells | Kính trong thấy lát pizza; điểm `talk` |
| `Z-OVEN` | **Pizza Oven & Prep Area** | Khu lò nướng phía sau quầy nơi Chef nướng & cắt bánh | Không gian để Chef thao tác khi nhận đơn |
| `Z-DINE` | **Dining Tables** | Tối thiểu 2 bàn ngồi ăn tại chỗ (gọi nguyên bánh hoặc ăn lát) | `seatPos / standPos / foodPos / drinkPos` + hũ gia vị |
| `Z-COND` | **Condiment & Box Station** | Khăn giấy, đĩa giấy, hộp mang về, thùng rác | Điểm `[E]` lấy gia vị/bỏ rác |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-PZ-01`)
`OPEN` · `ORDER HERE` · `PIZZA BY THE SLICE` · `WHOLE PIES (12" / 16")` · `HALF & HALF AVAILABLE` · `FRESH FROM THE BRICK OVEN` · `PICK UP` · `PARMESAN & CHILI FLAKES` · `TRASH / RECYCLE`

### 2.3 Danh sách 16 Đồ vật bắt buộc (`FR-PZ-02`)
- **Món ăn & Đựng (6)**: `pizza-slice`, `whole-pizza`, `pizza-box`, `garlic-knots`, `parmesan-shaker`, `pepper-flakes`
- **Dụng cụ lò bánh (5)**: `brick-oven`, `pizza-peel`, `pizza-cutter`, `slice-warmer`, `menu-board`
- **Quầy & Bàn (5)**: `pos-register`, `receipt`, `soda-bottle`, `napkin-dispenser`, `trash-bin`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối

```mermaid
flowchart TD
  Enter["Vào Pizza House [E] → Avery Wells chào"] --> Choice{"Ăn nhanh ở quầy\nhay ngồi bàn?"}
  Choice -->|"Ở quầy"| Slice["Gọi 1-2 lát pizza + nước\nChef hâm giòn ở lò (3s) → Đưa đĩa giấy tại PICK UP"]
  Choice -->|"Ngồi bàn"| Table["Ngồi bàn [E] → Server ra chào\nGọi nguyên bánh (Half & Half / Crust) + Garlic Knots"]
  Table --> Bake["Chef nướng ở lò → Server bưng ra đặt thẳng lên bàn"]
  Slice --> Eat["Bấm [G] ăn pizza · [F] uống nước · Rắc gia vị"]
  Bake --> Eat
  Eat --> Leftover{"Còn thừa?"}
  Leftover -->|"Có"| Box["Xin hộp mang về (to-go box) cầm tay ra phố"]
  Leftover -->|"Ăn hết"| Exit["Thanh toán / Bỏ rác (+10 XP) → Exit Learning Summary"]
  Box --> Exit
```

---

## 4. Hồ sơ NPC & Luật Nghiệp vụ (`BR-PZ`)

### 4.1 NPC Chính: **Avery Wells — Pizza Chef & Owner**
- **Tính cách**: Hào sảng, vui tính (`36 tuổi`), đam mê vỏ bánh nướng giòn lò gạch (*"Crispy crust is everything!"*), thích trò chuyện về topping và luôn hỏi khách muốn hâm giòn lại lát bánh không (*"Want me to pop that in the oven for a minute?"*).
- **Thích ứng CEFR**:
  - `A1`: *"Hi! Want a slice of cheese or pepperoni?"*
  - `A2`: *"Welcome! Getting slices to go or ordering a whole pie for the table?"*
  - `B1`: *"Hey there! We just pulled a fresh margherita pie out of the brick oven. Want a couple slices reheated crispy?"*

### 4.2 NPC Phụ: **Server (phục vụ bàn)** & **Khách nền**
- Khi người chơi ngồi vào bàn ăn, Server bước tới chào và mở thực đơn gọi nguyên bánh/combo bàn (tái dùng trực tiếp engine `TableService`).
- Khách nền tự vào mua lát pizza mang hộp đi hoặc ngồi ăn tại bàn.

### 4.3 Luật Nghiệp vụ (`BR-PZ`)
- **`BR-PZ-01`**: Gọi `Half & Half` chỉ áp dụng cho nguyên bánh (`Whole Pie`), giá tính theo nửa có giá cao hơn.
- **`BR-PZ-02`**: Nâng đế `Gluten-Free Crust` chỉ có cỡ `12" Medium` và cộng `+$2.50`.
- **`BR-PZ-03`**: Thời gian chuẩn bị lát pizza hâm nóng là `2.5s`; nướng nguyên bánh là `4.0s` (có hiệu ứng Chef thao tác trước lò).

---

## 5. Danh mục Sản phẩm (Catalog — 10 món)

| ID | Tên EN + IPA | Nghĩa VI | Giá | Mô tả / Dị ứng |
| :--- | :--- | :--- | :-: | :--- |
| `cheese-slice` | **Classic Cheese Slice** `/tʃiːz slaɪs/` | 1 lát pizza phô mai | `$3.95` | Tương thích baseline `slice` · *Wheat, Dairy* |
| `pepperoni-slice` | **Pepperoni Slice** `/ˌpepəˈroʊni/` | 1 lát pizza xúc xích pepperoni | `$4.50` | Crispy cupped pepperoni · *Wheat, Dairy* |
| `margherita-slice` | **Margherita Slice** `/ˌmɑːrɡəˈriːtə/` | 1 lát pizza cà chua húng quế | `$4.50` | Fresh mozzarella & basil · *Vegetarian* |
| `veggie-slice` | **Roasted Veggie Slice** `/ˈvedʒi/` | 1 lát pizza rau củ nướng | `$4.50` | Mushrooms, bell peppers, olives · *Vegetarian* |
| `whole-cheese` | **12" Whole Cheese Pie** `/hoʊl paɪ/` | Nguyên bánh phô mai (12") | `$14.00` | 8 slices · Large 16" `+$4.00` |
| `whole-pepperoni` | **12" Whole Pepperoni Pie** | Nguyên bánh pepperoni (12") | `$16.00` | 8 slices · Có hỗ trợ `Half & Half` |
| `whole-supreme` | **12" House Supreme Pie** | Nguyên bánh thập cẩm (12") | `$18.00` | Pepperoni, sausage, mushrooms, peppers |
| `garlic-knots` | **Garlic Knots (4 pcs)** `/ˈɡɑːrlɪk nɒts/` | Bánh mì bơ tỏi (4 cái) | `$4.50` | Kèm sốt cà chua `marinara` |
| `caesar-salad` | **Side Caesar Salad** `/ˈsiːzər ˈsæləd/` | Salad Caesar ăn kèm | `$5.50` | Romaine, croutons, parmesan |
| `italian-soda` | **Sparkling Lemonade / Soda** | Nước chanh ga / Soda | `$2.75` | Cold bottle or fountain |

---

## 6. Học Tiếng Anh Thụ động Chuyên sâu

### 6.1 Kho 16 Từ vựng Đồ vật (Tóm tắt)
1. `pizza-slice` (**Slice** `/slaɪs/` — lát bánh: *by the slice*) · 2. `whole-pizza` (**Whole pie** `/hoʊl paɪ/` — cả bánh) · 3. `pizza-box` (**Pizza box** — hộp pizza: *a to-go box*) · 4. `garlic-knots` (**Garlic knots** `/ˈɡɑːrlɪk nɒts/` — bánh bơ tỏi) · 5. `parmesan-shaker` (**Parmesan** `/ˈpɑːrməzɑːn/` — phô mai bào) · 6. `pepper-flakes` (**Red pepper flakes** — ớt khô mảnh) · 7. `brick-oven` (**Brick oven** — lò nướng gạch) · 8. `pizza-peel` (**Pizza peel** `/piːl/` — xẻng xúc pizza) · 9. `pizza-cutter` (**Pizza cutter** — dao lăn cắt bánh) · 10. `slice-warmer` (**Warming case** — tủ giữ nóng) · 11. `menu-board` (**Topping menu** — bảng topping) · 12. `pos-register` (**Register**) · 13. `receipt` (**Check / Receipt**) · 14. `soda-bottle` (**Soda**) · 15. `napkin-dispenser` (**Napkin**) · 16. `trash-bin` (**Recycling bin**).

### 6.2 Năm Đoạn Nghe lỏm nền
1. **Quầy lát (`A1`)**: *"Two slices of pepperoni, please."* → *"Want me to heat those up nice and crispy?"* (`heat up nice and crispy`)
2. **Gọi nguyên bánh (`A2`)**: *"Can we do half cheese, half veggie on a large pie?"* → *"You got it—give us about ten minutes in the brick oven."* (`half ..., half ...`)
3. **Bàn ăn (`A2`)**: *"Could you pass the parmesan and red pepper flakes?"* → *"Sure, here you go!"* (`pass the ...`)
4. **Đế không gluten (`B1`)**: *"Do you offer gluten-free crust?"* → *"Yep, all our twelve-inch pies can be made gluten-free."* (`offer ...`)
5. **Xin hộp mang về (`B1`)**: *"We're stuffed—could we get a box for the last three slices?"* → *"Coming right up!"* (`I'm stuffed` = no căng bụng!).

---

## 7. Chương trình Học Chủ động (`A1 → B2`)
- **8 Kịch bản**:
  1. `pz-buy-slice` (**`A1`**): Mua 1–2 lát pizza tại quầy + nhờ hâm nóng.
  2. `pz-whole-pie` (**`A2`**): Ngồi bàn gọi nguyên chiếc pizza + chọn cỡ `12"` hay `16"`.
  3. `pz-half-half` (**`A2`**): Gọi bánh `Half & Half` cho 2 người khác khẩu vị.
  4. `pz-crust-diet` (**`A2`**): Yêu cầu đế `thin crust` hoặc `gluten-free crust` + thêm `garlic knots`.
  5. `pz-table-extras` (**`A2`**): Hỏi xin phô mai bào, ớt khô, đĩa chia thêm (*extra plates*) & khăn giấy.
  6. `pz-wait-time` (**`B1`**): Đang vội — hỏi nướng nguyên bánh mất bao lâu, rồi đổi sang mua lát có sẵn cho nhanh.
  7. `pz-leftover-box` (**`B1`**): Ăn không hết → xin hộp mang về (`to-go box`) và thanh toán.
  8. `pz-split-check` (**`B2`**): Hỏi tách hóa đơn làm đôi hoặc chia tiền với bạn bè tại bàn.
- **2 Mini-Quests**: *Quick Lunch under `$9`* (mua lát + nước) & *Two-Taste Compromise* (đặt thành công bánh `Half & Half` cho 1 người ăn chay & 1 người thích thịt).

---

## 8. Micro-Grammar, Bẫy Phát âm & Cụm từ Bản xứ
- **Grammar**: *Preposition `by` for units* (**by the slice**) · *Fractions* (**half** pepperoni, **half** cheese; **a quarter**).
- **Bẫy phát âm (6 từ)**: **Pizza** `/ˈpiːtsə/` (**PEET-sə**, có âm `t`!) · **Pepperoni** `/ˌpepəˈroʊni/` · **Margherita** `/ˌmɑːrɡəˈriːtə/` · **Parmesan** `/ˈpɑːrməzɑːn/` · **Garlic** `/ˈɡɑːrlɪk/` · **Crust** `/krʌst/`.
- **Cụm bản xứ**: *by the slice*, *a whole pie*, *half and half*, *extra crispy*, *I'm stuffed*, *to-go box*, *loaded with toppings*.

---

## 9. Hợp đồng Dữ liệu & Nghiệm thu (`AC-PZ`)
- Tương thích ngược `Registry.java` (`pizza-house`, `slice`, `395`).
- **`AC-PZ-01`**: Given người chơi gọi `half pepperoni, half cheese` cỡ `12"` → When xác nhận → Then giá tính đúng `$16.00 + tax` (theo nửa cao hơn `BR-PZ-01`) và Server mang bánh ra đặt lên bàn.
- **`AC-PZ-02`**: Given người chơi ăn chưa hết bánh trên bàn → When xin `to-go box` → Then hệ thống đổi vật phẩm trên bàn thành `pizza-box` cầm tay mang ra ngoài.

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #04 (`pizza-house`). |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for this existing scene. This data/render slice does not change or newly complete any shop-specific FR/AC; learning and interaction criteria keep their existing status. Live two-account verification remains pending. |
