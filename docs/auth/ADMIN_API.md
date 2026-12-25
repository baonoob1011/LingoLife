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

API duyệt/từ chối không cần request body, trả 200 với tài khoản đã cập nhật. Chỉ tài khoản `PENDING` có vai trò `ADMIN` hoặc `MODERATOR` mới được xử lý. Duyệt chỉ đổi `approvalStatus` thành `APPROVED`, giữ nguyên vai trò đã chọn và trạng thái hoạt động. Từ chối đổi thành `REJECTED` và giữ lại vai trò; backend chặn các token tiếp theo theo trạng thái tài khoản. Quyết định lặp lại hoặc mâu thuẫn trả 409, không tạo bản ghi nhật ký thứ hai. Tài khoản `USER` thông thường không thuộc luồng duyệt này.

Đổi trạng thái bằng yêu cầu:

```http
PATCH /api/admin/users/{id}/status
Authorization: Bearer <accessToken>
X-XSRF-TOKEN: <ma_CSRF>
Content-Type: application/json

{"status":"LOCKED"}
```

Chuyển sang `INACTIVE` hoặc `LOCKED` sẽ chặn mọi yêu cầu API tiếp theo qua kiểm tra trạng thái trong PostgreSQL. Cognito vẫn có thể cấp token nhưng backend từ chối token đó; thao tác này không thu hồi refresh token Cognito. Chuyển lại `ACTIVE` cho phép token Cognito còn hiệu lực hoạt động nếu các điều kiện duyệt vẫn thỏa. Gửi trạng thái không đổi trả 200, không phát sinh nhật ký mới. Quản trị viên không được tự vô hiệu hóa tài khoản của mình hoặc vô hiệu hóa quản trị viên `ACTIVE`, `APPROVED` cuối cùng.

Các thao tác quản trị thay đổi dữ liệu chờ nhau trên bản ghi vai trò `ADMIN` và kiểm tra lại người thực hiện sau khi lấy được khóa. Bản ghi người dùng mục tiêu được khóa trước khi cập nhật. Cognito thực hiện đăng nhập; backend kiểm tra trạng thái người dùng khi chuyển access token thành principal.

Cơ chế khóa ngăn hai quản trị viên đồng thời khóa lẫn nhau và ngăn hai quyết định cùng thành công cho một đơn đăng ký. Request đang xử lý có thể hoàn tất; các yêu cầu tiếp theo kiểm tra trạng thái tài khoản trong PostgreSQL.

## Audit log và migration

Entity `SecurityAuditLogEntity` (code-first) định nghĩa `security_audit_logs.actor_user_id` và index; Hibernate tự tạo khi khởi động. Với thao tác quản trị:

- `actor_user_id` là quản trị viên thực hiện.
- `user_id` là tài khoản được xử lý.
- `result` lưu trạng thái kết quả.
- `created_at` lưu thời điểm thực hiện.
- `event_type` nhận `ACCOUNT_APPROVED`, `ACCOUNT_REJECTED` hoặc `ACCOUNT_STATUS_CHANGED`.

Thay đổi tài khoản và ghi audit log được commit trong cùng transaction. Cognito refresh token không nằm trong transaction này. Thao tác thất bại hoặc không thay đổi dữ liệu không tạo nhật ký thành công.

Các bảng session và refresh token cũ vẫn tồn tại trong database cũ nhưng không còn được ánh xạ JPA hoặc dùng bởi Cognito. Hibernate chỉ bổ sung phần còn thiếu theo mô hình code-first.

## Lỗi và hướng dẫn Swagger

Lỗi dùng định dạng JSON của phần xác thực. Tham số tìm kiếm/phân trang, ID hoặc request body không hợp lệ trả 400; thiếu hoặc sai thông tin xác thực trả 401; không đủ quyền hoặc sai CSRF trả 403; không tìm thấy tài khoản trả 404 `USER_NOT_FOUND`. Quyết định duyệt không còn phù hợp trả 409 `NOT_PENDING`; thay đổi trạng thái vi phạm bảo vệ trả 409 `SELF_STATUS_CHANGE` hoặc `LAST_ADMIN`.

Trong Swagger, trước tiên gọi GET `/api/auth/csrf` rồi nhập token vào **Authorize → csrfToken**. Sau đó đăng nhập bằng tài khoản admin đã được duyệt và nhập access token vào **Authorize → bearerAuth**. API quản trị GET cần `bearerAuth`; POST/PATCH khai báo cần đồng thời cả hai loại thông tin. Dùng nhóm **Admin accounts** để liệt kê, xem chi tiết, duyệt, từ chối và đổi trạng thái.

Chạy `mvn verify` với cơ sở dữ liệu PostgreSQL riêng cho kiểm thử. Các kiểm thử Local/Keycloak cũ đã được thay bằng kiểm thử Cognito dùng client giả lập. Cần bổ sung lại bộ kiểm thử tích hợp quản trị trên môi trường Cognito giả lập hoặc pool kiểm thử trước khi triển khai production.

## Khi dùng Cognito

Phân quyền vẫn dựa trên role/status/approval trong PostgreSQL. Duyệt không tự bật hay tắt tài khoản Cognito; khóa hoặc từ chối chặn truy cập API ngay ở bước xác thực backend. Để thu hồi refresh token từ xa cho một tài khoản quản trị cụ thể, cần thêm thao tác `AdminUserGlobalSignOut` với chính sách IAM và kiểm thử riêng. Xem [hướng dẫn Cognito](README.md) để cấu hình đăng nhập.
