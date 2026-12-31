# Kiến trúc C4 (v2 — Hardened Enterprise) — ManageEngine & Agent Workflow (VSF IT Helpdesk)

Tài liệu thiết kế kiến trúc **C4 Model v2 (Level 1 → Level 4)** đạt chuẩn thẩm định kỹ thuật & ANBM, ánh xạ **100% toàn bộ 11 phân hệ (45 nhóm, 157 chức năng)** từ `So_do_Chuc_nang_VSF_Helpdesk_AI_v2.xmind`, đồng thời xử lý triệt để các bài toán trọng yếu: **Đồng bộ 2 chiều & chống Webhook Loop với ManageEngine**, **PII Guardrail & Private LLM**, **Step-up Auth cho dịch vụ L1 nhạy cảm**, **Secret Vault & Object Storage TTL**, **Human Feedback Loop**, và **Circuit Breaker/DLQ cho 7+ hệ thống vệ tinh**.

---

## 1. Bảng ánh xạ 100% Phân hệ XMind → Kiến trúc C4 v2

| # | Phân hệ XMind (`ManageEngine & Agent Workflow`) | Container (C2) | Component chi tiết (C3) |
|---|---|---|---|
| 1 | Tổng quan (4 nhóm người dùng, 13 P&L) | Actors (C1) + API Gateway RBAC | Multi-P&L Policy & RBAC (**C3-C**) |
| 2 | Kết nối & Tích hợp (7+ hệ thống vệ tinh) | Connector & L1 Execution Hub + Secret Vault | Full Adapters, Circuit Breaker, Origin-Tag (**C3-D**) |
| 3 | Thiết kế luồng AI Agent (Canvas, Trigger, Sandbox...) | Web Studio + Agent Workflow Engine | DAG Compiler, Durable Runtime, Sandbox, Run History (**C3-A**) |
| 4 | Trải nghiệm & Tiếp cận (Search, DND, Quick Actions) | Web Portal + Realtime Notification Hub | Unified RAG Search (**C3-B**) + DND Notification Router (**C3-D**) |
| 5 | Quản trị hệ thống (RBAC, 13 P&L Form, PII, Audit) | ITSM Core & Governance + Vault + PostgreSQL | Dynamic Form 13 P&L (**C3-C**) + PII Filter (**C3-B**) + Vault (**C3-D**) |
| 6 | Báo cáo & Thống kê (26+ P&L, NL BI, Anomaly, Export) | AI Service + Analytics OLAP + Object Storage | NL-to-Query & Anomaly Engine (**C3-B**) + Export Blob |
| 7 | Quản lý SLA & Lịch trực (Due By, Scheduler, 3rd Party) | SLA Watchdog & Scheduler + Redis | SLA, Scheduler, Unavailability & 3rd Party Engine (**C3-C**) |
| 8 | Kho tri thức & Trợ lý L0 (Solutions, 17 NewDMS, RAG) | AI & Knowledge Service + Vector DB | RAG L0 Bot + Auto-KB Harvester + Feedback Loop (**C3-B**) |
| 9 | Quản lý Thay đổi (Change, Calendar, CAB, Jira) | ITSM Core & Governance + Connector Hub | Change & CAB Manager + Calendar Conflict (**C3-C**) + Change Risk (**C3-B**) |
| 10 | Cổng Tự phục vụ & Yêu cầu L1 (AD, M365, HR, OTP) | Web Portal + API Gateway + Approval Gate + L1 Hub | Step-up Auth Gate (**C3-C**) + Approval Gate (**C3-A**) + L1 Executor (**C3-D**) |
| 11 | Quản lý & Xử lý Ticket (Kanban, Merge, Copilot, Tasks) | Web Portal + ITSM Core + AI Service | ManageEngine 2-Way Sync & Ticket/Tasks (**C3-C**) + Ticket Copilot (**C3-B**) |

---

## 2. Ma trận Phân định Chủ dữ liệu (Source-of-Truth Matrix)

