# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Đội ngũ IT Helpdesk và kỹ thuật nội bộ tiếp nhận, phân loại, điều phối và xử lý sự cố cũng như yêu cầu hỗ trợ kỹ thuật hằng ngày trong tổ chức.

## Product Purpose

Cung cấp bảng điều khiển tập trung để đội IT Helpdesk quản lý vòng đời ticket nhanh, rõ ràng và nhất quán. Thành công là giúp kỹ thuật viên giảm thao tác thủ công lặp lại, theo dõi chính xác trạng thái từng sự cố và xử lý đúng hạn nhờ sự phối hợp của các agent chuyên biệt.

## Positioning

Thay vì chỉ quản lý hàng đợi ticket thủ công hoặc dùng một chatbot chung chung, hệ thống kết hợp nhiều agent chuyên biệt theo từng nghiệp vụ để cùng phối hợp phân tích, điều phối và giải quyết ticket cùng đội IT Helpdesk.

## Operating Context

- Môi trường làm việc chính là trình duyệt desktop (desktop-first), nơi kỹ thuật viên xử lý đồng thời nhiều ticket trong ngày.
- Giao diện người dùng sử dụng hoàn toàn tiếng Việt.
- Nhóm phát triển đa nền tảng (Windows và macOS) sử dụng nhiều công cụ/agent khác nhau cùng phát triển trên repo này (`frontend/` và `backend/`).

## Capabilities and Constraints

- **Đã xác nhận:**
  - Nền tảng web desktop-first (`frontend/`: React 19, TypeScript, Mantine v9, TanStack Router, TanStack Query, Zustand, Vite 8, kiến trúc feature-modular dưới `src/feature/`).
  - Bản demo giao diện chạy trên API giả lập trong trình duyệt, gồm: Tổng quan, quản lý ticket (bảng, thẻ, Kanban, chi tiết, form), quản lý AI Agent, lịch sử lượt chạy, Workflow Designer, Báo cáo và Cài đặt.
  - Ba chế độ phối hợp người và agent: đề xuất, tự động, chờ người duyệt. Agent không đóng hay hủy ticket và không ghi đè trường người dùng đã sửa.
  - Toàn bộ nội dung hiển thị cho người dùng bằng tiếng Việt.
- **Chưa chốt (quyết định mở cho các bước sau):**
  - Danh sách agent chính thức; các agent trong bản demo là đề xuất.
  - Mô hình phân quyền người dùng (ví dụ: Admin, trưởng nhóm, kỹ thuật viên).
  - Hợp đồng API và schema dữ liệu từ `backend/`; đề xuất hiện tại nằm ở `docs/MOCK_API.md` và `docs/DATA_MODEL.md`.

## Brand Commitments

- Tên hiển thị hiện tại trên giao diện: **ManageEngine & Agent Workflow**.
- Ràng buộc nhận diện trực quan đã chốt từ người dùng: bảng màu monotone xám kiểu Apple, bề mặt phẳng dùng viền mảnh không dùng `box-shadow` hay shadow màu, giữ nguyên màu trạng thái ngữ nghĩa xanh lá cho thành công/đúng và đỏ cho lỗi.

## Evidence on Hand

- Các mục điều hướng: `Tổng quan`, `Tất cả ticket`, `Việc của tôi`, `Đã xử lý`, `AI Agent`, `Báo cáo`, `Cài đặt`.
- Dữ liệu trong bản demo là dữ liệu mẫu tự tạo (`frontend/src/mocks/`), không phải số liệu vận hành.
- Chưa có dữ liệu ticket thực, số liệu SLA, tài liệu vận hành hay tài sản thương hiệu/logo chính thức — không được tự bịa số liệu hoặc khách hàng giả làm bằng chứng.

## Product Principles

- **Tập trung vào tốc độ thao tác của kỹ thuật viên:** Mọi màn hình ưu tiên khả năng quét nhanh thông tin, phân cấp rõ ràng và giảm thao tác thừa trong bối cảnh xử lý sự cố liên tục.
- **Phối hợp người – đa agent minh bạch:** Các agent chuyên biệt hỗ trợ theo từng nghiệp vụ, nhưng kỹ thuật viên luôn nắm rõ trạng thái xử lý và quyền kiểm soát cuối cùng.
- **Kỷ luật tối giản, không nhiễu thị giác:** Giữ bề mặt phẳng, độ tương phản rõ ràng cho trạng thái chọn và chỉ dùng màu sắc có ý nghĩa trạng thái (xanh/đỏ) để tín hiệu lỗi hoặc hoàn thành bật lên tức thì.
- **Tiếng Việt tự nhiên, nhất quán:** Toàn bộ nhãn, thông báo trạng thái và lỗi dùng thuật ngữ IT Helpdesk rõ nghĩa bằng tiếng Việt.

## Accessibility & Inclusion

- Đảm bảo độ tương phản chữ tối thiểu 4.5:1 (WCAG AA) trên cả hai chế độ sáng và tối.
- Nhãn chức năng tối thiểu 11px, hỗ trợ điều hướng bàn phím và `prefers-reduced-motion`.
