# Định hướng Kiến trúc (C4) & Cấu trúc Mã nguồn

Tài liệu này chốt **định hướng kiến trúc tổng thể** theo phương án **Agent-Centric Phased (tự chủ hoàn toàn, không dùng workflow engine ngoài)** cùng sơ đồ **C4 (Level 1 → Level 3)** và cấu trúc mã nguồn gợi ý.

> **Lưu ý cho Agent phát triển UI/UX:** Tài liệu này chỉ cố định **hướng kiến trúc và các ranh giới an toàn cốt lõi**, không khóa cứng bố cục màn hình hay luồng tương tác chi tiết — hãy tự do đề xuất và sáng tạo trải nghiệm UI/UX tốt nhất bám theo [PRODUCT.md](../PRODUCT.md), [functional-requirement.md](./functional-requirement.md) và [frontend/AGENTS.md](../frontend/AGENTS.md).

---

## 1. Định hướng Kiến trúc Cốt lõi (Agent-Centric Phased)

1. **Tự chủ AI Orchestrator (không dùng engine ngoài):** Toàn bộ điều phối AI nằm trong hệ thống nội bộ để đảm bảo đồng nhất phân quyền (RBAC), phân vùng đa đơn vị, Kill Switch tức thì và Audit Log bất biến.
2. **Mô hình cấu hình theo Agent (5 khối declarative JSON):** Thay vì xây ngay Visual Flow Canvas nặng từ đầu, mỗi Agent được tổ chức gọn theo 5 khối:
   - **Instructions & Guardrails:** Vai trò, phạm vi đơn vị, chế độ gợi ý (`Copilot`) hoặc tự chạy (`Auto`), ngưỡng tin cậy, PII masking, hạn mức token.
   - **Triggers:** Sự kiện kích hoạt (ticket mới, đổi trạng thái, email, chat, webhook, lịch định kỳ).
   - **Knowledge (RAG):** Nguồn KB gắn cho Agent, lọc quyền trước theo đơn vị và đối tượng xem.
   - **Tools / Actions:** Công cụ nội bộ & tầng Connector tích hợp ngoài (AD/Entra ID, M365, Jira, ERP/DMS, HR) có rào chắn 3 mức (`Tự động chạy` / `Bắt buộc chờ duyệt` / `Cấm thực thi`).
   - **Topics:** Kịch bản có cấu trúc dạng JSON cho quy trình bắt buộc — chạy được ngay bằng giao diện cấu hình nhẹ và sẵn sàng gắn **Visual Canvas** ở giai đoạn mở rộng mà không phải viết lại backend.
3. **Điều phối lai (Hybrid Orchestration):** Kết hợp **Generative Orchestration** (LLM tự phối hợp Knowledge + Tools cho các ca linh hoạt) với **Deterministic Topics** (kịch bản cứng cho quy trình cần kiểm soát chặt), kèm **Test Pane & Activity Trace** để kiểm thử và quan sát từng bước.
4. **Tách bạch LLM và Luật cứng:**
   - **LLM:** Hiểu ý định, phân loại, trích xuất, tóm tắt, soạn nháp và chọn Knowledge/Tool trong phạm vi được cấp.
   - **Luật cứng (Core API):** RBAC, cô lập đơn vị, Pre-save Checks, State Machine, SLA/OLA, rào chắn tool 3 mức, idempotency, khóa lạc quan (optimistic locking) và Audit Log bất biến.
5. **An toàn & Dự phòng khi tắt AI:**
   - AI chạy dưới **AI Service Account** riêng, không dùng chung quyền Admin/Technician.
   - **Kill Switch 3 cấp** (từng Tool / từng Agent / toàn bộ AI), kiểm tra trước mỗi lần gọi LLM và tool, và **Fallback** (Cloud LLM ↔ Local LLM); khi AI tắt, hệ thống chuyển mượt về chế độ thủ công (Portal/Chat hiện chọn danh mục bắt buộc, ẩn tiện ích Copilot).