| Đối tượng dữ liệu | System of Record (Nguồn chuẩn) | Cơ chế đồng bộ & Chống xung đột |
|---|---|---|
| Ticket Core (`ID`, `Status`, `Priority`, `Assignee`, `Worklog`, `Resolution`) | **ManageEngine SDP Cloud** | 2-way Sync qua Webhook + Polling Reconciliation (5 phút); gắn `X-Sync-Origin: AGW` + Redis Idempotency Key để **chặn Webhook Loop**; Optimistic Locking theo `updated_time`. |
| Workflow Definitions, Versions, Run History, Node Logs | **Agent Workflow Platform (PostgreSQL)** | Quản lý nội bộ, không ghi sang ManageEngine (chỉ ghi tóm tắt AI Notes / Worklog khi cần). |
| Approvals (L1 Automation & CAB Pre-check) | **Agent Workflow Platform** (đồng bộ trạng thái về ManageEngine / Jira) | Mỗi lệnh thực thi L1 bắt buộc kèm **Signed Approval Token** có hạn hiệu lực ngắn (TTL). |
| Solutions / Knowledge Base | **ManageEngine Solutions** (bản Published) + **Vector DB** (index tìm kiếm) | Bài nháp (`Auto-KB`) lưu ở nền tảng AI; khi duyệt 1-click mới đẩy Publish sang ManageEngine & re-index Vector DB. |
| Attachments & Ảnh chụp lỗi OCR | **Object Storage (MinIO / Azure Blob)** + link về ManageEngine | Ảnh chụp màn hình gửi OCR gắn **Auto-TTL** (tự xóa bản tạm sau khi trích xuất & che PII). |
| Audit Trail & AI Feedback | **PostgreSQL (Append-Only Immutable)** | Không cho phép UPDATE/DELETE; lưu `before -> after`, `actor`, `approval_id`, `masked_prompt`. |

---

## 3. Level 1 — System Context Diagram (C1)

```mermaid
flowchart TB
  classDef person fill:#08427B,stroke:#052E56,color:#FFFFFF,font-weight:bold
  classDef core fill:#1168BD,stroke:#0B4884,color:#FFFFFF,font-weight:bold
  classDef external fill:#64748B,stroke:#475569,color:#FFFFFF
  classDef sec fill:#DC2626,stroke:#991B1B,color:#FFFFFF,font-weight:bold

  P1["Person: Người yêu cầu (CBNV / Đại lý)"]:::person
  P2["Person: Kỹ thuật viên (L1 / L2 / L3)"]:::person
  P3["Person: Người phê duyệt (Quản lý / CAB)"]:::person
  P4["Person: Quản trị & Lãnh đạo P&L"]:::person

  SYS["System: ManageEngine & Agent Workflow Platform (Nền tảng IT Helpdesk, SAP AMS & AI Agent đa P&L)"]:::core

  E_ME["External: ManageEngine ServiceDesk Plus Cloud (System of Record: Tickets, Changes, Solutions, SLA)"]:::external
  E_DMS["External: NewDMS Dealer Portal (Webhook sự cố; tra cứu NDP, Đại lý, VIN, LSC, WC)"]:::external
  E_JIRA["External: Jira (Đồng bộ 2 chiều Associated Jira Issues & CAB)"]:::external
  E_SAP["External: SAP / SAP AMS (Tra cứu chứng từ, mã lỗi - Read-only)"]:::external
  E_ID["External: AD & Entra ID / Microsoft 365 (SSO + MFA Step-up; Reset AD, OneDrive, Mail, License)"]:::external
  E_HR["External: Hệ thống Nhân sự HR (HR Support, ngày làm việc cuối sau duyệt)"]:::external
  E_MSG["External: Email / MS Teams / SMS (Kênh tiếp nhận, thẻ duyệt 1-click & cảnh báo)"]:::external
  E_LLM["Private AI Zone: LLM & OCR Gateway (Azure OpenAI VNet / On-Prem - chỉ nhận dữ liệu đã che PII)"]:::sec

  P1 -->|"Chat L0, tạo yêu cầu, Step-up MFA cho L1"| SYS
  P2 -->|"Xử lý Ticket, Copilot, Tasks, Lịch trực"| SYS
  P3 -->|"Duyệt 1-click L1 & Change CAB"| SYS
  P4 -->|"Thiết kế luồng Agent, RBAC, hỏi báo cáo AI"| SYS

  SYS <-->|"REST / Webhook 2 chiều + Anti-Loop"| E_ME
  SYS <-->|"Webhook & Tra cứu Read-only"| E_DMS
  SYS <-->|"Đồng bộ Issue & CAB 2 chiều"| E_JIRA
  SYS -->|"Tra cứu trạng thái (Read-only)"| E_SAP
  SYS <-->|"SSO/MFA & Thực thi L1 có Approval Token"| E_ID
  SYS -->|"Cập nhật HR có Approval Token"| E_HR
  SYS <-->|"Email / Teams Adaptive Card / SMS"| E_MSG
  SYS -->|"HTTPS nội bộ (đã che PII & chặn OTP)"| E_LLM
```

