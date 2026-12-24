# Software Requirements Specification (SRS Tổng) — LingoLife 3D City Shops Platform

- **Dự án**: LingoLife 3D — Interactive English Immersion City
- **Loại tài liệu**: Master Platform SRS (Tài liệu đặc tả nền tảng dùng chung cho toàn bộ 35 gian hàng)
- **Phiên bản**: `v1.2`
- **Ngày cập nhật**: `2026-12-23`
- **Tài liệu liên quan**:
  - Gian hàng mẫu #0 (Vertical Slice đã triển khai `v2.8`): `docs/COFFEE_SHOP_SRS.md`
  - Danh mục 12 gian hàng MVP (Wave 1): `docs/shops/README.md`
  - Kiến trúc tổng thể hệ thống: `docs/ARCHITECTURE.md`

---

## 1. Mục đích, Triết lý Sản phẩm & Ranh giới Tài liệu

### 1.1 Mục đích sản phẩm
**LingoLife 3D** không phải ứng dụng làm bài tập trắc nghiệm tiếng Anh có gắn hình nền 3D, mà là **một thành phố mô phỏng sống động**, nơi người học tiếp thu tiếng Anh tự nhiên thông qua:
1. **Quan sát môi trường (Environmental Reading)**: Đọc biển báo, thực đơn, bảng giá, nhãn dị ứng, hóa đơn hoàn toàn bằng tiếng Anh tự nhiên trong đời sống thực tế.
2. **Khám phá vật thể (Object Vocabulary)**: Nhìn gần và tương tác với đồ vật thực tế trong từng gian hàng để học phát âm chuẩn (IPA + audio), nghĩa, ví dụ và cụm từ đi kèm.
3. **Nghe lỏm tự nhiên (Spatial Ambient Listening)**: Nghe các đoạn hội thoại đời thực giữa khách và nhân viên xung quanh với âm lượng thay đổi theo khoảng cách 3D.
4. **Giao tiếp gắn liền hành động 3D (Action-Coupled Conversation)**: Mọi lời nói/đặt hàng với NPC đều tạo thay đổi trạng thái thật trong thế giới 3D (tạo đơn, chuẩn bị đồ, giao vật phẩm cầm tay, ngồi ăn/uống, nhận hóa đơn, trừ tiền ví, tích XP).

### 1.2 Kiến trúc tài liệu SRS 2 tầng (Không trùng lặp)
- **Tầng 1 — SRS Tổng (file này)**: Quy định toàn bộ luật hệ thống, cơ chế học tập (`CEFR`, `XP`, `Vocabulary Mastery`, `Exit Summary`), kiến trúc tái sử dụng (FE/BE), hợp đồng dữ liệu và quy chuẩn bàn giao 3D áp dụng chung cho **mọi gian hàng**.
- **Tầng 2 — SRS riêng từng gian hàng (`docs/shops/XX-<id>-srs.md`)**: Kế thừa toàn bộ SRS Tổng và đi sâu 100% vào nghiệp vụ đặc thù, hồ sơ tính cách NPC, danh mục sản phẩm thật, từ vựng đồ vật, nghe lỏm, kịch bản giao tiếp, ngữ pháp & bẫy phát âm của riêng gian hàng đó.

### 1.3 Ma trận phân công & Ranh giới bàn giao (Handoff Matrix)
> **Nguyên tắc vàng với Team 3D Art**: Tài liệu BA **không áp đặt phong cách đồ họa, bảng màu, vật liệu hay số polygon chi tiết từng món**. Team 3D toàn quyền sáng tạo thẩm mỹ, miễn đảm bảo đủ **Khu vực chức năng (Zones)**, **Điểm neo tương tác (Anchors)**, **Collider kín** và **Biển chữ tiếng Anh** theo SRS từng gian hàng.

