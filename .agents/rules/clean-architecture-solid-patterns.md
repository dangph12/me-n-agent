# Quy tắc Kiến trúc: SOLID, Clean Code & 10 Design Patterns

Quy chuẩn kỹ thuật áp dụng chung cho toàn bộ mã nguồn trong repo (`frontend/` Vite + React 19 + TypeScript + TanStack Router/Query + Mantine v9 + Zustand và `backend/`). Mục tiêu là giữ codebase dễ đọc, dễ kiểm thử, dễ mở rộng cho đội ngũ nhiều người/nhiều agent cùng phát triển hệ thống Ticket IT Helpdesk đa agent.

> **Nguyên tắc thực dụng (YAGNI & KISS):** KHÔNG áp dụng design pattern một cách hình thức cho những đoạn code đơn giản. Chỉ đưa pattern vào khi có điểm thay đổi rõ ràng, cần tách biệt phụ thuộc, hoặc ngăn mã nguồn phình to khó bảo trì.

---

## 1. Năm nguyên lý SOLID

### S — Single Responsibility Principle (Trách nhiệm đơn nhất)
- Mỗi module, class, hook hoặc component chỉ phục vụ **một lý do duy nhất để thay đổi**.
- Tách rõ 4 lớp trách nhiệm trong mỗi feature (`src/feature/<ten-feature>/`):
  - `api/` & `queries/`: giao tiếp mạng, TanStack Query keys/options, mapping DTO.
  - `utils/` & `types/`: logic nghiệp vụ thuần (pure functions) và hợp đồng kiểu dữ liệu.
  - `hooks/` & `store/`: điều phối trạng thái UI và vòng đời tương tác.
  - `components/`: chỉ hiển thị UI và chuyển tiếp sự kiện.
- **Tránh:** Component vừa gọi `ky`/`fetch`, vừa validate form, vừa tính SLA, vừa render hàng trăm dòng JSX.

### O — Open/Closed Principle (Mở để mở rộng, đóng để sửa đổi)
- Mở rộng hành vi mới (loại ticket mới, trạng thái mới, agent chuyên biệt mới, bộ lọc mới) bằng cách **thêm triển khai mới** vào bảng ánh xạ (registry/record) hoặc truyền strategy/slot, thay vì sửa hàng loạt khối `if/else` hay `switch` nằm rải rác.
- Dùng `satisfies Record<UnionType, Config>` để TypeScript ép xử lý đủ mọi trường hợp khi thêm union member mới.
- **Tránh:** Thêm `if (agentType === "network") ... else if (agentType === "security") ...` lặp lại ở 5 file khác nhau.

### L — Liskov Substitution Principle (Thay thế Liskov)
- Mọi triển khai của cùng một interface/base contract hoặc biến thể component phải tuân thủ đầy đủ hợp đồng về đầu vào, đầu ra, kiểu lỗi và hành vi kỳ vọng.
- Component bọc lại (wrapper) của Mantine/HTML phải giữ nguyên ngữ nghĩa chuẩn (ví dụ: props `disabled`, `aria-*`, ref, keyboard interaction không bị phá vỡ).
- **Tránh:** Một implementation của `TicketActionHandler` tự ý ném ngoại lệ không khai báo hoặc trả kết quả lệch ngữ nghĩa khiến caller phải kiểm tra `instanceof` để xử lý riêng.

### I — Interface Segregation Principle (Phân tách giao diện)
- Tách nhỏ interface và props theo đúng nhu cầu của bên sử dụng; component con chỉ nhận dữ liệu nó thực sự cần.
- Với TypeScript, ưu tiên truyền các thuộc tính cụ thể (`ticketId`, `status`, `title`) hoặc sub-interface (`TicketSummary`) thay vì truyền nguyên object `TicketDetail` khổng lồ vào mọi component lá.
- **Tránh:** Interface "béo" buộc các implementation phải để trống phương thức hoặc truyền hàng chục props `optional` không liên quan.

