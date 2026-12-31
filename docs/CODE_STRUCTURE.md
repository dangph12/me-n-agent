# Cấu trúc mã nguồn

Toàn bộ mã của bản demo nằm trong `frontend/src`.

## Thư mục và trách nhiệm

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

Bên trong một feature:

```text
feature/tickets/
├── api/          Hàm gọi API
├── queries/      Khóa và tùy chọn của TanStack Query
├── hooks/        Thao tác dùng ở nhiều màn hình
├── utils/        Hàm thuần: đọc URL, kiểm tra form
├── components/   Màn hình và thành phần con
└── index.ts      Những gì bên ngoài được dùng
```

Trang chi tiết ticket có thêm thư mục `components/automation/` cho ba tab Xử lý AI, Vấn đề và Chuyển giao.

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

## Quy tắc được công cụ kiểm tra

- Chỉ import feature khác qua `index.ts` (`no-restricted-imports`).
- Tệp `.tsx` tối đa 250 dòng mã, lồng tối đa 3 tầng.
- Tệp xuất component không xuất thêm thứ khác, nên các hàm mở hộp thoại nằm ở tệp riêng như `openArticle.tsx`.
- Không sửa tay `src/routeTree.gen.ts`.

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
