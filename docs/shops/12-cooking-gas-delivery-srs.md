# Shop SRS #12 — Station Gas Bá Dơ (`gas-station`)

- **Mã gian hàng (`buildingId`)**: `gas-station` *(Tái sử dụng mặt bằng `gas-station` có sẵn trên `Main Street`, cạnh `auto-repair`, mở `24h` — đổi công năng & biển hiệu từ trạm xăng nền sang Cửa hàng Bán & Giao Bình Gas nấu ăn)*
- **Tên hiển thị**: **Station Gas Bá Dơ**
- **Khu vực (District)**: `Main Street`
- **Khuôn mẫu hệ thống (Archetype)**: `RETAIL_SHOP` + `SERVICE_DESK` (Showroom trưng bày bếp/phụ kiện & bán/đổi bình gas + Đặt giao tận nhà bằng xe máy)
- **Trình độ mục tiêu**: `A1–A2` (lõi MVP), mở rộng `B1–B2`
- **Tài liệu nền tảng kế thừa**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md) *(bao gồm quy chuẩn Cross-Scene Item & Delivery Persistence `FR-SYS-11` / `FR-SYS-12`)*
- **Phiên bản tài liệu**: `v1.2` · **Ngày cập nhật**: `2026-12-24`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Phân biệt đúng từ vựng bình gas nấu ăn**: Thành thạo phân biệt *cooking gas cylinder / LPG tank* (bình gas nấu ăn) thay vì nhầm sang *gasoline / petrol* (xăng xe), cùng bộ từ thực tế: *empty tank*, *full sealed cylinder*, *exchange*, *deposit*, *regulator*, *gas hose*, *safety valve*.
2. **Đặt mua, đổi vỏ & đặt giao bình gas tận nhà**: Nói rõ kích cỡ bình (*portable canister / 12kg home cylinder / 45kg commercial cylinder*), chọn đổi vỏ cũ (*exchange*) hay mua bình mới kèm cọc vỏ (*new cylinder with deposit*), cung cấp địa chỉ & khung giờ giao hàng (*delivery address, apartment/house number, time slot, express delivery*).
3. **Kiểm tra chất lượng & giao tiếp an toàn**: Yêu cầu nhân viên kiểm tra tem niêm phong (*check the safety seal*), cân trọng lượng (*check the weight*), hỏi lắp van/dây gas, và biết mẫu câu xử lý sự cố mùi gas/rò rỉ (*"I think there's a gas leak — what should I do?"*).
4. **Nghe hiểu chuỗi thao tác bốc xếp & giao hàng bằng xe máy**: Tiếp nhận trực tiếp cụm từ hành động (*lift the heavy cylinder*, *load it onto the motorbike*, *strap it tightly on the back rack*, *heading out now*) đồng bộ với hoạt ảnh 3D và trạng thái ngoài cửa hàng.

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| Không gian cửa hàng: Quầy tiếp nhận đơn (`Order & Dispatch Counter`), Kho bình đầy/rỗng (`Cylinder Cage` + Cân), Kệ phụ kiện an toàn, và Khu hiên đỗ xe máy giao hàng (`Delivery Motorbike Bay`) | Mô phỏng vật lý cháy nổ, rò rỉ khói/lửa nguy hiểm hoặc sửa chữa đường ống ngầm |
| **2 NPC phối hợp**: **Alex Miller (Counter Clerk)** + **Sam Tran (Delivery Rider)** — tự động rinh bình gas lớn (`12kg` / `45kg`) đặt lên giá sau xe máy & chằng dây khi có đơn giao | Người chơi tự lái xe máy tự do ngoài giao thông thành phố |
| **Giữ vật phẩm & xe giao xuyên cảnh (`FR-SYS-11`, `FR-SYS-12`)**: Cầm bình gas mini ra phố không bị mất; bước ra ngoài cửa hàng vẫn thấy xe máy đang chở đúng bình gas lớn trên yên sau | Thanh toán trực tuyến ngân hàng thật / quản lý tồn kho đa chi nhánh |
| 8 sản phẩm/dịch vụ chuẩn + 18 Object Vocab + 5 nghe lỏm + 9 kịch bản `A1–B2` (gồm 1 kịch bản nâng cao vai Nhân viên giao gas ở `B2`) + 3 Quests | Chấm điểm phát âm nâng cao chưa có dữ liệu tin cậy |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Cửa hàng phân phối bình gas sáng sủa, gọn gàng, có biển cảnh báo an toàn rõ ràng, khu kho lưới sắt xếp bình gas ngăn nắp, và khoảng cửa mở nhìn thẳng ra chiếc xe máy gắn giá chở bình phía trước hiên. Team 3D tự do phong cách, màu sắc & model, chỉ cần đủ 5 khu vực, điểm neo và biển chữ tiếng Anh dưới đây.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance & Delivery Bay Window** | Portal ra/vào + tầm nhìn ra khu đỗ xe máy giao hàng | Điểm `spawn` & `exit` rõ, nhìn thấy khu xe máy |
| `Z-COUNT` | **Order & Dispatch Counter** | Quầy tiếp nhận đơn, báo giá, thu tiền & bảng lịch giao hàng với Alex Miller | Điểm `talk`, máy POS, bảng `DELIVERY SCHEDULE`, máy in hóa đơn |
| `Z-STORE` | **Cylinder Storage & Weight Scale** | Khu xếp bình gas đầy có tem (`FULL — SEALED`), khu vỏ bình rỗng (`EMPTY TANKS`) & cân điện tử | Điểm neo `storagePickupAnchor` cho Sam Tran tới nhấc bình gas lớn |
| `Z-ACC` | **Accessories & Safety Shelf** | Kệ trưng bày bình gas mini, van điều áp, dây dẫn gas, bếp gas mini, bình chữa cháy | Cho phép bấm `[E]` soi từ vựng & chọn mua kèm |
| `Z-BIKE` | **Delivery Motorbike Bay (Hiên cửa + Đồng bộ ngoài phố)** | Khu đỗ xe máy có giá chở sau (`rear cargo rack`) & dây chằng cố định | Điểm neo `bikeLoadAnchor` (trong scene quán) + **Outdoor Bike Anchor** ngay vỉa hè ngoài cửa (`city/index.json` curb/front) để ra ngoài vẫn thấy xe chở bình |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-CGS-01`)
`OPEN 24 HOURS` · `COOKING GAS & DELIVERY` · `NO SMOKING · FLAMMABLE` · `FULL CYLINDERS — SEALED` · `EMPTY TANKS RETURN` · `EXCHANGE OR NEW DEPOSIT` · `CHECK SEAL & WEIGHT` · `DELIVERY SCHEDULE` · `GAS LEAK SAFETY GUIDE` · `EXIT`

### 2.3 Danh sách 18 Đồ vật bắt buộc (`FR-CGS-02`)
- **Bình gas & Kho (6)**: `gas-cylinder-12kg`, `gas-cylinder-45kg`, `portable-gas-canister`, `empty-tank-rack`, `safety-seal`, `weight-scale`
- **Phụ kiện & An toàn (6)**: `gas-regulator`, `gas-hose`, `cylinder-valve`, `portable-stove`, `gas-leak-detector`, `fire-extinguisher`
- **Quầy & Giao hàng (6)**: `delivery-motorbike`, `rear-cargo-rack`, `bungee-straps`, `hand-truck`, `delivery-board`, `deposit-receipt`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối & Hoạt ảnh Rinh Bình lên Xe máy

```mermaid
flowchart TD
  Enter["Vào Maple Gas & Cylinder Delivery [E] → Alex Miller chào"] --> Explore["Quan sát kho bình FULL/EMPTY, bảng giá & phụ kiện\nBấm [E] soi 18 từ vựng đồ vật"]
  Explore --> Order["Tới Quầy [E] gặp Alex Miller:\nChọn loại bình (Mini / 12kg / 45kg) · Đổi vỏ hay Bình mới · Phụ kiện"]
  Order --> Branch{"Loại đơn hàng?"}
  Branch -->|"Bình gas mini / phụ kiện\n(Tự mang về)"| Carry["Thanh toán → Nhận vật phẩm gắn tay ArmR\n(Lưu vào useInventoryStore → Ra phố VẪN CẦM trên tay!)"]
  Branch -->|"Bình gas lớn (12kg / 45kg)\n+ Giao hàng (Delivery)"| Dispatch["Cung cấp địa chỉ & giờ giao → Thanh toán & Nhận hóa đơn\nAlex gọi Sam Tran: 'One 12kg cylinder for delivery!'"]
  Dispatch --> RiderAnim["Sam Tran chạy 6 bước 3D:\nĐi tới kho → Nhấc bình gas lớn (gắn tay) → Rinh ra hiên xe máy\n→ Đặt lên giá sau yên + chằng dây cố định → Thông báo 'All secured!'"]
  RiderAnim --> SyncOut["Cập nhật useDeliveryStore (LOADED_ON_BIKE / ON_THE_WAY)\n→ Người chơi bấm [E] ra ngoài cửa VẪN THẤY xe máy chở bình gas trên yên!"]
  Carry --> Exit["Rời cửa hàng → Exit Learning Summary"]
  SyncOut --> Exit
