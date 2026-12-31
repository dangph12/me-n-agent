# Sơ đồ C4

Sơ đồ kiến trúc theo mô hình **C4 (Level 1 → Level 3)** và luồng gọi tool. Định hướng, ranh giới bắt buộc, cấu trúc mã nguồn và các quyết định nằm ở [code-structure.md](./code-structure.md).

Cập nhật file này khi thêm, bỏ hoặc tách một container hay module.

---

## 1. C4 Level 1 — System Context

```mermaid
C4Context
    title Level 1 - System Context

    Boundary(users, "Người dùng", "") {
        Person(req, "Requester")
        Person(tech, "Kỹ thuật viên")
        Person(lead, "Trưởng nhóm / Approver")
        Person(admin, "Quản trị")
    }

    Boundary(platform, "Hệ thống & dịch vụ kết nối", "") {
        System_Ext(mon, "Monitoring")
        System(sys, "Hệ thống Ticket & AI Agent")
        System_Ext(llm, "Mô hình AI")
    }

    Boundary(external, "Hệ thống bên ngoài", "") {
        System_Ext(idp, "AD / Entra ID")
        System_Ext(mail, "Email Server")
        System_Ext(chat, "MS Teams")
        System_Ext(conn, "Ứng dụng doanh nghiệp")
    }

    Rel(req, sys, "")
    Rel(tech, sys, "")
    Rel(lead, sys, "")
    Rel(admin, sys, "")
    Rel(mon, sys, "Webhook")
    Rel(sys, llm, "Đã che PII")
    BiRel(sys, idp, "SSO, đồng bộ")
    BiRel(sys, mail, "Email 2 chiều")
    BiRel(sys, chat, "ChatOps")
    BiRel(sys, conn, "Tool")

    UpdateLayoutConfig($c4ShapeInRow="4", $c4BoundaryInRow="1")
```

- **Quản trị:** Admin, Service Owner, KB Manager.
- **Mô hình AI:** Cloud LLM, Local LLM và mô hình embedding.
- **Ứng dụng doanh nghiệp:** Jira, ERP/DMS, HR, M365.
- **Web Chat** là một phần của Web App, không phải hệ thống bên ngoài.

---

## 2. C4 Level 2 — Container Diagram

Nguyên tắc phân vai: **Agent Service đề xuất, Core API kiểm soát và ra lệnh, Worker chạy nền các lệnh đã được cho phép.**

- **Thao tác trong hệ thống** (đổi trạng thái ticket, thêm ghi chú, phê duyệt): Core API xử lý trực tiếp, không cần Worker.
- **Lệnh ra hệ thống ngoài** (cấp quyền AD, tạo issue Jira): Core API kiểm tra và ghi lệnh thành job trong cơ sở dữ liệu, Worker lấy job, gửi lệnh đi và thử lại khi lỗi. Worker không tự quyết định có được chạy lệnh hay không.