---

## 2. C4 Level 1 — System Context

```mermaid
flowchart TB
    subgraph Users["Người dùng"]
        REQ["Người yêu cầu (Requester)"]
        TECH["Kỹ thuật viên (L1/L2/L3)"]
        LEAD["Trưởng nhóm / Approver"]
        ADMIN["Admin / Service Owner / KB Manager"]
    end

    SYS["Hệ thống Ticket & AI Agent"]

    subgraph Ext["Hệ thống bên ngoài"]
        IDP["AD / Entra ID"]
        MAIL["Email Server"]
        CHAT["MS Teams"]
        MON["Monitoring Systems"]
        LLM["Mô hình AI"]
        CONN["Ứng dụng doanh nghiệp"]
    end

    REQ --> SYS
    TECH --> SYS
    LEAD --> SYS
    ADMIN --> SYS

    SYS <-->|"SSO, đồng bộ tổ chức, tool cấp quyền"| IDP
    SYS <-->|"Email 2 chiều"| MAIL
    SYS <-->|"ChatOps & phê duyệt"| CHAT
    MON -->|"Webhook ký HMAC"| SYS
    SYS -->|"Prompt đã che PII"| LLM
    SYS <-->|"Tool có rào chắn"| CONN
```

- **Mô hình AI:** Cloud LLM, Local LLM và mô hình embedding.
- **Ứng dụng doanh nghiệp:** Jira, ERP/DMS, HR, M365.
- **Web Chat** là một phần của Web App, không phải hệ thống bên ngoài.

---

## 3. C4 Level 2 — Container Diagram

Nguyên tắc phân vai: **AI Runtime đề xuất, Core API quyết định, Worker thực thi.**

```mermaid
flowchart TB
    WEB["Web App"]
    IN["Kênh tiếp nhận"]
    API["Core API"]
    AI["AI Runtime"]
    WORKER["Worker"]
    DB[("Cơ sở dữ liệu")]
    QUEUE[("Hàng đợi & Cache")]
    LLM["Mô hình AI"]
    EXT["Hệ thống ngoài"]

    WEB --> API
    IN -->|"Webhook"| API
    API <-->|"SSO"| EXT
    AI -->|"Yêu cầu tool"| API
    WORKER -->|"Khởi chạy, chạy tiếp"| AI
    AI -->|"Đã che PII"| LLM
    WORKER <-->|"Thực thi"| EXT
    API --> DB
    WORKER -->|"Qua module nghiệp vụ"| DB
    AI -->|"Đọc KB, ghi trace & checkpoint"| DB
    API <--> QUEUE
    WORKER <--> QUEUE
    AI -->|"Đọc Kill Switch"| QUEUE

    classDef entry fill:#E8F1FD,stroke:#3B82F6,color:#111827
    classDef core fill:#E7F6EC,stroke:#22A05A,color:#111827
    classDef data fill:#FFF5DC,stroke:#D99A1C,color:#111827
    classDef external fill:#F1F1F3,stroke:#8E8E93,color:#111827

    class WEB,IN entry
    class API,AI,WORKER core
    class DB,QUEUE data
    class LLM,EXT external
```

