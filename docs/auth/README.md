# Authentication với Keycloak

Backend mặc định dùng `AUTH_PROVIDER=keycloak`. Keycloak quản lý password, đăng nhập, refresh token và session; PostgreSQL của LingoLife quản lý hồ sơ, role, trạng thái và duyệt tài khoản. Frontend chưa có màn hình authentication. Guest session của Taxi vẫn hoạt động riêng.

## Cấu hình và chạy

Giữ Keycloak chạy tại `http://localhost:8081`, realm `lingolife`. Backend đọc `.env` trong `src/be` khi chạy từ root dự án hoặc thư mục backend. Xem các biến mẫu trong [`.env.example`](../../src/be/.env.example).

- `KEYCLOAK_CLIENT_ID=lingolife-api`, `KEYCLOAK_CLIENT_SECRET`: confidential client của backend, chỉ lưu trên server.
- `KEYCLOAK_ISSUER_URI=http://localhost:8081/realms/lingolife`: phải khớp chính xác issuer trong token; `KEYCLOAK_URL` và `KEYCLOAK_REALM` phải tương ứng.
- `KEYCLOAK_AUDIENCE=lingolife-api`: audience mapper trên client `lingolife-fe` phải thêm giá trị này vào access token.
- `KEYCLOAK_FRONTEND_CLIENT_ID=lingolife-fe`: public client, Standard flow bật, PKCE S256, không đặt client secret vào frontend hoặc Swagger.
- Service account của `lingolife-api` cần client roles `view-users`, `manage-users` thuộc `realm-management`, cùng scope mappings tương ứng khi Full scope allowed tắt. Client scopes của backend phải gán **`kc-admin-api`** (nên chọn **Default**). Từ Keycloak 26.8.2, Admin API kiểm tra cả scope này và audience Admin API URL; backend yêu cầu `scope=kc-admin-api` khi xin service token nên cũng hỗ trợ scope loại Optional. Xem [hướng dẫn nâng cấp Keycloak](https://www.keycloak.org/docs/26.8.2/upgrading/#admin-rest-api-now-enforces-an-audience-check). Giữ scope `roles` loại **Default**, để role mappings và audience resolver được đưa vào service token. Không cần quyền quản lý client hoặc realm. Nếu Admin API trả 401, kiểm tra `kc-admin-api`; nếu trả 403, kiểm tra service account roles và scope mappings. Sau khi sửa quyền/scope, restart backend để lấy service token mới (token được cache đến gần hạn dùng). Lightweight service token có thể không chứa role claims trong JWT.
- `AUTH_COOKIE_SECURE=false` chỉ khi chạy HTTP local; deployment dùng HTTPS và đặt `true`.

Chạy backend bằng Java 21: `./mvnw.cmd spring-boot:run` từ `src/be`. Flyway tự chạy V5; không xóa database, không sửa V1–V4, không cần chạy SQL thủ công. Backend kiểm tra JWT bằng JWKS, issuer, audience và hạn dùng; sau đó introspect với Keycloak cho từng request. Nếu Keycloak không sẵn sàng, request được từ chối; lỗi kết nối introspection trả 503.

## API và luồng sử dụng

| API | Cách dùng |
| --- | --- |
| GET `/api/auth/config` | Cấu hình OIDC công khai: issuer, frontend client ID, audience, các endpoint; không chứa secret |
| GET `/api/auth/csrf` | Lấy token và cookie CSRF trước các request POST/PATCH |
| POST `/api/auth/register` | Tạo user trên Keycloak và hồ sơ LingoLife; JSON vẫn gồm `email`, `username`, `password`, `displayName`, `role` |
| POST `/api/auth/enroll` | Bearer token của user đã tồn tại trên Keycloak, body `{"role":"USER"}`; tạo hồ sơ ứng dụng từ thông tin Keycloak |
| GET `/api/auth/me` | Bearer access token; xem hồ sơ đã liên kết |
| PATCH `/api/auth/me` | Bearer + CSRF; cập nhật `username`, `displayName` |
| POST `/api/auth/logout` | Bearer + CSRF; thu hồi session Keycloak hiện tại, trả 204 |

Đăng ký `USER` nhận `NOT_REQUIRED` và có thể đăng nhập. Đăng ký `ADMIN`/`MODERATOR` nhận `PENDING`; user mới trên Keycloak bị disable đến khi admin duyệt. User tạo trực tiếp trên Keycloak có thể đăng nhập để gọi `/enroll`; sau khi chọn role cần duyệt, backend chặn quyền truy cập LingoLife đến khi được duyệt. Đã enroll thì gọi lại không đổi role. Quyền role trong JWT không được dùng để cấp quyền ứng dụng.

Đăng nhập dùng **Authorization Code + PKCE** của Keycloak. Frontend chuyển người dùng tới trang đăng nhập Keycloak rồi đổi authorization code lấy token. Refresh dùng token endpoint của Keycloak với `grant_type=refresh_token`; backend không còn expose `/api/auth/login` hoặc `/api/auth/refresh` khi dùng Keycloak. Không bật Direct access grants để thay thế luồng này.

User đã tồn tại trên Keycloak cần gọi `/enroll` một lần trước khi gọi `/me`; thiếu hồ sơ nhận 403 `ACCOUNT_NOT_REGISTERED`. Backend không tự ghép identity theo email hoặc username. Nếu đã có tài khoản local trùng thông tin, API trả 409 để thực hiện migration có kiểm soát. Chưa có chức năng chuyển hàng loạt user local.

Mọi POST/PATCH trong nhóm auth/admin vẫn cần cookie `XSRF-TOKEN` và header `X-XSRF-TOKEN` lấy từ `/csrf`, kể cả khi gửi Bearer. Giữ access token trong bộ nhớ, không ghi token vào log. Gọi API cùng origin hoặc qua proxy; phần này chưa thêm CORS cho frontend khác origin.

`displayName` do LingoLife quản lý; username được đồng bộ sang Keycloak. Lưu nguyên giá trị trả 200, giữ `updated_at`/`version`. Kiểm tra trùng loại trừ chính ID đang sửa; unique index bảo vệ khi có request đồng thời. Realm phải cho phép sửa username nếu dùng tính năng đổi username; nếu Keycloak không cho phép, API trả lỗi và transaction local rollback. `emailVerified` hiện là giá trị chụp lúc tạo/enroll, chưa đồng bộ liên tục hoặc triển khai luồng xác thực email. Chính sách Verify email của realm vẫn áp dụng khi login.

Logout thu hồi session được định danh bởi `sid` trong access token đã kiểm tra; các thiết bị khác vẫn đăng nhập. Backend introspect mỗi request nên access token thuộc session đã logout không dùng lại được. Frontend phải xóa token đang giữ sau logout. Khóa hoặc từ chối tài khoản thu hồi mọi session của tài khoản đó; bật lại không khôi phục session cũ.

## Admin đầu tiên và dữ liệu cũ

`AUTH_BOOTSTRAP_ADMIN_ENABLED=true` cùng các biến `AUTH_BOOTSTRAP_ADMIN_*` sẽ tạo ADMIN `ACTIVE`, `APPROVED` trên cả hai hệ thống. Password trong `.env` là password để đăng nhập Keycloak, không phải hash. Khi đã có admin được liên kết với issuer hiện tại thì bootstrap bỏ qua, không reset password. Tài khoản quản trị console Keycloak `kc_admin` tách biệt với ADMIN LingoLife.

Nếu database đã có bootstrap admin local, giữ đúng username/email/password đang dùng trong cấu hình bootstrap: backend kiểm tra hash cũ, liên kết identity mới và giữ nguyên UUID, xóa hash của admin đã chuyển. Nếu không khớp thì dừng startup để tránh ghép nhầm hoặc tự nâng quyền. Nếu identity Keycloak đã tồn tại, chỉ liên kết khi chỉ định rõ `KEYCLOAK_BOOTSTRAP_SUBJECT` bằng ID của đúng user và thông tin username/email khớp. Không tự nhận một user trùng email là admin và không thay password của identity có sẵn.

V5 thêm `users.identity_issuer`, `users.identity_subject`, unique index cho cặp này và cho phép `password_hash` null đối với tài khoản liên kết. User mới qua Keycloak không lưu password/hash trong PostgreSQL. Các hash và bảng session cũ được giữ lại cho giai đoạn chuyển đổi. Token local cũ không còn được chấp nhận trong Keycloak mode. Chế độ cũ chỉ dùng khi đặt rõ `AUTH_PROVIDER=local`; xem [tài liệu local](LOCAL_AUTH.md).

Ghi dữ liệu PostgreSQL và gọi Keycloak không phải một distributed transaction. Khi tạo user thất bại, backend cố xóa đúng identity vừa tạo; khi đổi username rồi transaction rollback, backend cố khôi phục username. Nếu mạng ngắt hoặc cleanup thất bại, log chỉ ghi subject cần đối soát, không ghi credentials. Thay đổi enabled và session có thể đã xảy ra phía Keycloak khi transaction local rollback; cần đối soát và thử lại thao tác quản trị sau khi khôi phục kết nối. Trạng thái/approval local vẫn chặn quyền ứng dụng, nhưng có thể cần bật lại identity để login. Không tự xóa user Keycloak đã tồn tại trước request.

## Test bằng Swagger

Trong client **lingolife-fe** trên Keycloak, thêm:

- Valid redirect URIs: `http://localhost:8196/swagger-ui/oauth2-redirect.html`.
- Web origins: `http://localhost:8196`.

Thay `8196` bằng `SERVER_PORT` thực tế; dùng thống nhất `localhost` với issuer và callback. Giữ redirect frontend hiện có. Không dùng secret của `lingolife-api` trong Swagger.

1. Mở `http://localhost:8196/swagger-ui.html`, gọi `/api/auth/csrf`, nhập token vào **Authorize → csrfToken**.
2. Nếu chưa có tài khoản, gọi `/register`; tài khoản test tạo trực tiếp trên Keycloak dùng `/enroll` sau bước đăng nhập.
3. Trong **Authorize → bearerAuth**, chọn scopes rồi bấm **Authorize**; đăng nhập qua Keycloak với Authorization Code + PKCE.
4. Nếu cần, gọi `/enroll` với role `USER`; gọi GET `/me` để xem thông tin.
5. Test PATCH `/me`, logout; sau logout request dùng token cũ phải bị từ chối. Với ADMIN đã duyệt, dùng [API quản trị](ADMIN_API.md).

## Kiểm tra backend

`mvn verify` chạy Spotless, Checkstyle, ArchUnit và integration tests. Cấu hình `TEST_DATABASE_URL`, `TEST_DATABASE_USERNAME`, `TEST_DATABASE_PASSWORD` trỏ vào PostgreSQL test riêng. Test local đặt rõ provider local; test Keycloak dùng HTTP server riêng, JWKS và JWT ký bằng key test, không dùng client secret hoặc realm thật. Không chạy test vào database phát triển/production.
