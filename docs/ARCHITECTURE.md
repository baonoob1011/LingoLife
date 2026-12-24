# Kiến trúc LingoLife

## Phạm vi hiện tại

Chỉ thiết kế kiến trúc và quy tắc. Các thư mục bên dưới là cấu trúc dự kiến khi triển khai. Không tạo class, package hoặc abstraction rỗng chỉ để đủ sơ đồ.

## Monorepo

Một Git repository quản lý frontend và backend trong `src/fe` và `src/be`. Mỗi ứng dụng có dependency manifest, file mẫu biến môi trường, `Dockerfile`, quy trình build và test độc lập khi triển khai. Docker Compose tại thư mục gốc điều phối hai ứng dụng và PostgreSQL.

CI tách workflow frontend và backend, lọc theo đường dẫn tương ứng. Thay đổi quy tắc chung, API contract hoặc cấu hình điều phối phải chạy các kiểm tra của cả hai ứng dụng.

## Frontend

Cấu trúc bên trong `src/fe/src` gồm `app`, `pages`, `features`, `engine`, `infrastructure` và `shared`.

- `app` lắp ghép router, provider và cấu hình khởi động.
- `pages` lắp ghép UI qua public API của các feature.
- `features` chứa component, hook, service, store, schema và type theo nhu cầu. Mỗi feature xuất public API qua `index.ts`.
- `infrastructure` chứa HTTP client, storage và tích hợp bên ngoài.
- `engine` chứa scene, cấu hình thế giới, tải asset, input, nhân vật, camera, animation, physics, NPC, tương tác và âm thanh.
- `shared` chứa thành phần dùng chung không phụ thuộc nghiệp vụ.

Hướng phụ thuộc đi từ `app` và `pages` tới `features`, `engine` và các thành phần nền tảng. Feature dùng `infrastructure` và `shared`. Engine chỉ dùng `shared` cùng thư viện kỹ thuật, nhận dữ liệu và callback qua contract được công bố. `infrastructure` không import từ `features`, `pages` hoặc `engine`. `shared` không phụ thuộc tầng phía trên.

UI gọi hook và service của feature. Service dùng HTTP client tập trung. Engine phát sự kiện tương tác; feature xử lý hội thoại và học tập. Không đặt logic nghiệp vụ vào scene hoặc JSX.

TanStack Query quản lý server state. Zustand quản lý trạng thái game, hội thoại, cài đặt và thông tin xác thực không nhạy cảm. React quản lý UI state cục bộ. Dùng ref cho cập nhật theo từng frame.

Các feature dự kiến gồm `auth`, `user`, `world`, `character`, `npc`, `dialogue`, `voice`, `vocabulary`, `quest`, `progress`, `inventory` và `settings`. Chỉ tạo khi triển khai chức năng tương ứng.

## Backend

Root package Java hiện tại là `com.lingolife.backend`, chứa entry point Spring Boot `LingoLifeBackendApplication`. Feature `com.lingolife.backend.ride` chứa controller, service, repository, entity, request/response DTO và mapper cho chuyến đi. Feature `com.lingolife.backend.auth` chứa các API đăng ký, đăng nhập, refresh, đăng xuất và tài khoản hiện tại; cấu hình security; entity và repository JDBC; service; DTO; mapper dùng MapStruct và xử lý exception. Guest session của Taxi thuộc feature `ride`.

Ứng dụng dùng kiến trúc modular monolith, tổ chức theo feature và kiến trúc ba tầng.

Luồng request: Client → Controller → Service → Repository → Database.

Trong mỗi feature có các package `controller`, `service`, `repository`, `entity`, `dto/request`, `dto/response` và `mapper` theo nhu cầu. Controller xử lý HTTP và validation. Service quản lý nghiệp vụ và transaction. Repository chỉ đọc/ghi dữ liệu. Mapper chuyển entity thành DTO.

Module khác chỉ gọi service contract và DTO được công bố rõ ràng. Entity, repository, mapper và controller là thành phần nội bộ. Service contract không trả entity. Không tạo vòng phụ thuộc giữa các module.

Package `common` chứa exception, response, constant và util thực sự dùng chung. `config` và `security` phục vụ cấu hình và cơ chế bảo mật. Các thành phần chung không phụ thuộc module nghiệp vụ.

Các module dự kiến gồm `auth`, `user`, `world`, `location`, `npc`, `dialogue`, `vocabulary`, `quest`, `progress` và `ai`. Dùng abstraction nhỏ tại điểm tích hợp AI provider bên ngoài.

## API, dữ liệu và bảo mật

API dùng `/api/v1`, request/response DTO, phân trang và định dạng lỗi nhất quán. Backend kiểm tra validation, role và quyền trên tài nguyên.

PostgreSQL dùng schema code-first: JPA entity định nghĩa bảng, cột, khóa chính, khóa ngoại, unique constraint, CHECK, index và timestamp; Hibernate tự áp dụng bằng `ddl-auto: update` (không dùng Flyway). Những gì JPA không biểu diễn được (index hàm/partial, khóa ngoại phức hợp, dữ liệu seed) nằm trong `src/be/src/main/resources/db/schema-extras.sql`, chạy idempotent sau Hibernate. `update` không xóa hay đổi kiểu cột; đổi tên, đổi kiểu hoặc sửa dữ liệu cần bước SQL riêng được review. Tránh N+1 và truy vấn trong vòng lặp.

Cấu hình môi trường frontend và backend được tách riêng. Frontend chỉ chứa cấu hình công khai. Secret và API key của AI provider thuộc backend. Authentication mặc định dùng Keycloak (OIDC Authorization Code + PKCE). Backend kiểm tra JWT và introspection, liên kết identity bằng issuer/sub; role và approval nằm trong PostgreSQL. BCrypt chỉ dùng cho chế độ local và xác minh chuyển đổi admin cũ. Xem [hướng dẫn auth](auth/README.md).

## Kiểm tra tự động khi triển khai

Frontend cần lint, Prettier, strict TypeScript, kiểm tra hướng phụ thuộc và vòng phụ thuộc, unit/component test, E2E cho luồng chính và production build.

Backend cần Spotless, Checkstyle, ArchUnit; test cho service, controller và repository; integration test trên PostgreSQL; và lệnh `mvn verify`.

ArchUnit phải phát hiện controller gọi trực tiếp repository, service phụ thuộc controller, repository phụ thuộc tầng trên, vòng phụ thuộc, entity trong response kể cả bên trong generic wrapper, field injection và truy cập nội bộ module khác.

Các kiểm tra này là yêu cầu triển khai, hiện chưa có cấu hình thực thi.
