# Frontend: ManageEngine & Agent Workflow

Ứng dụng giao diện quản lý và xử lý ticket kết hợp agent.

Bản hiện tại là demo trên dữ liệu giả lập, không cần backend hay API key:

```bash
pnpm install
pnpm dev
```

| Lệnh                               | Việc làm                  |
| ---------------------------------- | ------------------------- |
| `pnpm test`                        | Chạy test                 |
| `pnpm lint` và `pnpm format:check` | Kiểm tra mã               |
| `pnpm build`                       | Kiểm tra kiểu và đóng gói |

Tài liệu: [kiến trúc](../docs/ARCHITECTURE.md), [Mock API](../docs/MOCK_API.md), [Agent và Workflow](../docs/AGENT_WORKFLOW.md), [hướng dẫn phát triển](../docs/DEVELOPMENT_GUIDE.md).

## Cấu trúc mã nguồn (`src/` theo hướng Feature Modular)

Toàn bộ mã của bản demo nằm trong `frontend/src`.

```text
src/
├── feature/                  # Các module nghiệp vụ độc lập
│   ├── dashboard/            # Khung điều hướng, tìm kiếm chung, thông báo
│   ├── tickets/              # Danh sách, chi tiết và form ticket
│   ├── agents/               # Agent và lượt chạy
│   ├── workflows/            # Workflow Designer
│   ├── my-work/              # Trang Việc của tôi
│   ├── demo/                 # Bảng Điều khiển demo và khôi phục dữ liệu
│   ├── reports/              # Tổng quan và Báo cáo
│   └── settings/             # Giao diện và dữ liệu demo
├── components/               # UI components dùng chung giữa nhiều feature
├── hooks/                    # Custom hooks dùng chung toàn ứng dụng
├── lib/                      # Hạ tầng và luật nghiệp vụ dùng chung
├── automation/               # Luật thuần của xử lý tự động
├── types/                    # Kiểu dữ liệu / domain contracts dùng chung
├── mocks/                    # API giả lập, chỉ tải khi mock đang bật
├── routes/                   # Khai báo route của TanStack Router
├── test/                     # Cấu hình và tiện ích cho test
├── index.css                 # Chỉ chứa biến CSS toàn cục (:root) và reset cơ bản
├── main.tsx                  # Entry point
├── router.tsx                # Khởi tạo TanStack Router
├── routeTree.gen.ts          # File tự sinh bởi TanStack Router (không sửa tay)
└── theme.ts                  # Cấu hình theme Mantine
```

### Thư mục và trách nhiệm

| Thư mục              | Trách nhiệm                                                                                                                | Không được làm                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `routes/`            | Khai báo đường dẫn, đọc tham số URL, gọi trang tương ứng                                                                   | Chứa nghiệp vụ                                                |
| `feature/dashboard/` | Khung trang: thanh bên, đầu trang, tìm kiếm chung, thông báo                                                               | Biết chi tiết ticket hay Agent                                |
| `feature/tickets/`   | Danh sách, chi tiết, form và mọi thao tác trên ticket                                                                      | Gọi thẳng vào mã của feature khác                             |
| `feature/agents/`    | Danh sách, chi tiết, cấu hình Agent và lượt chạy                                                                           |                                                               |
| `feature/workflows/` | Danh sách workflow và Workflow Designer                                                                                    |                                                               |
| `feature/my-work/`   | Trang Việc của tôi                                                                                                         |                                                               |
| `feature/demo/`      | Bảng Điều khiển demo và nút khôi phục dữ liệu                                                                              | Chứa luật nghiệp vụ                                           |
| `feature/reports/`   | Trang Tổng quan và Báo cáo                                                                                                 |                                                               |
| `feature/settings/`  | Giao diện sáng tối, kịch bản demo, khôi phục dữ liệu                                                                       |                                                               |
| `components/`        | Thành phần dùng ở từ hai feature: bảng, huy hiệu, biểu đồ, hộp thoại                                                       | Gọi API của một feature                                       |
| `hooks/`             | `useApiMutation`, `useLiveRefresh`, `useNow`                                                                               |                                                               |
| `lib/`               | API client, luật ticket, luật workflow, danh mục Agent, định dạng                                                          | Phụ thuộc React, trừ các query dùng chung                     |
| `automation/`        | Luật thuần của xử lý tự động: quyết định, trạng thái, hàng đợi, thử lại, chọn người, hợp đồng của phần đọc hiểu và công cụ | Đọc cơ sở dữ liệu, gọi đồng hồ, phụ thuộc React hoặc `mocks/` |
| `types/`             | Kiểu dữ liệu chung giữa giao diện và API                                                                                   |                                                               |
| `mocks/`             | API giả lập, dữ liệu mẫu, bộ mô phỏng                                                                                      | Bị giao diện import trực tiếp                                 |

### Cấu trúc chuẩn bên trong một feature

Mỗi module trong `src/feature/<ten-feature>/` chỉ tạo các thư mục con khi thực sự cần:

```text
src/feature/<ten-feature>/
├── api/          # Hàm gọi API riêng của feature
├── components/   # Component và *.module.css nội bộ của feature
├── hooks/        # Custom hooks nội bộ / thao tác dùng ở nhiều màn hình
├── queries/      # TanStack Query keys và query options
├── store/        # Zustand store riêng (nếu cần)
├── types/        # Kiểu dữ liệu TypeScript riêng
├── utils/        # Hàm thuần: đọc URL, kiểm tra form, tiện ích nội bộ
└── index.ts      # Public API — chỉ export những gì bên ngoài được phép dùng
```