```mermaid
C4Container
    title Level 2 - Container

    Person(user, "Người dùng")
    System_Ext(llm, "Mô hình AI")

    System_Boundary(system, "Hệ thống Ticket & AI Agent") {
        Container(web, "Web App")
        Container(ai, "Agent Service")
        Container(worker, "Worker (chạy nền)")
        Container(api, "Core API")
        ContainerDb(db, "Cơ sở dữ liệu")
    }

    Boundary(external, "Hệ thống bên ngoài", "") {
        System_Ext(inbound, "Kênh tiếp nhận")
        System_Ext(idp, "AD / Entra ID")
        System_Ext(ext, "Hệ thống ngoài")
    }

    Rel(user, web, "HTTPS")
    Rel(web, api, "REST, SSE/WS")
    BiRel(ai, llm, "Đã che PII")
    BiRel(ai, api, "Tool, KB, Kill Switch")
    Rel(ai, db, "Trace, checkpoint")
    Rel(worker, ai, "Khởi chạy")
    Rel(api, db, "Đọc / ghi")
    BiRel(worker, db, "Nhận job, ghi")
    Rel(inbound, api, "Webhook")
    BiRel(api, idp, "SSO")
    BiRel(worker, ext, "Lệnh đã cho phép")

    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

| Container | Vị trí / phạm vi | Trách nhiệm |
|---|---|---|
| **Web App** | `frontend/` | Portal, Web Chat, màn hình kỹ thuật viên, Agent Studio; gọi Core API qua REST + SSE/WS |
| **Kênh tiếp nhận** | MS Teams, Monitoring | Gửi webhook vào Core API; API xác thực chữ ký rồi tạo job xử lý |
| **Core API** | `backend/core` — Django | RBAC, cô lập đơn vị, State Machine, SLA/OLA, KB, phê duyệt, Tool Gateway, Kill Switch, Audit |
| **Agent Service** | `backend/agent` — FastAPI | Run Manager, Hybrid Orchestrator, Topic Runner, RAG, LLM Gateway, Activity Trace |
| **Worker** | `backend/core`, chung codebase với Core API | Quét SLA, leo thang, gán người, email, thông báo, đồng bộ KB, gửi lệnh đã được Core API cho phép ra hệ thống ngoài |
| **Cơ sở dữ liệu** | Một database, hai schema | Schema `core`: dữ liệu nghiệp vụ theo đơn vị, chỉ mục full-text + vector, Audit Log append-only, bảng job, trạng thái Kill Switch, presence lock. Schema `agent`: phiên agent, checkpoint, trace |
| **Mô hình AI** | Cloud LLM, Local LLM, embedding | Suy luận và tạo embedding, có fallback |
| **AD / Entra ID** | SSO | Đăng nhập qua Core API; đồng bộ tổ chức và lệnh cấp quyền do Worker xử lý như các hệ thống ngoài khác |
| **Hệ thống ngoài** | Email, MS Teams, Jira, ERP/DMS, HR, M365 | Gửi/nhận email, gửi thông báo, đích của connector |

Core API gọi Agent Service khi người dùng dùng Copilot, dừng phiên hoặc xem trace. Agent Service gọi Core API để dùng tool, tìm KB, kiểm tra Kill Switch và lấy cấu hình Agent đã Published.

Hệ thống không có hàng đợi hay cache riêng. Core API ghi job cùng transaction với dữ liệu nghiệp vụ, Worker lấy job trực tiếp từ cơ sở dữ liệu. Cập nhật realtime giữa các tiến trình Core API dùng cơ chế thông báo của cơ sở dữ liệu.

Các ranh giới bắt buộc giữa những container này nằm ở [code-structure.md, mục 2](./code-structure.md#2-ranh-giới-bắt-buộc).

---

## 3. C4 Level 3 — Component Diagrams

### 3.1 Core API (`backend/core`)

Mỗi module nghiệp vụ là một Django app trong `backend/core/apps/`.

```mermaid
C4Component
    title Level 3 - Core API

    ContainerDb_Ext(jobs, "Bảng job (Cơ sở dữ liệu)")

    Container_Boundary(coreapi, "Core API") {
        Boundary(entry, "Đầu vào", "") {
            Component(gw, "API Gateway & Auth")
            Component(hook, "Webhook Ingress")
        }

        Boundary(core, "Module nghiệp vụ", "") {
            Component(cat, "Catalog & Dynamic Form")
            Component(tkt, "Ticket & Workflow")
            Component(toolgw, "Tool Gateway")
            Component(gov, "AI Governance & Kill Switch")
            Component(sla, "SLA / OLA Engine")
            Component(assign, "Assignment Engine")
            Component(appr, "Approval Engine")
            Component(audit, "Audit Log")
            Component(kb, "Knowledge Base")
            Component(iam, "IAM & Technician Profile")
            Component(rpt, "Analytics & CSAT")
        }
    }

    Rel(gw, tkt, "")
    Rel(gw, toolgw, "")
    Rel(hook, jobs, "")
    Rel(tkt, cat, "")
    Rel(tkt, sla, "")
    Rel(tkt, assign, "")
    Rel(tkt, appr, "")
    Rel(toolgw, tkt, "")
    Rel(toolgw, gov, "")
    Rel(toolgw, appr, "")
    Rel(toolgw, audit, "")
    Rel(toolgw, iam, "")
    Rel(toolgw, jobs, "")
    Rel(assign, iam, "")
    Rel(appr, iam, "")

    UpdateLayoutConfig($c4ShapeInRow="4", $c4BoundaryInRow="1")
