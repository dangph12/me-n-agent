# Quy chuẩn Testing, Bảo mật Đa Agent, Thuật ngữ & Hợp đồng API

Quy tắc vận hành gọn áp dụng cho quá trình phát triển tính năng trong repo (ưu tiên `frontend/` hiện tại và giữ sẵn hợp đồng sạch cho `backend/` sau này).

---

## 1. Testing, Lint & Kiểm chứng (BẮT BUỘC)

- **BẮT BUỘC có Unit Test cho mọi tính năng mới và mọi bản sửa lỗi:**
  - Một tính năng **chưa được coi là hoàn thành** nếu thiếu unit test tương ứng và toàn bộ bộ test chưa chạy xanh.
  - Phải phủ đủ nhánh thành công, điều kiện biên (rỗng, quá hạn, sai trạng thái) và nhánh lỗi cho:
    - Logic nghiệp vụ lõi (tính SLA, hạn xử lý, cảnh báo quá hạn, bộ lọc/sắp xếp).
    - Máy trạng thái (FSM) chuyển trạng thái ticket và trạng thái chạy của agent.
    - Bộ chuyển đổi DTO <-> Domain (`api/mappers.ts`), validate dữ liệu đầu vào, custom hooks/store và các hàm tiện ích thuần trong `utils/`.
    - Hành vi hiển thị & tương tác chính của component tính năng (trạng thái tải, rỗng, lỗi, thao tác chính).
- **Kiểm thử luồng tương tác quan trọng (Integration Test):** Luồng tạo/chuyển trạng thái ticket, lọc/tìm kiếm hàng đợi, duyệt hoặc từ chối đề xuất từ agent, xử lý lỗi mạng (giữ nguyên bản nháp, cho phép thử lại).
- **Bắt buộc vượt qua Lint & Format sạch (0 lỗi):**
  - Mọi thay đổi phải vượt qua trình lint của dự án với 0 lỗi trước khi hoàn tất hoặc mở PR.
  - **KHÔNG** dùng comment tắt rule (`eslint-disable` / `oxlint-disable`) để né lỗi; chỉ ngoại lệ khi có lý do kỹ thuật rõ ràng được giải thích ngay tại dòng đó.
- **Kỷ luật chất lượng test:**
  - Test theo **hành vi và hợp đồng đầu ra**, không test chi tiết cài đặt nội bộ dễ vỡ.
  - **KHÔNG** xóa, skip (`it.skip`), hay nới lỏng assertion để làm test xanh khi code đang sai.
  - Khi sửa bug, bắt buộc thêm ít nhất 1 regression test tái hiện được lỗi trước đó.
  - Mock dữ liệu ở ranh giới API/Repository (không chèn điều kiện `if (isTest)` vào mã sản phẩm).

---

## 2. Bảo mật, Dữ liệu Nội bộ & Human-in-the-Loop (Đa Agent)

- **Bí mật & dữ liệu thật:**
  - **KHÔNG** commit file `.env`, API key, token, mật khẩu, log hệ thống thật hay dữ liệu cá nhân (PII) của nhân viên vào repo hoặc fixture test.
  - Chỉ khai báo biến mẫu rỗng trong `.env.example`; dữ liệu mẫu (mock/fixture) phải là dữ liệu giả lập rõ ràng và được gắn nhãn khi hiển thị thử nghiệm.
- **Nguyên tắc Human-in-the-Loop cho Đa Agent:**
  - AI agent được phép tự động **đọc, phân loại, tóm tắt, tra cứu và đề xuất phương án xử lý**.
  - Mọi hành động có tác động thực tế hoặc khó đảo ngược (**đóng/hủy ticket, thay đổi phân quyền, thực thi lệnh hệ thống, gửi phản hồi chính thức tới người dùng cuối**) **BẮT BUỘC** đi qua bước xác nhận rõ ràng của kỹ thuật viên, kèm bằng chứng/lý do từ agent.
  - Mọi hành động do agent đề xuất hoặc thực thi phải gắn định danh tác nhân (`actorType: "human" | "agent"`, `actorId`) để phục vụ nhật ký kiểm toán (audit log).
- **An toàn đầu vào/đầu ra:**
  - Không render HTML thô từ nội dung ticket/agent chưa qua bước sanitize (chống XSS).
  - Kiểm tra phân quyền ở cả `backend/` (nguồn sự thật duy nhất) lẫn `frontend/` (ẩn/khóa thao tác không được phép).

---

## 3. Bảng thuật ngữ tiếng Việt thống nhất (Domain Glossary)

Dùng nhất quán các thuật ngữ sau trên toàn bộ giao diện, thông báo lỗi và tài liệu nghiệp vụ để tránh lệch cách gọi giữa các màn hình:

| Khái niệm | Thuật ngữ tiếng Việt chuẩn | Tránh dùng lẫn lộn |
| :--- | :--- | :--- |
| Đơn yêu cầu / sự cố | **Ticket** | Phiếu, Vé, Yêu cầu hỗ trợ *(chỉ dùng trong mô tả)* |
| Người gửi yêu cầu | **Người yêu cầu** | Khách hàng, User |
| Người xử lý | **Kỹ thuật viên** | Nhân viên IT, Agent người |
| Trợ lý AI chuyên biệt | **Agent** *(hoặc **Agent [chuyên môn]**)* | Bot, AI chung chung |
| Đề xuất từ AI | **Đề xuất từ Agent** | Gợi ý AI |
| Cam kết thời gian xử lý | **SLA** / **Hạn SLA** / **Quá hạn SLA** | Deadline, Hạn chót |
| Danh sách chờ xử lý | **Hàng đợi** / **Hộp thư đến** | Danh sách mới |
| Mức độ ưu tiên | **Khẩn cấp**, **Cao**, **Trung bình**, **Thấp** | Gấp, Bình thường, P0/P1 *(chỉ làm mã phụ nếu cần)* |
| Trạng thái vòng đời chuẩn | **Mới**, **Đang phân loại**, **Đang xử lý**, **Chờ phản hồi**, **Đã xử lý**, **Đã đóng** | Open, Pending, Done |

---

## 4. Hợp đồng API & Quy ước Git gọn

- **Hợp đồng API (`frontend/` <-> `backend/`):**
  - Mọi thay đổi schema endpoint hoặc payload phải cập nhật tài liệu hợp đồng (trong `docs/` hoặc OpenAPI schema) trước/cùng lúc với thay đổi code.
  - Thống nhất chuẩn lỗi có cấu trúc từ backend (`{ code, message, details? }`) và chuẩn phân trang/lọc (`page`, `pageSize`, `sortBy`, `sortOrder`, `status`, `priority`, `q`).
  - Frontend không dựa vào chuỗi `message` tiếng Anh thô từ server để rẽ nhánh logic — luôn rẽ nhánh theo mã lỗi `code` hoặc HTTP status và hiển thị thông điệp tiếng Việt thân thiện.
- **Git & PR:**
  - Mỗi nhánh/PR tập trung vào một mục tiêu rõ ràng (`feat/<ten>`, `fix/<ten>`, `refactor/<ten>`, `docs/<ten>`).
  - Commit ngắn gọn theo Conventional Commits (`feat(tickets): ...`, `fix(dashboard): ...`), không push trực tiếp lên `main`, và luôn chạy đủ bộ kiểm tra (`format:check`, `lint`, `build`, test) trước khi mở PR.
