# Frontend — Hệ thống Ticket

Ứng dụng giao diện quản lý và xử lý ticket kết hợp agent.

## Cấu trúc thư mục (`src/` theo hướng Feature Modular)

```text
src/
├── feature/                  # Các module nghiệp vụ độc lập
│   └── dashboard/            # Khung điều hướng chính
│       ├── components/
│       │   ├── AppHeader.tsx
│       │   ├── DashboardShell.module.css
│       │   ├── DashboardShell.tsx
│       │   └── LeftSidebar.tsx
│       └── index.ts          # Public API của feature
├── components/               # UI components dùng chung giữa nhiều feature
│   └── NotFoundView.tsx
├── hooks/                    # Custom hooks dùng chung toàn ứng dụng
├── lib/                      # Hạ tầng dùng chung
│   ├── apiClient.ts
│   └── queryClient.ts
├── types/                    # Kiểu dữ liệu / domain contracts dùng chung
├── routes/                   # Khai báo route của TanStack Router
│   ├── __root.tsx
│   ├── -ApiErrorView.tsx
│   ├── _dashboard.tsx        # Layout route bọc DashboardShell (<Outlet />)
│   └── _dashboard/
│       ├── assigned.tsx
│       ├── index.tsx
│       ├── reports.tsx
│       ├── resolved.tsx
│       ├── settings.tsx
│       └── tickets.tsx
├── assets/                   # Tài nguyên tĩnh (ảnh, SVG, font)
├── index.css                 # Chỉ chứa biến CSS toàn cục (:root) và reset cơ bản
├── main.tsx                  # Entry point
├── router.tsx                # Khởi tạo TanStack Router
├── routeTree.gen.ts          # File tự sinh bởi TanStack Router (không sửa tay)
└── theme.ts                  # Cấu hình theme Mantine
```

### Cấu trúc chuẩn bên trong một feature

Mỗi module trong `src/feature/<ten-feature>/` chỉ tạo các thư mục con khi thực sự cần:

```text
src/feature/<ten-feature>/
├── api/          # Hàm gọi API riêng của feature
├── components/   # Component và *.module.css nội bộ của feature
├── hooks/        # Custom hooks nội bộ
├── queries/      # TanStack Query keys và query options
├── store/        # Zustand store riêng (nếu cần)
├── types/        # Kiểu dữ liệu TypeScript riêng
├── utils/        # Hàm tiện ích nội bộ
└── index.ts      # Public API — chỉ export những gì bên ngoài được phép dùng
```

### Nguyên tắc tổ chức module

- **Ranh giới rõ ràng:** Các file trong `src/routes/` hoặc feature khác chỉ được import từ `@/feature/<ten-feature>` (qua `index.ts`); Oxlint chặn cứng mọi import sâu `@/feature/*/*` bằng `no-restricted-imports`.
- **Cô lập CSS theo feature:** `src/index.css` chỉ giữ design tokens (`:root`) và reset chung. Style riêng của từng feature viết bằng CSS Modules (`*.module.css`) ngay trong feature để tránh merge conflict khi nhiều người/agent cùng code.
- **Route mỏng & Layout dùng chung:** Các trang nằm trong dashboard chỉ cần tạo file mới dưới `src/routes/_dashboard/` để tự kế thừa `DashboardShell` mà không phải sửa lại shell; không đặt logic nghiệp vụ nặng trực tiếp trong route.
- **Đẩy lên tầng chung khi có từ 2 feature dùng chung:** Component, hook, hạ tầng hoặc kiểu dữ liệu dùng lặp được tách ra `src/components/`, `src/hooks/`, `src/lib/` hoặc `src/types/`.
- **Giới hạn kích thước & độ lồng:** Oxlint ép tối đa 3 tầng lồng logic (`max-depth: 3`) và tối đa 250 dòng code thực cho file `.tsx` (`max-lines: 250`).