### D — Dependency Inversion Principle (Đảo ngược phụ thuộc)
- Logic nghiệp vụ (domain/use-case/feature) chỉ phụ thuộc vào **abstraction (interface/contract)**, không phụ thuộc trực tiếp vào thư viện hạ tầng cụ thể (`ky`, `localStorage`, SDK bên thứ ba, DB driver).
- Tiêm phụ thuộc (Dependency Injection) qua tham số hàm, constructor hoặc React Context / Provider để dễ thay thế và viết unit test mà không cần mạng hay cơ sở dữ liệu thật.
- **Tránh:** Import trực tiếp client hạ tầng hoặc `import.meta.env.*` / `process.env.*` rải rác sâu bên trong component UI hay hàm nghiệp vụ thuần.

---

## 2. Quy chuẩn Clean Code

1. **Đặt tên tự giải thích (Intent-Revealing Names):**
   - Dùng tên đầy đủ, rõ ngữ cảnh nghiệp vụ (`assignedTechnicianId`, `calculateSlaDeadline`); tránh viết tắt mơ hồ (`usr`, `tmp`, `data2`, `cb`).
   - Biến boolean bắt đầu bằng `is`, `has`, `can`, `should` (`isOverdue`, `canReassign`).
   - Hàm hành động bắt đầu bằng động từ rõ nghĩa (`resolveTicket`, `formatElapsedTime`); handler nội bộ dùng `handle*`, callback prop dùng `on*`.
2. **Hàm ngắn & Một mức trừu tượng:**
   - Mỗi hàm chỉ làm một việc rõ ràng; tránh trộn chi tiết low-level (regex, format chuỗi, map mảng) với luồng điều phối nghiệp vụ cấp cao.
   - Giới hạn tối đa 3 tham số vị trí; từ 4 tham số trở lên phải gom vào một object có kiểu tường minh (`params: CreateTicketParams`).
3. **Phẳng hóa luồng điều khiển (Guard Clauses & Early Return):**
   - Xử lý điều kiện biên, giá trị rỗng và lỗi ở đầu hàm rồi `return` sớm.
   - Tuân thủ giới hạn độ sâu lồng tối đa 3 tầng (`max-depth: 3`) và file `.tsx` tối đa 250 dòng code thực (`max-lines: 250`).
4. **Tính bất biến & Hàm thuần (Immutability & Pure Functions):**
   - Không mutate trực tiếp props, tham số đầu vào hay state (không dùng `.push()`, `.sort()`, `.splice()` trực tiếp lên mảng đầu vào — dùng `.toSorted()`, spread, hoặc cấu trúc mới).
   - Ưu tiên tách các phép biến đổi dữ liệu thành pure function trong `utils/` để dễ kiểm thử độc lập.
5. **Xử lý lỗi tường minh, không nuốt lỗi:**
   - KHÔNG viết `catch {}` rỗng hoặc `catch (e) { console.log(e); }`.
   - Chuẩn hóa lỗi về các lớp lỗi có ngữ nghĩa (ví dụ: `ApiError`, `ValidationError`) và hiển thị thông báo tiếng Việt cụ thể, có hướng khắc phục cho kỹ thuật viên tại lớp UI.
6. **Xác thực dữ liệu ở ranh giới (Boundary Validation):**
   - Mọi dữ liệu đi vào từ bên ngoài (API response, form người dùng, route search params, webhook, biến môi trường) phải được chuẩn hóa và kiểm tra ngay tại ranh giới; bên trong domain chỉ làm việc với dữ liệu đã hợp lệ và có kiểu chặt chẽ (`strict: true`, không dùng `any`, chỉ dùng `unknown` rồi narrow).
7. **Kỷ luật tách lặp (Rule of Three / AHA):**
   - Chấp nhận lặp nhẹ ở lần thứ 2 nếu hai nơi có khả năng tiến hóa khác nhau; chỉ trích xuất thành abstraction chung khi lặp từ lần thứ 3 hoặc được dùng chung bởi từ 2 feature trở lên (`src/components/`, `src/hooks/`, `src/lib/`, `src/types/`).
   - Tách hằng số có tên thay vì magic numbers/strings (`const SLA_WARNING_THRESHOLD_MINUTES = 15`).