| Container | Công nghệ / vị trí | Trách nhiệm |
|---|---|---|
| **Web App** | `frontend/` — React 19, TypeScript, Mantine v9, TanStack Router/Query, Zustand | Portal, Web Chat, màn hình kỹ thuật viên, Agent Studio; gọi Core API qua REST + SSE/WS |
| **Kênh tiếp nhận** | MS Teams, Monitoring | Gửi webhook vào Core API; API xác thực chữ ký rồi đẩy vào hàng đợi |
| **Core API** | `backend/apps/api` | RBAC, cô lập đơn vị, State Machine, SLA/OLA, KB, phê duyệt, Tool Gateway, Kill Switch, Audit |
| **AI Runtime** | `backend/apps/ai-runtime` | Hybrid Orchestrator, Topic Runner, RAG, LLM Gateway, Activity Trace |
| **Worker** | `backend/apps/worker` | Quét SLA, leo thang, gán người, email, thông báo, đồng bộ KB, thực thi connector |
| **Cơ sở dữ liệu** | PostgreSQL + pgvector | Dữ liệu nghiệp vụ theo đơn vị, chỉ mục full-text + vector, Audit Log append-only, outbox, phiên agent |
| **Hàng đợi & Cache** | Redis | Phân phối job, presence lock, realtime pub-sub, cache Kill Switch |
| **Mô hình AI** | Cloud LLM, Local LLM, embedding | Suy luận và tạo embedding, có fallback |
| **Hệ thống ngoài** | AD/Entra ID, Email, MS Teams, Jira, ERP/DMS, HR, M365 | Đăng nhập, gửi/nhận email, gửi thông báo, đích của connector |

### Ranh giới bắt buộc

1. **AI Runtime không gọi thẳng hệ thống ngoài và không giữ khóa connector.** Mọi tool, kể cả tool chỉ đọc, đi qua Tool Gateway của Core API bằng AI Service Account.
2. **AI Runtime không có quyền ghi bảng nghiệp vụ.** Quyền DB trực tiếp chỉ gồm đọc KB đã lọc quyền và ghi trace, checkpoint vào schema riêng.
3. **Mọi thay đổi nghiệp vụ dùng chung module trong `backend/modules/`.** Worker gọi các module này để không bỏ qua State Machine, Pre-save Checks và Audit; không tự viết SQL cập nhật ticket.
4. **LLM Gateway là lối ra duy nhất tới mô hình AI.** Việc che PII diễn ra ngay trước mỗi lần gọi, bao gồm cả nội dung lấy từ RAG và kết quả tool. Job tạo embedding của Worker cũng đi qua đây.
5. **PostgreSQL là nguồn sự thật của job quan trọng (outbox), phiên agent và trạng thái Kill Switch.** Redis chỉ phân phối và cache; mất Redis không được làm mất job.

---

## 4. C4 Level 3 — Component Diagrams

### 4.1 Core API (`backend/apps/api`)

```mermaid
flowchart LR
    GW["API Gateway & Auth"]
    HOOK["Webhook Ingress"]

    subgraph Core["Module nghiệp vụ"]
        IAM["IAM & Technician Profile"]
        CAT["Catalog & Dynamic Form"]
        TKT["Ticket & Workflow"]
        ASSIGN["Assignment Engine"]
        APPR["Approval Engine"]
        SLA["SLA / OLA Engine"]
        KB["Knowledge Base"]
        GOV["AI Governance & Kill Switch"]
        TOOLGW["Tool Gateway"]
        AUDIT["Audit Log"]
        RPT["Analytics & CSAT"]
    end

    OUTBOX[("Outbox")]

    GW --> IAM & CAT & TKT & ASSIGN & APPR & SLA & KB & GOV & TOOLGW & RPT
    HOOK --> OUTBOX
    TKT --> CAT & ASSIGN & SLA & APPR
    ASSIGN --> IAM
    APPR --> IAM
    TOOLGW --> IAM & GOV & APPR & TKT
    TOOLGW --> OUTBOX
    TKT & APPR & GOV & TOOLGW --> AUDIT
```