```

Sơ đồ chỉ vẽ các quan hệ chính. API Gateway định tuyến tới mọi module; Ticket, Approval và AI Governance cũng ghi Audit Log.

| Module | Phạm vi chính |
|---|---|
| **API Gateway & Auth** | SSO, tenant context, xác thực AI Service Account |
| **IAM & Technician Profile** | RBAC, vắng mặt, ủy quyền, kỹ năng, trần tải |
| **Catalog & Dynamic Form** | Cây danh mục 3 cấp, custom fields |
| **Ticket & Workflow** | State Machine, Pre-save Checks, Major Incident, gộp ticket, presence/optimistic lock |
| **Assignment Engine** | Chấm điểm, dự phòng, trần tái phân công |
| **Approval Engine** | Duyệt nối tiếp/song song, chặn tự duyệt; dùng chung cho ticket và tool |
| **SLA / OLA Engine** | Lịch, múi giờ, tạm dừng và tính lại |
| **Knowledge Base** | Vòng đời bài viết, quyền theo đối tượng, tìm kiếm full-text + vector đã lọc quyền |
| **AI Governance & Kill Switch** | Kill Switch 3 cấp, ngân sách token, cấu hình rào chắn, cấu hình Agent 5 khối và phiên bản Draft/Published |
| **Tool Gateway** | Kiểm tra quyền, rào chắn 3 mức, idempotency; chuyển lệnh ghi ticket cho module Ticket, truy vấn KB cho module Knowledge Base và tạo job cho lệnh ra ngoài |

Worker dùng chung các module này: API gọi khi có thao tác của người dùng, Worker gọi khi chạy nền.

### 3.2 Agent Service (`backend/agent`)

```mermaid
C4Component
    title Level 3 - Agent Service

    Component_Ext(input, "Core API / Worker")

    Container_Boundary(runtime, "Agent Service") {
        Component(run, "Run Manager")
        Component(orch, "Hybrid Orchestrator")
        Component(rag, "RAG Retriever")
        Component(state, "Checkpoint Store")
        Component(gate, "Kill Switch & Budget Gate")
        Component(trace, "Activity Trace Recorder")
        Component(toolc, "Tool Client")
        Component(llmgw, "LLM Gateway")
    }

    Boundary(outside, "Bên ngoài Agent Service", "") {
        Component_Ext(toolgw, "Tool Gateway")
        System_Ext(llm, "Mô hình AI")
    }

    Rel(input, run, "")
    BiRel(run, orch, "")
    BiRel(run, state, "")
    Rel(orch, rag, "")
    Rel(orch, gate, "")
    Rel(rag, gate, "")
    Rel(orch, trace, "")
    Rel(gate, toolc, "")
    Rel(gate, llmgw, "")
    Rel(toolc, toolgw, "")
    Rel(llmgw, llm, "")

    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

Sơ đồ chỉ vẽ các quan hệ chính. RAG, LLM Gateway và Tool Client cũng ghi vào Activity Trace Recorder.