---

## 4. Level 2 — Container Diagram (C2)

```mermaid
flowchart TB
  classDef person fill:#08427B,stroke:#052E56,color:#FFFFFF
  classDef web fill:#2B82C9,stroke:#1C5B8E,color:#FFFFFF
  classDef svc fill:#438DD5,stroke:#2E6295,color:#FFFFFF
  classDef ai fill:#6C5CE7,stroke:#4834D4,color:#FFFFFF
  classDef worker fill:#00897B,stroke:#005B4F,color:#FFFFFF
  classDef sec fill:#DC2626,stroke:#991B1B,color:#FFFFFF
  classDef db fill:#263238,stroke:#102027,color:#FFFFFF
  classDef ext fill:#64748B,stroke:#475569,color:#FFFFFF

  U["4 Nhóm Người dùng (Requester, Tech, Approver/CAB, Admin)"]:::person

  subgraph PLATFORM["ManageEngine & Agent Workflow Platform (VSF Private Cloud / VNet)"]
    WEB["Web Portal & Workflow Studio (React/Next.js SPA - Portal, Ticket Kanban/Copilot, Canvas, Change Calendar, BI, Admin)"]:::web
    GW["API Gateway & Auth Proxy (SSO Entra ID, Step-up MFA, RBAC 13 P&L, Rate Limit, Correlation ID)"]:::svc
    NOTIF["Realtime Notification Hub (WebSocket / SSE - Chuông thông báo, Do Not Disturb, Daily Briefing)"]:::web

    ITSM["ITSM Core, Sync & Governance (ManageEngine 2-way Sync/Anti-Loop, Dynamic Form 13 P&L, Ticket/Tasks, Change/CAB, Step-up Gate)"]:::svc
    WF["Agent Workflow Engine (DAG Compiler, Durable Runtime, Retry, Approval Gate, Sandbox Dry-Run, Run History)"]:::svc
    AI["AI & Knowledge Service (PII Redactor, OCR, Auto-Triage, Copilot, RAG L0, Auto-KB, NL BI, Human Feedback Loop)"]:::ai
    SLA["SLA Watchdog & Scheduler (Due By Realtime, Mark Unavailability, Reassign, 3rd Party Reminder, Daily Briefing)"]:::worker

    MQ["Event Bus & Task Queue (Kafka / RabbitMQ - Webhooks, Sync, Workflow Jobs, SLA Events, Retry & DLQ)"]:::db
    CONN["Connector & L1 Execution Hub (Adapters + Circuit Breaker + Rate Limiter + Tách quyền Read/Write)"]:::worker

    PG["Operational DB (PostgreSQL - Workflows, Sync Watermark, Approvals, Feedback, Immutable Audit)"]:::db
    VEC["Vector DB (pgvector / Qdrant - Solutions 20+ Topics / 17 NewDMS, Previous Requests)"]:::db
    OLAP["Analytics Store (ClickHouse / Replica - 26+ nhóm báo cáo P&L, Anomaly, AI Metrics)"]:::db
    REDIS["Cache & Lock Store (Redis - Sessions, Scheduler, Anti-Loop / Idempotency Keys, Rate Limit)"]:::db
    OBJ["Object Storage (MinIO / Azure Blob - Ảnh OCR có Auto-TTL, Attachments, Excel/PDF Export)"]:::db
    VAULT["Secret Vault & KMS (HashiCorp Vault / Key Vault - API Keys, Service Accounts, AES-256)"]:::sec
  end

  EXT_ITSM["ManageEngine SDP · NewDMS · Jira · SAP (Read-only)"]:::ext
  EXT_L1["AD · Entra ID / M365 · HR · Email / Teams / SMS"]:::ext
  EXT_LLM["Private LLM & OCR Gateway (VNet / On-Prem)"]:::sec

  U -->|"HTTPS"| WEB
  U <-->|"WSS"| NOTIF
  WEB -->|"REST"| GW
  GW --> ITSM
  GW --> WF
  GW --> AI

  ITSM --> PG
  ITSM --> REDIS
  ITSM --> OBJ
  ITSM --> MQ

  WF --> PG
  WF --> REDIS
  WF --> MQ
  WF --> AI
  WF --> CONN

  AI --> VEC
  AI --> OLAP
  AI --> OBJ
  AI --> EXT_LLM

  SLA --> PG
  SLA --> REDIS
  SLA --> MQ
  SLA --> NOTIF

  MQ --> WF
  MQ --> CONN
  MQ --> ITSM
  MQ --> NOTIF

  CONN --> VAULT
  CONN <--> EXT_ITSM
  CONN <--> EXT_L1
```

