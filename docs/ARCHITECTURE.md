# Kiến trúc LingoLife

## Phạm vi hiện tại

Chỉ thiết kế kiến trúc và quy tắc. Các thư mục bên dưới là cấu trúc dự kiến khi triển khai. Không tạo class, package hoặc abstraction rỗng chỉ để đủ sơ đồ.

## Monorepo

Một Git repository quản lý FE và BE trong src/fe và src/be. Mỗi ứng dụng có dependency manifest, environment example, Dockerfile, build và test độc lập khi triển khai. Docker Compose tại root điều phối FE, BE và PostgreSQL.

CI tách workflow FE và BE, lọc đường dẫn tương ứng. Thay đổi rule chung, hợp đồng API hoặc cấu hình điều phối phải chạy các kiểm tra của cả hai ứng dụng.

## Frontend

Cấu trúc bên trong src/fe/src gồm app, pages, features, engine, infrastructure và shared.

- app lắp ghép router, providers và cấu hình khởi động.
- pages lắp ghép UI qua public API của features.
- features chứa components, hooks, services, stores, schemas và types theo nhu cầu. Mỗi feature xuất public API qua index.ts.
- infrastructure chứa HTTP client, storage và tích hợp bên ngoài.
- engine chứa scene, world configuration, asset loading, input, character, camera, animation, physics, NPC, interaction và audio.
- shared chứa thành phần dùng chung không phụ thuộc nghiệp vụ.

Hướng phụ thuộc đi từ app và pages tới features, engine và các thành phần nền tảng. Features dùng infrastructure và shared. Engine chỉ dùng shared cùng thư viện kỹ thuật, nhận dữ liệu và callback qua contract. Infrastructure không import features, pages hoặc engine. Shared không phụ thuộc tầng phía trên.

UI gọi hooks và feature services. Services dùng HTTP client tập trung. Engine phát sự kiện tương tác, feature xử lý hội thoại và học tập. Không đặt logic nghiệp vụ vào scene hoặc JSX.

TanStack Query quản lý server state. Zustand quản lý trạng thái game, dialogue, settings và thông tin xác thực không nhạy cảm. React quản lý UI cục bộ. Dùng refs cho cập nhật mỗi frame.

Các feature dự kiến gồm auth, user, world, character, npc, dialogue, voice, vocabulary, quest, progress, inventory và settings. Chỉ tạo khi triển khai chức năng tương ứng.

## Backend

The current Java root is `com.lingolife.backend`, which contains the Spring Boot entry point (`LingoLifeBackendApplication`). The `com.lingolife.backend.ride` feature contains the ride controller, services, repository, entities, request and response DTOs, and mapper. The `com.lingolife.backend.auth` feature contains the account session rotation service and its repository. Taxi guest sessions belong to the ride feature.

Modular monolith dùng Three-Layer Architecture và package by feature.

Luồng yêu cầu đi qua Client → Controller → Service → Repository → Database.

Trong mỗi feature có controller, service, repository, entity, dto/request, dto/response và mapper theo nhu cầu. Controller xử lý HTTP và validation. Service quản lý nghiệp vụ và transaction. Repository chỉ truy cập dữ liệu. Mapper chuyển entity thành DTO.

Module khác chỉ gọi service contract và DTO được công bố rõ ràng. Entity, repository, mapper và controller là nội bộ. Service contract không trả entity. Không tạo vòng phụ thuộc giữa module.

common chứa exception, response, constant và util thực sự dùng chung. config và security phục vụ cấu hình và cơ chế bảo mật. Các thành phần chung không phụ thuộc module nghiệp vụ.

Các module dự kiến gồm auth, user, world, location, npc, dialogue, vocabulary, quest, progress và ai. AI provider dùng abstraction nhỏ tại điểm tích hợp bên ngoài.

## API, dữ liệu và bảo mật

API dùng /api/v1, request và response DTO, pagination và error response nhất quán. Backend kiểm tra validation, role và quyền trên tài nguyên.

PostgreSQL quản lý schema bằng Flyway. Dùng khóa chính, khóa ngoại, unique constraint, index và timestamps phù hợp. Hibernate chỉ validate schema trong môi trường triển khai. Tránh N+1 và truy vấn trong vòng lặp.

Cấu hình môi trường FE và BE riêng biệt. FE chỉ chứa cấu hình công khai. Secrets và AI provider keys thuộc BE. Khi triển khai xác thực, dùng BCrypt, JWT và RBAC theo rule BE.

## Kiểm tra tự động khi triển khai

FE cần lint, Prettier, strict TypeScript, dependency direction và cycle checks, unit/component tests, E2E cho luồng chính và production build.

BE cần Spotless, Checkstyle, ArchUnit, service/controller/repository tests, integration tests trên PostgreSQL và Maven verify.

ArchUnit phải phát hiện controller gọi repository, service phụ thuộc controller, repository phụ thuộc tầng trên, vòng phụ thuộc, entity trong response kể cả generic wrapper, field injection và truy cập nội bộ module khác.

Các kiểm tra này là yêu cầu triển khai, hiện chưa có cấu hình thực thi.