| Bộ phận | Trách nhiệm chính | Đầu vào từ SRS |
| :--- | :--- | :--- |
| **BA / Curriculum** | Định nghĩa nghiệp vụ, danh mục sản phẩm, tính cách NPC, kịch bản học `A1–B2`, từ vựng, `FR/BR/AC` | Chủ biên SRS Tổng & SRS từng gian hàng |
| **3D Artist / Level** | Tự do thiết kế hình ảnh, ánh sáng, bố cục thẩm mỹ, model `.glb`, tối ưu dung lượng | Mục **Khu vực & Đồ vật bắt buộc + Biển báo** trong SRS gian hàng + Mục 6 của SRS Tổng |
| **Frontend (React + R3F)** | Hệ thống điều khiển, portal ra/vào, tương tác `[E]/[F]/[G]`, NPC state machine, HUD học tập, STT/TTS | Mục 2–5 của SRS Tổng + Data Config từng gian hàng |
| **Backend (Spring Boot)** | Kiến trúc 3 tầng `Controller → Service → Repository`, Shared NPC Conversation Engine, ví/đơn hàng, TTS cache, lưu tiến độ PostgreSQL | Mục 4–5 của SRS Tổng + Catalog & Business Rules từng gian hàng |
| **QA / Tester** | Kiểm thử chức năng, kiểm thử không xuyên tường/vật lý, kiểm thử luật nghiệp vụ & học tập | Toàn bộ `AC (Given/When/Then)` & Checklist `DoD` |

---

## 2. Quy ước Định danh & Chế độ Trải nghiệm dùng chung

### 2.1 Mã truy vết chuẩn BA (Traceability IDs)
Mọi yêu cầu trong SRS Tổng và SRS gian hàng được đánh mã thống nhất để Dev/QA truy vết:
- `FR-SYS-XX` / `FR-<SHOP>-XX`: **Functional Requirement** (Yêu cầu chức năng).
- `BR-SYS-XX` / `BR-<SHOP>-XX`: **Business Rule** (Luật nghiệp vụ bắt buộc — ví dụ: không bịa giá, không chấm thuộc ảo).
- `NFR-SYS-XX`: **Non-Functional Requirement** (Hiệu năng, bảo mật, đồ họa, kiến trúc).
- `AC-SYS-XX` / `AC-<SHOP>-XX`: **Acceptance Criteria** viết theo chuẩn **`Given / When / Then`**.

### 2.2 Hai chế độ học tập (Learning Modes)
- **`FR-SYS-01` — Free Exploration Mode (Khám phá tự do)**:
  - Người chơi tự do đi lại, nhìn biển báo, bấm `[E]` xem từ vựng đồ vật, nghe lỏm hội thoại xung quanh, ngồi ghế, hoặc bắt chuyện với bất kỳ NPC nào mà không bị ép theo thứ tự nhiệm vụ.
- **`FR-SYS-02` — Guided Learning Mode (Học có dẫn dắt)**:
  - Hiển thị 1 thẻ mục tiêu nhỏ gọn ở góc màn hình (Current Objective), gợi ý tình huống phù hợp trình độ CEFR, mở khóa **Idea Cards** (gợi ý ý tưởng cho người hay bí ý) + **Speak Card**, và chấm hoàn thành kịch bản.
- **`FR-SYS-03` — HUD Tối giản & Nhập vai**:
  - Không biến màn hình thành app trắc nghiệm nhiều popup. Tại 1 thời điểm chỉ hiển thị tối đa **1 prompt tương tác** (`[E] ...`), **1 phụ đề nghe lỏm tùy chọn**, và thanh điều khiển nhẹ ở góc trên.

### 2.3 Vòng trải nghiệm học cốt lõi
**Vòng học chính** là `khám phá thành phố → chọn địa điểm đang mở → quan sát/nghe/tương tác → giao tiếp hoặc thực hành tình huống → xem phản hồi → lưu tiến độ → tiếp tục khám phá`. Người học có thể bắt đầu từ khám phá tự do hoặc chọn một kịch bản trong Guided Learning; nhiệm vụ hằng ngày, nếu có, chỉ là cách gợi ý địa điểm và mục tiêu, không phải điều kiện để vào quán hoặc học.