---

## 5. Level 3 — Component Diagrams (C3-A, C3-B, C3-C, C3-D)

### C3-A: Bên trong `Agent Workflow Engine`

```mermaid
flowchart LR
  classDef comp fill:#85BBF0,stroke:#3C7FC0,color:#0F172A,font-weight:bold
  classDef guard fill:#DC2626,stroke:#991B1B,color:#FFFFFF,font-weight:bold
  classDef ext fill:#438DD5,stroke:#2E6295,color:#FFFFFF
  classDef db fill:#263238,stroke:#102027,color:#FFFFFF

  IN_S["Workflow Studio UI"]:::ext
  IN_Q["Event Bus & Cron"]:::db
  IN_A["Approval Center / Teams"]:::ext

  subgraph WF_C["Container: Agent Workflow Engine"]
    W1["DAG Compiler & Version Manager (Canvas Validate, If/Else/Switch, Versioning, Publish, Rollback)"]:::comp
    W2["Sandbox & Test-Run Simulator (Dry-run trên ticket mẫu, xem I/O từng node, không ghi thật)"]:::comp
    W3["Trigger Listener (Ticket, Status, Email/Teams, NewDMS, SLA, Cron + Idempotency)"]:::comp
    W4["Durable Execution Runtime (Node Runner, Loop, Retry, Timeout, Error Handler)"]:::comp
    W5["Approval Gate Manager (1-cấp/đa-cấp, Auto-approve chuẩn, cấp Signed Approval Token, Escalate)"]:::comp
    W6["Action Dispatcher (Ticket, Merge, Task, Jira, Change, L1 API, Notify)"]:::comp
    W7["Run History & Rerun Manager (Log từng quyết định AI, hỗ trợ Rerun từ node lỗi)"]:::comp
    W8["Execution Policy & Safety Guard (Copilot vs Auto theo P&L, Confidence Gate, Rate & Timeout)"]:::guard
  end

  OUT_AI["AI & Knowledge Service"]:::ext
  OUT_CN["Connector & L1 Hub"]:::ext
  OUT_PG["PostgreSQL & Redis"]:::db

  IN_S --> W1
  IN_S --> W2
  IN_Q --> W3
  IN_A --> W5
  W3 --> W4
  W2 --> W4
  W4 <--> W5
  W4 --> W6
  W4 --> W7
  W4 --> W8
  W4 --> OUT_AI
  W6 --> OUT_CN
  W1 --> OUT_PG
  W7 --> OUT_PG
```

### C3-B: Bên trong `AI & Knowledge Service`