| Module | Phạm vi chính |
|---|---|
| **API Gateway & Auth** | SSO, tenant context, xác thực AI Service Account |
| **IAM & Technician Profile** | RBAC, vắng mặt, ủy quyền, kỹ năng, trần tải |
| **Catalog & Dynamic Form** | Cây danh mục 3 cấp, custom fields |
| **Ticket & Workflow** | State Machine, Pre-save Checks, Major Incident, gộp ticket, presence/optimistic lock |
| **Assignment Engine** | Chấm điểm, dự phòng, trần tái phân công |
| **Approval Engine** | Duyệt nối tiếp/song song, chặn tự duyệt; dùng chung cho ticket và tool |
| **SLA / OLA Engine** | Lịch, múi giờ, tạm dừng và tính lại |
| **Knowledge Base** | Vòng đời bài viết, quyền theo đối tượng |
| **AI Governance & Kill Switch** | Kill Switch 3 cấp, ngân sách token, cấu hình rào chắn |
| **Tool Gateway** | Kiểm tra quyền, rào chắn 3 mức, idempotency; chuyển lệnh ghi ticket cho module Ticket và lệnh ra ngoài cho outbox |

Assignment, SLA và các module khác là thư viện dùng chung: API gọi khi có thao tác của người dùng, Worker gọi khi chạy nền.

### 4.2 AI Runtime (`backend/apps/ai-runtime`)

```mermaid
flowchart LR
    IN["Trigger / Copilot / Test Pane"] --> RUN["Run Manager"]
    RUN <--> ORCH["Hybrid Orchestrator"]
    RUN <--> STATE[("Phiên agent & checkpoint")]
    ORCH --> RAG["Permission-Filtered RAG"]
    ORCH --> GATE["Kill Switch & Token Budget Gate"]
    RAG -->|"Embedding truy vấn"| GATE
    GATE --> LLMGW["LLM Gateway"]
    GATE --> TOOLC["Tool Client"]
    LLMGW --> LLM["Mô hình AI"]
    TOOLC --> TOOLGW["Tool Gateway (Core API)"]
    ORCH & RAG & LLMGW & TOOLC --> TRACE["Activity Trace Recorder"]
```

- **Run Manager:** lưu checkpoint khi phiên phải chờ phê duyệt, chờ người dùng hoặc chờ tool, rồi giải phóng tiến trình. Phiên được chạy tiếp từ checkpoint, có timeout và cho phép kỹ thuật viên dừng bất cứ lúc nào.
- **Kill Switch & Token Budget Gate:** kiểm tra trước **mỗi** lần gọi LLM hoặc tool, không chỉ khi bắt đầu phiên. Không đọc được trạng thái thì chặn.
- **LLM Gateway:** đóng khung nội dung không tin cậy (ticket, email, đính kèm, RAG, kết quả tool), che PII, định tuyến và fallback Cloud ↔ Local. PII được thay bằng mã thay thế và chỉ khôi phục khi tạo tham số tool; mật khẩu và khóa bí mật bị xóa hẳn, không khôi phục.
- **Test Pane:** chạy tool ở chế độ mô phỏng, không gây tác động lên hệ thống thật.

### 4.3 Worker (`backend/apps/worker`)

```mermaid
flowchart LR
    OUTBOX[("Outbox")] --> DISP["Job Dispatcher"]
    CLOCK["Scheduler"] --> DISP
    DISP --> SLAJOB["SLA & Escalation"]
    DISP --> ASSIGNJOB["Auto-assign"]
    DISP --> INGEST["Email & Webhook Ingestion"]
    DISP --> NOTI["Notification & Throttle"]
    DISP --> KBSYNC["KB Embedding Sync"]
    DISP --> AGENT["Agent Run Trigger"]
    DISP --> EXEC["Connector Executor"]

    SLAJOB & ASSIGNJOB & INGEST --> MOD["Module nghiệp vụ dùng chung"]
    KBSYNC & AGENT --> AI["AI Runtime"]
    INGEST & NOTI & EXEC <--> EXT["Hệ thống ngoài"]
```

**Connector Executor** là nơi duy nhất dùng khóa connector để thực thi tool. Trước khi chạy, nó kiểm tra lại Kill Switch và idempotency key. Nếu lệnh bị timeout mà chưa rõ kết quả, nó phải tra cứu trạng thái ở hệ thống đích trước khi thử lại.