| Bước | Yêu cầu hệ thống | Kết quả người học nhận được |
| :--- | :--- | :--- |
| 1. Khám phá | **`FR-SYS-05`**: Cho di chuyển trên phố, nhận biết địa điểm và xem nơi nào có thể vào học. | Tìm được một địa điểm đang mở mà không cần nhận nhiệm vụ. |
| 2. Vào địa điểm | **`FR-SYS-06`**: Chỉ cho vào nơi có trải nghiệm khả dụng; đưa người học tới điểm `spawn` và cho trở lại đúng vị trí ngoài phố khi ra. | Chuyển cảnh rõ ràng, không mất phương hướng. |
| 3. Học thụ động | **`FR-SYS-07`**: Cho đọc biển báo, xem từ vựng đồ vật và nghe hội thoại nền theo nội dung của địa điểm. | Có thể học qua quan sát ngay cả khi chưa nói chuyện với NPC. |
| 4. Học chủ động | **`FR-SYS-08`**: Cho chọn kịch bản hoặc giao tiếp tự do theo khả năng của địa điểm; nhận câu bằng mic hoặc gõ chữ; áp dụng quy tắc CEFR, hội thoại và phản hồi tại Mục 3. | Thực hành một tình huống giao tiếp có mục tiêu rõ ràng. |
| 5. Kết thúc phiên | **`FR-SYS-09`**: Khi rời nơi đã phát sinh hoạt động học, hiển thị Exit Learning Summary theo `FR-SYS-04`. | Thấy điều đã học, góp ý và kết quả thực tế của phiên. |
| 6. Tiếp tục | **`FR-SYS-10`**: Lưu tiến độ có định danh người học để xem lại và tiếp tục ở phiên sau; chỉ ghi nhận thành tích khi điều kiện học tương ứng đã đạt. | Bài, từ vựng và kết quả đã lưu không mất khi quay lại. |

**`BR-SYS-07` — Trạng thái địa điểm:** Khung 3D của 35 địa điểm không đồng nghĩa cả 35 đã mở. Mỗi địa điểm có trạng thái `CLOSED` (thấy công trình nhưng không vào), `TESTING` (chỉ phục vụ kiểm thử) hoặc `OPEN` (người học có thể vào). Chỉ chuyển sang `OPEN` khi có lối vào/ra, nội dung tương tác, ít nhất một hoạt động học hoàn thành được, phản hồi và lưu tiến độ đã qua nghiệm thu. Địa điểm `CLOSED` phải có dấu hiệu đóng cửa dễ hiểu tại cửa và trên bản đồ; không hiển thị lời mời vào hoặc gợi ý học tại đó.

**`BR-SYS-08` — Ghi nhận kết quả:** Đi tới địa điểm hoặc bước qua cửa chỉ xác nhận việc khám phá/di chuyển. Hoàn thành kịch bản và nhận XP học tập phải dựa trên điều kiện học được định nghĩa trong SRS của địa điểm; cùng một kết quả không được cộng thưởng lặp khi tải lại trang hoặc gửi lại thao tác.

**`BR-SYS-09` — Quyền chọn cách học:** Khám phá tự do và học có hướng dẫn cùng sử dụng nội dung học của địa điểm. Người học có thể bỏ gợi ý/nhiệm vụ để khám phá; từ chối quyền mic không được chặn hoạt động có thể thực hiện bằng gõ chữ. Không tạo điểm phát âm khi không có dữ liệu đánh giá đáng tin cậy (`BR-SYS-05`).

| Mã | Tiêu chí nghiệm thu cấp hệ thống |
| :--- | :--- |
| **`AC-SYS-01`** | Given người học đang ở thành phố và một địa điểm có trạng thái `CLOSED`, When tới cửa hoặc chọn trên bản đồ, Then thấy trạng thái đóng và không được dẫn vào hoặc giao hoạt động học ở đó. |
| **`AC-SYS-02`** | Given một địa điểm `OPEN`, When người học vào, học một hoạt động rồi rời đi, Then được trả về phố và thấy tổng kết chỉ gồm dữ liệu phát sinh trong phiên đó. |
| **`AC-SYS-03`** | Given người học không cấp quyền mic, When bắt đầu hoạt động có đầu vào hội thoại, Then có thể gõ chữ và hoàn thành mục tiêu học tương đương, không xuất hiện điểm phát âm giả. |
| **`AC-SYS-04`** | Given người học chỉ đến cửa hoặc vào rồi ra mà chưa đạt mục tiêu kịch bản, When xem tiến độ, Then không thấy kịch bản được đánh dấu hoàn thành hoặc nhận XP của kịch bản. |
| **`AC-SYS-05`** | Given một kết quả học đã lưu, When tải lại ứng dụng và mở lại tiến độ của cùng tài khoản, Then kết quả vẫn hiện và phần thưởng không được cộng lần nữa. |
| **`AC-SYS-06`** | Given người học mua 1 vật phẩm mang đi (ly nước, túi bánh, bình gas mini, bó hoa) đang cầm trên tay trong gian hàng, When bấm `[E] Exit Building` bước ra thành phố, Then vật phẩm **vẫn hiển thị trên tay người học** ngoài phố và không bị reset biến mất. |
| **`AC-SYS-07`** | Given một đơn giao hàng có phương tiện/vật phẩm ngoài cửa (ví dụ xe máy đã chất bình gas lớn tại `Maple Gas & Cylinder Delivery`), When người học bước ra ngoài cửa hàng, Then thấy đúng phương tiện/vật phẩm mang trạng thái đơn đó ngoài phố thay vì biến mất khi chuyển scene. |

