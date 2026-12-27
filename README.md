<a id="top"></a>

<div align="center">

<img src="docs/assets/lifelingo-banner.svg" alt="LifeLingo — Interactive 3D English Immersion World" width="100%" />

<br />

[![LifeLingo CI](https://github.com/baonoob1011/LingoLife/actions/workflows/backend-ci.yml/badge.svg?branch=dev)](https://github.com/baonoob1011/LingoLife/actions/workflows/backend-ci.yml)
[![Frontend CI/CD (Vercel)](https://github.com/baonoob1011/LingoLife/actions/workflows/fe-vercel-cd.yml/badge.svg?branch=main)](https://github.com/baonoob1011/LingoLife/actions/workflows/fe-vercel-cd.yml)
![React 19](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=61dafb)
![TypeScript 5.8](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Three.js 0.180](https://img.shields.io/badge/Three.js-0.180-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Spring Boot 4.2.1](https://img.shields.io/badge/Spring%20Boot-4.2.1-6db33f?style=flat-square&logo=springboot&logoColor=white)
![Java 21](https://img.shields.io/badge/Java-21-ed8b00?style=flat-square&logo=openjdk&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169e1?style=flat-square&logo=postgresql&logoColor=white)

<p>
  <a href="#gioi-thieu">Giới thiệu</a> ·
  <a href="#tinh-nang">Tính năng</a> ·
  <a href="#anh-chup-man-hinh-3d">Ảnh chụp 3D</a> ·
  <a href="#tech-stack">Tech Stack</a> ·
  <a href="#kien-truc-he-thong">Kiến trúc</a> ·
  <a href="#multiplayer-va-npc">Multiplayer & NPC</a> ·
  <a href="#huong-dan-chay-du-an">Chạy dự án</a> ·
  <a href="#testing">Testing</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

</div>

---

<a id="gioi-thieu"></a>

## Giới thiệu

**LifeLingo** là ứng dụng học tiếng Anh nhập vai trong không gian thành phố 3D (**Maple City / Maple Street**) chạy trực tiếp trên trình duyệt. Người học điều khiển nhân vật di chuyển giữa các tuyến phố và bước vào không gian nội thất 3D của các cửa hàng để luyện giao tiếp tiếng Anh theo ngữ cảnh đời thực, kết hợp đồng bộ nhiều người chơi theo thời gian thực qua WebSocket và hệ thống quản trị phân quyền.

Dự án được tổ chức theo mô hình monorepo gồm hai ứng dụng build độc lập:

- **`src/fe`**: Frontend 3D bằng React 19, TypeScript, Three.js / React Three Fiber và Vite 7.
- **`src/be`**: Backend Modular Monolith bằng Java 21, Spring Boot 4.2.1, PostgreSQL 17, AWS Cognito và WebSocket.

---

<a id="tinh-nang"></a>

## Tính năng

### Thế giới 3D Maple City
- **35 tòa nhà** trên **4 khu vực**, tổng cộng **36 scene** (1 cảnh ngoài trời Maple Street và 35 nội thất tòa nhà) có metadata và cổng vào (`E`) được catalog hóa từ backend.
- Hệ thống đèn tín hiệu giao thông, phương tiện di chuyển theo làn, chu kỳ ngày/đêm, spatial culling và streaming tài nguyên 3D (`.glb`).
- **MiniMap & WorldMap 3D**: bản đồ trực giao theo thời gian thực, tìm kiếm/lọc địa điểm theo danh mục và dẫn đường A* trên vỉa hè.

### Không gian tương tác đã triển khai
- **Juniper Coffee (`cafe`)**: gọi đồ tại quầy với Barista Leo hoặc tại bàn với Server Maya, xem thẻ từ vựng qua vật thể 3D, nhạc nền Lo-Fi và hội thoại ambient.
- **CGV / Maple Cinema (`cinema`)**: mặt tiền, sảnh, 3 phòng chiếu với 60 ghế mỗi phòng và điều khiển màn chiếu bằng phím `P`.
- **Station Gas Bá Dơ (`gas-station`)**: quy trình gọi gas, giao hàng và học từ vựng (FE v1.2).
- **Maple Taxi & GrabBike**: di chuyển trong thành phố, luyện hội thoại trong cabin theo cấp độ `A1–C2` bằng Web Speech API hoặc văn bản, tổng kết chuyến đi và gợi ý phản hồi (tùy chọn kết nối Ollama).
- **Cơ sở nội thất khác**: đã dựng nền tương tác cho `fast-food`, `pharmacy` và `store`.

### Tài khoản, Phân quyền & Quản trị
- **Xác thực AWS Cognito**: đăng ký, xác thực email, gửi lại mã, đăng nhập, làm mới access token qua `HttpOnly` refresh cookie, quên/đặt lại mật khẩu và đồng bộ hồ sơ người chơi (`provisioning`).
- **RBAC theo Permission**: kiểm soát truy cập bằng `@PreAuthorize("hasAuthority(...)")` cho các vai trò hệ thống (`PLAYER`, `ADMIN`) và đồng bộ nhóm với AWS Cognito Groups.
- **Admin Portal & Hồ sơ người chơi**: quản lý người dùng, vai trò, quyền hạn; tùy chỉnh tên nhân vật, chọn avatar 3D và lưu cài đặt cá nhân (`audio`, `control`, `language`).

### Điều khiển trong game

| Phím / Thao tác | Chức năng |
| :--- | :--- |
| `W` `A` `S` `D` hoặc `↑` `↓` | Di chuyển ngoài phố và bên trong tòa nhà |
| `Shift` | Chạy nhanh |
| `←` `→` hoặc kéo chuột | Xoay góc nhìn camera |
| `Space` | Nhảy / đứng dậy khi đang ngồi |
| `E` | Tương tác (vào/ra tòa nhà, nói chuyện NPC, vẫy taxi, ngồi ghế, xem vật thể) |
| `F` / `G` | Uống nước / ăn bánh trong Juniper Coffee |
| `P` | Mở điều khiển màn chiếu trong phòng chiếu phim |
| `Esc` | Đóng bảng hội thoại / thẻ từ vựng / bảng điều khiển |

---

<a id="anh-chup-man-hinh-3d"></a>

## Ảnh chụp màn hình 3D

<img src="assets/blender/Maple.png" alt="Toàn cảnh thành phố 3D Maple Street" width="100%" />

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/blender/BrowserStreet.png" alt="Góc nhìn thứ nhất trên Maple Street" width="100%" />
      <br />
      <sub><b>Maple Street</b> — Góc nhìn thứ nhất, giao thông, đèn tín hiệu và MiniMap 3D.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/blender/BrowserCafe.png" alt="Nội thất quán Juniper Coffee" width="100%" />
      <br />
      <sub><b>Juniper Coffee</b> — Quầy pha chế, chỗ ngồi, vật thể từ vựng 3D và hội thoại ambient.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/blender/Taxi-pickup.png" alt="Vẫy và lên xe taxi" width="100%" />
      <br />
      <sub><b>Maple Taxi</b> — Vẫy xe từ vỉa hè và lên cabin.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/blender/Taxi-inside.png" alt="Luyện giao tiếp trong cabin taxi" width="100%" />
      <br />
      <sub><b>Hội thoại trong cabin</b> — Hỗ trợ Mic (Web Speech API) hoặc text theo cấp độ A1–C2.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/blender/Taxi-receipt.png" alt="Tổng kết chuyến đi" width="100%" />
      <br />
      <sub><b>Tổng kết chuyến đi</b> — Mục tiêu giao tiếp đã đạt và gợi ý diễn đạt tự nhiên.</sub>
    </td>
    <td width="50%" align="center">
      <img src="src/fe/cinema-review/auditorium.jpg" alt="Phòng chiếu phim 3D" width="100%" />
      <br />
      <sub><b>Cinema 3D</b> — Không gian phòng chiếu và màn hình lớn trong game.</sub>
    </td>
  </tr>
</table>

<details>
  <summary>Xem thêm ảnh khu vực rạp chiếu phim (Mặt tiền · Sảnh · Màn chiếu)</summary>
  <br />
  <table>
    <tr>
      <td width="33%" align="center">
        <img src="src/fe/cinema-review/marquee.jpg" alt="Mặt tiền rạp chiếu phim" width="100%" />
        <sub>Mặt tiền rạp chiếu phim</sub>
      </td>
      <td width="33%" align="center">
        <img src="src/fe/cinema-review/lobby.jpg" alt="Sảnh rạp chiếu phim" width="100%" />
        <sub>Sảnh rạp chiếu phim</sub>
      </td>
      <td width="33%" align="center">
        <img src="src/fe/cinema-review/screen.jpg" alt="Màn chiếu phim 3D" width="100%" />
        <sub>Góc nhìn từ ghế khán giả</sub>
      </td>
    </tr>
  </table>
</details>

---

<a id="tech-stack"></a>

## Tech Stack

| Thành phần | Công nghệ sử dụng |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.8, Vite 7, Tailwind CSS 4, Radix UI / shadcn, Zustand 5, TanStack Query 5, React Hook Form + Zod 4, Recharts |
| **3D Engine & Assets** | Three.js `0.180`, React Three Fiber `9`, Blender (`.blend` / `.glb`), PBR textures |
| **Backend** | Java 21, Spring Boot `4.2.1` (Web MVC, WebSocket, Data JPA, OAuth2 Resource Server, Cache/Caffeine), Lombok, MapStruct `1.6.3`, Springdoc OpenAPI `3.3.1` |
| **Database & Auth** | PostgreSQL 17 (JPA code-first + `schema-extras.sql`), AWS Cognito (`cognitoidentityprovider` SDK v2), H2 (test) |
| **Testing & Quality** | JUnit 5, ArchUnit `1.4.2`, Spotless, Checkstyle, PMD/CPD, SpotBugs, JaCoCo, ESLint 9, Prettier 3.5, Madge, Node Test Runner, Playwright |
| **CI/CD & Security** | GitHub Actions (`backend-ci.yml`, `fe-vercel-cd.yml`), Vercel, Gitleaks, OSV-Scanner, CodeQL |

---

<a id="kien-truc-he-thong"></a>

## Kiến trúc hệ thống

```mermaid
flowchart LR
    subgraph FE["src/fe — React 19 + TypeScript + Three.js / R3F"]
        direction TB
        UI["Features & UI\nAuth • Admin • City • Cafe • Cinema\nGas • Taxi • GrabBike • Map • Settings"]
        Engine["3D Engine\nWalk • Traffic • Portals • Streaming\nSpatial Culling • NPC Interpolation"]
        Net["Transport\nHTTP Client (/api/*) • WorldSocket (/api/ws/world)"]
        UI <--> Engine
        UI --> Net
        Engine --> Net
    end

    subgraph BE["src/be — Spring Boot 4.2.1 (Java 21, context-path: /api)"]
        direction TB
        API["REST Controllers\n/auth • /admin • /avatars • /player\n/world • /worlds • /buildings"]
        WS["Multiplayer & NPC Runtime\nWebSocket (/ws/world) • GameLoop (20 TPS)\nSpatialHashGrid AOI • NpcSimulation"]
        SVC["Feature Services & Security\nCognito Auth • RBAC Permissions\nWorld/Building/NPC Catalog • Checkpoints"]
        REPO["JPA Repositories\nHibernate ddl-auto: update"]
        API --> SVC
        WS --> SVC
        SVC --> REPO
    end

    DB[("PostgreSQL 17\nCode-first JPA + schema-extras.sql")]
    COG["AWS Cognito\nUser Pool • JWT • Groups"]
    OLLAMA["Ollama (Optional)\nLocal LLM for Taxi"]

    Net <-->|"REST JSON + Bearer JWT / Refresh Cookie"| API
    Net <-->|"WebSocket + Single-use Ticket"| WS
    REPO <--> DB
    SVC <--> COG
    SVC -.->|"Optional"| OLLAMA
```

---

<a id="cau-truc-thu-muc"></a>

## Cấu trúc thư mục

```text
LingoLife/
├── .github/workflows/          # CI (backend-ci.yml) và Frontend Vercel CD (fe-vercel-cd.yml)
├── assets/                     # File nguồn Blender (.blend), texture thương hiệu và ảnh render 3D
├── docs/
│   ├── ARCHITECTURE.md         # Tài liệu kiến trúc tổng thể
│   ├── LINGOLIFE_SHOPS_SRS.md  # Quy chuẩn nền tảng cho toàn bộ gian hàng
│   ├── COFFEE_SHOP_SRS.md      # SRS mẫu #0 (Juniper Coffee)
│   ├── npc-world-seed.md       # Thiết kế & inventory hệ thống NPC World Seed
│   ├── database/               # Schema DBML, constraints SQL và script kiểm tra
│   └── shops/                  # Bộ SRS Wave 1 (#01–#12) và bảng theo dõi tiến độ
├── src/
│   ├── fe/                     # Ứng dụng Frontend (React 19 + R3F + Vite 7)
│   │   ├── public/assets/      # Tài nguyên 3D (.glb), textures, HDRI
│   │   ├── src/contracts/      # Hợp đồng dữ liệu World & NPC
│   │   ├── src/engine/         # Core 3D: city, cinema, gas, map, spatial, streaming, store
│   │   ├── src/features/       # Nghiệp vụ UI: auth, admin, city, cinema, gas, grabbike, map, multiplayer, pharmacy, settings, store, taxi, world
│   │   ├── src/infrastructure/ # API client và transport helpers
│   │   └── tests/              # Unit/architecture tests (*.mjs) & Playwright scripts (*.js)
│   └── be/                     # Ứng dụng Backend (Java 21 + Spring Boot 4.2.1)
│       └── src/main/java/com/lingolife/backend/
│           ├── admin/          # Quản trị người dùng, vai trò, đồng bộ Cognito Groups
│           ├── auth/           # Xác thực AWS Cognito, SecurityConfig, JWT & refresh cookie
│           ├── avatar/         # Danh mục avatar 3D
│           ├── checkpoint/     # Lưu vị trí/scene người chơi
│           ├── common/         # BaseController, BaseEntity, ApiResponse, GlobalExceptionHandler
│           ├── multiplayer/    # WebSocket /api/ws/world, GameLoop, AOI grid, ticket auth
│           ├── npc/            # Seed & catalog 80 NPC, mô phỏng lộ trình vỉa hè
│           ├── permission/     # Định nghĩa & bootstrap mã quyền (PermissionCodes)
│           ├── player/         # Cài đặt người chơi
│           ├── profile/        # Hồ sơ nhân vật
│           ├── provisioning/   # Khởi tạo dữ liệu người chơi lần đầu
│           ├── role/           # Vai trò hệ thống & bootstrap RBAC
│           ├── user/           # Entity User & CurrentUserService
│           └── world/          # World, Zone, Building, Entrance, Scene, SpawnPoint
└── AGENTS.md                   # Quy tắc kiến trúc, SRS gate và tiêu chuẩn kỹ thuật
```

---

<a id="multiplayer-va-npc"></a>

## Multiplayer và NPC

### Multiplayer thời gian thực (`src/be/.../multiplayer`)
- Người chơi gọi `POST /api/world/enter` (yêu cầu quyền `WORLD_ENTER`) để xác thực checkpoint và nhận **single-use WebSocket ticket** (TTL mặc định `30s`) kèm `wsPath` (`/api/ws/world`).
- Backend vận hành vòng lặp mô phỏng **20 TPS** (`MP_SIMULATION_TPS=20`) và phát snapshot ở tần số **12 Hz** (`MP_SNAPSHOT_HZ=12`).
- Phân vùng không gian bằng **Spatial Hash Grid** (`cell=32m`, bán kính AOI vào `60m` / ra `75m`, giới hạn trục dọc `12m`) để chỉ gửi trạng thái người chơi lân cận trong cùng scene.
- Checkpoint vị trí được flush định kỳ vào PostgreSQL (`MP_CHECKPOINT_FLUSH_MS=30000`) thay vì ghi mỗi tick.

### Hệ thống NPC (`src/be/.../npc`, `docs/npc-world-seed.md`)
- `NpcBootstrapServiceImpl` seed idempotent từ `src/be/src/main/resources/db/npcs.json` (có advisory lock trên PostgreSQL): **80 NPC**, **51 vai trò**, **80 `NPC_SPAWN` points** trên **36 scene** (24 NPC ngoài trời Maple Street + 56 NPC trong 35 tòa nhà).
- **12 pedestrian ngoài trời** đang hoạt động và di chuyển theo lộ trình vỉa hè (`npc_waypoints`, `npc_routines`, `npc_routine_steps`) được `NpcSimulationServiceImpl` tính toán trong RAM; không ghi tọa độ xuống DB theo từng tick.
- REST API `GET /api/worlds/{worldId}/scenes/{sceneId}/npcs` và `GET /api/worlds/{worldId}/scenes/code/{sceneCode}/npcs` (yêu cầu quyền `WORLD_ENTER`) cung cấp danh mục NPC theo scene; WebSocket `GameLoop` phát `NPC_SNAPSHOT` lọc theo scene để Frontend nội suy chuyển động ổn định theo ID.

---

<a id="huong-dan-chay-du-an"></a>

## Hướng dẫn chạy dự án

### Yêu cầu môi trường

| Công cụ | Phiên bản | Mục đích |
| :--- | :--- | :--- |
| **Node.js & npm** | `22` (theo CI) / `20+` | Chạy Frontend Vite và kiểm thử FE |
| **Java (JDK)** | `21` | Chạy Backend Spring Boot |
| **Maven** | `3.9+` | Build, kiểm tra format/lint và chạy test BE |
| **PostgreSQL** | `17` | Lưu dữ liệu ứng dụng (Hibernate tự cập nhật schema theo JPA entities) |
| **AWS Cognito** | User Pool đã cấu hình | Xác thực JWT & quản lý tài khoản |

### 1. Khởi chạy PostgreSQL

Bạn có thể dùng PostgreSQL 17 sẵn có trên máy (cấu hình qua `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`) hoặc khởi tạo nhanh cluster cục bộ trên Windows PowerShell trong thư mục `src/be`:

```powershell
cd src/be
. ./local.ps1
```

Script tạo cluster riêng tại `%LOCALAPPDATA%/LingoLife/MapleTaxi/pg` lắng nghe loopback ở cổng `55476`.

### 2. Cấu hình và chạy Backend (`src/be`)

Tạo tệp `src/be/.env` (được Spring nạp tự động qua `spring.config.import` trong `application.yml`) với các biến môi trường cần thiết:

```properties
SPRING_DATASOURCE_URL=jdbc:postgresql://127.0.0.1:5432/lingolife
SPRING_DATASOURCE_USERNAME=postgres
SPRING_DATASOURCE_PASSWORD=your_password

AUTH_COOKIE_NAME=lifelingo_refresh
AUTH_COOKIE_PATH=/api/auth
AUTH_COOKIE_SAME_SITE=Lax
AUTH_COOKIE_SECURE=false
AUTH_REFRESH_LIFETIME_DAYS=30

COGNITO_REGION=ap-southeast-1
COGNITO_USER_POOL_ID=your_user_pool_id
COGNITO_CLIENT_ID=your_client_id
COGNITO_CLIENT_SECRET=your_client_secret
COGNITO_ISSUER=https://cognito-idp.ap-southeast-1.amazonaws.com/your_user_pool_id
COGNITO_JWK_SET_URI=https://cognito-idp.ap-southeast-1.amazonaws.com/your_user_pool_id/.well-known/jwks.json
```

Chạy ứng dụng:

```bash
cd src/be
mvn spring-boot:run
```

Backend phục vụ dưới context-path `/api` (mặc định `http://localhost:8080/api`). Tài liệu Swagger UI khả dụng tại `http://localhost:8080/api/swagger-ui.html` (tắt bằng `API_DOCS_ENABLED=false`).

### 3. Cấu hình và chạy Frontend (`src/fe`)

```bash
cd src/fe
npm ci
npm run dev
```

Mặc định Vite chạy tại `http://localhost:5173` và tự proxy các đường dẫn `/api/*` cũng như `/api/ws` tới `http://127.0.0.1:8080` (có thể đổi bằng `VITE_BACKEND_PROXY` hoặc đặt `VITE_API_BASE_URL` theo mẫu `src/fe/.env.example`).

---

<a id="testing"></a>

## Testing

### Backend (`src/be`)

```bash
cd src/be
mvn spotless:check checkstyle:check
mvn verify
```

Phạm vi kiểm thử backend gồm:
- **Unit & Integration tests**: JUnit 5, Spring Boot MockMvc, H2 in-memory và PostgreSQL integration (dùng `TEST_DATABASE_URL`, `TEST_DATABASE_USERNAME`, `TEST_DATABASE_PASSWORD`).
- **7 bộ ArchUnit architecture tests**:
  - `ControllerMappingArchitectureTest` (cấm lặp `/api`, bắt buộc đưa prefix chung lên `@RequestMapping` ở đầu class)
  - `ControllerPermissionArchitectureTest` (bắt buộc phân quyền theo `hasAuthority(...)`)
  - `LayerBoundaryArchitectureTest`, `DtoPlacementArchitectureTest`, `EntityInheritanceArchitectureTest`, `EntityPurityArchitectureTest`, `AuthArchitectureTest`.
- **CI Static Analysis & Security** (`.github/workflows/backend-ci.yml`): Spotless, Checkstyle, PMD + baseline, CPD, SpotBugs + baseline, JaCoCo, Gitleaks, OSV-Scanner và CodeQL.

### Frontend (`src/fe`)

```bash
cd src/fe
npm run format
npm run check:lint-baseline
npm run typecheck
npm run check:cycles
npm run check:api-urls
npm test
npm run build
```

Ngoài ra dự án có các script kiểm thử trình duyệt bằng Playwright (`npm run browser`, `npm run ride` và các script `tests/verify-*.js`).

---

<a id="roadmap"></a>

## Roadmap

Tiến độ triển khai gian hàng được theo dõi tập trung tại [docs/shops/README.md](docs/shops/README.md) theo định hướng **SRS-first**:

- **Đang hoàn thiện (Baseline & Partial Wave 1)**
  - **#00 Juniper Coffee (`cafe`)**: đã hoàn thiện FE v2.11; hoàn tất kiểm thử thực tế proximity preload và đồng bộ PostgreSQL.
  - **#03 Maple Burger Co. (`fast-food`)**: đã có nền cơ bản; hoàn thiện luồng học theo SRS v1.0.
  - **#11 CGV Cinemas (`cinema`)**: đã có sảnh và 3 phòng chiếu × 60 ghế; bổ sung vé phía máy chủ, đồng bộ phim và NPC tương tác.
  - **#12 Station Gas Bá Dơ (`gas-station`)**: đã hoàn thiện FE v1.2; triển khai phần Backend tương ứng.
- **Wave 1 MVP — SRS v1.0 Ready (Chờ triển khai)**
  - `FNB_SHOP`: **#01 Maple Hearth Bakery**, **#02 Scoop & Cone Creamery**, **#04 Brick Oven Pizza House**, **#05 Sunny Diner**.
  - `RETAIL_SHOP`: **#06 Corner Mart 24/7**, **#07 Oakleaf Bookstore**, **#08 Bloom & Stem Florist**.
  - `SERVICE_DESK`: **#09 Maple Public Library**, **#10 Maple Visitor Center**.
- **Wave 2 / Wave 3 Backlog**
  - Mở rộng nội thất và kịch bản học tập cho các địa điểm hiện mới tích hợp mặt tiền và điểm đến trên bản đồ (`gift-shop`, `medical-clinic`, `dental-clinic`, `taxi-stand`).

---

## Tài liệu tham khảo

| Tài liệu | Nội dung |
| :--- | :--- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Kiến trúc tổng thể và ranh giới module |
| [docs/LINGOLIFE_SHOPS_SRS.md](docs/LINGOLIFE_SHOPS_SRS.md) | Quy chuẩn nền tảng cho các gian hàng |
| [docs/shops/README.md](docs/shops/README.md) | Danh mục & trạng thái SRS gian hàng Wave 1 |
| [docs/npc-world-seed.md](docs/npc-world-seed.md) | Thiết kế catalog và mô phỏng NPC toàn thành phố |
| [AGENTS.md](AGENTS.md) | Quy tắc kỹ thuật và quy trình kiểm soát chất lượng |

<div align="center">
  <br />
  <a href="#top">Quay lại đầu trang</a>
</div>
