<div align="center">

# 🌍 LingoLife — Maple Street 3D

**Thế giới 3D tương tác giúp luyện giao tiếp tiếng Anh trong các tình huống đời thực.**  
Đi dạo trên phố Maple Street, bước vào quán cà phê, vẫy taxi và trò chuyện trực tiếp với tài xế AI theo trình độ CEFR (`A1`–`C2`).

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=111" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Three.js-R3F-000000?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js & React Three Fiber" />
  <img src="https://img.shields.io/badge/Spring%20Boot-3.5-6DB33F?style=for-the-badge&logo=springboot&logoColor=white" alt="Spring Boot 3.5" />
  <img src="https://img.shields.io/badge/Java-21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java 21" />
  <img src="https://img.shields.io/badge/PostgreSQL-17-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 17" />
  <img src="https://img.shields.io/badge/Blender-3D%20Assets-F5792A?style=for-the-badge&logo=blender&logoColor=white" alt="Blender 3D" />
</p>

<br />

<img src="assets/blender/Maple.png" alt="Maple Street 3D World" width="100%" />

</div>

---

## 📸 Trải nghiệm thế giới 3D

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/blender/BrowserStreet.png" alt="Khám phá phố Maple Street" width="100%" />
      <br />
      <sub><b>1. Khám phá Maple Street</b> — Di chuyển góc nhìn thứ nhất (<code>WASD</code> + xoay camera) qua 6 địa điểm 3D: Maple House, Juniper Coffee, Maple Market, Sunny Diner, English School, Public Library.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/blender/Taxi-pickup.png" alt="Vẫy và lên taxi cùng Maya" width="100%" />
      <br />
      <sub><b>2. Vẫy & lên xe Maple Taxi</b> — Gọi xe từ vỉa hè, tương tác trực tiếp với xe 3D và tài xế Maya.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="assets/blender/Taxi-inside.png" alt="Trò chuyện tiếng Anh trong cabin taxi" width="100%" />
      <br />
      <sub><b>3. Giao tiếp trong cabin</b> — Nói bằng <b>Mic</b> hoặc nhập text, chọn cấp độ CEFR (<code>A1–C2</code>), bật/tắt bản dịch tiếng Việt và trao đổi tự nhiên cùng Ollama AI.</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/blender/Taxi-receipt.png" alt="Tổng kết chuyến đi và phản hồi ngữ pháp" width="100%" />
      <br />
      <sub><b>4. Phản hồi & tích điểm XP</b> — Theo dõi mục tiêu giao tiếp, từ vựng đã dùng, gợi ý sửa câu tự nhiên hơn và thanh toán tiền ảo khi kết thúc chuyến.</sub>
    </td>
  </tr>
</table>

---

## ✨ Tính năng chính

- **Thế giới 3D low-poly mượt mà**: Xây dựng bằng Blender (`.glb`) và render trực tiếp trên trình duyệt qua **Three.js + React Three Fiber**, hỗ trợ giao thông, âm thanh và nội thất từng tòa nhà.
- **Luyện hội thoại tình huống thực tế**: Hệ thống luật xác định cho các tình huống cốt lõi (chọn điểm đến, đổi lộ trình, hỏi giá cước/thời gian, dừng xe, thanh toán tiền mặt/thẻ) kết hợp **Ollama** cho hội thoại mở.
- **Nhận diện giọng nói & CEFR**: Hỗ trợ Web Speech API, điều chỉnh độ khó theo cấp độ `A1`–`C2` và phản hồi song ngữ Anh – Việt.
- **Kiến trúc sạch & kiểm thử tự động**: Monorepo tách biệt FE/BE, kiểm tra ranh giới kiến trúc bằng **ArchUnit**, định dạng code bằng **Spotless / Checkstyle / ESLint / Prettier** và quản lý schema bằng **Flyway**.

---

## 🏗️ Kiến trúc hệ thống

