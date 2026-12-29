# Maple Taxi • luyện tiếng Anh trên máy cá nhân

Chạy PowerShell 7 trong `src/be`. Dự án dùng Java 21, Maven 3, PostgreSQL 17 và Ollama tùy chọn. Script local tạo một PostgreSQL cluster riêng có mật khẩu, chỉ lắng nghe trên loopback, tại `%LOCALAPPDATA%/LingoLife/MapleTaxi`, cổng 55476. Cluster này không dùng PostgreSQL service của hệ thống.

```powershell
. ./local.ps1
# Cấu hình Cognito và AUTH_COOKIE_SECURE trong .env trước khi chạy.
mvn spring-boot:run
```

Nếu dùng PostgreSQL được quản lý riêng, đặt `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` và khóa ngẫu nhiên độc lập `TAXI_JWT_SECRET` dài ít nhất 32 byte, thay vì nạp script khởi tạo. `TAXI_MAP` trỏ tới world manifest đã export. `TAXI_AI` và `TAXI_MODEL` chọn dịch vụ Ollama trên máy và mô hình sử dụng.

Nạp sẵn model đã cấu hình trước khi chơi. Cold start có thể vượt quá response timeout 20 giây. Nhận dạng giọng nói là dịch vụ riêng của trình duyệt và có thể gửi âm thanh tới nhà cung cấp trình duyệt.

## API Taxi

POST `/api/taxi/session` với header `X-Maple: 1` tạo hoặc đọc guest session qua signed cookie có hạn 30 ngày, với `HttpOnly` và `SameSite=Strict`. POST `/api/taxi/turn` yêu cầu cookie đó, header trên và JSON gồm `revision`, `event`, `text`, `level`, `meters`, `next`.

Sự kiện gồm `HAIL`, `BOARD`, `SAY`, `ARRIVE`, `EXIT`, `CANCEL`. API trả 409 khi revision đã cũ hoặc chuyển trạng thái không hợp lệ. Ví khách bắt đầu với 100 đô la ảo. Đồng hồ tính cước bằng 250 xu + 1,5 xu/mét + 2 xu/giây, tối đa 900 giây, và không vượt số dư. Tiền mặt và thẻ chỉ là lựa chọn trong bài học.

Hibernate tạo (code-first) `taxi_player` để lưu chuyến đi mới nhất, ví tính bằng xu, tổng điểm kinh nghiệm; và `taxi_turn` để lưu lịch sử từng phiên bản, gồm văn bản và phản hồi. Ứng dụng không lưu âm thanh. Lượt tương tác được giữ trên máy cho đến khi chủ cơ sở dữ liệu xóa. Cập nhật chuyến đi và lịch sử dùng cùng transaction.

Ollama xử lý hội thoại và ngữ pháp bên ngoài transaction. Backend xử lý lệnh điểm đến, thanh toán bằng quy tắc xác định. Client báo dữ liệu vật lý và quãng đường đã đi. Bản mô phỏng trên máy này không cung cấp cơ chế chống gian lận hoặc thanh toán thật.

Sau khi dừng API, dừng PostgreSQL cluster bằng:

```powershell
& 'C:/Program Files/PostgreSQL/17/bin/pg_ctl.exe' stop -D "$env:LOCALAPPDATA/LingoLife/MapleTaxi/pg"
```

## Xác thực tài khoản

Các API đăng ký, đăng nhập, làm mới access token, đăng xuất và tài khoản hiện tại nằm dưới `/api/auth`. Cấu hình Cognito và cookie trong `.env` trước khi chạy; xem [tài liệu API xác thực](../../docs/auth/README.md).

Kiểm thử tích hợp dùng `TEST_DATABASE_URL`, `TEST_DATABASE_USERNAME`, `TEST_DATABASE_PASSWORD` để kết nối tới PostgreSQL database riêng dành cho test.

Swagger UI nằm ở `/swagger-ui.html`; tài liệu OpenAPI nằm ở `/v3/api-docs`. Tài liệu xác thực hướng dẫn cách cấp quyền bằng CSRF và JWT trong header `Authorization`. Đặt `API_DOCS_ENABLED=false` để tắt cả hai địa chỉ tài liệu.

Để tự tạo quản trị viên đầu tiên, cấu hình `AUTH_BOOTSTRAP_ADMIN_*` trong `.env` và bật chức năng khởi tạo khi chạy ứng dụng. Hệ thống bỏ qua nếu đã có tài khoản `ADMIN` với `approvalStatus=APPROVED`, kể cả tài khoản đang khóa hoặc ngừng hoạt động. Đơn đăng ký chờ duyệt không ngăn khởi tạo. Xem tài liệu xác thực để biết cấu hình và cách xử lý thông tin trùng.

