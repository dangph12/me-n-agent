import type {
  AgentConfig,
  AgentStatus,
  AgentTrigger,
  AgentType,
  ExecutionMode,
  FallbackAction,
  RunScenario,
  RunStatus,
  ToolId,
} from "@/types/agent";

export const AGENT_STATUS_LABELS: Record<AgentStatus, string> = {
  draft: "Bản nháp",
  active: "Đang hoạt động",
  paused: "Tạm dừng",
  error: "Lỗi",
  archived: "Đã lưu trữ",
};

export const AGENT_TYPE_LABELS: Record<AgentType, string> = {
  intake: "Tiếp nhận",
  classification: "Phân loại",
  knowledge: "Tri thức",
  routing: "Điều phối",
  copilot: "Trợ lý kỹ thuật viên",
  change: "Quản lý thay đổi",
  knowledge_generation: "Tạo bài tri thức",
  analytics: "Phân tích",
  decomposition: "Tách vấn đề",
  identity: "Chuyên môn: tài khoản",
  microsoft365: "Chuyên môn: Microsoft 365",
  newdms: "Chuyên môn: NewDMS",
  sap: "Chuyên môn: SAP",
  infrastructure: "Chuyên môn: hạ tầng",
  application: "Chuyên môn: ứng dụng",
  resolution: "Tổng hợp kết quả",
  verification: "Xác minh",
};

export const EXECUTION_MODE_LABELS: Record<ExecutionMode, string> = {
  copilot: "Đề xuất",
  autonomous: "Tự động",
  human_in_the_loop: "Chờ người duyệt",
};

export const EXECUTION_MODE_HINTS: Record<ExecutionMode, string> = {
  copilot: "Agent chỉ đề xuất. Kỹ thuật viên xác nhận thì ticket mới thay đổi.",
  autonomous: "Agent tự cập nhật ticket khi đủ độ tin cậy và công cụ được cấp quyền.",
  human_in_the_loop: "Agent tạm dừng ở bước cuối và chờ phê duyệt trước khi cập nhật ticket.",
};

export const TRIGGER_LABELS: Record<AgentTrigger, string> = {
  ticket_created: "Ticket mới",
  ticket_updated: "Ticket thay đổi",
  ticket_closed: "Ticket đã đóng",
  schedule: "Theo lịch",
  manual: "Thủ công",
};

export const FALLBACK_LABELS: Record<FallbackAction, string> = {
  assign_human: "Báo kỹ thuật viên kiểm tra",
  leave_suggestion: "Giữ lại làm đề xuất",
  stop: "Dừng, không để lại đề xuất",
};

export const RUN_STATUS_LABELS: Record<RunStatus, string> = {
  queued: "Trong hàng đợi",
  running: "Đang chạy",
  success: "Thành công",
  failed: "Thất bại",
  waiting_approval: "Chờ phê duyệt",
  cancelled: "Đã hủy",
};

export const RUN_SCENARIO_LABELS: Record<RunScenario, string> = {
  success: "Chạy bình thường",
  low_confidence: "Độ tin cậy thấp",
  model_timeout: "Lỗi: model quá thời gian",
  tool_error: "Lỗi: công cụ không phản hồi",
};

export const TOOLS: Record<ToolId, { label: string; description: string }> = {
  search_ticket: { label: "Tìm ticket", description: "Tra cứu ticket cũ và ticket trùng" },
  update_ticket: { label: "Cập nhật ticket", description: "Ghi phân loại và dữ liệu trích xuất" },
  assign_ticket: { label: "Gán ticket", description: "Gán nhóm xử lý và kỹ thuật viên" },
  merge_ticket: { label: "Gộp ticket", description: "Gộp ticket trùng vào ticket gốc" },
  search_knowledge: { label: "Tìm kho tri thức", description: "Tra cứu bài hướng dẫn" },
  lookup_newdms: { label: "Tra cứu NewDMS", description: "Đọc thông tin xe và đại lý" },
  lookup_sap: { label: "Tra cứu SAP", description: "Đọc chứng từ và phân quyền SAP" },
  check_schedule: { label: "Kiểm tra lịch trực", description: "Đọc ca trực và tải công việc" },
  create_jira: { label: "Tạo Jira Issue", description: "Chuyển lỗi phần mềm cho đội phát triển" },
  create_change: { label: "Tạo yêu cầu thay đổi", description: "Mở hồ sơ Change" },
  send_email: { label: "Gửi email", description: "Gửi email cho người yêu cầu" },
  send_teams: { label: "Gửi thông báo Teams", description: "Nhắn kênh Teams của nhóm" },
  request_approval: { label: "Yêu cầu phê duyệt", description: "Mở bước phê duyệt" },
  manage_identity: {
    label: "Quản trị tài khoản",
    description: "Mở khóa, đặt lại mật khẩu và OTP trên dữ liệu giả lập",
  },
  manage_m365: {
    label: "Quản trị Microsoft 365",
    description: "Sửa Teams, OneDrive, hộp thư và license giả lập",
  },
  manage_newdms: {
    label: "Quản trị NewDMS",
    description: "Làm mới phiên, đồng bộ và hồ sơ xe giả lập",
  },
  manage_sap: { label: "Quản trị SAP", description: "Gán vai trò trên SAP giả lập" },
  manage_network: {
    label: "Quản trị mạng",
    description: "Gia hạn VPN và khởi động lại bộ phát Wi-Fi giả lập",
  },
  read_system: {
    label: "Đọc trạng thái hệ thống",
    description: "Đọc lại dữ liệu giả lập để đối chiếu, không thay đổi gì",
  },
};

export const TOOL_IDS = Object.keys(TOOLS) as ToolId[];

export const MODEL_OPTIONS: Record<string, string[]> = {
  "Cloud LLM (giả lập)": ["demo-large", "demo-standard", "demo-fast"],
  "Local LLM (giả lập)": ["demo-local-32b", "demo-local-8b"],
};

export const DEFAULT_AGENT_CONFIG: AgentConfig = {
  systemInstructions: "",
  provider: "Cloud LLM (giả lập)",
  model: "demo-standard",
  temperature: 0.2,
  maxTokens: 2048,
  confidenceThreshold: 75,
  retryCount: 2,
  timeoutSeconds: 30,
  trigger: "manual",
  inputSchema: '{\n  "ticketId": "string"\n}',
  outputSchema: '{\n  "summary": "string",\n  "confidence": "number"\n}',
  allowedTools: ["search_ticket"],
  approvalRequired: false,
  fallbackAction: "leave_suggestion",
  autoRun: true,
  reviewThreshold: 70,
  maxConcurrentRuns: 3,
  supportedCategoryIds: [],
  supportedKinds: [],
  allowedActions: [],
  fallbackAgentId: null,
  escalationGroupId: null,
  verificationRequired: true,
};

const SPECIALIST_TYPES: ReadonlySet<AgentType> = new Set([
  "identity",
  "microsoft365",
  "newdms",
  "sap",
  "infrastructure",
  "application",
]);

/** Specialists diagnose and fix one issue; the other types serve the whole ticket. */
export function isSpecialist(type: AgentType): boolean {
  return SPECIALIST_TYPES.has(type);
}

const LIVE_RUN_STATUSES: ReadonlySet<RunStatus> = new Set(["queued", "running"]);

export function isRunLive(status: RunStatus): boolean {
  return LIVE_RUN_STATUSES.has(status);
}