8. **Route mỏng & Tách biệt ranh giới Feature:**
   - Các route trong `src/routes/_dashboard/` phải mỏng: chỉ khai báo `validateSearch`, `loader` (gọi `queryClient.ensureQueryData(...)`) và ghép component từ `@/feature/<ten-feature>`.
   - Không đặt logic nghiệp vụ nặng trực tiếp trong file route và không import sâu `@/feature/*/*` (chỉ import qua `index.ts`).
   - Tận dụng React Compiler đã bật — không thêm `React.memo`, `useMemo`, `useCallback` thủ công khi chưa có số liệu đo đạc.
9. **Comment có giá trị lâu dài:**
   - Code tự nói lên *làm gì (What)*; comment chỉ giải thích *tại sao (Why)*, ràng buộc nghiệp vụ, hoặc invariant kỹ thuật.
   - Không để code chết (commented-out code), không ghi lịch sử hội thoại, không ghi nhãn roadmap/phase (như `phase 2`).

---

## 3. Mười Design Patterns chuẩn mực

| # | Pattern | Nhóm | Ứng dụng trọng tâm trong hệ thống Ticket & Đa Agent |
| :- | :--- | :--- | :--- |
| 1 | **Factory** | Creational | Khởi tạo query options, agent handler, notification/badge config theo loại |
| 2 | **Strategy** | Behavioral | Hoán đổi thuật toán lọc/sắp xếp ticket, tính SLA, định tuyến agent |
| 3 | **Adapter** | Structural | Chuyển đổi DTO từ backend / hệ thống ngoài sang domain model nội bộ |
| 4 | **Facade** | Structural | Public `index.ts` của feature và custom hook tổng hợp nhiều thao tác |
| 5 | **Repository** | Architectural | Tách biệt tầng truy xuất dữ liệu (`api/` + `queries/`) khỏi UI và domain |
| 6 | **Observer / Pub-Sub** | Behavioral | Đồng bộ state phản ứng (Zustand, TanStack Query invalidation, SSE/Event bus) |
| 7 | **Command** | Behavioral | Đóng gói thao tác thay đổi trạng thái ticket/agent để ghi audit và rollback |
| 8 | **Decorator** | Structural | Mở rộng client HTTP (`ky` hooks), middleware/interceptor (auth, log, timing) |
| 9 | **State (FSM)** | Behavioral | Quản lý vòng đời ticket và trạng thái chạy của agent bằng bảng chuyển trạng thái |
| 10 | **Composite / Compound Component** | Structural | Lắp ghép UI phức tạp (shell, filter bar, drawer, toolbar) theo dạng slot/compound |

### 3.1. Factory Pattern
- **Mục đích:** Tập trung hóa logic khởi tạo đối tượng phức tạp hoặc tạo đối tượng theo khóa định danh mà không để caller biết lớp/cấu hình chi tiết.
- **Khi nào dùng:** Tạo TanStack Query `queryKey` / `queryOptions` nhất quán (`ticketQueries.list(filters)`); khởi tạo handler theo loại agent (`createAgentExecutor(type)`); tạo đối tượng lỗi chuẩn từ HTTP response (`createApiError(response)`).
- **Quy tắc:** Đặt factory ở module riêng (`create*` hoặc query factory object), kiểm tra đủ mọi nhánh bằng exhaustive check (`never`).
- **Tránh:** Rải mảng `queryKey` viết tay hoặc khối `switch` tạo object lặp lại ở nhiều nơi.

### 3.2. Strategy Pattern
- **Mục đích:** Đóng gói từng biến thể thuật toán thành đơn vị độc lập có chung chữ ký để hoán đổi lúc chạy (runtime).
- **Khi nào dùng:** Chiến lược tính hạn SLA theo mức độ ưu tiên (`khẩn cấp`, `cao`, `trung bình`, `thấp`); chiến lược phân bổ ticket cho kỹ thuật viên/agent; chiến lược sắp xếp hoặc xuất báo cáo.
- **Quy tắc:** Trong TypeScript, ưu tiên dùng function type hoặc `Record<StrategyKey, StrategyFn>` thay vì phân cấp class rườm rà khi không cần state nội bộ.
- **Tránh:** Nhồi toàn bộ nhánh thuật toán vào một hàm khổng lồ dùng cờ boolean/string.