### 2.4 Giữ Vật phẩm & Đơn Giao hàng xuyên cảnh (Cross-Scene Persistence)
Khắc phục nhược điểm cục bộ của scene nội thất (ra khỏi cửa bị reset mất đồ), toàn bộ gian hàng kế thừa 2 cơ chế trạng thái dùng chung không bị xóa khi chuyển giữa **Interior ↔ City**:
- **`FR-SYS-11` — Global Carried Item (`useInventoryStore`)**: Vật phẩm mang đi cầm tay (`cup`, `pastry-bag`, `mini-gas-canister`, `book`, `bouquet`, `popcorn-bucket`...) phải được lưu trong global store và render ở lớp người chơi dùng chung (`main.tsx`), giữ nguyên khi bước ra thành phố cho đến khi dùng hết (`[F]`/`[G]`), bỏ thùng rác hoặc chủ động cất.
- **`FR-SYS-12` — Global Outdoor Delivery Sync (`useDeliveryStore`)**: Các đơn giao hàng có hoạt ảnh chất hàng lên phương tiện (như xe máy chở bình gas lớn) phải ghi trạng thái (`LOADING` / `LOADED_ON_BIKE` / `ON_THE_WAY` / `DELIVERED`) vào store toàn cục để **City Scene ngoài cửa hàng** hiển thị đồng bộ đúng phương tiện & hàng hóa khi người chơi bước ra phố.
- **`BR-SYS-10` — Không tự ý wipe đồ khi đổi cổng**: Hàm xử lý thoát phòng (`Exit Building`) chỉ dọn tài nguyên GPU của phòng (`dispose`) và âm thanh nội bộ, **không được xóa `useInventoryStore` hoặc `useDeliveryStore` đang hoạt động**.

---

## 3. Hệ thống Học Tiếng Anh dùng chung (Shared Pedagogy Engine)

### 3.1 Khung thích ứng trình độ CEFR (`A1` → `C1`)
Mỗi gian hàng dùng chung 1 **NPC Conversation Engine** có khả năng tự điều chỉnh ngôn ngữ của cùng 1 NPC theo trình độ người học (`BR-SYS-01`):

| Cấp độ | Độ dài câu NPC | Tốc độ giọng nói (TTS) | Mức ngôn ngữ & Ngữ điệu | Hỗ trợ giao diện mặc định |
| :--- | :--- | :---: | :--- | :--- |
| **A1** (Ưu tiên MVP) | 5–9 từ / lượt | `0.85x` | Từ vựng cơ bản, câu trực tiếp, đưa sẵn lựa chọn (`A or B?`) | **Guided**: Idea Cards + Speak Card + khung câu + dịch VI tùy bật |
| **A2** (Ưu tiên MVP) | 8–14 từ / lượt | `0.94x` | Hội thoại giao dịch hằng ngày, hỏi thêm 1–2 tùy chỉnh | **Guided / Assisted**: Khung câu + từ khóa + gợi ý 2 tầng |
| **B1** (Mở rộng MVP) | 12–20 từ / lượt | `1.0x` | Phrasal verbs thông dụng, tình huống phát sinh (hết hàng, đổi món, nhầm đơn) | **Assisted**: Ẩn câu mẫu trừ khi bấm Hint |
| **B2** (Mở rộng) | Tự nhiên | `1.02x` | Thành ngữ giao tiếp đời thường, small talk, câu hỏi mở | **Real Life**: Làm mờ lời NPC (ưu tiên luyện nghe trước), không gợi ý |
| **C1** (Phase sau) | Tự nhiên nâng cao | `1.05x` | Tiếng Anh công việc, xử lý khiếu nại, đàm phán/phỏng vấn | **Real Life**: Tự do hoàn toàn, chấm độ tự nhiên cuối phiên |

