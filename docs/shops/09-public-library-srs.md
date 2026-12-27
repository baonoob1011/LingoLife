# Shop SRS #09 — Maple Public Library (`library`)

- **Mã gian hàng (`buildingId`)**: `library`
- **Tên hiển thị**: Public Library *(Maple Public Library)*
- **Khu vực (District)**: `Maple Street` (Trục đường chính)
- **Khuôn mẫu hệ thống (Archetype)**: `SERVICE_DESK`
- **Trình độ mục tiêu**: `A1–A2` (lõi MVP), mở rộng `B1–B2`
- **Tài liệu nền tảng kế thừa**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Phiên bản tài liệu**: `v1.0` · **Ngày cập nhật**: `2026-12-23`

---

## 1. Mục tiêu Học tập & Phạm vi MVP

### 1.1 Mục tiêu học tập (Learning Outcomes)
1. **Sử dụng dịch vụ thư viện công cộng miễn phí**: Thành thạo đăng ký thẻ thư viện (*sign up for a library card*), mượn sách (*check out*), trả sách (*return*), gia hạn (*renew*) và đặt giữ sách (*place a hold*).
2. **Hỏi tiện ích học tập**: Hỏi mật khẩu Wi-Fi, phòng tự học yên tĩnh (*quiet study room*), máy in/scan, và hạn trả sách (*due date*).
3. **Giao tiếp lịch sự nơi công cộng**: Nói nhỏ nhẹ (*indoor voice*), xin lỗi khi trả sách trễ hạn (*overdue book*), hỏi tra cứu danh mục (*catalog*).

### 1.2 Phạm vi MVP
| In-Scope (MVP) | Out-of-Scope (Sau MVP) |
| :--- | :--- |
| Quầy thủ thư (`Circulation Desk`) + kệ sách + bàn tự học có laptop + thùng trả sách (`Book Drop`) | Tải eBook / đọc toàn văn sách nhiều chương |
| **Claire Bennett (Librarian)** + bạn đọc nền ngồi học yên tĩnh | Mượn phòng họp nhiều người theo lịch thực |
| Thẻ thư viện số + 8 đầu tài liệu mượn miễn phí + hành động mượn/trả/đọc | Phạt tiền thật phức tạp nhiều mức |
| 16 Object Vocab + 5 nghe lỏm + 8 kịch bản `A1–B2` + 2 Quests | Chấm phát âm nâng cao |

---

## 2. Bản bàn giao Khu vực & Đồ vật cho Team 3D (Hình ảnh tự do)

> **Gợi ý không khí**: Yên tĩnh, trang nhã, sáng ấm với dãy kệ sách cao, đèn bàn đọc sách màu xanh/đồng cổ điển và bàn tự học rộng; bên 3D toàn quyền thiết kế thẩm mỹ & model.

### 2.1 Khu vực chức năng bắt buộc
| Zone ID | Khu vực | Chức năng | Yêu cầu tối thiểu |
| :--- | :--- | :--- | :--- |
| `Z-ENT` | **Entrance & Book Drop** | Portal ra/vào + thùng trả sách nhanh (`book-drop`) | Biển `OPEN · QUIET PLEASE · RETURN BOOKS HERE` |
| `Z-CIRC` | **Circulation Desk (Quầy Thủ thư)** | Quầy đăng ký thẻ, mượn/gia hạn sách với Claire Bennett | Điểm `talk`, máy quét mã thẻ & kệ sách chờ giữ (`Holds`) |
| `Z-STACKS` | **Book Stacks (Khu kệ sách)** | Kệ *Novels*, *Dictionaries & Study*, *Magazines*, *Local History* | Lối đi thoáng + biển phân khu |
| `Z-STUDY` | **Quiet Study Area (Khu bàn tự học)** | Bàn học có laptop, đèn bàn, ổ cắm để người chơi ngồi học | Tối thiểu 2 ghế ngồi được (`seatPos / standPos`) |
| `Z-COMP` | **Catalog & Printer Corner** | Trạm máy tính tra cứu sách & máy in | Điểm inspect học từ vựng công nghệ thư viện |

### 2.2 Biển báo Tiếng Anh bắt buộc (`FR-LB-01`)
`OPEN` · `QUIET ZONE — PLEASE SILENCE PHONES` · `CIRCULATION DESK` · `RETURN BOOKS HERE (BOOK DROP)` · `HOLD SHELF` · `ENGLISH STUDY & DICTIONARIES` · `QUIET STUDY AREA` · `FREE WI-FI` · `PRINTER & SCANNER` · `EXIT`