### 3.3. Adapter Pattern
- **Mục đích:** Làm cầu nối chuyển đổi dữ liệu hoặc giao diện từ hệ thống bên ngoài (backend REST/JSON, webhook, thư viện UI) sang hợp đồng nội bộ của ứng dụng.
- **Khi nào dùng:** Map `snake_case` DTO từ API sang `camelCase` domain model (`api/mappers.ts`), chuyển định dạng timestamp/enum, chuẩn hóa dữ liệu biểu đồ cho Mantine Charts/Recharts.
- **Quy tắc:** Mọi chuyển đổi DTO <-> Domain diễn ra ở tầng ranh giới (`api/`). UI chỉ tiêu thụ domain type đã chuẩn hóa.
- **Tránh:** Để tên trường thô từ backend (`created_at`, `ticket_status_cd`) rò rỉ trực tiếp vào hàng chục component UI.

### 3.4. Facade Pattern
- **Mục đích:** Cung cấp một giao diện tối giản, nhất quán che giấu sự phức tạp của nhiều module/hook/service phía sau.
- **Khi nào dùng:** File `src/feature/<ten-feature>/index.ts` làm cổng xuất duy nhất (được Oxlint cưỡng chế); custom hook facade (`useTicketWorkflow`) gộp query, mutation, optimistic update và thông báo Mantine Notifications.
- **Quy tắc:** Facade chỉ điều phối và giấu chi tiết cài đặt — không biến facade thành "God object" chứa toàn bộ logic nghiệp vụ.
- **Tránh:** Để route hoặc feature khác import xuyên vào file nội bộ `@/feature/<name>/components/...`.

### 3.5. Repository Pattern
- **Mục đích:** Cô lập hoàn toàn cách lấy và lưu dữ liệu (HTTP API, cache, database, mock) khỏi nghiệp vụ và giao diện.
- **Khi nào dùng:** Mỗi domain entity trong feature có module truy xuất dữ liệu rõ ràng (`api/ticketRepository.ts`) kết hợp với `queries/ticketQueries.ts` (`queryOptions` của TanStack Query).
- **Quy tắc:** Repository trả về domain model đã qua Adapter; component không bao giờ gọi `apiClient.get(...)` trực tiếp bên trong `useEffect` hay JSX.
- **Tránh:** Hardcode URL endpoint, query params và logic parse JSON ngay trong component.

### 3.6. Observer / Pub-Sub Pattern
- **Mục đích:** Cho phép nhiều thành phần phản ứng tự động khi có sự kiện hoặc thay đổi trạng thái mà không phụ thuộc chặt vào nhau.
- **Khi nào dùng:** Subscribe slice cụ thể trong Zustand (`useStore((s) => s.selectedId)`), cơ chế `invalidateQueries` của TanStack Query, hoặc luồng sự kiện thời gian thực (SSE/WebSocket) khi agent cập nhật tiến độ xử lý ticket.
- **Quy tắc:** Luôn hủy đăng ký (unsubscribe / `AbortController`) khi component unmount hoặc request bị hủy; chỉ subscribe đúng lát cắt dữ liệu cần dùng để tránh re-render thừa.
- **Tránh:** Tạo global EventEmitter tùy tiện cho dữ liệu vốn đã có sẵn trong TanStack Query hoặc Zustand, hoặc quên cleanup listener gây rò rỉ bộ nhớ.

### 3.7. Command Pattern
- **Mục đích:** Biến một hành động nghiệp vụ thành đối tượng độc lập chứa đủ ngữ cảnh (`execute`, `undo`/compensate, metadata audit).
- **Khi nào dùng:** Các thao tác quan trọng trên ticket (chuyển trạng thái, gán kỹ thuật viên, hợp nhất ticket, áp dụng đề xuất từ agent) cần ghi nhật ký kiểm toán (audit trail), xác nhận trước khi chạy, hoặc hoàn tác (undo/rollback khi optimistic update thất bại).
- **Quy tắc:** Tách rõ mô tả lệnh (intent + payload) khỏi bộ thực thi (executor) và hiển thị phản hồi rõ ràng cho kỹ thuật viên.
- **Tránh:** Trộn logic gọi API, cập nhật cache, ghi log và xử lý lỗi trực tiếp trong callback `onClick` của nút bấm.