### 3.2 Luật Hội thoại & Phản hồi Sư phạm (`BR-SYS-02` → `BR-SYS-05`)
- **`BR-SYS-02` (Grounded Truth — Không ảo giác dữ liệu)**: Mọi NPC (dù chạy rule-based hay LLM) chỉ được dùng đúng **Catalog, Giá, Tồn kho, Nguyên liệu, Dị ứng, Giờ mở cửa** của gian hàng đó. Cấm tự tạo món hoặc tự bịa giá không tồn tại trong hệ thống.
- **`BR-SYS-03` (Flow-First — Không ngắt lời sửa ngữ pháp)**: Trong lúc trò chuyện, NPC luôn phản hồi tự nhiên để giữ mạch giao tiếp (nếu hiểu sai/thiếu ý thì hỏi lại khéo theo đúng vai trò, ví dụ *"Sorry, did you want that warmed up?"*). Chỉ hiển thị nhận xét ngữ pháp và gợi ý **Naturalness Upgrade** (cách người bản xứ nói tự nhiên hơn) khi kết thúc lượt/kịch bản.
- **`BR-SYS-04` (Không bị "bí ý" — Anti-Blank-Mind)**: Mọi gian hàng đều có cấu trúc 3 tab học chuẩn:
  1. **`① Hiểu quán`**: Quy trình 3–4 bước ngoài đời thật + khung câu cốt lõi + lỗi người Việt hay mắc.
  2. **`② Giao tiếp`**: Chọn kịch bản hoặc tương tác tự do (hỗ trợ cả **Voice STT** và **gõ chữ fallback**).
  3. **`③ Sổ từ`**: Lưu cụm từ/từ vựng người chơi bấm lưu trong quán, đồng bộ tiến độ học.
- **`BR-SYS-05` (Đánh giá phát âm trung thực)**: Chỉ hiển thị điểm phát âm khi có bộ chấm phát âm (phoneme/STT confidence) đủ tin cậy; **tuyệt đối không sinh điểm số giả**.

### 3.3 Lộ trình 4 bậc Thành thạo Từ vựng (`BR-SYS-06`)
Hệ thống **không bao giờ đánh dấu một từ là `Mastered` chỉ vì người chơi đã nhìn thấy đồ vật**:

| Bậc | Trạng thái | Điều kiện đạt được |
| :---: | :--- | :--- |
| 1 | **`Encountered`** (Đã gặp) | Người chơi bấm `[E]` mở thẻ Object Vocabulary hoặc nghe/đọc từ trong hội thoại. |
| 2 | **`Recognized`** (Nhận biết) | Người chơi nghe phát âm audio, xem ví dụ và lưu/xác nhận hiểu nghĩa hoặc gặp lại trong ngữ cảnh khác. |
| 3 | **`Practiced`** (Đã dùng) | Người chơi thực sự **nói hoặc gõ đúng từ/cụm đó** trong ít nhất 1 lượt hội thoại thành công với NPC. |
| 4 | **`Mastered`** (Thành thạo) | Dùng đúng từ/cụm trong **≥ 2 phiên/tình huống khác nhau** (hoặc vượt qua lượt ôn tập Spaced Repetition ở mức `Assisted` / `Real Life` không cần gợi ý). |

### 3.4 Bảng Tổng kết khi rời gian hàng (`FR-SYS-04` — Exit Learning Summary)
Mỗi khi người chơi bước ra khỏi cửa gian hàng (nếu có ít nhất 1 hoạt động học trong phiên), hệ thống hiển thị **Thẻ Tổng kết gọn (Exit Recap Card)** có thể đóng nhanh bằng `Esc` hoặc click:
- Từ vựng đã tiếp xúc & số từ mới (`Encountered` / lên bậc `Practiced`).
- Các câu tiếng Anh người chơi đã sử dụng trong phiên.
- Tối đa 2–3 điểm góp ý tự nhiên hơn (**Naturalness Upgrades** / lỗi ngữ pháp lặp lại).
- XP nhận được, số tiền đã chi từ ví, và `%` hoàn thành gian hàng hiện tại.
- Nút lưu vào hàng đợi ôn tập (Review History).