### 2.3 Danh sách 16 Đồ vật bắt buộc (`FR-LB-02`)
- **Tài liệu & Thẻ (7)**: `library-card`, `borrowed-book`, `dictionary`, `magazine-rack`, `due-date-slip`, `audiobook-case`, `study-notebook`
- **Tiện ích Thư viện (9)**: `circulation-desk`, `barcode-scanner`, `book-drop`, `catalog-kiosk`, `study-desk`, `desk-lamp`, `printer-station`, `quiet-sign`, `hold-shelf`

---

## 3. Luồng Trải nghiệm Thực tế Đầu–Cuối

```mermaid
flowchart TD
  Enter["Vào Public Library [E] → Claire Bennett chào nhỏ nhẹ"] --> Explore["Đọc biển Quiet Zone · Bấm [E] học 16 từ vựng"]
  Explore --> Desk["Tới Circulation Desk [E] gặp Claire"]
  Desk --> HasCard{"Đã có Library Card?"}
  HasCard -->|"Chưa"| Reg["Đăng ký thẻ thư viện miễn phí (nói tên + email/địa chỉ mẫu)\n→ Nhận Library Card!"] --> Borrow
  HasCard -->|"Đã có"| Borrow["Chọn tài liệu muốn mượn (Book / Novel / Dictionary / Magazine)\n→ Claire quét mã & báo Due Date (14 days)"]
  Borrow --> Hold["Cầm sách 3D trên tay ArmR"]
  Hold --> Action{"Ngồi bàn học\nhay trả sách?"}
  Action -->|"Ngồi học"| Study["Ngồi Quiet Study Desk [E] ôn sổ từ"] --> Return
  Action -->|"Trả nhanh"| Return["Thả sách vào Book Drop [E] (+10 XP) hoặc mang về"]
  Return --> Exit["Rời thư viện → Exit Learning Summary"]
```

---

## 4. Hồ sơ NPC & Luật Nghiệp vụ (`BR-LB`)

### 4.1 NPC Chính: **Claire Bennett — Head Librarian**
- **Tính cách**: Điềm tĩnh, kiên nhẫn, cực kỳ chu đáo (`39 tuổi`), nói bằng giọng nhẹ nhàng rõ ràng (*indoor voice*), luôn khuyến khích người học tiếng Anh dùng khu *English Study* và máy tính tra cứu miễn phí.
- **Thích ứng CEFR**:
  - `A1`: *"Hello! Welcome to the library. What would you like to borrow? Do you have a library card?"*
  - `A2`: *"Hi there! I'd be happy to help you check that out or set up a free library card today."*
  - `B1`: *"Welcome in! Just a heads-up, books are checked out for two weeks, and you can renew them anytime if you need extra time."*
  - `B2`: *"Good afternoon! If that novel's currently checked out, we can place a hold on it and notify you the moment it hits the return shelf."*

### 4.2 Luật Nghiệp vụ (`BR-LB`)
- **`BR-LB-01` (Tương thích ngược)**: Giữ tương thích với bài thoại lõi hiện có trong `Practice.tsx` (hỏi mượn `book / novel / magazine / dictionary` + hỏi `library card`).
- **`BR-LB-02` (Miễn phí hoàn toàn)**: Làm thẻ thư viện, mượn sách (hạn 14 ngày), gia hạn (`renew`) và dùng Wi-Fi đều `$0.00`; chỉ riêng in ấn (`Printer`) tính `$0.10/trang` (nếu người chơi chọn kịch bản in).
- **`BR-LB-03`**: Người chơi chưa có thẻ vẫn được mượn ngay sau khi hoàn tất 2 câu đăng ký thẻ miễn phí với Claire; trạng thái `hasLibraryCard = true` được lưu vào tiến độ.

---

## 5. Danh mục Tài liệu & Dịch vụ (Catalog — 8 mục)

| ID | Tên EN + IPA | Nghĩa VI | Phí | Hạn mượn / Ghi chú |
| :--- | :--- | :--- | :-: | :--- |
| `library-card` | **Maple Library Card** | Thẻ thư viện công cộng | Free | Cần để `check out` tài liệu |
| `english-novel` | **The Great Maple Adventure (Novel)** | Tiểu thuyết tiếng Anh | Free | 14 days · Renew +7 days |
| `learner-dict` | **English Learner Dictionary** | Từ điển Anh–Anh | Free | 14 days · Reference copy |
| `travel-mag` | **National Explorer Magazine** | Tạp chí du lịch & khoa học | Free | 7 days |
| `grammar-book` | **Clear Grammar in Use** | Sách ngữ pháp ứng dụng | Free | 14 days |
| `audiobook` | **Everyday Idioms Audiobook** | Sách nói luyện nghe | Free | 14 days |
| `study-room` | **Quiet Study Desk / Wi-Fi** | Chỗ tự học & Wi-Fi miễn phí | Free | Pass: `MapleReads` |
| `print-page` | **Black & White Printout** | In tài liệu trắng đen | `$0.10` | Per page at Printer Station |

