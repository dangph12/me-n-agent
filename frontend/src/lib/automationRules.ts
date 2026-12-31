import { TRIGGER_LABELS } from "@/lib/agentCatalog";
import type { ToolId } from "@/types/agent";
import type {
  ActionId,
  AiStatus,
  AutomationSettings,
  AutomationTrigger,
  EscalationReason,
  HandoffStatus,
  IssueKind,
  IssueStatus,
  JobPurpose,
  MatchWeights,
  RiskLevel,
  StageKey,
} from "@/types/automation";
import type { TechnicianAvailability } from "@/types/common";
import type { AiFilter } from "@/types/ticket";

export const AI_STATUS_LABELS: Record<AiStatus, string> = {
  not_started: "Chưa chạy",
  queued: "Trong hàng đợi",
  analyzing: "Đang phân tích",
  decomposing: "Đang tách vấn đề",
  executing: "Đang thực hiện",
  verifying: "Đang xác minh",
  partially_resolved: "Xử lý một phần",
  waiting_approval: "Chờ phê duyệt",
  waiting_input: "Chờ bổ sung",
  human_required: "Cần người xử lý",
  completed: "Hoàn thành",
  failed: "Thất bại",
  paused: "Tạm dừng",
  cancelled: "Đã dừng",
};

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  pending: "Chờ xử lý",
  analyzing: "Đang phân tích",
  processing: "Đang thực hiện",
  blocked: "Chờ vấn đề khác",
  waiting_approval: "Chờ phê duyệt",
  waiting_input: "Chờ bổ sung",
  verification_failed: "Xác minh không đạt",
  resolved: "Agent đã giải quyết",
  escalated: "Đã chuyển người",
  human_in_progress: "Người đang xử lý",
  completed: "Người đã hoàn tất",
};

export const HANDOFF_STATUS_LABELS: Record<HandoffStatus, string> = {
  none: "Không cần",
  group_queue: "Trong hàng đợi nhóm",
  waiting: "Chờ tiếp nhận",
  accepted: "Đã tiếp nhận",
  completed: "Đã hoàn tất",
};

export const STAGE_LABELS: Record<StageKey, string> = {
  received: "Tiếp nhận ticket",
  intake: "Phân tích nội dung",
  classification: "Phân loại",
  decomposition: "Tách vấn đề",
  dispatch: "Phân phối Agent",
  knowledge: "Tra cứu giải pháp",
  action: "Thực hiện hành động",
  verification: "Xác minh kết quả",
  resolution: "Tổng hợp",
  finish: "Hoàn thành hoặc chuyển giao",
};

export const PURPOSE_LABELS: Record<JobPurpose, string> = {
  intake: "Đọc nội dung",
  classification: "Phân loại",
  decomposition: "Tách vấn đề",
  knowledge: "Tra cứu giải pháp",
  analysis: "Chẩn đoán",
  action: "Thực hiện hành động",
  verification: "Xác minh kết quả",
  resolution: "Tổng hợp kết quả",
  routing: "Chọn kỹ thuật viên",
};

export const AUTOMATION_TRIGGER_LABELS: Record<AutomationTrigger, string> = {
  ticket_created: "Ticket mới",
  ticket_updated: "Ticket thay đổi",
  ticket_reopened: "Ticket mở lại",
  ticket_assigned: "Ticket được phân công",
  ticket_priority_changed: "Đổi mức ưu tiên",
  ticket_sla_warning: "SLA sắp hết",
  ticket_comment_added: "Có phản hồi mới",
  agent_execution_failed: "Agent chạy lỗi",
  approval_completed: "Phê duyệt xong",
  manual: "Thủ công",
};

/** Labels for every way a run can start, by the orchestrator or on its own. */
export const RUN_TRIGGER_LABELS = { ...TRIGGER_LABELS, ...AUTOMATION_TRIGGER_LABELS };

export const ESCALATION_LABELS: Record<EscalationReason, string> = {
  low_confidence: "Độ tin cậy quá thấp",
  needs_expert: "Cần chuyên môn của kỹ thuật viên",
  not_permitted: "Vượt quyền của Agent",
  no_agent: "Không có Agent phù hợp",
  agent_paused: "Agent phụ trách đang tạm dừng",
  execution_failed: "Thực hiện hành động thất bại",
  verification_failed: "Xác minh không đạt",
  approval_rejected: "Phê duyệt bị từ chối",
  requester_asked: "Người yêu cầu muốn gặp kỹ thuật viên",
  reopened: "Ticket được mở lại",
  stopped: "Kỹ thuật viên tiếp quản",
  needs_check: "Cần người xác minh kết quả",
  blocked: "Phụ thuộc vấn đề chưa xong",
  loop_guard: "Agent đã chạy quá số lần cho phép",
  sla_risk: "SLA sắp hết",
  critical: "Ticket khẩn cấp",
  suspicious_input: "Nội dung có dấu hiệu điều khiển Agent",
  tool_unavailable: "Công cụ đang tạm ngắt vì lỗi liên tục",
};

