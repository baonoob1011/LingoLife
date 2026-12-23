# Chế độ local trước khi chuyển Keycloak

Tài liệu này chỉ áp dụng khi đặt rõ `AUTH_PROVIDER=local`. Mặc định dùng [Keycloak](README.md).

# Xác thực tài khoản

Backend triển khai đăng ký, đăng nhập, refresh token, đăng xuất khỏi session hiện tại và thông tin tài khoản trong package `com.lingolife.backend.auth`. Frontend chưa có màn hình tài khoản. Thông tin xác thực khách của Taxi hoạt động riêng và không dùng để xác thực các API tài khoản.

## Đặc tả API

Các đường dẫn dưới đây bắt đầu bằng `/api/auth`. Phản hồi chứa dữ liệu tài khoản, thông tin xác thực hoặc CSRF token dùng `Cache-Control: no-store`.

| Phương thức | Đường dẫn | Yêu cầu | Kết quả thành công |
| --- | --- | --- | --- |
| GET | `/csrf` | Không cần đăng nhập | 200: `{ "token": "...", "headerName": "X-XSRF-TOKEN" }` và cookie `XSRF-TOKEN` có thuộc tính `HttpOnly` |
| POST | `/register` | JSON: `email`, `username`, `password`, `displayName`, `role` | 201: tài khoản mới; không tự đăng nhập |
| POST | `/login` | JSON: `identifier` là email hoặc tên đăng nhập, `password` | 200: access token và cookie chứa refresh token |
| POST | `/refresh` | Refresh token được trình duyệt gửi tự động | 200: access token mới và refresh token thay thế |
| POST | `/logout` | Refresh token được trình duyệt gửi tự động | 204: thu hồi phiên và xóa refresh token ở trình duyệt; gọi lại khi thiếu mã hoặc đã thu hồi vẫn thành công |
| PATCH | `/me` | JWT trong `Authorization`, CSRF cookie/header và JSON: `username`, `displayName` | 200: thông tin tài khoản sau cập nhật |
| GET | `/me` | `Authorization: Bearer <accessToken>` | 200: thông tin tài khoản hiện tại |

Đăng ký yêu cầu email hợp lệ, tối đa 254 ký tự; tên đăng nhập gồm 3–64 chữ cái ASCII, chữ số hoặc dấu gạch dưới; mật khẩu dài 8–72 ký tự và tối đa 72 byte UTF-8; tên hiển thị không được để trống, tối đa 120 ký tự. Không tự cắt khoảng trắng trong mật khẩu. Kiểm tra trùng email, tên đăng nhập và so sánh khi đăng nhập đều không phân biệt chữ hoa/thường.

Trường `role` là bắt buộc, chỉ nhận `USER`, `ADMIN` hoặc `MODERATOR`, có phân biệt chữ hoa/thường. Thiếu vai trò hoặc giá trị không hỗ trợ trả 400. Tài khoản mới có `status=ACTIVE` và `emailVerified=false`. Đăng ký `USER` nhận `approvalStatus=NOT_REQUIRED`; `ADMIN` và `MODERATOR` nhận `approvalStatus=PENDING`. Vai trò được lưu ngay vào `user_roles`, nhưng tài khoản chờ duyệt hoặc bị từ chối không được đăng nhập, làm mới access token hay dùng access token đã cấp. Client không được tự đặt trạng thái duyệt.

Phiên bản này chưa yêu cầu xác minh email để đăng nhập. Tài khoản ngừng hoạt động, bị khóa, chờ duyệt hoặc bị từ chối đều nhận cùng lỗi chung như khi sai thông tin đăng nhập. Email và tên đăng nhập vẫn được giữ khi tài khoản chờ duyệt hoặc bị từ chối. Unique index trong cơ sở dữ liệu cũng chặn đăng ký trùng khi có nhiều yêu cầu đồng thời, trả 409.

Phản hồi tài khoản gồm `id`, `email`, `username`, `displayName`, `status`, `approvalStatus`, `emailVerified`, `createdAt` và `roles`. Không trả password hash, refresh token hoặc token hash. Tài khoản hiện tại được xác định từ JWT đã kiểm tra, không lấy ID do client truyền vào.