```mermaid
flowchart LR
  classDef comp fill:#D4CCFF,stroke:#6C5CE7,color:#0F172A,font-weight:bold
  classDef guard fill:#DC2626,stroke:#991B1B,color:#FFFFFF,font-weight:bold
  classDef fb fill:#00897B,stroke:#005B4F,color:#FFFFFF,font-weight:bold
  classDef db fill:#263238,stroke:#102027,color:#FFFFFF
  classDef ext fill:#438DD5,stroke:#2E6295,color:#FFFFFF

  CALL["Workflow Engine / Web Portal / ITSM Core"]:::ext

  subgraph AI_C["Container: AI & Knowledge Service"]
    G1["PII Redactor & Guardrail Filter (Che SĐT/CCCD/KH; chặn mật khẩu & OTP; chống Prompt Injection)"]:::guard
    A1["OCR & Entity Extractor (Đọc ảnh từ Blob + gắn cờ xóa TTL; bóc tách VIN, NDP, Đại lý, LSC/WC)"]:::comp
    A2["Auto-Triage & Dedup Classifier (Chọn 13 P&L Catalog, Category, Priority, Confidence & Merge)"]:::comp
    A3["Ticket & Change Copilot (Tóm tắt Conversations, Suggest Reply, Jira Draft, Change Risk & Rollback)"]:::comp
    A4["RAG & L0 Deflection Bot (Unified AI Search, chat L0 trích dẫn 20+ Topics Solutions)"]:::comp
    A5["Auto-KB Harvester (Chuyển ticket đóng thành Solution nháp cho 17 mục NewDMS)"]:::comp
    A6["NL-to-Query & Anomaly Engine (Hỏi báo cáo tiếng Việt, cảnh báo đột biến Đại lý / dòng xe)"]:::comp
    FB["Human Feedback & AI Evaluation Loop (Thu nhận chỉnh sửa từ Technician -> cập nhật Prompt Registry, Confidence & KB)"]:::fb
  end

  LLM["Private LLM & OCR Gateway"]:::guard
  VEC["Vector DB"]:::db
  OLAP["Analytics Store"]:::db
  OBJ["Object Storage (TTL)"]:::db

  CALL --> G1
  G1 --> A1
  G1 --> A2
  G1 --> A3
  G1 --> A4
  G1 --> A5
  G1 --> A6

  A1 --> OBJ
  A1 --> LLM
  A2 --> LLM
  A3 --> LLM
  A4 --> VEC
  A5 --> VEC
  A6 --> OLAP

  A2 --> FB
  A3 --> FB
  A5 --> FB
  FB --> VEC
  FB --> OLAP
```

### C3-C: Bên trong `ITSM Core, Sync, Change & SLA` *(Bám sát 100% nhánh Ticket, Change, SLA, L1, Admin)*

```mermaid
flowchart LR
  classDef comp fill:#85BBF0,stroke:#3C7FC0,color:#0F172A,font-weight:bold
  classDef guard fill:#DC2626,stroke:#991B1B,color:#FFFFFF,font-weight:bold
  classDef ext fill:#2B82C9,stroke:#1C5B8E,color:#FFFFFF
  classDef db fill:#263238,stroke:#102027,color:#FFFFFF

  PORTAL["Web Portal & API Gateway"]:::ext

  subgraph ITSM_C["Container: ITSM Core, Sync, Change & SLA"]
    S1["ManageEngine 2-Way Sync & Anti-Loop (Field SoT Matrix, Origin-Tag X-Sync-Origin, Polling Fallback 5m, Optimistic Lock)"]:::guard
    S2["Ticket & Activities Service (Bảng/Thẻ/Kanban, Pick up, Assign, Merge, Tasks/Checklists, Reminders, Followers, Worklog)"]:::comp
    S3["Dynamic Form & 13 P&L Catalog (Schema form động, trường bắt buộc, màu dòng Priority, duyệt cấp TK Technician)"]:::comp
    S4["Change & CAB Manager (Mẫu ANBM/JIRA/Emergency, check xung đột Calendar View, Rollback Checklist, Jira CAB Sync)"]:::comp
    S5["SLA, Scheduler & 3rd Party Engine (Due By realtime, Mark Unavailability -> Reassign, nhắc 3rd Party, Time Elapsed, Daily Briefing)"]:::comp
    S6["Step-up Auth & L1 Self-Service Gate (Bắt buộc MFA/xác minh ngoài băng cho Reset AD & Đổi SĐT OTP trước khi chạy Workflow)"]:::guard
  end

  PG["PostgreSQL & Redis (Locks/Watermarks)"]:::db
  MQ["Event Bus & Notification Hub"]:::db
  CONN["Connector Hub (ManageEngine / Jira)"]:::ext

  PORTAL --> S2
  PORTAL --> S3
  PORTAL --> S4
  PORTAL --> S5
  PORTAL --> S6

  S2 <--> S1
  S4 <--> S1
  S1 <--> CONN
  S1 --> PG
  S2 --> PG
  S3 --> PG
  S5 --> PG
  S5 --> MQ
  S6 --> MQ
```

### C3-D: Bên trong `Connector & L1 Execution Hub` *(Độ tin cậy tích hợp & Bảo mật ANBM)*

