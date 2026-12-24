# Quản trị tài khoản

Sáu API nằm dưới `/api/admin/users`, yêu cầu tài khoản `ACTIVE`, có `approvalStatus=APPROVED` và vai trò `ADMIN`. Quản trị viên khởi tạo và các quản trị viên được duyệt sau này có cùng quyền. `MODERATOR` và `USER` không được quản lý tài khoản. Phản hồi không chứa password hash hoặc thông tin xác thực và dùng `Cache-Control: no-store`.

## Danh sách API

| Phương thức | Đường dẫn | Chức năng |
| --- | --- | --- |
| GET | `/api/admin/users` | Danh sách tài khoản có phân trang, tìm kiếm, bộ lọc và sắp xếp |
| GET | `/api/admin/users/{id}` | Chi tiết tài khoản, gồm cả tài khoản ngừng hoạt động và chờ duyệt |
| GET | `/api/admin/users/pending` | Danh sách chờ duyệt có phân trang |
| POST | `/api/admin/users/{id}/approve` | Duyệt tài khoản `ADMIN` hoặc `MODERATOR` đang chờ |
| POST | `/api/admin/users/{id}/reject` | Từ chối tài khoản `ADMIN` hoặc `MODERATOR` đang chờ |
| PATCH | `/api/admin/users/{id}/status` | Đổi trạng thái `ACTIVE`, `INACTIVE` hoặc `LOCKED` |

Yêu cầu GET cần header `Authorization: Bearer <accessToken>`. POST và PATCH cần thêm CSRF cookie/header lấy từ GET `/api/auth/csrf`. Cookie `XSRF-TOKEN` có `HttpOnly`, phạm vi `/api`; refresh token vẫn được lưu với phạm vi `/api/auth`. API CSRF xóa cookie cũ tại `/api/auth` và ghi cookie tại `/api`, nên trình duyệt đang dùng bản cũ chỉ cần gọi lại API lấy CSRF để chuyển sang phạm vi mới.

## Phân trang và bộ lọc

Cả hai API danh sách đều loại tài khoản quản trị viên đang đăng nhập trước khi đếm, sắp xếp và phân trang. ID người xem lấy từ JWT đã kiểm tra, không phải bộ lọc do client quyết định. Các quản trị viên khác vẫn xuất hiện.

Cả hai API nhận các tham số:

| Tham số | Mặc định | Giá trị hợp lệ |
| --- | --- | --- |
| `page` | `0` | Số nguyên không âm; trang đầu có chỉ số 0 |
| `size` | `20` | Từ 1 đến 100 |
| `search` | Không truyền | Chuỗi con của email hoặc tên đăng nhập, không phân biệt hoa/thường, tối đa 254 ký tự |
| `role` | Không truyền | `USER`, `ADMIN`, `MODERATOR` |
| `status` | Không truyền | `ACTIVE`, `INACTIVE`, `LOCKED` |
| `approvalStatus` | Không truyền | `NOT_REQUIRED`, `PENDING`, `APPROVED`, `REJECTED` |
| `sort` | `createdAt` | `createdAt`, `username`, `email`, `displayName`, `status`, `approvalStatus` |
| `direction` | `desc` | `asc` là tăng dần, `desc` là giảm dần |

API danh sách chờ duyệt cố định `approvalStatus=PENDING`; truyền trạng thái duyệt khác trả 400. Khi giá trị sắp xếp bằng nhau, hệ thống dùng ID người dùng để giữ thứ tự trang ổn định. Tìm kiếm coi `%` và `_` là ký tự thông thường, không phải ký tự đại diện của SQL. Có thể kết hợp các bộ lọc; tài khoản có nhiều vai trò chỉ xuất hiện một lần.

Ví dụ:

```http
GET /api/admin/users?page=0&size=20&search=nguoihoc&role=USER&status=ACTIVE&sort=username&direction=asc
Authorization: Bearer <accessToken>
```

Phản hồi:

```json
{
  "content": [],
  "page": 0,
  "size": 20,
  "totalElements": 0,
  "totalPages": 0
}
```

Mỗi phần tử trong `content`, cũng như phản hồi xem chi tiết hoặc thay đổi dữ liệu, dùng cùng DTO tài khoản với `/api/auth/me`: `id`, `email`, `username`, `displayName`, `status`, `approvalStatus`, `emailVerified`, `createdAt` và `roles`.

Trang trống hoặc vượt quá số trang trả 200 với `content` rỗng. Tổng số bản ghi và nội dung trang được đọc trong cùng transaction với isolation level `REPEATABLE_READ`. Một truy vấn đếm và một truy vấn tổng hợp lấy toàn bộ người dùng, vai trò của trang; không truy vấn riêng cho từng người.

## Duyệt và thay đổi trạng thái

API duyệt/từ chối không cần request body, trả 200 với tài khoản đã cập nhật. Chỉ tài khoản `PENDING` có vai trò `ADMIN` hoặc `MODERATOR` mới được xử lý. Duyệt chỉ đổi `approvalStatus` thành `APPROVED`, giữ nguyên vai trò đã chọn và trạng thái hoạt động. Từ chối đổi thành `REJECTED`, giữ lại vai trò và thu hồi các phiên nếu có. Quyết định lặp lại hoặc mâu thuẫn trả 409, không tạo bản ghi nhật ký thứ hai. Tài khoản `USER` thông thường không thuộc luồng duyệt này.

Đổi trạng thái bằng yêu cầu:

