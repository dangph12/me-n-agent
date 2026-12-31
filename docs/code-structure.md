# Định hướng Kiến trúc & Cấu trúc Mã nguồn

Tài liệu này chốt **định hướng kiến trúc tổng thể** theo phương án **Agent-Centric Phased (tự chủ hoàn toàn, không dùng workflow engine ngoài)**, các ranh giới bắt buộc và cấu trúc mã nguồn. Sơ đồ nằm ở [c4-architecture.md](./c4-architecture.md).

> **Lưu ý cho Agent phát triển UI/UX:** Tài liệu này chỉ cố định **hướng kiến trúc và các ranh giới an toàn cốt lõi**, không khóa cứng bố cục màn hình hay luồng tương tác chi tiết — hãy tự do đề xuất và sáng tạo trải nghiệm UI/UX tốt nhất bám theo [PRODUCT.md](../PRODUCT.md), [functional-requirement.md](./functional-requirement.md) và [frontend/AGENTS.md](../frontend/AGENTS.md).

**Cách dùng tài liệu:** đây là tài liệu kiến trúc dài hạn cho mọi team tham gia phát triển. Các phần có độ ổn định khác nhau:

| Phần | Độ ổn định | Khi nào sửa |
|---|---|---|
| Định hướng và ranh giới bắt buộc (mục 1–2) | Rất cao | Chỉ khi thay đổi định hướng, phải ghi vào mục 6 |
| Cấu trúc mã nguồn, cách mở rộng (mục 3–4) | Cao | Khi đổi quy ước chung |
| Lựa chọn công nghệ (mục 5) | Có thể thay đổi | Khi thay công nghệ hạ tầng, các mục khác không cần sửa; riêng Django và FastAPI là quyết định cấu trúc, đổi phải ghi vào mục 6 |
| Quyết định kiến trúc (mục 6) | Chỉ thêm | Khi có quyết định mới hoặc thay quyết định cũ |

Tài liệu không ghi phạm vi từng đợt phát hành, tiến độ hay phiên bản thư viện. Endpoint và schema cụ thể nằm trong `backend/contracts/`.

---

## 1. Định hướng Kiến trúc Cốt lõi (Agent-Centric Phased)

1. **Tự chủ AI Orchestrator (không dùng engine ngoài):** Toàn bộ điều phối AI nằm trong hệ thống nội bộ để đảm bảo đồng nhất phân quyền (RBAC), phân vùng đa đơn vị, Kill Switch tức thì và Audit Log bất biến.
2. **Mô hình cấu hình theo Agent (5 khối declarative JSON):** Mỗi Agent được tổ chức gọn theo 5 khối:
   - **Instructions & Guardrails:** Vai trò, phạm vi đơn vị, chế độ gợi ý (`Copilot`) hoặc tự chạy (`Auto`), ngưỡng tin cậy, PII masking, hạn mức token.
   - **Triggers:** Sự kiện kích hoạt (ticket mới, đổi trạng thái, email, chat, webhook, lịch định kỳ).
   - **Knowledge (RAG):** Nguồn KB gắn cho Agent, lọc quyền trước theo đơn vị và đối tượng xem.
   - **Tools / Actions:** Công cụ nội bộ & tầng Connector tích hợp ngoài (AD/Entra ID, M365, Jira, ERP/DMS, HR) có rào chắn 3 mức (`Tự động chạy` / `Bắt buộc chờ duyệt` / `Cấm thực thi`).
   - **Topics:** Kịch bản có cấu trúc dạng JSON cho quy trình bắt buộc.
3. **Điều phối lai (Hybrid Orchestration):** Kết hợp **Generative Orchestration** (LLM tự phối hợp Knowledge + Tools cho các ca linh hoạt) với **Deterministic Topics** (kịch bản cứng cho quy trình cần kiểm soát chặt), kèm **Test Pane & Activity Trace** để kiểm thử và quan sát từng bước.
4. **Tách bạch LLM và Luật cứng:**
   - **LLM:** Hiểu ý định, phân loại, trích xuất, tóm tắt, soạn nháp và chọn Knowledge/Tool trong phạm vi được cấp.
   - **Luật cứng (Core API):** RBAC, cô lập đơn vị, Pre-save Checks, State Machine, SLA/OLA, rào chắn tool 3 mức, idempotency, khóa lạc quan (optimistic locking) và Audit Log bất biến.