export const ISSUE_KIND_LABELS: Record<IssueKind, string> = {
  account_locked: "Tài khoản bị khóa",
  password_reset: "Đặt lại mật khẩu",
  otp_missing: "Không nhận được OTP",
  teams_access: "Không truy cập được Teams",
  onedrive_sync: "OneDrive không đồng bộ",
  mailbox_quota: "Hộp thư hết dung lượng",
  license_request: "Yêu cầu cấp license",
  newdms_login: "Không đăng nhập được NewDMS",
  dms_sync: "NewDMS không đồng bộ dữ liệu",
  dms_lookup: "Không tra cứu được xe trên NewDMS",
  dms_outage: "NewDMS ngừng hoạt động diện rộng",
  sap_access: "Thiếu quyền SAP",
  sap_transaction: "Lỗi giao dịch SAP",
  vpn_failure: "Không kết nối được VPN",
  network_slow: "Mạng chập chờn",
  device_fault: "Lỗi thiết bị",
  app_error: "Lỗi website hoặc ứng dụng",
  unknown: "Chưa xác định được vấn đề",
};

export const ISSUE_KINDS = Object.keys(ISSUE_KIND_LABELS) as IssueKind[];

interface ActionDefinition {
  label: string;
  tool: ToolId;
  risk: RiskLevel;
  /** Always asks a person first, whatever the agent's own settings say. */
  needsApproval?: boolean;
}

export const ACTIONS: Record<ActionId, ActionDefinition> = {
  unlock_account: { label: "Mở khóa tài khoản AD", tool: "manage_identity", risk: "low" },
  reset_password: { label: "Đặt lại mật khẩu", tool: "manage_identity", risk: "medium" },
  resync_otp: { label: "Đồng bộ lại thiết bị OTP", tool: "manage_identity", risk: "low" },
  reset_teams_session: { label: "Làm mới phiên Teams", tool: "manage_m365", risk: "low" },
  relink_onedrive: { label: "Liên kết lại OneDrive", tool: "manage_m365", risk: "low" },
  raise_mailbox_quota: { label: "Tăng dung lượng hộp thư", tool: "manage_m365", risk: "medium" },
  assign_license: {
    label: "Cấp license phần mềm",
    tool: "manage_m365",
    risk: "medium",
    needsApproval: true,
  },
  reset_dms_session: { label: "Làm mới phiên NewDMS", tool: "manage_newdms", risk: "low" },
  rerun_dms_sync: { label: "Chạy lại đồng bộ NewDMS", tool: "manage_newdms", risk: "medium" },
  refresh_vehicle: { label: "Cập nhật lại hồ sơ xe", tool: "manage_newdms", risk: "low" },
  grant_sap_role: {
    label: "Gán vai trò SAP",
    tool: "manage_sap",
    risk: "high",
    needsApproval: true,
  },
  renew_vpn_certificate: { label: "Gia hạn chứng chỉ VPN", tool: "manage_network", risk: "low" },
  restart_access_point: {
    label: "Khởi động lại bộ phát Wi-Fi",
    tool: "manage_network",
    risk: "medium",
  },
};

export const ACTION_IDS = Object.keys(ACTIONS) as ActionId[];

export const AVAILABILITY_LABELS: Record<TechnicianAvailability, string> = {
  available: "Sẵn sàng",
  busy: "Đang bận",
  on_leave: "Nghỉ phép",
  offline: "Ngoại tuyến",
};

export const AI_FILTER_LABELS: Record<AiFilter, string> = {
  processing: "AI đang xử lý",
  resolved: "AI đã giải quyết",
  partial: "AI xử lý một phần",
  needs_human: "Cần người tiếp nhận",
  handed_off: "Đã chuyển giao",
  waiting_approval: "Chờ phê duyệt",
  failed: "Agent thất bại",
};

export const WEIGHT_LABELS: Record<keyof MatchWeights, string> = {
  skill: "Kỹ năng",
  workload: "Tải công việc",
  availability: "Sẵn sàng",
  experience: "Kinh nghiệm",
  sla: "Hợp SLA",
};

export const DEFAULT_AUTOMATION_SETTINGS: AutomationSettings = {
  isEnabled: true,
  isPaused: false,
  speed: 1,
  maxConcurrentTickets: 4,
  maxConcurrentRuns: 6,
  weights: { skill: 40, workload: 25, availability: 15, experience: 10, sla: 10 },
  autoCloseHours: null,
  faults: { agentError: false, toolTimeout: false, silentFailure: false },
};

const LIVE_AI_STATUSES: ReadonlySet<AiStatus> = new Set([
  "queued",
  "analyzing",
  "decomposing",
  "executing",
  "verifying",
]);

export function isAiLive(status: AiStatus): boolean {
  return LIVE_AI_STATUSES.has(status);
}