```mermaid
flowchart LR
    subgraph FE["src/fe — React 19 + Three.js / R3F"]
        UI["Features & UI\n(TaxiPanel, Voice, Zustand)"]
        Engine["3D Engine\n(Walk, Vehicles, Traffic, World)"]
        API["Infrastructure\n(HTTP Client)"]
        Engine <--> UI --> API
    end

    subgraph BE["src/be — Spring Boot 3.5 (com.lingolife.backend)"]
        Ctrl["Controller\n(/api/taxi/*)"]
        Svc["Service\n(TaxiService, GuestService, DriverAI, SessionRotation)"]
        Repo["Repository\n(JdbcTemplate / JdbcClient)"]
        Ctrl --> Svc --> Repo
    end

    DB[("PostgreSQL 17\n+ Flyway Migrations")]
    AI["Ollama\n(Local LLM)"]

    API <-->|REST + HttpOnly JWT Cookie| Ctrl
    Repo <--> DB
    Svc -.->|Optional Small Talk| AI
```

### Cấu trúc thư mục

```text
LingoLife/
├── assets/blender/        # File nguồn Blender (.blend), script dựng cảnh & ảnh render 3D
├── docs/                  # Tài liệu kiến trúc (ARCHITECTURE.md) và thiết kế auth
├── src/
│   ├── fe/                # Frontend React + TypeScript + Three.js / React Three Fiber
│   └── be/                # Backend Java 21 + Spring Boot (package com.lingolife.backend)
└── AGENTS.md              # Quy tắc kỹ thuật & kiến trúc dự án
```

---

## 🚀 Hướng dẫn chạy nhanh

### Yêu cầu môi trường
- **Node.js** 20+ & npm
- **Java 21** & **Maven 3.9+**
- **PostgreSQL 17**
- *(Tùy chọn)* **Ollama** (ví dụ `qwen3:0.6b`) cho hội thoại AI mở

### 1. Khởi chạy Backend (`src/be`)

Tạo database `LingoLife` trên PostgreSQL local và cấu hình file `src/be/.env`:

```dotenv
SERVER_ADDRESS=127.0.0.1
SERVER_PORT=8196

SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/LingoLife
SPRING_DATASOURCE_USERNAME=postgres
SPRING_DATASOURCE_PASSWORD=your_password

TAXI_JWT_SECRET=replace-with-at-least-32-byte-random-secret
TAXI_MAP=../fe/public/assets/3d/worlds/maple.json
TAXI_AI=http://127.0.0.1:11434
TAXI_MODEL=qwen3:0.6b
```

Chạy kiểm thử và khởi động server (Flyway tự động tạo toàn bộ bảng):

```bash
cd src/be
mvn verify
java -jar target/backend-1.0.jar
```

> Hoặc mở bằng **IntelliJ IDEA** và nhấn **Run** lớp `com.lingolife.backend.LingoLifeBackendApplication`.

### 2. Khởi chạy Frontend (`src/fe`)

```bash
cd src/fe
npm ci
npm run dev
```

Mở địa chỉ Vite hiển thị trong terminal (mặc định `http://localhost:5173`) để vào phố 3D Maple Street.

---

## ✅ Kiểm thử & Chất lượng

| Ứng dụng | Lệnh kiểm tra | Phạm vi |
| :--- | :--- | :--- |
| **Backend** (`src/be`) | `mvn verify` | JUnit 5, Spring Boot Integration, Flyway, **ArchUnit**, **Spotless**, **Checkstyle** |
| **Frontend** (`src/fe`) | `npm run lint && npm run format && npm run build && npm test` | ESLint, Prettier, TypeScript strict check, unit & map/traffic tests |
| **E2E Browser** (`src/fe`) | `npm run browser` / `npm run ride` | Playwright kiểm thử luồng 3D & chuyến đi thực tế |

---

## 📚 Tài liệu liên quan

- [Kiến trúc hệ thống (ARCHITECTURE.md)](docs/ARCHITECTURE.md)
- [Quy tắc kỹ thuật chung (AGENTS.md)](AGENTS.md)
- [Hướng dẫn Frontend & Maple Street](src/fe/README.md)
- [Hướng dẫn Backend & API](src/be/README.md)
- [Quy trình dựng tài nguyên 3D Blender](assets/blender/README.md)