```mermaid
flowchart LR
  classDef comp fill:#99F6E4,stroke:#00897B,color:#0F172A,font-weight:bold
  classDef guard fill:#DC2626,stroke:#991B1B,color:#FFFFFF,font-weight:bold
  classDef db fill:#263238,stroke:#102027,color:#FFFFFF
  classDef ext fill:#64748B,stroke:#475569,color:#FFFFFF

  CALL["Workflow Engine / ITSM Sync / Event Bus"]:::db

  subgraph CONN_C["Container: Connector & L1 Execution Hub"]
    R1["Resilience & Rate Limit Layer (Circuit Breaker, Exponential Backoff, Per-API Quota, DLQ, Outbound Audit)"]:::guard
    R2["Credential Broker (Lấy động API Key / Service Account từ Secret Vault, không lưu plaintext)"]:::guard
    AD1["ManageEngine SDP Adapter (REST/Webhook Normalizer, Origin-Tag Injector, Quota Guard)"]:::comp
    AD2["NewDMS Adapter (Verify Webhook Signature, Parse NDP/VIN/LSC/WC, Read-only Lookup)"]:::comp
    AD3["Jira & SAP AMS Adapters (Jira 2-way Issue/CAB; SAP RFC/OData strictly Read-only)"]:::comp
    AD4["L1 Identity & HR Executor (Verify Signed Approval Token -> Reset AD, M365 OneDrive/Mail/License, HR)"]:::comp
    AD5["Omnichannel Notification Adapter (Email, MS Teams Adaptive Card duyệt 1-click, SMS, DND Filter)"]:::comp
  end

  VAULT["Secret Vault & KMS"]:::guard
  EXT1["ManageEngine · NewDMS · Jira · SAP"]:::ext
  EXT2["AD · M365 · HR · Email / Teams / SMS"]:::ext

  CALL --> R1
  R1 --> AD1
  R1 --> AD2
  R1 --> AD3
  R1 --> AD4
  R1 --> AD5

  AD1 --> R2
  AD2 --> R2
  AD3 --> R2
  AD4 --> R2
  AD5 --> R2
  R2 --> VAULT

  AD1 <--> EXT1
  AD2 <--> EXT1
  AD3 <--> EXT1
  AD4 --> EXT2
  AD5 <--> EXT2
```

---

## 6. Level 4 — Core Domain Model & Hardened Runtime Flow (C4)

### C4-A: Core Domain Model (Bổ sung `SyncStateWatermark` & `HumanFeedbackEvent`)

```mermaid
classDiagram
  class WorkflowDefinition {
    +UUID id
    +String name
    +String plScope
    +Int version
    +String status
    +String executionMode
    +JSON dagSpec
    +publish()
    +rollback(version)
  }
  class WorkflowNode {
    +UUID id
    +String nodeType
    +JSON config
    +Int retryMax
    +Int timeoutSec
    +execute(ctx)
  }
  class GuardrailPolicy {
    +UUID id
    +Boolean maskPii
    +List blockedKeywords
    +Float minConfidence
    +Boolean requireStepUpMfa
    +sanitize(payload)
  }
  class WorkflowRun {
    +UUID runId
    +String ticketId
    +String idempotencyKey
    +String status
    +Boolean isDryRun
    +rerunFromFailedNode()
  }
  class ApprovalRequest {
    +UUID approvalId
    +UUID runId
    +String approverRole
    +Int level
    +String decision
    +String signedToken
    +DateTime tokenExpiresAt
    +approve(actorId)
    +escalate()
  }
  class SyncStateWatermark {
    +String externalTicketId
    +String lastOriginTag
    +DateTime meUpdatedAt
    +DateTime localUpdatedAt
    +Int versionLock
    +isLoopEvent(originTag)
  }
  class HumanFeedbackEvent {
    +UUID feedbackId
    +String ticketId
    +String targetType
    +JSON aiPrediction
    +JSON humanCorrection
    +String actorId
    +DateTime createdAt
  }
  class AuditEvent {
    +UUID eventId
    +String actorType
    +String actorId
    +String targetSystem
    +String ticketId
    +JSON beforeState
    +JSON afterState
    +DateTime timestamp
  }

  WorkflowDefinition "1" *-- "1..*" WorkflowNode : contains
  WorkflowDefinition "1" --> "1" GuardrailPolicy : enforces
  WorkflowDefinition "1" --> "0..*" WorkflowRun : spawns
  WorkflowRun "1" --> "0..*" ApprovalRequest : issues_token
  WorkflowRun "1" --> "1" SyncStateWatermark : guards_sync
  WorkflowRun "1" --> "0..*" HumanFeedbackEvent : improves_via
  WorkflowRun "1" --> "1..*" AuditEvent : emits_immutable
```