Trang chi tiết ticket (`feature/tickets/`) có thêm thư mục `components/automation/` cho ba tab Xử lý AI, Vấn đề và Chuyển giao.

Phần điều phối nằm trong `mocks/automation/`:

| Tệp                                 | Trách nhiệm                                                 |
| ----------------------------------- | ----------------------------------------------------------- |
| `events.ts`                         | Cửa nhận mọi sự kiện của ticket                             |
| `orchestrator.ts`                   | Hàng đợi, khởi động lượt chạy, bước kế tiếp, lỗi và thử lại |
| `commands.ts`                       | Thao tác của kỹ thuật viên trên ticket và vấn đề            |
| `handoff.ts`                        | Chuyển người, chọn kỹ thuật viên, thông báo                 |
| `ticketOutcome.ts`                  | Trạng thái ticket, phản hồi cuối, tự đóng                   |
| `processStore.ts`                   | Đọc và đổi trạng thái tiến trình, vấn đề, nhật ký           |
| `issueFactory.ts`, `jobPlan.ts`     | Tạo vấn đề, dựng kế hoạch cho từng lượt chạy                |
| `mockBrain.ts`, `simulatedTools.ts` | Phần đọc hiểu và công cụ giả lập                            |
| `dependencies.ts`                   | Nơi chọn bản giả lập hay bản thật                           |
| `views.ts`                          | Dữ liệu trả cho màn hình                                    |
| `demoScenarios.ts`                  | 12 kịch bản trình diễn                                      |

## Quan hệ giữa các module

```mermaid
flowchart TD
  Routes[routes] --> Reports[reports]
  Routes --> Tickets[tickets]
  Routes --> Agents[agents]
  Routes --> Workflows[workflows]
  Routes --> Settings[settings]
  Routes --> MyWork[my-work]
  Routes --> Dashboard[dashboard]
  Reports --> Tickets
  Reports --> Agents
  Tickets --> Workflows
  Tickets --> Agents
  Workflows --> Agents
  Dashboard --> Demo[demo]
  Settings --> Demo
  Tickets --> Shared[components, hooks, lib, types]
  Agents --> Shared
  Workflows --> Shared
  Reports --> Shared
  Settings --> Shared
  Dashboard --> Shared
  MyWork --> Shared
  Demo --> Shared
  Tickets --> Rules[automation]
  Shared -.nạp khi chạy.-> Mocks[mocks]
  Mocks --> Rules
```

Mũi tên chỉ đi một chiều. `agents` không import `workflows`: tab Workflow trên trang Agent do route truyền vào qua thuộc tính `workflowPanel`.

## Nguyên tắc tổ chức và quy tắc được công cụ kiểm tra

- **Ranh giới rõ ràng:** Các file trong `src/routes/` hoặc feature khác chỉ được import từ `@/feature/<ten-feature>` (qua `index.ts`); Oxlint chặn cứng mọi import sâu `@/feature/*/*` bằng `no-restricted-imports`.
- **Cô lập CSS theo feature:** `src/index.css` chỉ giữ design tokens (`:root`) và reset chung. Style riêng của từng feature viết bằng CSS Modules (`*.module.css`) ngay trong feature để tránh merge conflict khi nhiều người/agent cùng code.
- **Route mỏng & Layout dùng chung:** Các trang nằm trong dashboard chỉ cần tạo file mới dưới `src/routes/_dashboard/` để tự kế thừa `DashboardShell` mà không phải sửa lại shell; không đặt logic nghiệp vụ nặng trực tiếp trong route.
- **Đẩy lên tầng chung khi có từ 2 feature dùng chung:** Component, hook, hạ tầng hoặc kiểu dữ liệu dùng lặp được tách ra `src/components/`, `src/hooks/`, `src/lib/` hoặc `src/types/`.
- **Giới hạn kích thước & độ lồng:** Oxlint ép tối đa 3 tầng lồng logic (`max-depth: 3`) và tối đa 250 dòng code thực cho file `.tsx` (`max-lines: 250`).
- **Tách export component:** Tệp xuất component không xuất thêm thứ khác, nên các hàm mở hộp thoại nằm ở tệp riêng như `openArticle.tsx`.
- **File tự sinh:** Không sửa tay `src/routeTree.gen.ts`.

## Đường dẫn

| Đường dẫn                                              | Màn hình                                           |
| ------------------------------------------------------ | -------------------------------------------------- |
| `/`                                                    | Tổng quan                                          |
| `/tickets`, `/resolved`                                | Danh sách ticket với bộ lọc khác nhau              |
| `/assigned`                                            | Việc của tôi                                       |
| `/tickets/create`, `/tickets/:id`, `/tickets/:id/edit` | Tạo, xem, sửa ticket                               |
| `/agents`, `/agents/create`, `/agents/:id`             | Danh sách, tạo, chi tiết Agent                     |
| `/agents/activity`                                     | Hoạt động: Agent đang chạy, hàng đợi, bộ điều phối |
| `/agents/runs`                                         | Lịch sử lượt chạy                                  |
| `/agents/workflows`, `/agents/workflows/:id`           | Danh sách workflow, Workflow Designer              |
| `/reports`, `/settings`                                | Báo cáo, Cài đặt                                   |