---

## 6. Học Tiếng Anh Thụ động & Chủ động (`A1 → B2`)

- **5 Đoạn Nghe lỏm nền**:
  1. **Quầy mượn (`A1`)**: *"Hi, I'd like to check out this dictionary."* → *"Sure! Can I scan your library card?"* (`check out`)
  2. **Hạn trả (`A2`)**: *"When is this book due?"* → *"Two weeks from today—May fourteenth. You can renew it anytime."* (`due`, `renew`)
  3. **Trả sách (`A2`)**: *"Where do I return books?"* → *"Right in the book drop by the front door!"* (`book drop`)
  4. **Đặt giữ (`B1`)**: *"Looks like that novel is checked out right now. Want me to place a hold on it?"* → *"Yes, please!"* (`place a hold`)
  5. **Khu yên tĩnh (`B1`)**: *"Excuse me, is this seat taken?"* → *"Not at all—feel free!"* (`Is this seat taken?`).
- **8 Kịch bản (`A1 → B2`)**:
  1. `lb-basic-borrow` (**`A1`**): Mượn 1 cuốn `book / novel / magazine / dictionary` và xác nhận có thẻ thư viện.
  2. `lb-register-card` (**`A1`**): Chưa có thẻ → đăng ký làm `Library Card` miễn phí với Claire.
  3. `lb-due-date` (**`A2`**): Mượn sách và hỏi hạn trả (`When is it due?`) + hỏi có gia hạn được không.
  4. `lb-quiet-wifi` (**`A2`**): Hỏi khu vực tự học yên tĩnh, ổ cắm điện và mật khẩu Wi-Fi.
  5. `lb-return-renew` (**`A2`**): Xin gia hạn (`renew`) một cuốn sách chưa đọc xong hoặc trả sách tại `Book Drop`.
  6. `lb-place-hold` (**`B1`**): Cuốn sách muốn mượn đã có người mượn (`checked out`) → đặt giữ chỗ (`place a hold`).
  7. `lb-overdue` (**`B1`**): Xin lỗi vì trả sách trễ 3 ngày và hỏi có bị phạt phí không (`late fee / fine-free`).
  8. `lb-printer-help` (**`B2`**): Nhờ thủ thư hướng dẫn cách dùng máy tra cứu danh mục (`catalog`) và in 2 trang tài liệu.
- **2 Mini-Quests**: *First Card Holder* (đăng ký thẻ, mượn 1 sách, ngồi bàn học và trả sách đúng `Book Drop`) & *Polite Study Mate* (hỏi mượn chỗ ngồi & Wi-Fi chuẩn lịch sự).

---

## 7. Micro-Grammar, Bẫy Phát âm & Cụm từ Bản xứ
- **Grammar**: *Polite questions with `When is ... due?` / `May I ...?`* · *Passive `be checked out` vs active `check out`*.
- **Bẫy phát âm (6 từ)**: **Library** `/ˈlaɪbreri/` (**LIE-brer-ee**, nhớ đủ 2 âm `r`!) · **Dictionary** `/ˈdɪkʃəneri/` · **Magazine** `/ˌmæɡəˈziːn/` (nhấn âm cuối!) · **Renew** `/rɪˈnuː/` · **Quiet** `/ˈkwaɪət/` (khác **Quite** `/kwaɪt/`!) · **Due** `/duː/`.
- **Cụm bản xứ**: *check out a book*, *due date*, *place a hold*, *book drop*, *fine-free*, *indoor voice*, *Is this seat taken?*.

---

## 8. Hợp đồng Dữ liệu & Nghiệm thu (`AC-LB`)
- **`AC-LB-01`**: Given người chơi chưa có `Library Card` và bấm mượn sách → When hoàn tất đăng ký với Claire → Then trạng thái `hasLibraryCard = true`, phí `$0.00` và sách gắn vào tay `ArmR`.
- **`AC-LB-02`**: Given người chơi đang cầm sách mượn → When bấm `[E]` tại `Book Drop` → Then sách được ghi nhận đã trả và cộng `+10 XP`.

| Phiên bản | Ngày | Nội dung |
| :--- | :--- | :--- |
| `v1.0` | `2026-12-23` | Khởi tạo SRS MVP #09 (`library`). |
| NPC seed slice | `2026-12-27` | Shared static NPC identity, spawn and database-render integration completed for this existing scene. This data/render slice does not change or newly complete any shop-specific FR/AC; learning and interaction criteria keep their existing status. Live two-account verification remains pending. |