Phản hồi đăng nhập/làm mới có dạng `{ "accessToken": "...", "tokenType": "Bearer", "expiresIn": 900 }`. JWT chứa issuer, audience của API, user ID và session ID. Refresh token là chuỗi ngẫu nhiên không mang nội dung nghiệp vụ; PostgreSQL chỉ lưu hash SHA-256. Trình duyệt lưu refresh token trong cookie `lingolife_refresh` với `HttpOnly`, `SameSite=Strict`, phạm vi `/api/auth`; `Secure` mặc định là `true`.

Ví dụ đăng ký, kèm CSRF header theo hướng dẫn bên dưới:

```json
{
  "email": "nguoihoc@example.com",
  "username": "nguoihoc",
  "password": "Mat-khau-vi-du-123",
  "displayName": "Người học",
  "role": "USER"
}
```

Với `ADMIN` hoặc `MODERATOR`, phản hồi 201 chứa vai trò đã chọn và `approvalStatus=PENDING`, không chứa token đăng nhập. Quản trị viên đã được duyệt có thể liệt kê, xem chi tiết, duyệt, từ chối và đổi trạng thái tài khoản qua [API quản lý tài khoản](ADMIN_API.md).

## Cập nhật thông tin cá nhân

PATCH `/api/auth/me` nhận cả `username` gồm 3–64 chữ cái ASCII, chữ số hoặc dấu gạch dưới và `displayName` không trống, tối đa 120 ký tự. Yêu cầu tài khoản đang hoạt động, đủ điều kiện xác thực, JWT và CSRF cookie/header. ID tài khoản luôn lấy từ JWT đã kiểm tra. Request body không được đổi email, vai trò, trạng thái hoạt động hoặc trạng thái duyệt.

```json
{
  "username": "nguoihoc",
  "displayName": "Tên người học"
}
```

Phản hồi là DTO tài khoản hiện tại. Khoảng trắng ở hai đầu tên hiển thị được loại bỏ; nhiều tài khoản được phép dùng cùng tên hiển thị. Lưu các giá trị không đổi trả 200 và không thay đổi `updated_at` hoặc `version`. Đổi riêng chữ hoa/thường trong tên đăng nhập của mình vẫn được phép. Khi có thay đổi thực sự, hệ thống tăng `version` và cập nhật `updated_at`. Phiên hiện có vẫn hợp lệ vì JWT định danh bằng ID người dùng cố định. Sau khi đổi tên, có thể đăng nhập bằng tên mới hoặc email đang có.

Cách kiểm tra trùng chỉ tìm theo tên đăng nhập có thể tìm thấy chính bản ghi đang sửa và báo trùng sai. API cập nhật kiểm tra `lower(username) = lower(:username) AND id <> :currentUserId`, nên chỉ coi là trùng nếu tên đó thuộc tài khoản khác. Unique index không phân biệt chữ hoa/thường trong cơ sở dữ liệu vẫn là lớp kiểm tra cuối cùng khi các yêu cầu đăng ký/cập nhật chạy đồng thời. Cả lỗi kiểm tra trước và lỗi do unique index đều trả 409 `USERNAME_EXISTS`.

Thao tác cập nhật khóa bản ghi người dùng và chạy trong một transaction. Nếu tên đăng nhập bị trùng, thay đổi tên hiển thị cũng không được lưu. Dữ liệu đầu vào không hợp lệ trả 400; thiếu hoặc sai thông tin xác thực trả 401.

Trong Swagger, nhập cả `bearerAuth` và `csrfToken` trong **Authorize**, rồi gọi PATCH `/api/auth/me`. API này không cần thêm migration.

## Yêu cầu từ trình duyệt và CSRF

Frontend gọi API cùng origin với backend hoặc qua dev proxy đang có. Trước tiên gọi GET `/api/auth/csrf`, giữ token nhận được trong bộ nhớ và để trình duyệt tự quản lý cookie. Mọi yêu cầu POST/PATCH, gồm đăng nhập, đăng ký và cập nhật hồ sơ, phải gửi token trong header `X-XSRF-TOKEN`.

Cookie `XSRF-TOKEN` có `HttpOnly`; đọc token từ JSON response, không đọc bằng `document.cookie`. Không gửi `Authorization` đến các API công khai đăng nhập, làm mới, đăng xuất hoặc lấy CSRF: JWT hết hạn sẽ bị từ chối trước khi xử lý refresh cookie.