5. **An toàn & Dự phòng khi tắt AI:**
   - AI chạy dưới **AI Service Account** riêng, không dùng chung quyền Admin/Technician.
   - **Kill Switch 3 cấp** (từng Tool / từng Agent / toàn bộ AI), kiểm tra trước mỗi lần gọi LLM và tool, và **Fallback** (Cloud LLM ↔ Local LLM); khi AI tắt, hệ thống chuyển mượt về chế độ thủ công (Portal/Chat hiện chọn danh mục bắt buộc, ẩn tiện ích Copilot).
6. **Phong cách kiến trúc: Service-Based Architecture với 2 service Python.**
   - **Core (Django):** nắm toàn bộ nghiệp vụ và luật cứng, tổ chức theo **Modular Monolith** (mỗi miền nghiệp vụ là một Django app)
   - **Agent (FastAPI):** điều phối AI, tổ chức theo **Modular** (mỗi module một nhiệm vụ: điều phối, rào chắn, LLM, kết nối Core, lưu trữ).

---

## 2. Ranh giới bắt buộc

1. **Agent Service không gọi thẳng hệ thống ngoài và không giữ khóa connector.** Mọi tool, kể cả tool chỉ đọc, đi qua Tool Gateway của Core API bằng AI Service Account.
2. **Mỗi service chỉ truy cập schema của mình.** Agent Service không đọc hay ghi schema `core`, kể cả KB; Core không truy cập schema `agent`. Hai bên dùng tài khoản DB riêng và tự quản migration.
3. **Mọi thay đổi nghiệp vụ đi qua `services.py` của Django app tương ứng.** Core API, Worker và Tool Gateway cùng gọi một chỗ để không bỏ qua State Machine, Pre-save Checks và Audit; không cập nhật ticket bằng SQL hay `QuerySet.update()` rải rác.
4. **LLM Gateway là lối ra duy nhất tới mô hình AI.** Việc che PII diễn ra ngay trước mỗi lần gọi, bao gồm cả nội dung lấy từ RAG và kết quả tool. Job tạo embedding của Worker cũng đi qua đây.
5. **Cơ sở dữ liệu là nơi duy nhất lưu job, phiên agent, thời hạn SLA và trạng thái Kill Switch.** Job phải được ghi cùng transaction với thay đổi nghiệp vụ tạo ra nó. Mọi job phải chạy lại được mà không gây tác động trùng, và job bị treo khi Worker sập phải được phát hiện để xử lý lại.
6. **Frontend chỉ gọi Core API.** Ngoại lệ duy nhất là stream câu trả lời AI, có thể nối thẳng tới Agent Service bằng token ngắn hạn do Core API cấp.
7. **Django Admin chỉ dùng cho cấu hình.** Ticket và Audit Log để chế độ chỉ đọc, vì sửa trực tiếp ở đây sẽ bỏ qua luật nghiệp vụ.

---

## 3. Định hướng Cấu trúc Mã nguồn (Code Structure)

### 3.1 Frontend (`frontend/src/`)

Tuân thủ kiến trúc feature-modular của [frontend/AGENTS.md](../frontend/AGENTS.md) (`src/feature/<ten-feature>/` chỉ export qua `index.ts`, trang nội bộ đặt dưới `src/routes/_dashboard/`). Các nhóm miền nghiệp vụ gợi ý:

```text
frontend/src/
├── components/        # UI primitives dùng chung
├── hooks/             # Shared hooks (auth, realtime, kill-switch...)
├── lib/               # apiClient, queryClient, mock adapter cho phát triển & kiểm thử
├── stores/            # Global client state (Zustand)
├── types/             # Shared domain types
├── feature/
│   ├── dashboard/     # Shell điều hướng
│   ├── tickets/       # Xử lý sự cố/yêu cầu, Copilot, tiếp quản AI
│   ├── agents/        # Agent Studio (5 khối cấu hình, Test Pane, Activity Trace)
│   ├── approvals/     # Luồng phê duyệt & ủy quyền
│   ├── kb/            # Kho tri thức & đóng gói từ ticket
│   ├── portal/        # Cổng tự phục vụ cho người dùng cuối (có chế độ dự phòng khi tắt AI)
│   ├── reports/       # KPI vận hành, hiệu quả AI & CSAT
│   └── settings/      # Danh mục/form động, RBAC/hồ sơ technician, SLA, Kill Switch & Audit
└── routes/            # TanStack Router (KHÔNG sửa tay routeTree.gen.ts)
```

### 3.2 Backend (`backend/`) — 2 service: Django + FastAPI