---

## 4. Kiến trúc Hệ thống Tái sử dụng (FE & BE)

### 4.1 Sơ đồ kiến trúc tổng quan

```mermaid
flowchart LR
  subgraph FE["Frontend (React + Three.js / R3F)"]
    Loc["Location Registry & Portals"]
    Scene["Interior Scene Template\n(3D Art Plug-in)"]
    Act["Interaction & Physics\n(WASD / Look / Sit / Hold)"]
    Npc["Shared NPC Behavior\n(State Machine + Hand Anchors)"]
    Learn["Passive & Active UI\n(Vocab / Ambient / Practice / Recap)"]
  end

  subgraph BE["Backend (Spring Boot 3-Layer)"]
    Ctrl["Shop / Conversation / Progress\nControllers"]
    Svc["Shared NPC Conversation Engine\n+ Order/Wallet + Progress Service"]
    Repo["Repositories + JPA code-first DB\n(PostgreSQL 17)"]
    TTS["TTS + Audio Cache\n& LLM Provider"]
  end

  Loc --> Scene
  Act --> Npc
  Act --> Learn
  Learn -->|"HTTPS + JWT\n(No API keys in FE)"| Ctrl
  Ctrl --> Svc
  Svc --> Repo
  Svc --> TTS
```

### 4.2 Ba khuôn mẫu gian hàng dùng chung (Shop Archetypes)
Để tránh lặp code khi mở rộng từ 1 → 10 → 35 gian hàng, Frontend & Backend chuẩn hóa 3 khuôn mẫu cấu hình bằng dữ liệu (`LocationConfig`):
1. **`FNB_SHOP` (Ăn uống / Đồ uống)**: Có hàng chờ, quầy gọi món/POS, khu chuẩn bị, khu `PICK UP`, chỗ ngồi ăn/uống (`[F]` sip, `[G]` eat), khay phục vụ (tùy chọn có Server), thùng rác. *(Áp dụng: Cafe, Bakery, Ice Cream, Fast Food, Pizza House, Diner).*
2. **`RETAIL_SHOP` (Bán lẻ kệ hàng)**: Có các dãy kệ trưng bày sản phẩm theo danh mục, bảng giá/khuyến mãi, hành động xem/chọn món vào tay hoặc giỏ hàng, quầy thu ngân POS, gói túi/gói quà. *(Áp dụng: Convenience Store, Bookstore, Flower Shop, Market, Clothing, Shoe, Electronics, Pet, Gift).*
3. **`SERVICE_DESK` (Quầy dịch vụ 1-đối-1)**: Có bàn lễ tân/quầy giao dịch, khu ghế chờ, bảng thông tin/bản đồ/biểu mẫu, quy trình hỏi thông tin – đăng ký – nhận thẻ/biên lai/bản đồ. *(Áp dụng: Public Library, Information Center, Post Office, Hotel, Bank, Clinics, Police).*

### 4.3 Quy tắc kiến trúc bắt buộc (`NFR-SYS-01` → `NFR-SYS-04`)
- **`NFR-SYS-01` (Module Boundaries)**: `src/fe/src/engine/*` **không bao giờ** import từ `src/fe/src/features/*` (được kiểm tra tự động bởi `tests/map.mjs`).
- **`NFR-SYS-02` (Backend 3-Layer)**: Tuân thủ chặt `Controller → Service → Repository → PostgreSQL`, dùng DTO & Mapper, constructor injection, thay đổi schema qua JPA entity (code-first, Hibernate `ddl-auto: update`).
- **`NFR-SYS-03` (Security)**: Không để lộ API key LLM/TTS hoặc bí mật ở Frontend; kiểm tra đầu vào & quyền sở hữu dữ liệu người học ở server.
- **`NFR-SYS-04` (No Hardcoding)**: Không viết dồn toàn bộ logic từng quán vào 1 component khổng lồ; dữ liệu Catalog, Vocab, Ambient, Scenarios, NPC Profile phải tách thành file dữ liệu cấu hình riêng (`data-driven`).