- **Đầu vào:** Worker khởi chạy phiên theo Trigger; Core API chuyển yêu cầu từ Copilot và Test Pane.
- **RAG Retriever:** tạo embedding truy vấn qua LLM Gateway, rồi tìm KB bằng một tool chỉ đọc của Tool Gateway. Việc lọc quyền nằm hoàn toàn ở Core API.
- **Run Manager:** lưu checkpoint khi phiên phải chờ phê duyệt, chờ người dùng hoặc chờ tool, rồi giải phóng tiến trình. Phiên được chạy tiếp từ checkpoint, có timeout và cho phép kỹ thuật viên dừng bất cứ lúc nào.
- **Kill Switch & Token Budget Gate:** kiểm tra trước **mỗi** lần gọi LLM hoặc tool, không chỉ khi bắt đầu phiên. Trạng thái Kill Switch lấy từ Core API; không lấy được thì chặn.
- **LLM Gateway:** đóng khung nội dung không tin cậy (ticket, email, đính kèm, RAG, kết quả tool), che PII, định tuyến và fallback Cloud ↔ Local. PII được thay bằng mã thay thế và chỉ khôi phục khi tạo tham số tool; mật khẩu và khóa bí mật bị xóa hẳn, không khôi phục.
- **Test Pane:** chạy tool ở chế độ mô phỏng, không gây tác động lên hệ thống thật.

### 3.3 Worker (`backend/core`)

Worker chạy cùng codebase Django với Core API nhưng là tiến trình riêng.

```mermaid
C4Component
    title Level 3 - Worker

    Component_Ext(mod, "Module nghiệp vụ")
    Container_Ext(ai, "Agent Service")

    Container_Boundary(workerbox, "Worker") {
        Boundary(internal, "Job nội bộ", "") {
            Component(slajob, "SLA & Escalation")
            Component(assignjob, "Auto-assign")
            Component(kbsync, "KB Embedding Sync")
            Component(agent, "Agent Run Trigger")
        }

        Boundary(dispatch, "Điều phối", "") {
            Component(jobs, "Job Reader")
            Component(disp, "Job Dispatcher")
            Component(clock, "Scheduler")
        }

        Boundary(integration, "Job tích hợp", "") {
            Component(ingest, "Email & Webhook Ingestion")
            Component(noti, "Notification & Throttle")
            Component(exec, "Connector Executor")
        }
    }

    Boundary(outside, "Bên ngoài", "") {
        System_Ext(ext, "Hệ thống ngoài")
    }

    Rel(jobs, disp, "")
    Rel(clock, disp, "")
    Rel(disp, slajob, "")
    Rel(disp, assignjob, "")
    Rel(disp, kbsync, "")
    Rel(disp, agent, "")
    Rel(disp, ingest, "")
    Rel(disp, noti, "")
    Rel(disp, exec, "")
    Rel(slajob, mod, "")
    Rel(assignjob, mod, "")
    Rel(kbsync, ai, "")
    Rel(agent, ai, "")
    BiRel(ingest, ext, "")
    Rel(noti, ext, "")
    BiRel(exec, ext, "")

    UpdateLayoutConfig($c4ShapeInRow="4", $c4BoundaryInRow="1")
```

**Email & Webhook Ingestion** cũng ghi ticket qua module nghiệp vụ dùng chung, không ghi thẳng vào DB.

**Connector Executor** là nơi duy nhất dùng khóa connector, và chỉ gửi những lệnh đã được Tool Gateway cho phép. Trước khi gửi, nó kiểm tra lại Kill Switch và idempotency key. Nếu lệnh bị timeout mà chưa rõ kết quả, nó phải tra cứu trạng thái ở hệ thống đích trước khi thử lại.

### 3.4 Luồng gọi tool ra hệ thống ngoài

```mermaid
sequenceDiagram
    participant AI as Agent Service
    participant API as Tool Gateway
    participant USER as Approver
    participant W as Worker (chạy nền)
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
        API->>W: Ghi Audit và tạo job
        W->>W: Kiểm tra lại Kill Switch
        W->>EXT: Gửi lệnh đã cho phép
        EXT-->>W: Kết quả
        W->>AI: Chạy tiếp từ checkpoint
        AI->>AI: Xác minh kết quả
        AI->>API: Đề nghị chuyển Resolved
    end
```

- Bị từ chối duyệt hoặc quá hạn: không thực thi, phiên agent chạy tiếp để bàn giao cho kỹ thuật viên.
- Tool chỉ đọc cần phản hồi nhanh có thể chạy đồng bộ, nhưng vẫn qua Tool Gateway và Connector Executor.
