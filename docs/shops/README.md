# LingoLife 3D — Bộ SRS Gian hàng MVP (Wave 1: 12 Gian hàng + Mẫu #0 Coffee)

Thư mục này chứa **bộ tài liệu SRS chuẩn BA chi tiết cho từng gian hàng MVP** để các thành viên (3D Art · Frontend · Backend · QA) dựa vào làm đồng bộ, không cần đoán nghiệp vụ.
Mọi quy chuẩn nền tảng (kiến trúc FE/BE, khung CEFR, luật 4 bậc thuộc từ vựng, XP, Exit Summary, hiệu năng WebGL và ranh giới bàn giao 3D) được quy định tập trung tại:
- **SRS Tổng (Đọc đầu tiên)**: [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md)
- **Gian hàng mẫu #0 — Juniper Coffee (Đã làm FE v2.8)**: [`../COFFEE_SHOP_SRS.md`](../COFFEE_SHOP_SRS.md)

---

## Nguyên tắc bàn giao theo từng bộ phận
- **Team 3D Art**: Đọc **Mục 2 (Khu vực, Đồ vật bắt buộc, Biển báo & Gợi ý không khí)** trong từng file SRS. Hình ảnh, phong cách, màu sắc, chất liệu và model 3D **hoàn toàn tự do sáng tạo**, chỉ cần đảm bảo đủ khu vực, vật thể/điểm neo tương tác, collider kín và biển chữ tiếng Anh.
- **Team Frontend**: Đọc **Mục 3 (Luồng tương tác)**, **Mục 4 (NPC State Machine)** và **Mục 6–7 (Passive & Active Learning)** để triển khai theo 3 khuôn mẫu dùng chung (`FNB_SHOP`, `RETAIL_SHOP`, `SERVICE_DESK`).
- **Team Backend & AI**: Đọc **Mục 4 (NPC Persona & Business Rules)**, **Mục 5 (Catalog & Modifiers)** và **Mục 8/9 (Data Contract)** để nạp vào `Shared NPC Conversation Engine` & PostgreSQL.
- **Team QA**: Nghiệm thu theo mã truy vết **`FR` / `BR` / `AC (Given-When-Then)`** và checklist **Definition of Done**.

---

## Bảng Tổng hợp Toàn bộ Gian hàng đã có SRS (`#0` + Wave 1)

| # | File SRS | Building ID | Tên gian hàng | Khu vực | Khuôn mẫu | CEFR | Nhân vật chính | Trạng thái triển khai |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :--- | :--- |
| **00** | [../COFFEE_SHOP_SRS.md](../COFFEE_SHOP_SRS.md) | cafe | **Juniper Coffee** | Maple Street | FNB_SHOP | A1–B2 | Leo (Barista) + Maya (Server) | **Vocabulary v2.15; i18n slice in progress; NPC business knowledge v2.16 seeded** · H2 + local PostgreSQL verify café knowledge, staff assignments and idempotency; H2 verifies operator edits are preserved · runtime conversation retrieval remains unimplemented or unverified · AC-BIZ-05: frontend/backend menu and size mismatch blocks reliable runtime NPC menu answers until reconciled · 14 vocabulary anchors + backend seed/API + reusable FE card; additive object translations and locale-aware lookup added; migration and signed-in language switch pending · FR-01: V4 fixture P95 and LongTask sum improved against the late-HDRI V4 ablation; portal-to-control remains slower than the earlier V3 benchmark; live and real-GPU verification pending |
| **01** | [`01-bakery-srs.md`](./01-bakery-srs.md) | `bakery` | **Maple Hearth Bakery** | Food | `FNB_SHOP` | `A1–B2` | Avery Clark (Baker/Cashier) | **SRS v1.0 Ready** |
| **02** | [`02-ice-cream-shop-srs.md`](./02-ice-cream-shop-srs.md) | `ice-cream-shop` | **Scoop & Cone Creamery** | Food | `FNB_SHOP` | `A1–B1` | Avery Miller (Server) | **SRS v1.0 Ready** |
| **03** | [`03-fast-food-srs.md`](./03-fast-food-srs.md) | `fast-food` | **Maple Burger Co.** | Food | `FNB_SHOP` | `A1–B2` | Avery Davis (Cashier) | **Đã làm nền** · SRS v1.0 Ready |
| **04** | [`04-pizza-house-srs.md`](./04-pizza-house-srs.md) | `pizza-house` | **Brick Oven Pizza House** | Food | `FNB_SHOP` | `A1–B2` | Avery Wells (Chef) + Server | **SRS v1.0 Ready** |
| **05** | [`05-sunny-diner-srs.md`](./05-sunny-diner-srs.md) | `diner` | **Sunny Diner** | Maple Street | `FNB_SHOP` | `A2–B2` | Sam Morales (Waiter) + Host | **SRS v1.0 Ready** |
| **06** | [`06-convenience-store-srs.md`](./06-convenience-store-srs.md) | `convenience-store` | **Corner Mart 24/7** | Food | `RETAIL_SHOP` | `A1–B1` | Rowan Clark (Cashier) | **SRS v1.0 Ready** |
| **07** | [`07-bookstore-srs.md`](./07-bookstore-srs.md) | `bookstore` | **Oakleaf Bookstore** | Food | `RETAIL_SHOP` | `A2–B2` | Rowan Miller (Bookseller) | **SRS v1.0 Ready** |
| **08** | [`08-flower-shop-srs.md`](./08-flower-shop-srs.md) | `flower-shop` | **Bloom & Stem Florist** | Market | `RETAIL_SHOP` | `A1–B2` | Jordan Clark (Florist) | **SRS v1.0 Ready** |
| **09** | [`09-public-library-srs.md`](./09-public-library-srs.md) | `library` | **Maple Public Library** | Maple Street | `SERVICE_DESK` | `A1–B2` | Claire Bennett (Librarian) | **SRS v1.0 Ready** |
| **10** | [`10-information-center-srs.md`](./10-information-center-srs.md) | `information-center` | **Maple Visitor Center** | Market | `SERVICE_DESK` | `A1–B2` | Riley Miller (Guide) | **SRS v1.0 Ready** |
| **11** | [`11-cinema-srs.md`](./11-cinema-srs.md) | `cinema` | **CGV Cinemas** | Garden | `SERVICE_DESK` + `FNB` | `A1–B2` | Sky Clark (Usher/Clerk) | SRS v2.0 · Partial FR-CN-03–04 (sảnh, 3 × 60 ghế) · Pending vé máy chủ, đồng bộ phim, NPC |
| **12** | [`12-cooking-gas-delivery-srs.md`](./12-cooking-gas-delivery-srs.md) | `gas-station` | **Station Gas Bá Dơ** | Main Street | `RETAIL` + `SERVICE` | `A1–B2` | Alex Miller (Clerk) + Bá Dơ (Rider) | **Đã làm (FE v1.2)** · BE Pending |