```

---

## 4. Hồ sơ NPC, State Machine & Luật Nghiệp vụ (`BR-CGS`)

### 4.1 NPC Chính: **Alex Miller — Counter Clerk & Dispatcher**
- **Thông tin**: Giữ đúng tên nhân viên nền `Alex Miller` từ `city/index.json` (`30 tuổi`), giọng rõ ràng, điềm đạm, cực kỳ cẩn thận về an toàn gas và lịch giao hàng.
- **Tính cách**: Luôn chủ động hỏi khách *"Are you exchanging an empty tank or buying a new one?"*, giải thích minh bạch tiền cọc vỏ bình (*cylinder deposit*), nhắc khách kiểm tra tem niêm phong, và gọi điều phối ngay cho Sam Tran khi có đơn giao bình lớn.
- **Thích ứng CEFR**:
  - `A1`: *"Hello! Do you need a small gas canister or a 12kg cylinder? Exchange or new?"*
  - `A2`: *"Welcome to Maple Gas! Would you like to exchange an empty cylinder, and do you need home delivery today?"*
  - `B1`: *"Hi there! For a new 12kg cylinder, there's a refundable deposit for the tank. Want standard delivery or express in 30 minutes?"*
  - `B2`: *"Hey, welcome in! If you're running low mid-cooking, Sam can load a sealed 12kg cylinder onto the motorbike right now and head straight over."*

### 4.2 NPC Thứ hai: **Bá Dơ — Delivery Rider & Warehouse Technician (`FR-CGS-05`)**
- **Tính cách**: Nhanh nhẹn, khỏe khoắn, vui vẻ (`26 tuổi`), chuyên phụ trách kho bình gas và giao hàng bằng xe máy.
- **State Machine 6 trạng thái khi có đơn giao bình lớn (`12kg` / `45kg`)**:
  1. **`IDLE`**: Đứng trực gần khu kho & kiểm tra bảng đơn.
  2. **`WALK_TO_STORAGE`**: Nghe lệnh từ Alex Miller → đi tới `storagePickupAnchor` ở khu `FULL CYLINDERS — SEALED`.
  3. **`PICK_UP_CYLINDER`**: Cúi người nhấc đúng model bình gas lớn (`12kg` ôm hai tay trước ngực / `45kg` dùng xe đẩy `hand-truck`) — bình gas gắn chặt vào xương tay NPC (không lơ lửng).
  4. **`CARRY_TO_MOTORBIKE`**: Rinh bình đi ra khu `Z-BIKE` (`bikeLoadAnchor`) có tốc độ đi nặng hơn bình thường (tạo cảm giác chân thực).
  5. **`LOAD_AND_SECURE`**: Đặt bình gas lên `rear-cargo-rack` phía sau yên xe máy → hiện dây chằng cố định (`bungee-straps`) + nói câu xác nhận có phụ đề tiếng Anh: *"All secured on the motorbike! Heading to [Address] now!"*
  6. **`DEPART_DELIVERY`**: Xe máy giữ trạng thái `LOADED_ON_BIKE` / `ON_THE_WAY` trong `useDeliveryStore` để khi người chơi bước ra ngoài cửa vẫn thấy xe máy có chở đúng bình gas trên yên sau trước khi xe xuất phát giao tới địa chỉ đã chọn.

### 4.3 Luật Nghiệp vụ (`BR-CGS`)
- **`BR-CGS-01` (Phân biệt Exchange vs New Deposit)**: Chọn `exchange` (`$18.00` cho bình 12kg) yêu cầu khách xác nhận có vỏ bình rỗng để đổi lại; chọn `new` (`$45.00`) phải tách rõ tiền gas (`$18.00`) + tiền cọc vỏ bình hoàn lại (`$27.00 refundable deposit`).
- **`BR-CGS-02` (Điều kiện kích hoạt Xe máy & Rinh bình)**: Chỉ đơn có bình lớn (`gas-12kg-exchange`, `gas-12kg-new`, `gas-45kg-exchange`) **và** chọn `Delivery` mới kích hoạt chuỗi hoạt ảnh Sam Tran rinh bình lên xe máy; đơn bình mini (`gas-mini`) hoặc phụ kiện tự mang về giao trực tiếp tại quầy và gắn vào tay người chơi.
- **`BR-CGS-03` (Bắt buộc Địa chỉ khi Giao hàng)**: Không thể chốt đơn `Delivery` nếu người chơi chưa nêu địa điểm/địa chỉ nhận (VD: `Maple House`, `Sunny Diner`, `Bakery`, hoặc địa chỉ tự nhập).
- **`BR-CGS-04` (Miễn phí giao thường từ 2 bình)**: Phí giao thường (`delivery-standard`, `$2.00`) tự động giảm về `$0.00` khi đặt từ **2 bình lớn** trở lên; phí giao gấp (`delivery-express`, `$5.00`) luôn giữ nguyên.
- **`BR-CGS-05` (An toàn rò rỉ gas chuẩn xác)**: Trong kịch bản `cgs-gas-leak`, Alex Miller **bắt buộc** nhắc đủ 3 nguyên tắc an toàn cơ bản: khóa van bình (`turn off the valve`), mở cửa thông gió (`open the windows`), không bật công tắc điện/lửa (`do not turn on lights or flames`), rồi điều kỹ thuật viên tới kiểm tra.
- **`BR-CGS-06` (Không mất đồ khi ra cửa)**: Tuân thủ chặt `FR-SYS-11` & `FR-SYS-12` — tuyệt đối không reset mất bình mini đang cầm tay hay xóa mất trạng thái xe máy chở bình gas lớn khi người chơi bấm `[E] Exit Building`.

---

## 5. Danh mục Sản phẩm & Dịch vụ chuẩn (Catalog)

| ID | Tên EN + IPA | Nghĩa VI | Giá | Loại / Ghi chú |
| :--- | :--- | :--- | :-: | :--- |
| `gas-mini` | **Portable Gas Canister** `/ˈpɔːrtəbl ɡæs ˈkænɪstər/` | Bình gas mini du lịch | `$3.50` | Tự mang về · Cầm tay 3D (`useInventoryStore`) |
| `gas-12kg-exchange` | **12kg Gas Cylinder (Exchange)** `/ˈsɪlɪndər/` | Đổi bình gas gia đình 12kg | `$18.00` | Bắt buộc có vỏ rỗng đổi · Kích hoạt Sam rinh lên xe nếu giao |
| `gas-12kg-new` | **12kg Gas Cylinder (New + Deposit)** | Bình gas 12kg mới + cọc vỏ | `$45.00` | Gồm `$18` gas + `$27` cọc vỏ hoàn lại |
| `gas-45kg-exchange` | **45kg Commercial Cylinder (Exchange)** | Đổi bình gas lớn 45kg (quán ăn) | `$62.00` | Dùng xe đẩy + giao xe máy · Quán ăn hay đặt |
| `gas-regulator` | **Safety Gas Regulator** `/ˈreɡjʊleɪtər/` | Van điều áp an toàn | `$12.00` | Phụ kiện mua kèm · Cầm tay 3D |
| `gas-hose` | **Reinforced Gas Hose** `/ɡæs hoʊz/` | Dây dẫn gas chịu lực | `$8.00` | Phụ kiện mua kèm · Cầm tay 3D |
| `delivery-standard` | **Standard Delivery (1–2 hours)** | Giao hàng tiêu chuẩn | `$2.00` | Miễn phí nếu mua/đổi `>= 2` bình lớn (`BR-CGS-04`) |
| `delivery-express` | **Express Delivery (30 minutes)** | Giao gấp trong 30 phút | `$5.00` | Ưu tiên Sam bốc lên xe ngay lập tức |

- **Modifiers bắt buộc**: `fulfillment` (`pickup` / `delivery-standard` / `delivery-express`), `tankMode` (`exchange` / `new`), `deliveryAddress` (`Maple House`, `Sunny Diner`, `Maple Hearth Bakery`, hoặc địa chỉ tùy chọn), `checkSealAndWeight` (`true/false`).

---

## 6. Học Tiếng Anh Thụ động Chuyên sâu

### 6.1 Năm Đoạn Nghe lỏm nền (Spatial Ambient Listening)
1. **Quầy tiếp nhận (`A1–A2`)**: *"Hi, I need a 12kg gas cylinder exchange delivered to Maple House."* → *"Sure thing! Standard delivery or express?"* (`exchange`, `delivered to`)
2. **Khu kho & Cân (`A2`)**: *"Could you check the weight and safety seal before loading it?"* → *"Of course—the seal is intact and it's right on weight."* (`safety seal`, `intact`)
3. **Khu xe máy giao hàng (`A2–B1`)**: *"Hey Sam, strap that cylinder tightly onto the back rack!"* → *"Got it—all secured! I'll be back in twenty minutes."* (`strap ... tightly`, `back rack`, `all secured`)
4. **Kệ phụ kiện (`B1`)**: *"My gas hose looks a bit worn out. Should I replace it?"* → *"Definitely. We recommend replacing the hose and checking the regulator regularly."* (`worn out`, `replace`)
5. **Cuộc gọi an toàn (`B2`)**: *"Excuse me, I smelled gas near my stove!"* → *"Turn off the valve right away, open the windows, and don't touch any light switches. Our technician is on the way."* (`turn off the valve`, `light switches`, `on the way`).

### 6.2 Phụ đề hành động khi Sam Tran rinh bình lên xe máy (`FR-CGS-06`)
Trong 5–8 giây diễn ra hoạt ảnh rinh bình lớn lên xe, hiển thị 1 dòng phụ đề học nhẹ theo từng pha:
- `PICK_UP_CYLINDER` → *"Sam is lifting the 12kg sealed gas cylinder from storage."*
- `CARRY_TO_MOTORBIKE` → *"He's carrying the heavy cylinder out to the delivery motorbike."*
- `LOAD_AND_SECURE` → *"Loading it onto the rear rack and strapping it down tightly."*

---

## 7. Chương trình Học Chủ động (`A1 → B2`)

### 7.1 Chín Kịch bản Giao tiếp (`Scenarios`)
1. `cgs-exchange-12kg` (**`A1`**): Đổi 1 bình gas 12kg tại quầy và đặt giao về `Maple House` (kích hoạt Sam rinh bình lên xe máy).
2. `cgs-ask-price-mini` (**`A1`**): Hỏi giá bình gas mini (`portable gas canister`), mua 1 bình cầm tay bước ra phố (`useInventoryStore`).
3. `cgs-home-delivery-details` (**`A2`**): Đặt giao bình gas tận nhà — nói rõ địa chỉ, số tầng/nhà và khung giờ giao phù hợp.
4. `cgs-new-cylinder-deposit` (**`A2`**): Mua bình gas mới lần đầu — hỏi rõ tiền cọc vỏ bình (`cylinder deposit`) và điều kiện hoàn cọc khi trả vỏ.
5. `cgs-accessories-check` (**`B1`**): Yêu cầu kiểm tra tem niêm phong (`safety seal`), cân kiểm tra trọng lượng và mua thêm van điều áp + dây gas (`regulator & hose`).
6. `cgs-express-rush` (**`B1`**): Đang nấu ăn dở bị hết gas (`ran out of gas mid-cooking`) → đặt giao gấp 30 phút (`express delivery`) và xem Sam bốc lên xe ngay lập tức.
7. `cgs-commercial-order` (**`B1`**): Đặt đổi 2 bình gas 45kg cho quán ăn (`Sunny Diner`) để được miễn phí giao thường (`BR-CGS-04`).
8. `cgs-gas-leak-safety` (**`B2`**): Báo nghi ngờ rò rỉ mùi gas tại bếp → hiểu & nhắc lại đúng 3 bước an toàn (`BR-CGS-05`) và đặt lịch kỹ thuật kiểm tra.
9. `cgs-rider-handoff` (**`B2` · Stretch/Phase 2**): **Nhập vai Nhân viên giao gas** — xác nhận đơn từ bảng `Delivery Board`, kiểm tra tem với khách tại cửa giao hàng, thu lại vỏ bình rỗng (`empty tank`), thu tiền và trao hóa đơn.

### 7.2 Ba Mini-Quests
- **First Delivery**: Hoàn thành 1 đơn đặt giao bình 12kg, theo dõi Sam rinh lên xe máy và bước ra ngoài cửa kiểm tra thấy xe máy đang chở bình (`+50 XP`).
- **Safety Inspector**: Bấm `[E]` học đủ 6 đồ vật an toàn (`safety-seal`, `weight-scale`, `gas-regulator`, `gas-hose`, `gas-leak-detector`, `fire-extinguisher`) và hoàn thành kịch bản `cgs-gas-leak-safety` (`+60 XP`).
- **Smart Saver**: Đặt đổi 2 bình gas để kích hoạt miễn phí giao thường và nhận đủ hóa đơn (`+45 XP`).

---

## 8. Micro-Grammar, Bẫy Phát âm & Cụm từ Thực tế
- **Grammar**: *Asking for delivery & services* (`"Could you have it delivered to..."`, `"I'd like to exchange an empty tank for a full one"`) · *Safety imperatives* (`"Turn off the valve"`, `"Don't switch on any lights"`).
- **Bẫy phát âm (6 từ)**: **Cylinder** `/ˈsɪlɪndər/` (không đọc *xai-lin-đơ*) · **Regulator** `/ˈreɡjʊleɪtər/` · **Flammable** `/ˈflæməbl/` (dễ cháy!) · **Valve** `/vælv/` (có âm `/v/` cuối) · **Receipt** `/rɪˈsiːt/` (`p` câm) · **Leak** `/liːk/` (âm `/iː/` dài, phân biệt với *lick*).
- **Cụm từ thực tế**: *run out of gas* (hết gas), *exchange an empty tank* (đổi vỏ bình rỗng), *refundable deposit* (tiền cọc hoàn lại), *safety seal is intact* (tem niêm phong còn nguyên), *strap it down tightly* (buộc dây thật chặt), *heading out now* (đang xuất phát giao ngay).

---

## 9. Yêu cầu Chức năng (`FR-CGS`), Hợp đồng Dữ liệu & Nghiệm thu (`AC-CGS`)

### 9.1 Danh sách `FR-CGS`
- `FR-CGS-01`: Hiển thị đủ biển báo tiếng Anh bắt buộc, rõ nét, không cắt chữ.
- `FR-CGS-02`: Bấm `[E]` soi 18 đồ vật học từ vựng (IPA, nghĩa VI, audio, ví dụ).
- `FR-CGS-03`: Chọn bình gas (`mini` / `12kg` / `45kg`), chế độ (`exchange` / `new`), phụ kiện và giao nhận (`pickup` / `standard` / `express`), tính tổng tiền tự động theo `BR-CGS-01` & `BR-CGS-04`.
- `FR-CGS-04`: Tạo hóa đơn giao hàng (`deliveryReceipt`) ghi rõ loại bình, địa chỉ, tiền cọc (nếu có), thời gian giao dự kiến.
- `FR-CGS-05`: Khi chốt đơn giao bình lớn (`12kg` / `45kg`), kích hoạt **Sam Tran** chạy đủ 6 bước State Machine rinh bình từ kho đặt lên giá sau xe máy và cố định dây chằng.
- `FR-CGS-06`: Hiển thị phụ đề học tiếng Anh đồng bộ theo từng pha rinh bình lên xe máy.
- `FR-CGS-07`: **Đồng bộ xuyên cảnh (`FR-SYS-11`, `FR-SYS-12`)**:
  - Bình gas mini / phụ kiện tự mang về được lưu vào `useInventoryStore` và **vẫn hiển thị trên tay người chơi khi bước ra ngoài phố**.
  - Đơn giao bình lớn trên xe máy được lưu vào `useDeliveryStore`; **khi người chơi bước ra ngoài cửa hàng (`[E] Exit Building`), chiếc xe máy ở vỉa hè ngoài cửa vẫn hiển thị đúng bình gas lớn đã được buộc trên yên sau** (trạng thái `LOADED_ON_BIKE` / `ON_THE_WAY`).
- `FR-CGS-08`: Phát 5 đoạn nghe lỏm nền (spatial audio, cache tĩnh, không gọi LLM liên tục).
- `FR-CGS-09`: Lưu tiến độ 9 kịch bản, 4 bậc từ vựng và hiển thị Exit Learning Summary khi rời quán.

### 9.2 Lưu ý tương thích ngược (`city/index.json` & `Registry.java`)
- Giữ nguyên `buildingId = "gas-station"` để không phá tọa độ thành phố Blender hiện có (`Main Street`, `x = 62.16, z = 5.85`); cập nhật metadata hiển thị từ `Gas Station / fuel receipt` sang `Maple Gas & Cylinder Delivery / 12kg gas cylinder` đồng bộ giữa `city/index.json` và `Registry.java` khi team triển khai.

### 9.3 Tiêu chí Nghiệm thu (`AC-CGS`)
- **`AC-CGS-01` (Exchange vs New Deposit)**: Given người chơi chọn `12kg Gas Cylinder` với `tankMode = new` → When xác nhận đơn → Then hệ thống hiển thị rõ `$18.00` tiền gas + `$27.00` tiền cọc vỏ = `$45.00` (theo `BR-CGS-01`); nếu chọn `exchange` thì chỉ tính `$18.00` và yêu cầu xác nhận trả vỏ cũ.
- **`AC-CGS-02` (Thiếu địa chỉ giao hàng)**: Given người chơi chọn `Delivery` nhưng chưa cung cấp địa chỉ → When yêu cầu chốt đơn → Then Alex Miller lịch sự hỏi lại địa chỉ giao hàng và chưa tạo đơn (`BR-CGS-03`).
- **`AC-CGS-03` (Hoạt ảnh rinh bình gas lớn lên xe máy)**: Given người chơi hoàn tất thanh toán đơn giao 1 bình `12kg` hoặc `45kg` → When đơn được xác nhận → Then **Sam Tran** rời vị trí `IDLE`, đi tới kho lấy đúng bình gas, rinh ra hiên, đặt lên giá sau yên xe máy kèm dây chằng cố định và phát thoại/phụ đề xác nhận (`FR-CGS-05`, `FR-CGS-06`).
- **`AC-CGS-04` (Không mất bình gas khi bước ra ngoài cửa hàng)**: Given Sam Tran đã đặt bình gas lớn lên xe máy (`LOADED_ON_BIKE`) → When người chơi bấm `[E] Exit Building` bước ra ngoài vỉa hè trước cửa tiệm → Then người chơi **vẫn nhìn thấy chiếc xe máy đậu ngoài cửa chở đúng bình gas lớn buộc trên yên sau** (hoặc đang xuất phát đi giao), không bị biến mất (`FR-CGS-07`, `FR-SYS-12`).
- **`AC-CGS-05` (Cầm bình mini ra phố không mất)**: Given người chơi mua `Portable Gas Canister` tự mang về → When bước ra khỏi cửa hàng ra thành phố → Then bình gas mini **vẫn hiển thị trên tay người chơi** cho đến khi cất/sử dụng (`FR-CGS-07`, `FR-SYS-11`).
- **`AC-CGS-06` (An toàn rò rỉ gas)**: Given người chơi chạy kịch bản `cgs-gas-leak-safety` → When báo có mùi gas → Then Alex Miller phản hồi đủ 3 bước an toàn (khóa van, mở cửa, không bật điện/lửa) và điều kỹ thuật viên (`BR-CGS-05`).

---

## 10. Checklist Definition of Done & Changelog
- [x] Đủ 5 khu chức năng, 10 biển tiếng Anh, 18 Object Vocab, collider kín (không xuyên tường/xe máy/kệ bình).
- [x] Hoạt ảnh Sam Tran rinh bình gas lớn đặt lên xe máy mượt, bình khớp tay & khớp giá sau xe (không bay lơ lửng).
- [x] Pass `AC-CGS-04` & `AC-CGS-05` (ra ngoài cửa vẫn thấy bình gas trên xe máy / trên tay).
- [x] Pass đủ Frontend quality gates (`src/fe`: format, lint, 79/79 unit tests, build, live browser verification).
- [ ] Pending (Backend / Data Sync): Đồng bộ metadata `city/index.json` + `Registry.java` (`§9.2`) và lưu tiến độ học + đơn hàng về PostgreSQL (`src/be`).

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #12 (`gas-station` → **Maple Gas & Cylinder Delivery**) gồm 2 NPC phối hợp (Alex Miller + Sam Tran rinh bình lớn lên xe máy) và quy chuẩn giữ bình/xe máy xuyên cảnh Trong quán ↔ Ngoài phố. |
| `v1.0-fe` | `2026-12-23` | **Triển khai FE hoàn chỉnh (`Done`: `FR-CGS-01..09`, `BR-CGS-01..06`, `AC-CGS-01..06`, `FR-SYS-11..12`, `AC-SYS-02/06/07`)**: dựng 3D PBR nội/ngoại thất (`engine/gas/*`), 2 NPC Alex Miller & Sam Tran (6 bước rinh bình + cân `26.5 kg` + buộc lên xe máy), global persistence (`carriedState.ts`, `CarriedItemLayer.tsx`, `OutdoorGasDelivery.tsx`), UI 3 tab + 9 kịch bản `A1–B2` + Exit Summary (`features/gas/*`). **Pending**: đồng bộ `city/index.json`/`Registry.java` và lưu tiến độ DB ở Backend (`src/be`). |
| `v1.1` | `2026-12-23` | Đổi tên thương hiệu hiển thị sang **Station Gas Bá Dơ** theo yêu cầu PO/BA; nâng cấp nội thất showroom 3D flagship (sàn gạch công nghiệp phân vùng epoxy, trần dầm thép + ống thông gió + đèn thả LED, quầy lam gỗ hắt LED, kệ phụ kiện + bàn bếp gas mẫu đôi, kho pallet + lưới thép an toàn, ghế chờ khách + cây xanh, xe máy nan hoa + nhân viên đội mũ bảo hiểm lái ra ngã tư). |
| `v1.2` | `2026-12-24` | Đổi tên nhân viên giao gas từ Sam Tran sang **Bá Dơ**; gắn mũ bảo hiểm trực tiếp vào xương đầu (`Head` bone) để hết lệch/xuyên tóc; thiết kế lại hoàn toàn UI `GasPanel` dạng POS 2 cột + thanh thanh toán ghim đáy + tách riêng tab Luyện nói 9 kịch bản; bổ sung tách đám đông `people.ts` chống NPC ngoài phố đứng đè nhau. |


### Approved scope decision: guided scenarios retired

Owner approved removal of the guided gas scenario UI and GAS_SCENARIOS catalog. The scenario catalog, BR-CGS-05 and AC-CGS-06 above are historical and retired, not pending implementation. The Safety Inspector scenario-completion requirement is retired. Ordering, delivery, vocabulary and exit summaries remain in scope. Scenario export test removed. Verification: targeted tests 14/14; full frontend tests 91/91; lint, format and build passed.

### NPC seed slice (2026-12-27)

- **Done:** the existing gas-station scene receives stable static NPC records, scene spawn points and database-backed rendering.
- **FR/AC:** no gas-shop FR/AC status changed or newly marked Done by this data/render slice; the approved retired-scenario scope remains unchanged.
- **Pending:** live two-account browser verification. The local PostgreSQL integration check and frontend suite are tracked in [NPC World Seed](../npc-world-seed.md).
