import type {
  NodeCategory,
  NodeKind,
  ValidationIssue,
  WorkflowGraph,
  WorkflowNodeData,
} from "@/types/workflow";

export const NODE_CATEGORY_LABELS: Record<NodeCategory, string> = {
  trigger: "Kích hoạt",
  agent: "Agent",
  ai: "Bước AI",
  logic: "Logic",
  approval: "Phê duyệt",
  action: "Hành động",
  notification: "Thông báo",
};

export interface ConfigField {
  key: string;
  label: string;
  kind: "text" | "number" | "agent" | "select";
  options?: { value: string; label: string }[];
  defaultValue: string;
  required?: boolean;
  min?: number;
  max?: number;
}

interface NodeDefinition {
  label: string;
  category: NodeCategory;
  /** What the node does, for nodes whose name and fields do not say enough. */
  help?: string;
  fields?: ConfigField[];
  /** Named outputs. Nodes without branches have a single unnamed output. */
  branches?: { id: string; label: string }[];
}

const YES_NO = [
  { id: "yes", label: "Đúng" },
  { id: "no", label: "Sai" },
];

const MESSAGE_FIELD: ConfigField = {
  key: "message",
  label: "Nội dung",
  kind: "text",
  defaultValue: "Ticket vừa được cập nhật",
  required: true,
};

const STATUS_FIELD: ConfigField = {
  key: "status",
  label: "Khi chuyển sang trạng thái",
  kind: "select",
  options: [
    { value: "in_progress", label: "Đang xử lý" },
    { value: "waiting_approval", label: "Chờ phê duyệt" },
    { value: "resolved", label: "Đã xử lý" },
    { value: "closed", label: "Đã đóng" },
  ],
  defaultValue: "closed",
};

const CONFIDENCE_FIELD: ConfigField = {
  key: "threshold",
  label: "Độ tin cậy tối thiểu (%)",
  kind: "number",
  defaultValue: "70",
  required: true,
  min: 0,
  max: 100,
};

const CONDITION_FIELD: ConfigField = {
  key: "check",
  label: "Điều kiện",
  kind: "select",
  options: [
    { value: "ticket_unfinished", label: "Ticket chưa xử lý xong" },
    { value: "has_technician", label: "Ticket đã có kỹ thuật viên" },
    { value: "technician_available", label: "Kỹ thuật viên đang trong ca" },
    { value: "is_incident", label: "Ticket là sự cố" },
  ],
  defaultValue: "ticket_unfinished",
};

