# LingoLife

Maple Street là ứng dụng React TypeScript trong `src/fe`. Backend Taxi chạy bằng Spring Boot trong `src/be`.

- `src/fe` dành cho React TypeScript và engine 3D.
- `src/be` dành cho Java Spring Boot.
- [Kiến trúc](docs/ARCHITECTURE.md) mô tả cấu trúc dự kiến và hướng phụ thuộc.
- Đọc [quy tắc chung](AGENTS.md) và AGENTS.md trong ứng dụng trước khi thay đổi.

Từ thư mục gốc repository, chạy frontend bằng các lệnh sau.

```bash
cd src/fe
npm ci
npm run dev
```

Mở địa chỉ Vite in ra trong terminal. Xem [hướng dẫn Maple Street](src/fe/README.md) để chạy API Taxi và kiểm thử.
