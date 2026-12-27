# Audit ranh giới JPA entity

## Phạm vi và kết quả rà soát

Đã rà soát 15 lớp `@Entity`, một `@MappedSuperclass` và không có `@Embeddable` trong `src/be/src/main/java`. Có 5 entity chứa tổng cộng 12 phương thức cần chuyển trách nhiệm. `BaseEntity.equals/hashCode` được giữ vì phục vụ identity của Hibernate. Không thay đổi schema hoặc dữ liệu.

| Entity và phương thức ban đầu | Nơi xử lý mới | Lý do |
| --- | --- | --- |
| `User.assignRole` | `provisioning/service/impl/PlayerProvisioningServiceImpl` | Điều phối gán role trong luồng provisioning |
| `User.recordLogin`, `updateEmail`, `updateDisplayName` | `PlayerProvisioningServiceImpl` | Thời gian đăng nhập, điều kiện cập nhật và chuẩn hóa thuộc use case |
| `Role.grantPermission` | `role/service/impl/RolePermissionServiceImpl` | Gán quyền và lưu role trong transaction |
| `PlayerProfile.updateCharacterName`, `selectAvatar`, `updateEnglishLevel`, `updatePreferredLanguage` | `profile/service/impl/PlayerProfileServiceImpl`, `PlayerProvisioningServiceImpl` | Giữ kiểm tra đầu vào, chọn avatar và chuẩn hóa tại service |
| `PlayerSettings.update`, `clampVolume` | `player/service/impl/PlayerSettingsServiceImpl` | Kiểm tra ngưỡng và chuẩn hóa ngôn ngữ trước khi ghi |
| `Scene.containsPoint` | `world/domain/SceneBounds.contains` | Kiểm tra biên và tọa độ hữu hạn dùng chung cho catalog và multiplayer |

Các setter thông thường của entity được sinh bằng Lombok `@Setter` cấp class khi phù hợp. `@Setter(AccessLevel.NONE)` bảo vệ các trường không được ghi tự do. Collection role/permission dùng getter chỉ đọc và setter sao chép để tránh chia sẻ collection có thể thay đổi. Các caller vẫn phải thực hiện kiểm tra nghiệp vụ tại service.

## Ranh giới module

Luồng provisioning sử dụng profile, settings và checkpoint. Chuyển service cùng DTO bootstrap từ `profile` sang `provisioning` để loại bỏ hai vòng phụ thuộc `profile ↔ player` và `profile ↔ checkpoint`. Các import của auth và multiplayer được cập nhật, cấu trúc JSON giữ nguyên.

## Kiểm tra tự động

- `EntityPurityArchitectureTest` dùng cây cú pháp Java để kiểm tra thân phương thức, giới hạn accessor và các phương thức identity của `BaseEntity`. Test có trường hợp accessor giả chứa logic để kiểm tra bộ phát hiện.
- `LayerBoundaryArchitectureTest` dùng ArchUnit kiểm tra hướng phụ thuộc của entity, controller, repository, mapper và vòng giữa các module.
- `EntityInheritanceArchitectureTest` kiểm tra kế thừa, khóa và các setter bị cấm trên các trường được bảo vệ.
- Test hồi quy bổ sung kiểm tra giới hạn tọa độ, cập nhật settings và gán permission.
- Backend CI chạy `mvn --batch-mode verify` khi thay đổi backend.

Kiểm tra cú pháp không chứng minh được mọi quy tắc nghiệp vụ. Review vẫn cần thiết cho initializer, tính đúng đắn của identity và việc kiểm tra quyền ở service.

## File liên quan

Các file Java dưới đây tính từ `src/be/src/main/java/com/lingolife/backend/`.

- `user/entity/User.java`
- `role/entity/Role.java`
- `profile/entity/PlayerProfile.java`
- `player/entity/PlayerSettings.java`
- `world/entity/Scene.java`
- `world/dto/response/SceneResponse.java`
- `world/domain/SceneBounds.java`
- `world/service/impl/WorldCatalogServiceImpl.java`
- `multiplayer/simulation/MovementValidator.java`
- `multiplayer/service/impl/WorldEntryServiceImpl.java`
- `profile/service/impl/PlayerProfileServiceImpl.java`
- `player/service/impl/PlayerSettingsServiceImpl.java`
- `role/service/RolePermissionService.java`
- `role/service/impl/RolePermissionServiceImpl.java`
- `role/config/RbacBootstrapRunner.java`
- `character/entity/CharacterAppearance.java`
- `character/entity/CharacterEquipment.java`
- `character/entity/PlayerCharacter.java`
- `checkpoint/entity/PlayerCheckpoint.java`
- `provisioning/service/PlayerProvisioningService.java`
- `provisioning/service/impl/PlayerProvisioningServiceImpl.java`
- `provisioning/dto/response/PlayerBootstrapResponse.java`
- `auth/controller/CognitoAuthController.java`
- `auth/service/CognitoAuthService.java`
- `auth/service/impl/CognitoAuthServiceImpl.java`

Test dưới `src/be/src/test/java/com/lingolife/backend/`.

- `EntityPurityArchitectureTest.java`
- `LayerBoundaryArchitectureTest.java`
- `EntityInheritanceArchitectureTest.java`
- `world/domain/SceneBoundsTest.java`
- `player/service/PlayerSettingsServiceTest.java`
- `role/service/RolePermissionServiceTest.java`
- `auth/service/CognitoAuthServiceTest.java`
- `multiplayer/MovementAndProtocolTest.java`
- `multiplayer/SpatialHashGridAndAoiTest.java`
- `multiplayer/MultiplayerProvisioningAndPersistenceIntegrationTest.java`

Quy tắc và CI được cập nhật tại `AGENTS.md`, `src/be/AGENTS.md`, `.github/copilot-instructions.md`, `docs/ARCHITECTURE.md` và `.github/workflows/backend-ci.yml`.

## Kết quả xác minh

- Trước refactor, `mvn test` thành công.
- Sau refactor, `mvn clean verify` thành công. Surefire chạy 48 test, 0 failure, 0 error, 0 skipped.
- Spotless, Checkstyle và ArchUnit đều qua trong Maven verify.
- Không kết nối PostgreSQL thật. Integration test hiện dùng H2. Không commit hoặc push.

Các kiểu runtime của multiplayer được đặt trong `multiplayer/domain` để phân biệt với JPA entity. Các import tương ứng được cập nhật trong `simulation`, `spatial`, `ws`, `checkpoint` và ba test multiplayer.