export const NODE_DEFINITIONS: Record<NodeKind, NodeDefinition> = {
  ticket_created: { label: "Ticket mới", category: "trigger" },
  ticket_updated: { label: "Ticket thay đổi", category: "trigger" },
  status_changed: { label: "Đổi trạng thái", category: "trigger", fields: [STATUS_FIELD] },
  email_received: { label: "Nhận email", category: "trigger" },
  webhook_received: { label: "Nhận webhook", category: "trigger" },
  sla_warning: { label: "Cảnh báo SLA", category: "trigger" },
  scheduled: {
    label: "Theo lịch",
    category: "trigger",
    fields: [{ key: "time", label: "Giờ chạy", kind: "text", defaultValue: "08:00" }],
  },
  manual: { label: "Thủ công", category: "trigger" },
  run_agent: {
    label: "Chạy Agent",
    category: "agent",
    fields: [{ key: "agentId", label: "Agent", kind: "agent", defaultValue: "", required: true }],
  },
  ocr: { label: "OCR ảnh", category: "ai" },
  data_extraction: { label: "Trích xuất dữ liệu", category: "ai" },
  classification: { label: "Phân loại", category: "ai" },
  summarization: { label: "Tóm tắt", category: "ai" },
  knowledge_search: { label: "Tìm tri thức", category: "ai" },
  response_generation: { label: "Soạn phản hồi", category: "ai" },
  confidence_scoring: { label: "Chấm độ tin cậy", category: "ai" },
  if_else: {
    label: "Kiểm tra độ tin cậy",
    category: "logic",
    fields: [CONFIDENCE_FIELD],
    branches: YES_NO,
  },
  switch: {
    label: "Rẽ theo loại ticket",
    category: "logic",
    branches: [
      { id: "incident", label: "Sự cố" },
      { id: "service_request", label: "Yêu cầu" },
    ],
  },
  delay: {
    label: "Chờ",
    category: "logic",
    fields: [
      {
        key: "seconds",
        label: "Số giây chờ",
        kind: "number",
        defaultValue: "2",
        required: true,
        min: 1,
        max: 30,
      },
    ],
  },
  retry: {
    label: "Thử lại",
    category: "logic",
    help: "Chỉ áp dụng cho bước nối ngay sau node này. Nếu bước đó lỗi, workflow chờ 2 giây rồi chạy lại, mỗi lần sau chờ lâu gấp đôi. Hết số lần mà vẫn lỗi thì workflow dừng. Lỗi do thiếu dữ liệu hoặc sai cấu hình không được thử lại.",
    fields: [
      {
        key: "times",
        label: "Số lần thử lại tối đa",
        kind: "number",
        defaultValue: "2",
        required: true,
        min: 1,
        max: 5,
      },
    ],
  },
  loop: {
    label: "Lặp bước kế tiếp",
    category: "logic",
    help: "Bước nối ngay sau node này chạy đủ số lần đã đặt, rồi workflow đi tiếp với kết quả của lần cuối. Một lần bị lỗi thì workflow dừng, không chạy các lần còn lại.",
    fields: [
      {
        key: "times",
        label: "Số lần chạy",
        kind: "number",
        defaultValue: "3",
        required: true,
        min: 1,
        max: 10,
      },
    ],
  },
  condition: {
    label: "Điều kiện",
    category: "logic",
    fields: [CONDITION_FIELD],
    branches: YES_NO,
  },
  manager_approval: { label: "Quản lý duyệt", category: "approval" },
  pl_approval: { label: "P&L duyệt", category: "approval" },
  cab_approval: { label: "CAB duyệt", category: "approval" },
  multi_level_approval: {
    label: "Duyệt hai cấp",
    category: "approval",
    help: "Cần hai người khác nhau duyệt lần lượt: quản lý, rồi cấp tiếp theo. Bất kỳ cấp nào từ chối thì workflow dừng.",
  },
  create_ticket: { label: "Tạo ticket", category: "action" },
  update_ticket: { label: "Cập nhật ticket", category: "action" },
  assign_ticket: { label: "Gán ticket", category: "action" },
  merge_ticket: { label: "Gộp ticket", category: "action" },
  create_task: {
    label: "Tạo công việc con",
    category: "action",
    fields: [
      {
        key: "title",
        label: "Tên công việc",
        kind: "text",
        defaultValue: "Kiểm tra lại với người yêu cầu",
        required: true,
      },
    ],
  },
  create_jira: { label: "Tạo Jira Issue", category: "action" },
  create_change: { label: "Tạo yêu cầu thay đổi", category: "action" },
  close_ticket: { label: "Đóng ticket", category: "action" },
  publish_article: { label: "Xuất bản bài tri thức", category: "action" },
  send_email: { label: "Gửi email", category: "notification", fields: [MESSAGE_FIELD] },
  send_teams: { label: "Gửi Teams", category: "notification", fields: [MESSAGE_FIELD] },
  send_in_app: {
    label: "Thông báo trong ứng dụng",
    category: "notification",
    fields: [MESSAGE_FIELD],
  },
  send_sms: { label: "Gửi SMS", category: "notification", fields: [MESSAGE_FIELD] },
};

export const NODE_KINDS = Object.keys(NODE_DEFINITIONS) as NodeKind[];

export function defaultNodeConfig(kind: NodeKind): Record<string, string> {
  const fields = NODE_DEFINITIONS[kind].fields ?? [];
  return Object.fromEntries(fields.map((field) => [field.key, field.defaultValue]));
}