```text
backend/
├── core/                      # Service Django: chạy thành 2 tiến trình API và Worker
│   ├── config/                # settings, urls, asgi, job nền
│   ├── apps/
│   │   ├── iam/               # người dùng, vai trò, đơn vị, hồ sơ technician
│   │   ├── catalog/           # cây danh mục, form động
│   │   ├── tickets/           # vòng đời ticket, Major Incident, gộp ticket
│   │   ├── assignment/        # chấm điểm & gán technician
│   │   ├── approvals/         # chuỗi phê duyệt
│   │   ├── sla/               # lịch, SLA/OLA
│   │   ├── kb/                # tri thức, tìm kiếm lọc quyền
│   │   ├── governance/        # cấu hình Agent, Kill Switch, ngân sách
│   │   ├── tool_gateway/      # rào chắn 3 mức, idempotency
│   │   ├── notifications/     # email, ChatOps, chống bão
│   │   ├── audit/             # Audit Log append-only
│   │   └── analytics/         # KPI, hiệu quả AI, CSAT
│   ├── connectors/            # ad, email, teams, jira... chỉ Worker dùng
│   └── shared/                # tenant context, idempotency, mã lỗi
├── agent/                     # Service FastAPI
│   ├── api/                   # chạy, dừng, stream phiên, xem trace
│   ├── orchestrator/          # run manager, điều phối, topics, rag
│   ├── guardrails/            # Kill Switch, ngân sách token, che PII
│   ├── ai_models/             # nơi duy nhất làm việc với mô hình AI
│   ├── core_client/           # interface chung, gọi Core qua HTTP, bản giả lập
│   ├── storage/               # phiên, checkpoint, trace
│   └── tests/
├── contracts/                 # schema tool, sự kiện và API nội bộ giữa 2 service
└── compose.yaml               # môi trường phát triển
```

Mỗi Django app dùng cùng một bố cục:

```text
tickets/
├── models.py
├── services.py                # luật nghiệp vụ và thao tác ghi, nơi duy nhất đổi trạng thái
├── selectors.py               # truy vấn đọc, luôn lọc theo đơn vị và quyền
├── api.py                     # endpoint, không chứa luật nghiệp vụ
├── tasks.py                   # job nền, gọi lại services.py
├── admin.py
└── tests/
```

Module `ai_models/` trong Agent Service:

```text
ai_models/
├── interfaces.py              # ChatModel, EmbeddingModel
├── schemas.py                 # kiểu dữ liệu vào/ra chung, không theo nhà cung cấp nào
├── gateway.py                 # điểm gọi duy nhất: che PII, ngân sách token, thử lại, fallback, trace
├── registry.py                # đọc cấu hình, chọn provider theo vai trò
└── providers/                 # mỗi nhà cung cấp một file, chỉ chuyển đổi dữ liệu
    ├── <nha_cung_cap>.py
    └── fake.py                # dùng cho kiểm thử và Test Pane
```

- **Gọi theo vai trò, không theo tên mô hình.** Code nghiệp vụ yêu cầu vai trò như `classify`, `draft`, `orchestrate`, `embedding`; cấu hình quyết định vai trò nào dùng provider và mô hình nào.
- **SDK và lỗi riêng của nhà cung cấp chỉ xuất hiện trong `providers/`; tên mô hình chỉ nằm trong cấu hình.** Phần còn lại chỉ dùng `schemas.py`.
- **Chat và embedding là hai interface độc lập**, có thể dùng hai nhà cung cấp khác nhau.
- **Mọi provider phải qua cùng một bộ kiểm thử** trước khi được bật trong cấu hình.
- **Vector luôn lưu kèm mã mô hình đã tạo ra nó**, và tìm kiếm chỉ so sánh vector cùng mô hình. Khi đổi mô hình embedding, tạo chỉ mục mới song song, xong mới chuyển sang dùng.

Quy ước:

- `core/` và `agent/` không import lẫn nhau; chỉ trao đổi qua HTTP theo `contracts/`. Nên ép quy tắc này bằng lint.
- Một app chỉ gọi app khác qua `services.py` hoặc `selectors.py`, không dùng thẳng `models.py` của app đó.
- Trong `agent/`, `orchestrator/` không gọi thẳng SDK của nhà cung cấp LLM hay HTTP tới Core, mà đi qua `ai_models/gateway.py` và `core_client/`.
- Không dùng Django signals cho luật quan trọng, vì `bulk_update` và `QuerySet.update()` không kích hoạt `pre_save`/`post_save`.
- Khai báo custom User model ngay từ migration đầu tiên.
- Gọi giữa hai service phải có xác thực: Agent Service dùng AI Service Account, Core dùng khóa nội bộ riêng.