```http
PATCH /api/admin/users/{id}/status
Authorization: Bearer <accessToken>
X-XSRF-TOKEN: <ma_CSRF>
Content-Type: application/json

{"status":"LOCKED"}
```

Chuyển sang `INACTIVE` hoặc `LOCKED` sẽ thu hồi mọi phiên và refresh token chưa bị thu hồi của tài khoản đó. Chuyển lại `ACTIVE` không khôi phục phiên cũ: người dùng phải đăng nhập lại và vẫn phải đáp ứng điều kiện duyệt. Gửi trạng thái không đổi trả 200, không phát sinh nhật ký mới. Quản trị viên không được tự vô hiệu hóa tài khoản của mình hoặc vô hiệu hóa quản trị viên `ACTIVE`, `APPROVED` cuối cùng.

Các thao tác quản trị thay đổi dữ liệu chờ nhau trên bản ghi vai trò `ADMIN` và kiểm tra lại người thực hiện sau khi lấy được khóa. Bản ghi người dùng mục tiêu được khóa trước khi cập nhật; các phiên được khóa theo thứ tự ID trước khi thu hồi mã liên quan. Đăng nhập khóa người dùng trước khi kiểm tra trạng thái và tạo phiên.

Cơ chế này ngăn đăng nhập đồng thời tạo phiên hợp lệ sau khi tài khoản bị vô hiệu hóa, ngăn hai quản trị viên đồng thời khóa lẫn nhau và ngăn hai quyết định cùng thành công cho một đơn đăng ký. Request đang xử lý có thể hoàn tất; các yêu cầu xác thực tiếp theo kiểm tra trạng thái tài khoản/phiên hiện tại.

## Audit log và migration

Flyway chạy `V4__admin_audit_actor.sql` để thêm `security_audit_logs.actor_user_id` và index. Với thao tác quản trị:

- `actor_user_id` là quản trị viên thực hiện.
- `user_id` là tài khoản được xử lý.
- `result` lưu trạng thái kết quả.
- `created_at` lưu thời điểm thực hiện.
- `event_type` nhận `ACCOUNT_APPROVED`, `ACCOUNT_REJECTED` hoặc `ACCOUNT_STATUS_CHANGED`.

Thay đổi tài khoản, thu hồi session và ghi audit log được commit trong cùng transaction. Thao tác thất bại hoặc không thay đổi dữ liệu không tạo nhật ký thành công.

Cách ghi nhật ký tái sử dụng refresh token được giữ nguyên và để trống `actor_user_id`. V4 không yêu cầu tạo lại cơ sở dữ liệu nếu đã có V1–V3 hiện tại. Nếu cơ sở dữ liệu phát triển vẫn dùng V2 cũ, chưa có `approval_status`, cần thực hiện phương án tạo lại đã thống nhất trước đó; không bỏ qua bước kiểm tra checksum của Flyway.

## Lỗi và hướng dẫn Swagger

Lỗi dùng định dạng JSON của phần xác thực. Tham số tìm kiếm/phân trang, UUID hoặc request body không hợp lệ trả 400; thiếu hoặc sai thông tin xác thực trả 401; không đủ quyền hoặc sai CSRF trả 403; không tìm thấy tài khoản trả 404 `USER_NOT_FOUND`. Quyết định duyệt không còn phù hợp trả 409 `NOT_PENDING`; thay đổi trạng thái vi phạm bảo vệ trả 409 `SELF_STATUS_CHANGE` hoặc `LAST_ADMIN`.

Trong Swagger, trước tiên gọi GET `/api/auth/csrf` rồi nhập token vào **Authorize → csrfToken**. Sau đó đăng nhập bằng tài khoản admin đã được duyệt và nhập access token vào **Authorize → bearerAuth**. API quản trị GET cần `bearerAuth`; POST/PATCH khai báo cần đồng thời cả hai loại thông tin. Dùng nhóm **Admin accounts** để liệt kê, xem chi tiết, duyệt, từ chối và đổi trạng thái.

Chạy `mvn verify` với cơ sở dữ liệu PostgreSQL riêng cho kiểm thử. Kiểm thử tích hợp bao gồm bộ lọc, tài khoản nhiều vai trò, thứ tự phân trang ổn định, kiểm tra đầu vào, xem chi tiết, giới hạn quyền, đổi phạm vi lưu CSRF, quyền ngang nhau giữa các quản trị viên, quyết định duyệt và xung đột, ghi nhận người thực hiện, thu hồi phiên, kích hoạt lại, bảo vệ bản thân/quản trị viên cuối cùng và thao tác đồng thời.


## Khi dùng Keycloak

API quản trị và phân quyền vẫn theo role/status/approval trong database LingoLife. Sau khi duyệt, backend bật identity Keycloak nếu tài khoản ACTIVE; từ chối hoặc khóa sẽ disable identity và thu hồi session. Gọi Swagger bằng OAuth2 Authorization Code + PKCE như [hướng dẫn Keycloak](README.md), không gọi API login local. PostgreSQL và Keycloak không có transaction chung; xem giới hạn đối soát trong hướng dẫn. Cookie refresh local nêu trên chỉ áp dụng provider local.

Tài khoản mới PENDING vẫn Enabled trên Keycloak để xác minh email. Backend LingoLife tiếp tục chặn quyền cho đến khi APPROVED. Xác minh email và duyệt tài khoản là hai điều kiện riêng; xem [luồng email](README.md#xác-minh-email-sau-đăng-ký).