Juniper Coffee local startup: the backend Run configuration loads `src/be/.env`; with `SPRING_PROFILES_ACTIVE=local` and `VOCABULARY_SEED_ENABLED=true`, it seeds the existing 9-item backend catalog, vocabulary, NPC roles and knowledge. The 20-item frontend menu remains AC-BIZ-05 Pending until its source is approved.

---

## Quy ước cập nhật cho người làm sau
- Khi triển khai xong một hạng mục hoặc thay đổi luật nghiệp vụ của gian hàng nào, cập nhật trực tiếp bảng **Changelog** ở cuối file SRS của gian hàng đó.
- Khi thay đổi quy chuẩn dùng chung (CEFR, XP, Vocabulary Mastery, 3D Anchor Contract, Backend API chung), chỉ sửa tập trung tại [`../LINGOLIFE_SHOPS_SRS.md`](../LINGOLIFE_SHOPS_SRS.md).

Owner-approved taxi-stand exterior repair is tracked in [taxi-station-rendering-repair.md](taxi-station-rendering-repair.md). Geometry repaired and approach views reviewed. Wave 3 gameplay remains backlog.

Street-only TGDD, Honda HEAD, 30Shine and PNJ–Vinmec exterior seam fixes are tracked in [storefront QA](storefront-qa/README.md). The TGDD playable interior remains deferred.

FPT Shop (`gift-shop`), PNJ (`medical-clinic`) và Vinmec (`dental-clinic`) hiện chỉ được tích hợp mặt tiền, tên/nhóm trên minimap, prompt vào cửa và điểm đến GrabBike. Nội thất hiện tại được giữ nguyên. SRS riêng, gameplay học tập, catalog và rà soát giấy phép thương hiệu còn chờ; các địa điểm vẫn ở backlog Wave 2/3.

Gas #12: owner approved retirement of guided scenarios (BR-CGS-05 / AC-CGS-06); ordering, delivery and vocabulary retained. See #12 SRS scope decision. Verified: targeted 14/14, full frontend 91/91, lint/format/build passed.

Building metadata integration (cross-shop infrastructure): Done — existing 35 city footprints and 35 E-portal entrances are cataloged by backend building code across four world zones; FE loads the catalog before mounting the city. Pending — live PostgreSQL rollout, height/floor/asset references without authoritative source values, and in-game portal/collider verification. This infrastructure milestone does not mark any shop-specific FR/AC complete or change the Wave 1/Wave 2 scope.

NPC world directory and outdoor movement (cross-scene infrastructure): implemented for all 35 existing building scenes and Maple Street. The catalog retains 80 NPC IDs, 51 roles and 80 spawn points; 12 of 24 outdoor pedestrians are active and follow server-owned sidewalk routes. Scene-filtered WebSocket snapshots and frontend interpolation are implemented. This slice does not mark any shop-specific FR/AC complete; interaction, learning and dialogue status remains as recorded in each SRS. See [NPC World Seed](../npc-world-seed.md). A local headless browser smoke verified scene entry using fixtures; two live authenticated browser clients remain unverified.

Reusable interior layouts: café furniture and counter assemblies plus the
existing `market` GS25 shelves and checkouts can use opt-in scene data.
See [Interior layouts](../interior-layouts.md). The GS25 example is distinct
from `convenience-store` (#06). Shop gameplay acceptance remains unchanged.