---

## 4. Cách mở rộng hệ thống

Các thay đổi dưới đây đi theo điểm mở rộng có sẵn. Cột cuối cho biết có cần sửa tài liệu này không.

| Muốn làm | Thực hiện ở đâu | Sửa tài liệu? |
|---|---|---|
| Thêm Agent mới | Tạo cấu hình 5 khối trong Agent Studio, không viết code riêng cho từng Agent | Không |
| Thêm Topic | Thêm kịch bản JSON vào cấu hình Agent | Không |
| Thêm tool nội bộ | Khai báo schema trong `contracts/`, đăng ký ở `tool_gateway/` kèm mức rào chắn, gọi `services.py` của app liên quan | Không |
| Kết nối hệ thống ngoài mới | Thêm một thư mục trong `connectors/`, rồi đăng ký tool như trên | Không |
| Đổi mô hình của cùng nhà cung cấp | Sửa cấu hình vai trò | Không |
| Đổi hoặc thêm nhà cung cấp LLM | Thêm một file trong `agent/ai_models/providers/`, rồi sửa cấu hình vai trò | Không |
| Chọn hoặc đổi mô hình embedding | Như trên, sau đó tạo lại chỉ mục vector của KB | Không |
| Thêm kênh tiếp nhận | Thêm bộ xác thực ở Webhook Ingress và bộ chuyển đổi trong job Ingestion | Không |
| Thêm miền nghiệp vụ | Tạo Django app mới theo bố cục ở mục 3.2 | Mục 3.2 và sơ đồ C4 mục 3.1 |
| Tách một module thành service riêng | Giữ nguyên hợp đồng của `services.py` và `selectors.py`, chuyển thành API trong `contracts/` | Mục 2, 3.2, 6 và sơ đồ C4 |

Tool mới chưa được phân loại mặc định ở mức `Cấm thực thi`. Schema trong `contracts/` phải tương thích ngược; thay đổi phá vỡ tương thích cần phiên bản mới, và bản cũ chỉ được bỏ khi không còn bên nào dùng.

---

## 5. Lựa chọn công nghệ

| Vai trò | Công nghệ |
|---|---|
| Web App | React |
| Core API | Django |
| Agent Service | FastAPI |
| Worker | Procrastinate |
| Cơ sở dữ liệu | PostgreSQL + pgvector |

---

## 6. Quyết định kiến trúc

Khi thay đổi một quyết định, thêm dòng mới và đánh dấu dòng cũ là "Được thay bởi…", không xóa dòng cũ.

| Mã | Quyết định | Lý do | Phương án đã cân nhắc | Trạng thái |
|---|---|---|---|---|
| QĐ-01 | Tách Core và Agent thành 2 service | Cô lập phần xử lý nội dung không tin cậy; hai phần có nhu cầu kỹ thuật khác nhau | Một codebase nhiều tiến trình | Hiệu lực |
| QĐ-02 | Core theo Modular Monolith | Nghiệp vụ liên kết chặt, cần chung transaction | Microservices | Hiệu lực |
| QĐ-03 | Agent theo Modular | Dễ hiểu cho team mới; vẫn thay được LLM và giả lập Core qua `ai_models/` và `core_client/` | Hexagonal cho toàn bộ Agent | Hiệu lực |
| QĐ-04 | Mọi tool đi qua Tool Gateway | Một điểm cưỡng chế quyền, rào chắn, Kill Switch và audit | Agent gọi thẳng connector | Hiệu lực |
| QĐ-05 | Worker gửi lệnh ra hệ thống ngoài qua job lưu trong cơ sở dữ liệu | Không mất lệnh, thử lại được, không làm chậm API | Core API gọi trực tiếp | Hiệu lực |
| QĐ-06 | Agent tìm KB qua Core | Lọc quyền ở một nơi duy nhất | Agent đọc thẳng cơ sở dữ liệu | Hiệu lực |
| QĐ-07 | Không dùng workflow engine ngoài | Giữ thống nhất phân quyền, Kill Switch và audit | Engine điều phối bên ngoài | Hiệu lực |
| QĐ-08 | Dùng PostgreSQL cho cả job nền và dữ liệu tạm, không có Queue hay Cache riêng | Ít thành phần vận hành; job được ghi cùng transaction với dữ liệu nghiệp vụ | Redis + Celery; RabbitMQ | Hiệu lực |