### 4.4 Luồng gọi tool ra hệ thống ngoài

```mermaid
sequenceDiagram
    participant AI as AI Runtime
    participant API as Tool Gateway
    participant USER as Approver
    participant W as Worker
    participant EXT as Hệ thống ngoài

    AI->>API: Yêu cầu tool + idempotency key
    API->>API: Kiểm tra Kill Switch, quyền, đơn vị, rào chắn
    alt Cấm thực thi
        API-->>AI: Từ chối, ghi Audit
    else Được phép
        opt Bắt buộc chờ duyệt
            API-->>AI: Chờ duyệt
            AI->>AI: Lưu checkpoint, giải phóng tiến trình
            API->>USER: Tạo phê duyệt
            USER-->>API: Đồng ý
        end
        API->>W: Ghi Audit và đưa lệnh vào outbox
        W->>W: Kiểm tra lại Kill Switch
        W->>EXT: Thực thi
        EXT-->>W: Kết quả
        W->>AI: Chạy tiếp từ checkpoint
        AI->>AI: Xác minh kết quả
        AI->>API: Đề nghị chuyển Resolved
    end
```

- Bị từ chối duyệt hoặc quá hạn: không thực thi, phiên agent chạy tiếp để bàn giao cho kỹ thuật viên.
- Tool chỉ đọc cần phản hồi nhanh có thể chạy đồng bộ, nhưng vẫn qua Tool Gateway và Connector Executor.

---

## 5. Định hướng Cấu trúc Mã nguồn (Code Structure)

### 5.1 Frontend (`frontend/src/`)

Tuân thủ kiến trúc feature-modular của [frontend/AGENTS.md](../frontend/AGENTS.md) (`src/feature/<ten-feature>/` chỉ export qua `index.ts`, trang nội bộ đặt dưới `src/routes/_dashboard/`). Các nhóm miền nghiệp vụ gợi ý:

```text
frontend/src/
├── components/        # UI primitives dùng chung
├── hooks/             # Shared hooks (auth, realtime, kill-switch...)
├── lib/               # apiClient, queryClient, mock adapter (khi chưa có backend)
├── stores/            # Global client state (Zustand)
├── types/             # Shared domain types
├── feature/
│   ├── dashboard/     # Shell điều hướng (đã có sẵn)
│   ├── tickets/       # Hàng đợi, xử lý sự cố/yêu cầu, Copilot, tiếp quản AI
│   ├── agents/        # Agent Studio (5 khối cấu hình, Test Pane, Activity Trace)
│   ├── approvals/     # Luồng phê duyệt & ủy quyền
│   ├── kb/            # Kho tri thức & đóng gói từ ticket
│   ├── portal/        # Cổng tự phục vụ cho người dùng cuối (có chế độ dự phòng khi tắt AI)
│   ├── reports/       # KPI vận hành, hiệu quả AI & CSAT
│   └── settings/      # Danh mục/form động, RBAC/hồ sơ technician, SLA, Kill Switch & Audit
└── routes/            # TanStack Router (KHÔNG sửa tay routeTree.gen.ts)
```

### 5.2 Backend (`backend/`) — Gợi ý Modular Monolith + Worker

```text
backend/
├── apps/
│   ├── api/           # Core ITSM REST + Realtime server, Tool Gateway, Webhook Ingress
│   ├── ai-runtime/    # Run Manager, Hybrid Orchestrator, Topic Runner, Tool Client, RAG, LLM Gateway
│   └── worker/        # Durable scheduler (SLA, escalation, ingestion, notification, KB sync, connector executor)
├── modules/           # iam, catalog, tickets, assignment, approvals, sla, kb, governance, tool-gateway, connectors, audit, analytics
└── shared/            # DB migrations, outbox, event bus, error codes, idempotency
```

`ai-runtime` không import các module nghiệp vụ trong `modules/`; ranh giới này nên được ép bằng lint và quyền tài khoản DB riêng.