### 3.8. Decorator Pattern
- **Mục đích:** Bọc và bổ sung hành vi ngang (cross-cutting concerns) như xác thực, logging, đo thời gian, chuẩn hóa lỗi, rate-limit mà không sửa mã lõi.
- **Khi nào dùng:** Hooks `beforeRequest`/`afterResponse` của `ky` trong `src/lib/apiClient.ts`; wrapper cho mutation/service (`withAuditLog`, `withErrorMapping`); middleware ở `backend/`.
- **Quy tắc:** Giữ mỗi decorator tập trung một trách nhiệm duy nhất và có thể ghép chuỗi (compose) dễ dự đoán; không lồng quá nhiều lớp wrapper gây khó debug stack trace.
- **Tránh:** Copy-paste cùng một khối `try/catch` + kiểm tra token + ghi log vào đầu mọi handler/service.

### 3.9. State Pattern (Finite State Machine)
- **Mục đích:** Mô hình hóa các trạng thái hợp lệ và quy tắc chuyển trạng thái tường minh, loại bỏ các trạng thái không thể xảy ra (impossible states).
- **Khi nào dùng:** Vòng đời ticket (`new` -> `triaging` -> `in_progress` -> `waiting_customer` -> `resolved` -> `closed`), trạng thái phối hợp của agent (`idle` | `analyzing` | `awaiting_approval` | `completed` | `failed`), trạng thái tải dữ liệu phức tạp.
- **Quy tắc:** Dùng TypeScript discriminated unions (`type AgentRunState = { status: "idle" } | { status: "running"; startedAt: number } | { status: "failed"; error: string }`) và bảng chuyển trạng thái tường minh (`ALLOWED_TRANSITIONS`).
- **Tránh:** Dùng nhiều biến boolean độc lập dễ mâu thuẫn (`isLoading`, `isSuccess`, `isError`, `isApproved`, `isCancelled`).

### 3.10. Composite / Compound Component Pattern
- **Mục đích:** Xây dựng cấu trúc cây hoặc thành phần giao diện phức tạp từ các mảnh nhỏ đồng nhất, linh hoạt qua composition (slots / `children` / shared context).
- **Khi nào dùng:** Khung bố cục (`DashboardShell` với `topbarLeft`, `topbarRight`, `children`), thanh công cụ lọc ticket, bộ thẻ chi tiết ticket + panel agent, danh sách/cây danh mục phân cấp.
- **Quy tắc:** Ưu tiên composition (`children`, named slots, compound subcomponents) thay vì nhồi hàng chục props điều khiển bố cục (`showHeader`, `hasFooter`, `extraLeftButton`, `compactMode`).
- **Tránh:** Tạo một component "vạn năng" với 20+ props boolean và nhiều tầng điều kiện render chằng chịt.

---

## 4. Checklist tự kiểm tra trước khi hoàn tất thay đổi

- [ ] **SOLID:** Mỗi file/hàm có một trách nhiệm rõ ràng; mở rộng không phải sửa `switch/if` rải rác; không rò rỉ phụ thuộc hạ tầng vào UI/domain.
- [ ] **Clean Code:** Tên rõ nghĩa, early return (`max-depth <= 3`), file `.tsx` `<= 250` dòng, không mutate đầu vào, không nuốt lỗi, không dùng `any`, toàn bộ nội dung UI bằng tiếng Việt.
- [ ] **Route & Feature Boundary:** Route trong `src/routes/_dashboard/` mỏng; chỉ import từ `@/feature/<ten-feature>` qua `index.ts`.
- [ ] **Patterns hợp lý:** Dữ liệu API đi qua Repository + Adapter; feature chỉ lộ API qua `index.ts` (Facade); trạng thái vòng đời dùng discriminated union (State); không over-engineer.
- [ ] **Kiểm chứng:** Có đủ unit test cho tính năng/bug fix và chạy xanh `pnpm format:check`, `pnpm lint`, `pnpm test`, `pnpm build` trước khi kết thúc.