```javascript
const csrf = await fetch('/api/auth/csrf', { credentials: 'same-origin' }).then(r => r.json());
const login = await fetch('/api/auth/login', {
  method: 'POST',
  credentials: 'same-origin',
  headers: { 'Content-Type': 'application/json', [csrf.headerName]: csrf.token },
  body: JSON.stringify({ identifier: 'nguoihoc@example.com', password: 'mat-khau-cua-ban' }),
});
if (!login.ok) throw new Error(`Đăng nhập thất bại: ${login.status}`);
const { accessToken } = await login.json(); // Giữ mã trong bộ nhớ.
const account = await fetch('/api/auth/me', {
  headers: { Authorization: `Bearer ${accessToken}` },
}).then(r => r.json());
```

Refresh và logout dùng cùng CSRF header và cookie của trình duyệt. Đăng xuất thu hồi phiên trên thiết bị hiện tại; các thiết bị khác vẫn hoạt động. Nếu refresh token đã bị xóa thủ công khỏi trình duyệt, API đăng xuất vẫn xóa được dữ liệu phía trình duyệt nhưng không xác định được phiên trên máy chủ để thu hồi. Client thông thường giữ cookie `HttpOnly` đến khi đăng xuất hoặc hết hạn.

## Swagger UI

Mở `/swagger-ui.html` trên máy chủ đang chạy, ví dụ `http://localhost:8196/swagger-ui.html` nếu `SERVER_PORT=8196`. Tài liệu OpenAPI dạng JSON nằm ở `/v3/api-docs`. Swagger dùng cùng máy chủ và các cookie với API tài khoản.

1. Trong nhóm **Authentication**, mở GET `/api/auth/csrf`, bấm **Try it out** rồi **Execute**.
2. Sao chép `token` trong response. Bấm **Authorize**, dán vào ô `csrfToken` và xác nhận. Các request thay đổi dữ liệu sẽ gửi header `X-XSRF-TOKEN`; trình duyệt tự quản lý cookie `HttpOnly` tương ứng.
3. Gọi POST `/api/auth/register` nếu chưa có tài khoản, sau đó POST `/api/auth/login`. Sửa JSON mẫu bằng thông tin tài khoản của bạn.
4. Sao chép `accessToken` nhận được, bấm **Authorize** và dán vào ô `bearerAuth`, không thêm tiền tố `Bearer `.
5. Gọi GET `/api/auth/me` để xem thông tin cá nhân; PATCH `/api/auth/me` để cập nhật tên đăng nhập và tên hiển thị.
6. Gọi POST `/api/auth/refresh` để lấy access token mới và cập nhật ô `bearerAuth`. POST `/api/auth/logout` thu hồi phiên hiện tại; sau đó xóa giá trị `bearerAuth` trong hộp thoại **Authorize** của Swagger.

Trong `/api/auth`, GET và PATCH `/me` cần JWT; các thao tác công khai dùng cơ chế CSRF để access token hết hạn không cản trở làm mới hoặc đăng xuất. Swagger không lưu thông tin cấp quyền qua lần tải lại trang. Sau khi tải lại, lấy CSRF token và cấp quyền lại. Không dùng chức năng CSRF tích hợp vốn đọc cookie bằng JavaScript, vì CSRF cookie của ứng dụng có `HttpOnly` và phạm vi `/api`. Các thao tác quản trị thay đổi dữ liệu cần cả JWT lẫn CSRF; xem [quản lý tài khoản](ADMIN_API.md).