### C4-B: Hardened End-to-End Runtime Sequence

```mermaid
sequenceDiagram
  autonumber
  participant U as Requester / NewDMS
  participant GW as Gateway & Anti-Loop Sync
  participant OBJ as Object Storage (TTL)
  participant WF as Workflow Engine
  participant AI as AI Service (PII + Private LLM)
  participant AP as Approver (Manager / CAB)
  participant CON as Connector Hub (Vault + Circuit Breaker)
  participant DB as PostgreSQL Audit & Feedback

  U->>GW: Gửi yêu cầu + ảnh lỗi (hoặc Webhook ManageEngine/NewDMS)
  GW->>GW: Check Redis Idempotency & X-Sync-Origin (chặn Webhook Loop)
  opt Có ảnh chụp lỗi đính kèm
    GW->>OBJ: Lưu tạm ảnh (Auto-TTL tự xóa sau OCR)
  end
  GW->>WF: Phát sự kiện Trigger
  WF->>AI: Gửi nội dung + ref ảnh
  AI->>AI: Guardrail che PII (SĐT, CCCD) & chặn tuyệt đối mật khẩu/OTP
  AI-->>WF: Entities (VIN/NDP/LSC/WC), Catalog 13 P&L, Priority, Confidence

  alt Dịch vụ L1 chuẩn & Confidence đạt ngưỡng
    opt Tác vụ rủi ro cao (Reset AD / Đổi SĐT OTP)
      WF->>U: Yêu cầu Step-up MFA / Xác minh danh tính ngoài băng
      U-->>WF: Xác minh hợp lệ
    end
    WF->>AP: Gửi thẻ Approval 1-click (Portal / Teams)
    AP-->>WF: Approve -> sinh Signed Approval Token (TTL ngắn)
    WF->>CON: Gọi L1 API kèm Signed Token (lấy credential từ Vault)
    CON-->>WF: Thực thi thành công
    WF->>CON: Đồng bộ ManageEngine kèm X-Sync-Origin (Worklog, Resolution, Close)
  else Ticket L2/L3 hoặc Confidence thấp (Copilot Mode)
    WF->>CON: Cập nhật form, gán Technician (check Scheduler) & thêm AI Notes
    WF->>CON: Đẩy Suggest Reply / Jira Draft / Change Risk lên màn hình Ticket
    Note over U,DB: Khi Technician sửa phân loại hoặc câu trả lời -> ghi HumanFeedbackEvent
  end

  WF->>DB: Ghi Run History + Immutable AuditEvent + tạo bài KB nháp (nếu đóng)
  WF->>U: Đẩy thông báo Realtime (tôn trọng Do Not Disturb)
```

---

## 7. Checklist Kiểm soát Bảo mật & Vận hành (ANBM Ready)

1. **Chống Webhook Loop & Mất đồng bộ**: Origin-Tag (`X-Sync-Origin`) + Redis Idempotency Key + Polling Reconciliation 5 phút + Optimistic Locking.
2. **Dữ liệu AI & Private Boundary**: `PII Redactor` bắt buộc tại biên; LLM chạy Private VNet / On-Prem; ảnh chụp lỗi trên `Object Storage` có `Auto-TTL`.
3. **Zero Trust cho Tác vụ L1**: Tách Service Account Đọc (`SAP/NewDMS`) vs. Ghi (`AD/M365/HR`); bắt buộc **Step-up MFA** cho Reset AD / Đổi SĐT OTP + **Signed Approval Token** trước khi Connector thực thi.
4. **Quản lý bí mật & Kiểm toán**: 100% API Key/Credential nằm trong `Secret Vault & KMS`; `AuditEvent` Append-Only không thể sửa/xóa.
5. **Cải tiến liên tục**: Mọi chỉnh sửa của Technician trên phân loại, câu trả lời hay bài KB đều chảy về `HumanFeedbackEvent` để tối ưu Prompt & ngưỡng `Confidence`.