---

## 5. Hợp đồng Dữ liệu Chuẩn (Shared Data Contract)

Mỗi gian hàng trong `docs/shops/` đều ánh xạ trực tiếp sang cấu trúc dữ liệu chuẩn sau:

| Entity / Config | Trường dữ liệu cốt lõi | Nguồn sự thật (Source of Truth) |
| :--- | :--- | :--- |
| **`LocationConfig`** | `id`, `name`, `district`, `archetype`, `cefrRange`, `openingHours`, `defaultAtmosphere` | Shared JSON / Backend Registry |
| **`CatalogItem`** | `id`, `nameEn`, `ipa`, `nameVi`, `priceCents`, `category`, `inStock`, `allergens[]`, `descriptors[]`, `modifiers[]`, `propType` | Backend Catalog (đồng bộ FE) |
| **`NpcProfile`** | `id`, `name`, `role`, `gender`, `voiceProfile`, `personality`, `speakingStyle`, `allowedActions[]`, `knowledgeScope`, `cefrPrompts` | Backend NPC Engine Config |
| **`ObjectVocabEntry`** | `objectId`, `word`, `ipa`, `pos`, `meaningVi`, `exampleEn`, `exampleVi`, `expression`, `relatedWords[]`, `anchorPos` | Shop Vocab Data |
| **`AmbientDialogue`** | `id`, `zone`, `sourcePos`, `lines[{speaker, gender, en, vi}]`, `keyExpressions[]` | Static Cached Content (0 LLM call) |
| **`ScenarioDefinition`** | `id`, `level`, `title`, `objectiveEn`, `objectiveVi`, `requiredNpc`, `steps[]`, `ideaCards[]`, `successConditions`, `recoveryFlow`, `naturalUpgrades[]` | Shop Curriculum Data |
| **`LearningProgress`** | `playerId`, `locationId`, `vocabStages{}`, `completedScenarios[]`, `xp`, `walletCents`, `mistakes[]`, `reviewQueue[]` | PostgreSQL (JPA code-first) |
| **`CarriedItemState`** | `itemId`, `sourceShopId`, `propType`, `label`, `usesLeft`, `handSlot` | Global FE Store (`useInventoryStore`) |
| **`ActiveDeliveryState`** | `orderId`, `shopId`, `itemId`, `vehicleType`, `cargoPropType`, `status`, `targetLocationId` | Global FE Store (`useDeliveryStore`) + BE Order |

---

## 6. Quy chuẩn Bàn giao 3D & Hiệu năng (3D Contract & NFRs)

> **Lưu ý cho Team 3D**: Hình ảnh, màu sắc, kiến trúc, model trang trí hoàn toàn tự do thiết kế theo thẩm mỹ của từng quán. Tuy nhiên, mỗi interior scene **bắt buộc đáp ứng 6 tiêu chuẩn kỹ thuật** dưới đây để gameplay & học tập hoạt động đúng:

1. **Cổng & Tọa độ chuẩn (`NFR-SYS-05`)**: Có rõ điểm `spawn` (bước vào), `exit` (ra lại đúng tọa độ ngoài phố), `talk` (điểm nói chuyện NPC), và các `seat` / `pickup` / `serve` anchors nếu gian hàng có chỗ ngồi hoặc nhận đồ.
2. **Vật lý & Va chạm kín (`NFR-SYS-06`)**: Đầy đủ wall colliders và furniture colliders; người chơi không thể đi xuyên tường, xuyên quầy, xuyên bàn ghế hoặc rơi khỏi bản đồ; camera không xuyên tường.
3. **Điểm neo Đồ vật & Tay cầm (`NFR-SYS-07`)**: Mọi vật thể trong danh sách `Object Vocabulary` phải có vị trí rõ ràng trong tầm mắt; mọi vật phẩm cầm tay (`cup`, `bag`, `cone`, `tray`, `book`, `bouquet`…) gắn khớp đúng bàn tay (`ArmR`/`ArmL`) — không bay lơ lửng.
4. **Biển chữ Tiếng Anh thuần (`NFR-SYS-08`)**: Biển báo gắn trong 3D chỉ hiển thị tiếng Anh tự nhiên theo ngữ cảnh bản xứ (không in song ngữ Việt lên biển 3D), độ phân giải đủ sắc nét (`anisotropy >= 4–8`), chữ tự co vừa khung không bị cắt mép.
5. **Ngân sách Hiệu năng WebGL (`NFR-SYS-09`)**:
   - Đóng gói model tự chứa `.glb`, nén texture hợp lý (mục tiêu tổng asset mỗi interior `<= 8 MB`).
   - Lazy-load theo gian hàng + preload ngầm khi tiến gần cửa; giữ màn hình chuyển cảnh cho tới khi interior dựng xong (không chớp màn hình đen).
   - Giới hạn shadow caster chỉ cho vật thể khối lớn; giải phóng (`dispose`) toàn bộ texture, geometry, material, audio khi rời gian hàng.