Đặt `API_DOCS_ENABLED=false` để tắt cả giao diện Swagger và tài liệu OpenAPI JSON. Xem [tài liệu tương thích springdoc với Spring Boot 3](https://springdoc.org/v2/) để chọn phiên bản thư viện phù hợp.

## Lưu trữ dữ liệu và transaction

Flyway V2 tạo các bảng `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `auth_sessions`, `refresh_tokens`, `verification_tokens` và `security_audit_logs`. V2 hiện có thêm cột `users.approval_status`, chỉ nhận `NOT_REQUIRED`, `PENDING`, `APPROVED` hoặc `REJECTED`. Không thêm cột `requested_role` hay vai trò `SYSTEM_ADMIN`. V1 và V3 được giữ nguyên; V4 bổ sung người thực hiện vào nhật ký bảo mật của các API quản trị.

V2 được sửa trực tiếp theo phương án tạo lại cơ sở dữ liệu phát triển đã thống nhất. Cơ sở dữ liệu đã chạy V2 cũ sẽ không vượt qua bước kiểm tra checksum của Flyway; cần tạo lại cơ sở dữ liệu phát triển trước khi dùng phiên bản này. Không bỏ kiểm tra hoặc sửa checksum để che đi khác biệt schema.

Tài khoản dùng Java record trong `entity` và truy cập dữ liệu bằng JDBC, phù hợp với backend hiện tại; chưa thêm JPA. Hibernate được cấu hình `validate` theo quy định dự án; cấu hình này không thực thi khi không có JPA. MapStruct chuyển dữ liệu người dùng sang DTO phản hồi.

Đăng ký tạo tài khoản, trạng thái duyệt và vai trò đã chọn trong một transaction. `USER` sử dụng được ngay; vai trò quản trị phải chờ duyệt. Mật khẩu dùng BCrypt với hệ số chi phí 12. Đăng nhập tạo phiên 30 ngày và refresh token 7 ngày. Mỗi lần làm mới thay mã cũ bằng mã mới trong một thao tác nguyên tử; hạn mới là 7 ngày kể từ lúc cấp, nhưng không vượt quá hạn phiên ban đầu.

Làm mới và đăng xuất khóa bản ghi phiên trước khi sửa token xác thực. Đăng nhập khóa bản ghi người dùng trước khi kiểm tra trạng thái và tạo phiên. Thay đổi trạng thái bởi quản trị viên khóa người dùng trước khi khóa và thu hồi các phiên của họ. Gửi lại refresh token đã dùng sẽ thu hồi toàn bộ phiên, các mã liên quan và ghi nhật ký bảo mật. Transaction thu hồi phải được commit dù phản hồi HTTP là 401; không bọc thao tác làm mới trong transaction ngoài có rollback khi gặp lỗi.

Mỗi yêu cầu xác thực kiểm tra phiên, trạng thái hoạt động và trạng thái duyệt trong PostgreSQL, đồng thời đọc vai trò hiện tại. Chỉ tài khoản `ACTIVE` có `approvalStatus=NOT_REQUIRED` hoặc `APPROVED` được xác thực. Đăng xuất, tái sử dụng refresh token, hết hạn phiên hoặc ngừng hoạt động tài khoản khiến JWT bị từ chối ở các yêu cầu tiếp theo. Bước xác thực dùng hai truy vấn cố định để kiểm tra phiên và đọc vai trò; GET `/me` thêm truy vấn tài khoản và vai trò. Không truy vấn riêng cho từng vai trò. Yêu cầu đang xử lý có thể hoàn tất trong lúc phiên bị thu hồi đồng thời.

Lỗi có dạng `{ "code": "...", "message": "..." }`: 400 `INVALID_REQUEST`, 401 `UNAUTHORIZED`, 403 `FORBIDDEN` gồm lỗi CSRF, 409 `ACCOUNT_EXISTS` khi đăng ký trùng và 409 `USERNAME_EXISTS` khi cập nhật tên đăng nhập trùng. Phản hồi lỗi không lộ mật khẩu bị từ chối, token xác thực, SQL hoặc stack trace.

## Cấu hình và chạy ứng dụng

Sao chép `src/be/.env.example` thành `src/be/.env`, điền kết nối cơ sở dữ liệu và hai khóa ký ngẫu nhiên độc lập. `AUTH_JWT_SECRET` cần ít nhất 32 byte UTF-8, giữ ổn định qua các lần khởi động và khác `TAXI_JWT_SECRET`. Chỉ đặt `AUTH_COOKIE_SECURE=false` khi phát triển bằng HTTP trên máy cá nhân; giữ `true` khi triển khai qua HTTPS.

Từ `src/be`, dùng Java 21 chạy `mvn spring-boot:run`. Flyway tự chạy khi khởi động. Tệp `local.ps1` tùy chọn chỉ chuẩn bị cơ sở dữ liệu Taxi hiện có; cấu hình ký cho tài khoản vẫn lấy từ `.env` hoặc biến môi trường.

## Khởi tạo quản trị viên đầu tiên

Bootstrap runner tùy chọn tạo quản trị viên đầu tiên sau khi Flyway chuẩn bị schema. Cấu hình các biến sau trong `.env` hoặc nơi quản lý secret của môi trường triển khai:

```dotenv
AUTH_BOOTSTRAP_ADMIN_ENABLED=true
AUTH_BOOTSTRAP_ADMIN_EMAIL=admin@lingolife.local
AUTH_BOOTSTRAP_ADMIN_USERNAME=system_admin
AUTH_BOOTSTRAP_ADMIN_PASSWORD=<mat_khau_rieng_tu_8_den_72_ky_tu_toi_da_72_byte_UTF8>
AUTH_BOOTSTRAP_ADMIN_DISPLAY_NAME=Quản trị viên hệ thống
```

Mỗi lần khởi động có bật chức năng này, dịch vụ khóa bản ghi vai trò `ADMIN`, sau đó kiểm tra tài khoản `ADMIN` có `approvalStatus=APPROVED`. Nếu đã có, kể cả tài khoản bị khóa hoặc ngừng hoạt động, hệ thống bỏ qua và không đổi tài khoản hay mật khẩu. Có thể xóa thông tin khởi tạo sau khi đã tạo xong; đặt `AUTH_BOOTSTRAP_ADMIN_ENABLED=false` để tắt chức năng. Nếu chưa có quản trị viên được duyệt, phải cung cấp thông tin hợp lệ. Thiếu/sai cấu hình hoặc email/tên đăng nhập trùng sẽ làm khởi động thất bại với thông báo cấu hình chung. Không tự nâng quyền tài khoản thường đã tồn tại.

Việc tạo tài khoản và gán `ADMIN` nằm trong một transaction. Các instance khởi động đồng thời chờ nhau trên cùng bản ghi vai trò, nên chỉ tạo một quản trị viên đầu tiên đã được duyệt. Đơn đăng ký `ADMIN` đang chờ hoặc bị từ chối không ngăn khởi tạo. Mật khẩu được băm bằng BCrypt; thông tin đăng nhập không được ghi vào nhật ký hoặc migration.

Tài khoản mới có `status=ACTIVE`, vai trò `ADMIN`, `approvalStatus=APPROVED`, `emailVerified=false` và dùng ngay được API đăng nhập, `/me`. Chức năng khởi tạo không thêm API công khai. Quản trị viên đầu tiên và các `ADMIN` được duyệt sau này có cùng quyền; không có cấp `SYSTEM_ADMIN` riêng. Nếu sau này không còn `ADMIN` nào có `approvalStatus=APPROVED`, chức năng đang bật sẽ tạo quản trị viên lại ở lần khởi động tiếp theo. Đây là kiểm tra sự tồn tại, không phải dấu đánh dấu lần chạy đầu vĩnh viễn.

## API quản trị tài khoản

Xem [quản lý tài khoản](ADMIN_API.md) để biết cách phân trang, xem chi tiết, duyệt/từ chối, đổi trạng thái, phân quyền và ghi nhật ký.

## Kiểm tra

Từ `src/be`, dùng Java 21 và một cơ sở dữ liệu PostgreSQL trống dành riêng cho kiểm thử:

```powershell
$env:TEST_DATABASE_URL = 'jdbc:postgresql://127.0.0.1:55479/postgres'
$env:TEST_DATABASE_USERNAME = 'postgres'
$env:TEST_DATABASE_PASSWORD = '<mat_khau_co_so_du_lieu_kiem_thu>'
mvn verify
```

Cấu hình kiểm thử cung cấp khóa ký không dùng cho triển khai thật, tắt `Secure` khi dùng MockMvc, đọc dữ liệu thế giới trong repository và trỏ AI đến một cổng nội bộ không có dịch vụ để không gọi nhà cung cấp bên ngoài. Flyway áp dụng các migration thật lên cơ sở dữ liệu kiểm thử.

Các kiểm thử bao gồm đầu vào API, băm mật khẩu, ba vai trò đăng ký, chặn tài khoản chờ duyệt/bị từ chối, truy cập sau duyệt, trùng tài khoản không phân biệt hoa/thường và đăng ký đồng thời, đăng nhập bằng email hoặc tên đăng nhập, sai thông tin xác thực, trạng thái tài khoản, CSRF, JWT, tách biệt phiên, đăng xuất, thay refresh token và phát hiện tái sử dụng. Kiểm thử hồ sơ kiểm tra lưu không đổi, đổi riêng tên hiển thị, đổi chữ hoa/thường, trùng tên người khác, cập nhật đồng thời và quyền sở hữu. Các test Taxi và architecture chạy cùng bộ kiểm tra. Kiểm thử tự tạo/xóa dữ liệu tài khoản của mình; chỉ dùng test database riêng, có thể xóa sau khi kiểm thử.

Chưa triển khai gửi/xác minh email, khôi phục/đổi mật khẩu, đăng nhập qua OAuth, đổi vai trò, xóa tài khoản, quản trị viên đặt lại mật khẩu, màn hình tài khoản phía giao diện và liên kết tài khoản với trò chơi Taxi.