Đăng ký yêu cầu trường `role` nhận `USER`, `ADMIN` hoặc `MODERATOR`. `USER` nhận `approvalStatus=NOT_REQUIRED`; `ADMIN`/`MODERATOR` nhận `PENDING` và chưa được đăng nhập. V2 được sửa để dùng với cơ sở dữ liệu phát triển trống; cần tạo lại cơ sở dữ liệu đã chạy V2 cũ trước khi dùng phiên bản này. Quản trị viên đã được duyệt có thể quản lý tài khoản qua [API quản trị tài khoản](../../docs/auth/ADMIN_API.md).

Các API quản trị nằm dưới `/api/admin/users`, gồm danh sách phân trang, danh sách chờ duyệt, xem chi tiết, duyệt, từ chối và đổi trạng thái. Cần JWT của `ADMIN` đang hoạt động và đã được duyệt; POST/PATCH cần thêm CSRF token. Cột ghi nhận người thực hiện (`actor_user_id`) trong nhật ký bảo mật được Hibernate tạo từ entity.

PATCH `/api/auth/me` cập nhật tên đăng nhập và tên hiển thị của tài khoản đã xác thực, dùng JWT và CSRF. Giữ nguyên giá trị vẫn được chấp nhận; kiểm tra trùng tên đăng nhập không phân biệt hoa/thường và loại chính tài khoản hiện tại.

## Maple Market prototype

Use the guest cookie from POST /api/taxi/session and the X-Maple header set to 1 for both JSON endpoints.

- POST /api/taxi/store takes revision, method (Cash or Card) and items (1–60 numeric product IDs, 0–103). Repeated IDs represent quantities. Prices are cents per item in groups of eight. Returns the new revision, total, items and method. A stale revision or active ride returns 409. Insufficient funds returns 422. The debit uses the existing taxi_player wallet and optimistic revision. Inventory and receipts are held by the browser for the running session.
- POST /api/taxi/store/room takes x, z, yaw and seat (0–3 seated, -1 standing, -2 leaving). The response contains accepted and others. The single application process expires visitors after five seconds. Seat claims and poses are transient. No schema changes.

Run node tests/store-api.js from src/fe against the local test server for guest isolation, seating and duplicate checkout checks. Run node tests/store.js for the browser walkthrough.

## Juniper Coffee vocabulary seed

The insert-only seed at `src/main/resources/db/seed/juniper-vocabulary-v2.sql` creates the Juniper Coffee catalog and its object/product vocabulary links. It runs only with the `dev`, `test`, or `local` Spring profile and `VOCABULARY_SEED_ENABLED=true`. It runs after the world bootstrap and does not create object instances or change interior transforms. Do not enable this property for production.

For the local development database, put `SPRING_PROFILES_ACTIVE=local` and `VOCABULARY_SEED_ENABLED=true` in `src/be/.env`, then press Run for `LingoLifeBackendApplication` or run `mvn spring-boot:run` from `src/be`. Spring reads the profile from this file, and the existing world/NPC bootstrap plus the café catalog/vocabulary seed run on startup. The vocabulary seed also updates the legacy `vocabulary_terms` part-of-speech check to accept the current enum before inserting rows. Repeated starts add only missing rows and preserve edited catalog prices and NPC knowledge. This seeds the nine confirmed backend café products; the frontend's 20-item menu and different size labels remain unresolved in the café SRS.
### Cấu trúc module auth

- Controller inject interface từ auth.service; triển khai @Service và transaction ở auth.service.impl.
- auth.repository chỉ chứa Spring Data JpaRepository interfaces. Các thao tác phối hợp nhiều repository và ánh xạ persistence nằm trong auth.infrastructure.persistence.
- auth.enums định nghĩa role, trạng thái tài khoản, trạng thái phê duyệt và sự kiện bảo mật. Chuyển sang tên enum tại biên API/database để giữ tương thích dữ liệu hiện tại.
- Business exception dùng common.exception.AppException với common.enums.ErrorCode; GlobalExceptionHandler chuyển thành ApiResponse. Không truyền message cứng từ service.
- Access token do Cognito cấp. Thời hạn refresh cookie của backend được cấu hình bằng `AUTH_REFRESH_LIFETIME_DAYS`.