6. **Âm thanh nền tối ưu (`NFR-SYS-10`)**: Ambient listening & nhạc nền dùng nội dung tĩnh + audio cache + suy giảm âm lượng theo khoảng cách 3D (spatial audio), **không gọi LLM liên tục cho hội thoại nền**.

---

## 7. Ma trận Lộ trình 35 Gian hàng toàn Thành phố

> **Cập nhật hiện trạng team (`2026-12-23`)**: Hiện đã triển khai 3 gian hàng trọng tâm là **`cafe` (Juniper Coffee)**, **`fast-food` (Maple Burger Co.)** và **`cinema` (Maple Cinema)**. Bộ SRS Wave 1 (`docs/shops/01` → `12`) đã được viết đầy đủ — bao gồm việc chuyển đổi mặt bằng `gas-station` lên Wave 1 (`#12`) thành **Maple Gas & Cylinder Delivery** (bán & giao bình gas nấu ăn bằng xe máy).

| Đợt (Wave) | Số lượng | Danh sách gian hàng | Trạng thái |
| :--- | :---: | :--- | :--- |
| **Mẫu #0 (Vertical Slice)** | **1** | `cafe` (Juniper Coffee) — [`COFFEE_SHOP_SRS.md`](./COFFEE_SHOP_SRS.md) | **Đã làm FE v2.8** · BE AI/DB (Stage 4) Pending |
| **Wave 1 — 12 Gian hàng MVP đã có SRS chi tiết** | **12** | **`fast-food`** *(Đã triển khai nền)*, **`cinema`** *(Đã triển khai nền)*, `bakery`, `ice-cream-shop`, `pizza-house`, `diner`, `convenience-store`, `bookstore`, `flower-shop`, `library`, `information-center`, **`gas-station`** *(Maple Gas & Cylinder Delivery)* | **12/12 SRS v1.0 Hoàn tất (`docs/shops/`)** |
| **Wave 2 — Mở rộng vừa** | **12** | `market`, `home`, `school`, `gift-shop`, `pet-shop`, `clothing-store`, `shoe-store`, `electronics-store`, `post-office`, `laundry`, `pharmacy`, `hotel` | Backlog (Chờ hoàn tất Wave 1) |
| **Wave 3 — Đặc thù nâng cao** | **10** | `union-bank`, `police-station`, `public-park`, `taxi-stand`, `bus-stop`, `gym`, `barber-shop`, `medical-clinic`, `dental-clinic`, `auto-repair` | Backlog |

---

## 8. Changelog

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS Tổng cho nền tảng 35 gian hàng (3 archetypes, CEFR, 4-stage vocab, 3D handoff contract). |
| `v1.1` | `2026-12-23` | Bổ sung Vòng trải nghiệm học cốt lõi (`FR-SYS-05..10`, `BR-SYS-07..09`, `AC-SYS-01..05`) và bỏ khung văn hóa vùng miền. |
| `v1.2` | `2026-12-23` | Bổ sung quy chuẩn **Cross-Scene Item & Delivery Persistence** (`FR-SYS-11`, `FR-SYS-12`, `BR-SYS-10`, `AC-SYS-06`, `AC-SYS-07`) để ra ngoài cửa không bị mất vật phẩm/xe giao hàng; đưa `gas-station` (Maple Gas & Cylinder Delivery) lên Wave 1 (`#12`). |
