import { DEFAULT_AGENT_CONFIG } from "@/lib/agentCatalog";
import type { AgentConfig, AgentDefinition } from "@/types/agent";

interface AgentSeed extends Omit<AgentDefinition, "config"> {
  config: Partial<AgentConfig>;
}

const seeds: AgentSeed[] = [
  {
    name: "Intake Agent",
    type: "intake",
    description: "Đọc yêu cầu mới, trích xuất số VIN, mã đại lý và mã lỗi rồi chuẩn hóa dữ liệu.",
    responsibilities: [
      "Tiếp nhận yêu cầu",
      "Đọc mô tả tiếng Việt",
      "OCR ảnh lỗi",
      "Trích xuất VIN",
      "Trích xuất mã đại lý",
      "Trích xuất mã lỗi",
      "Chuẩn hóa dữ liệu",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions:
        "Đọc tiêu đề, mô tả và ảnh đính kèm. Chỉ ghi lại dữ liệu có trong nội dung, không suy đoán số VIN hay mã đại lý.",
      confidenceThreshold: 60,
      reviewThreshold: 50,
      trigger: "ticket_created",
      allowedTools: ["search_ticket", "update_ticket", "lookup_newdms"],
      outputSchema:
        '{\n  "vin": "string",\n  "dealerCode": "string",\n  "errorCode": "string",\n  "confidence": "number"\n}',
    },
  },
  {
    name: "Classification Agent",
    type: "classification",
    description: "Xác định loại yêu cầu, P&L, danh mục và mức ưu tiên kèm độ tin cậy.",
    responsibilities: [
      "Phân loại sự cố hoặc yêu cầu dịch vụ",
      "Xác định P&L",
      "Xác định danh mục",
      "Xác định mức ưu tiên",
      "Tính độ tin cậy",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions:
        "Chọn đúng một danh mục trong cây danh mục hiện hành. Nếu nội dung mơ hồ, hạ độ tin cậy thay vì đoán.",
      confidenceThreshold: 75,
      trigger: "ticket_created",
      allowedTools: ["search_ticket", "update_ticket"],
      outputSchema:
        '{\n  "type": "string",\n  "categoryId": "string",\n  "priority": "string",\n  "confidence": "number"\n}',
    },
  },
  {
    name: "Knowledge Agent",
    type: "knowledge",
    description: "Tra cứu kho tri thức, tìm ticket tương tự và đề xuất bài hướng dẫn.",
    responsibilities: [
      "Tra cứu kho tri thức",
      "Tìm ticket tương tự",
      "Kiểm tra ticket trùng",
      "Đề xuất bài hướng dẫn",
      "Đề xuất giải pháp",
    ],
    executionMode: "copilot",
    config: {
      systemInstructions:
        "Chỉ trích dẫn bài đã xuất bản. Luôn nêu mã bài hướng dẫn và mã ticket làm căn cứ.",
      allowedTools: ["search_ticket", "search_knowledge", "merge_ticket"],
    },
  },
  {
    name: "Routing Agent",
    type: "routing",
    description: "Đề xuất nhóm và kỹ thuật viên dựa trên lịch trực, bậc kỹ năng và tải công việc.",
    responsibilities: [
      "Đề xuất nhóm xử lý",
      "Kiểm tra lịch trực",
      "Kiểm tra tải công việc",
      "Đề xuất kỹ thuật viên",
      "Đề xuất chuyển cấp khi cần",
    ],
    executionMode: "human_in_the_loop",
    config: {
      systemInstructions:
        "Chỉ chọn kỹ thuật viên đang trong ca và còn dưới trần tải. Ticket P1 ưu tiên bậc L3.",
      allowedTools: ["check_schedule", "assign_ticket", "request_approval"],
      approvalRequired: true,
      fallbackAction: "assign_human",
    },
  },
  {
    name: "Copilot Agent",
    type: "copilot",
    description: "Tóm tắt ticket, đề xuất cách xử lý và soạn sẵn phản hồi cho kỹ thuật viên.",
    responsibilities: [
      "Tóm tắt hội thoại",
      "Soạn câu trả lời",
      "Gợi ý giải pháp",
      "Tạo danh sách công việc",
      "Đề xuất Jira Issue",
    ],
    executionMode: "copilot",
    config: {
      systemInstructions:
        "Viết ngắn, lịch sự, bằng tiếng Việt. Không hứa thời hạn cụ thể khi chưa có xác nhận của kỹ thuật viên.",
      model: "demo-large",
      temperature: 0.4,
      allowedTools: ["search_ticket", "search_knowledge", "create_jira"],
    },
  },
  {
    name: "Change Agent",
    type: "change",
    description: "Đánh giá rủi ro của yêu cầu thay đổi và chuẩn bị hồ sơ trình CAB.",
    responsibilities: [
      "Phân tích yêu cầu thay đổi",
      "Đánh giá rủi ro",
      "Kiểm tra lịch triển khai",
      "Đề xuất phương án khôi phục",
      "Tóm tắt hồ sơ CAB",
    ],
    executionMode: "human_in_the_loop",
    config: {
      systemInstructions:
        "Mọi đề xuất thay đổi phải có phương án khôi phục. Đánh dấu rủi ro cao nếu trùng giờ làm việc.",
      model: "demo-large",
      allowedTools: ["search_ticket", "create_change", "request_approval"],
      approvalRequired: true,
    },
  },
  {
    name: "Knowledge Generation Agent",
    type: "knowledge_generation",
    description:
      "Biến cách xử lý của ticket đã đóng thành bài hướng dẫn nháp, đã ẩn dữ liệu cá nhân.",
    responsibilities: [
      "Đọc ticket đã đóng",
      "Tổng hợp cách xử lý",
      "Ẩn thông tin cá nhân",
      "Tạo bài hướng dẫn nháp",
      "Phân loại bài viết",
    ],
    executionMode: "copilot",
    config: {
      systemInstructions:
        "Loại bỏ tên, email, số điện thoại và số VIN trước khi viết bài. Bài luôn ở trạng thái nháp.",
      trigger: "ticket_closed",
      allowedTools: ["search_ticket", "search_knowledge"],
    },
  },
  {
    name: "Analytics Agent",
    type: "analytics",
    description: "Theo dõi xu hướng ticket và SLA, cảnh báo bất thường và sự cố lặp lại.",
    responsibilities: [
      "Phân tích dữ liệu ticket",
      "Phân tích SLA",
      "Phát hiện bất thường",
      "Tổng hợp báo cáo",
      "Phát hiện sự cố lặp lại",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions: "Chỉ báo cáo số liệu tính được từ dữ liệu ticket, không ngoại suy.",
      model: "demo-fast",
      trigger: "schedule",
      allowedTools: ["search_ticket", "send_teams"],
    },
  },
  {
    name: "Decomposition Agent",
    type: "decomposition",
    description: "Tách một ticket thành các vấn đề riêng và xác định vấn đề nào phải làm trước.",
    responsibilities: [
      "Tách nhiều vấn đề trong một ticket",
      "Gán danh mục và mức ưu tiên cho từng vấn đề",
      "Xác định kỹ năng cần có",
      "Xác định thứ tự phụ thuộc",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions:
        "Mỗi vấn đề chỉ có một hệ thống và một kết quả cần đạt. Không tạo vấn đề không có trong nội dung ticket.",
      confidenceThreshold: 90,
      allowedTools: ["search_ticket"],
    },
  },
  {
    name: "Identity Agent",
    type: "identity",
    description: "Xử lý tài khoản bị khóa, mật khẩu và OTP sau khi xác minh danh tính.",
    responsibilities: [
      "Mở khóa tài khoản",
      "Đặt lại mật khẩu",
      "Đồng bộ OTP",
      "Xác minh danh tính",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions:
        "Luôn xác minh danh tính trước khi thay đổi tài khoản. Không gửi mật khẩu trong nội dung ticket.",
      confidenceThreshold: 90,
      allowedTools: ["search_knowledge", "read_system", "manage_identity"],
      supportedKinds: ["account_locked", "password_reset", "otp_missing"],
      supportedCategoryIds: ["CAT-ACC"],
      allowedActions: ["unlock_account", "reset_password", "resync_otp"],
      escalationGroupId: "GR-IAM",
    },
  },
  {
    name: "Microsoft 365 Agent",
    type: "microsoft365",
    description: "Xử lý Teams, OneDrive, hộp thư và license.",
    responsibilities: [
      "Sửa phiên Teams",
      "Liên kết lại OneDrive",
      "Tăng dung lượng hộp thư",
      "Cấp license sau phê duyệt",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions: "License phát sinh chi phí nên luôn cần phê duyệt trước khi cấp.",
      confidenceThreshold: 90,
      allowedTools: ["search_knowledge", "read_system", "manage_m365", "request_approval"],
      supportedKinds: ["teams_access", "onedrive_sync", "mailbox_quota", "license_request"],
      supportedCategoryIds: ["CAT-M365", "CAT-LIC"],
      allowedActions: [
        "reset_teams_session",
        "relink_onedrive",
        "raise_mailbox_quota",
        "assign_license",
      ],
      escalationGroupId: "GR-M365",
    },
  },
  {
    name: "NewDMS Agent",
    type: "newdms",
    description: "Xử lý đăng nhập, đồng bộ dữ liệu, tra cứu VIN và dữ liệu bảo hành trên NewDMS.",
    responsibilities: [
      "Làm mới phiên NewDMS",
      "Chạy lại đồng bộ",
      "Cập nhật hồ sơ xe",
      "Khoanh vùng sự cố diện rộng",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions:
        "Cần đúng số VIN trước khi sửa hồ sơ xe. Sự cố diện rộng phải báo người ngay.",
      confidenceThreshold: 90,
      allowedTools: ["search_knowledge", "lookup_newdms", "read_system", "manage_newdms"],
      supportedKinds: ["newdms_login", "dms_sync", "dms_lookup", "dms_outage"],
      supportedCategoryIds: ["CAT-DMS"],
      allowedActions: ["reset_dms_session", "rerun_dms_sync", "refresh_vehicle"],
      fallbackAgentId: "AG-15",
      escalationGroupId: "GR-DMS",
    },
  },
  {
    name: "SAP Agent",
    type: "sap",
    description:
      "Chẩn đoán lỗi phân quyền và giao dịch SAP, chuyển SAP AMS khi cần thay đổi quyền.",
    responsibilities: [
      "Chẩn đoán lỗi phân quyền",
      "Chẩn đoán lỗi giao dịch",
      "Chuẩn bị thông tin cho SAP AMS",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions: "Không tự gán vai trò SAP. Chỉ nêu vai trò còn thiếu và căn cứ.",
      confidenceThreshold: 90,
      allowedTools: ["search_knowledge", "lookup_sap", "read_system"],
      supportedKinds: ["sap_access", "sap_transaction"],
      supportedCategoryIds: ["CAT-SAP"],
      escalationGroupId: "GR-SAP",
    },
  },
  {
    name: "Infrastructure Agent",
    type: "infrastructure",
    description: "Xử lý VPN, Wi-Fi, kết nối mạng và khoanh vùng lỗi thiết bị.",
    responsibilities: [
      "Gia hạn chứng chỉ VPN",
      "Khởi động lại bộ phát Wi-Fi",
      "Khoanh vùng lỗi thiết bị",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions:
        "Khởi động lại thiết bị mạng ảnh hưởng nhiều người nên cần chắc chắn về khu vực.",
      confidenceThreshold: 90,
      allowedTools: ["search_knowledge", "read_system", "manage_network"],
      supportedKinds: ["vpn_failure", "network_slow", "device_fault"],
      supportedCategoryIds: ["CAT-NET", "CAT-DEV"],
      allowedActions: ["renew_vpn_certificate", "restart_access_point"],
      escalationGroupId: "GR-INF",
    },
  },
  {
    name: "Application Agent",
    type: "application",
    description: "Phân tích lỗi website, ứng dụng và đề xuất Jira; dự phòng cho NewDMS Agent.",
    responsibilities: ["Phân tích lỗi phần mềm", "Đề xuất Jira Issue", "Dự phòng cho NewDMS Agent"],
    executionMode: "autonomous",
    config: {
      systemInstructions: "Nêu rõ cách tái hiện lỗi trước khi đề xuất Jira.",
      confidenceThreshold: 90,
      allowedTools: [
        "search_knowledge",
        "create_jira",
        "create_change",
        "read_system",
        "manage_newdms",
      ],
      supportedKinds: ["app_error"],
      supportedCategoryIds: ["CAT-WEB", "CAT-DMS"],
      allowedActions: ["reset_dms_session"],
      escalationGroupId: "GR-APP",
    },
  },
  {
    name: "Resolution Agent",
    type: "resolution",
    description: "Tổng hợp kết quả các vấn đề, soạn phản hồi và nội dung cách xử lý.",
    responsibilities: [
      "Tổng hợp kết quả",
      "Soạn phản hồi cho người yêu cầu",
      "Viết cách xử lý",
      "Ghi worklog",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions: "Chỉ nêu việc đã được xác minh. Việc còn lại phải ghi rõ ai đang xử lý.",
      confidenceThreshold: 90,
      allowedTools: ["update_ticket"],
    },
  },
  {
    name: "Verification Agent",
    type: "verification",
    description: "Đọc lại dữ liệu sau mỗi hành động để xác nhận vấn đề đã được giải quyết.",
    responsibilities: [
      "Đọc lại trạng thái hệ thống",
      "Đối chiếu với kết quả cần đạt",
      "Chặn đóng ticket khi chưa đạt",
    ],
    executionMode: "autonomous",
    config: {
      systemInstructions:
        "Không dựa vào báo cáo của Agent thực hiện. Chỉ kết luận từ dữ liệu vừa đọc lại.",
      confidenceThreshold: 90,
      allowedTools: ["read_system"],
    },
  },
];

export const agentSeeds: AgentDefinition[] = seeds.map((seed) => ({
  ...seed,
  config: { ...DEFAULT_AGENT_CONFIG, ...seed.config },
}));