function validateNodeConfig(node: WorkflowNodeData): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const field of NODE_DEFINITIONS[node.kind].fields ?? []) {
    const value = node.config[field.key]?.trim() ?? "";
    if (field.required && !value) {
      issues.push({ nodeId: node.id, message: `"${node.label}" chưa điền ${field.label}.` });
      continue;
    }
    if (field.kind !== "number" || !value) continue;
    const amount = Number(value);
    const isInRange = amount >= (field.min ?? -Infinity) && amount <= (field.max ?? Infinity);
    if (!isInRange) {
      issues.push({
        nodeId: node.id,
        message: `"${node.label}": ${field.label} phải từ ${field.min} đến ${field.max}.`,
      });
    }
  }
  return issues;
}

function isRepeater({ kind }: WorkflowNodeData): boolean {
  return kind === "retry" || kind === "loop";
}

/** Retry and loop nodes act on the steps directly after them, and on each step only one may act. */
function validateRepeaters({ nodes, edges }: WorkflowGraph): ValidationIssue[] {
  const repeaters = nodes.filter(isRepeater);
  const targetIds = edges
    .filter((edge) => repeaters.some((node) => node.id === edge.source))
    .map((edge) => edge.target);
  const unconnected = repeaters
    .filter((node) => !edges.some((edge) => edge.source === node.id))
    .map((node) => ({ nodeId: node.id, message: `"${node.label}" chưa nối với bước cần chạy.` }));
  const misplaced = nodes
    .filter((node) => targetIds.includes(node.id))
    .filter((node) => isRepeater(node) || NODE_DEFINITIONS[node.kind].category === "approval")
    .map((node) => ({
      nodeId: node.id,
      message: `"${node.label}" không thể đứng ngay sau node Thử lại hoặc Lặp bước kế tiếp.`,
    }));
  const doubled = nodes
    .filter((node) => targetIds.filter((id) => id === node.id).length > 1)
    .map((node) => ({
      nodeId: node.id,
      message: `"${node.label}" chỉ được đứng sau một node Thử lại hoặc Lặp bước kế tiếp.`,
    }));
  return [...unconnected, ...misplaced, ...doubled];
}

function findReachable(graph: WorkflowGraph, startId: string): Set<string> {
  const reached = new Set([startId]);
  const queue = [startId];
  for (let current = queue.shift(); current; current = queue.shift()) {
    const nextIds = graph.edges
      .filter((edge) => edge.source === current && !reached.has(edge.target))
      .map((edge) => edge.target);
    for (const id of nextIds) {
      reached.add(id);
      queue.push(id);
    }
  }
  return reached;
}

/** True when following the edges from some node leads back to it. */
export function hasCycle(graph: WorkflowGraph): boolean {
  return graph.nodes.some((node) =>
    graph.edges
      .filter((edge) => edge.source === node.id)
      .some((edge) => findReachable(graph, edge.target).has(node.id)),
  );
}

export function validateWorkflow(graph: WorkflowGraph): ValidationIssue[] {
  const triggers = graph.nodes.filter((node) => NODE_DEFINITIONS[node.kind].category === "trigger");
  if (triggers.length !== 1) {
    return [{ nodeId: null, message: "Workflow cần đúng một node kích hoạt." }];
  }

  const issues = [...graph.nodes.flatMap(validateNodeConfig), ...validateRepeaters(graph)];
  if (graph.nodes.length < 2) {
    issues.push({ nodeId: null, message: "Workflow cần ít nhất một bước sau node kích hoạt." });
  }
  if (hasCycle(graph)) {
    issues.push({ nodeId: null, message: "Các node đang nối thành vòng kín." });
  }

  const reachable = findReachable(graph, triggers[0].id);
  for (const node of graph.nodes) {
    if (!reachable.has(node.id)) {
      issues.push({ nodeId: node.id, message: `"${node.label}" chưa nối với luồng chính.` });
    }
  }
  return issues;
}
