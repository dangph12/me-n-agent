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
   - **Luật cứng (Core API):** RBAC, cô lập đơn vị, Pre-save Checks, State Machine, SLA/OLA, idempotency, khóa lạc quan (optimistic locking) và Audit Log bất biến.
5. **An toàn & Dự phòng khi tắt AI:**
   - AI chạy dưới **AI Service Account** riêng, không dùng chung quyền Admin/Technician.
   - **Kill Switch 3 cấp** (từng Tool / từng Agent / toàn bộ AI) và **Fallback** (Cloud LLM ↔ Local LLM); khi AI tắt, hệ thống chuyển mượt về chế độ thủ công (Portal/Chat hiện chọn danh mục bắt buộc, ẩn tiện ích Copilot).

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

    SYS["<b>Hệ thống Ticket & AI Agent</b><br/>Nền tảng ITSM + Đa Agent chuyên biệt<br/>phối hợp xử lý sự cố và yêu cầu dịch vụ"]

    subgraph Ext["Hệ thống Bên ngoài"]
        IDP["AD / Entra ID<br/>SSO & đồng bộ tổ chức"]
        MAIL["Email Server (SMTP/IMAP)<br/>Tiếp nhận & ghép luồng 2 chiều"]
        CHAT["MS Teams / Web Chat<br/>ChatOps & phê duyệt"]
        MON["Monitoring Systems<br/>Webhook cảnh báo HMAC"]
        LLM["Cloud LLM & Local LLM<br/>Suy luận có Fallback"]
        CONN["Enterprise Connectors<br/>Jira, ERP/DMS, HR, M365/AD"]
    end

    REQ --> SYS
    TECH --> SYS
    LEAD --> SYS
    ADMIN --> SYS

    SYS <--> IDP
    SYS <--> MAIL
    SYS <--> CHAT
    MON --> SYS
    SYS -->|"Prompt đã che PII"| LLM
    SYS <-->|"Tools có rào chắn"| CONN
```

---

## 3. C4 Level 2 — Container Diagram

```mermaid
flowchart TB
    USER["Người dùng (Trình duyệt)"]

    subgraph Platform["Hệ thống Ticket & AI Agent"]
        WEB["<b>Web Application (frontend/)</b><br/>React 19, TypeScript, Mantine v9,<br/>TanStack Router/Query, Zustand"]

        API["<b>Core ITSM API (backend/api)</b><br/>REST + Realtime (SSE/WS)<br/><i>RBAC, Multi-tenant, State Machine,<br/>SLA/OLA, KB, Approvals, Kill Switch, Audit</i>"]

        AI["<b>AI Agent Runtime (backend/ai-runtime)</b><br/>Hybrid Orchestrator + Topic Runner<br/><i>Tool Registry, 3-Tier Guardrails, PII Masker,<br/>RAG Retriever, Activity Trace, LLM Router</i>"]

        WORKER["<b>Background Worker & Scheduler</b><br/>Durable Job Processor<br/><i>SLA/Escalation, Auto-assign, Email/Webhook,<br/>Notification Throttle, KB Embedding Sync</i>"]

        DB[("<b>PostgreSQL + pgvector</b><br/>Dữ liệu cô lập theo đơn vị,<br/>Append-only Audit Log,<br/>Full-text + Vector Index")]

        REDIS[("<b>Redis</b><br/>Job Queue, Presence Lock,<br/>Realtime Pub-Sub, Kill Switch Cache")]
    end

    EXT_LLM["Cloud LLM / Local LLM"]
    EXT_CONN["AD / Email / Teams / Connectors"]

    USER -->|"HTTPS"| WEB
    WEB -->|"REST + SSE/WS"| API
    API --> DB
    API <--> REDIS
    API -->|"Qua AI Service Account"| AI
    AI -->|"RAG lọc quyền & Trace"| DB
    AI -->|"Mọi lệnh ghi đi qua Core API"| API
    AI --> EXT_LLM
    AI --> EXT_CONN
    WORKER <--> REDIS
    WORKER --> DB
    WORKER --> AI
    WORKER <--> EXT_CONN
```

---

## 4. C4 Level 3 — Component Diagrams

### 4.1 Core ITSM API (`backend/api`)

```mermaid
flowchart LR
    GW["API Gateway & Auth<br/>(SSO, Tenant Context, AI Service Account)"]

    subgraph Core["Core Domain Modules"]
        IAM["IAM, Tenant & Technician Profile<br/>(RBAC, OOO, Delegation, Skills, Load Cap)"]
        CAT["Catalog & Dynamic Form<br/>(3-level Tree, Custom Fields)"]
        TKT["Ticket & Workflow<br/>(State Machine, Pre-save Checks,<br/>Major Incident, Merge, Presence/Lock)"]
        ASSIGN["Assignment Engine<br/>(Scoring, Fallback, Re-assign Cap)"]
        APPR["Approval Engine<br/>(Serial/Parallel, Self-approve Block)"]
        SLA["SLA / OLA Engine<br/>(Calendar, Timezone, Pause/Recalc)"]
        KB["Knowledge Base<br/>(Lifecycle, Audience ACL)"]
        GOV["AI Governance & Kill Switch<br/>(3-level Switch, Budget, Audit)"]
        RPT["Analytics & CSAT<br/>(KPI, AI Effectiveness)"]
    end

    GW --> IAM & CAT & TKT & APPR & KB & GOV & RPT
    TKT --> CAT & ASSIGN & SLA & APPR
    ASSIGN --> IAM
```

### 4.2 AI Agent Runtime (`backend/ai-runtime`)

```mermaid
flowchart LR
    IN["Trigger / Copilot / Test Pane"] --> KS["Kill Switch & Token Budget Gate"]
    KS --> PII["PII Masker & Injection Framing"]
    PII --> ORCH["Hybrid Orchestrator<br/>(Generative + Deterministic Topics)"]
    ORCH --> RAG["Permission-Filtered RAG"]
    ORCH --> TOOLS["Tool Registry & 3-Tier Guardrails"]
    ORCH --> LLM_R["LLM Router (Cloud ↔ Local Fallback)"]
    ORCH & TOOLS & RAG --> TRACE["Activity Trace Recorder"]
```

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
│   ├── api/           # Core ITSM REST + Realtime server
│   ├── ai-runtime/    # Hybrid Orchestrator, Topic Runner, Tool Guardrails, RAG, LLM Router
│   └── worker/        # Durable scheduler (SLA, escalation, ingestion, notification, KB sync)
├── modules/           # iam, catalog, tickets, assignment, approvals, sla, kb, governance, connectors, analytics
└── shared/            # DB migrations, event bus, error codes, idempotency
```
