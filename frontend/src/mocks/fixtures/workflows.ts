import { defaultNodeConfig } from "@/lib/workflowRules";
import type { NodeKind, WorkflowGraph, WorkflowNodeData } from "@/types/workflow";

const STEP_HEIGHT = 96;
const LANE_WIDTH = 240;

function node(
  id: string,
  kind: NodeKind,
  label: string,
  [step, lane]: [number, number],
  config: Record<string, string> = {},
): WorkflowNodeData {
  return {
    id,
    kind,
    label,
    position: { x: lane * LANE_WIDTH, y: step * STEP_HEIGHT },
    config: { ...defaultNodeConfig(kind), ...config },
  };
}

type EdgeSeed = [source: string, target: string, branch?: string];

function graph(nodes: WorkflowNodeData[], edges: EdgeSeed[]): WorkflowGraph {
  return {
    nodes,
    edges: edges.map(([source, target, branch]) => ({
      id: `${source}-${branch ?? "next"}-${target}`,
      source,
      target,
      sourceHandle: branch ?? null,
    })),
  };
}

export const workflowSeeds: { name: string; description: string; graph: WorkflowGraph }[] = [
  {
    name: "Tự động phân loại ticket",
    description:
      "Tiếp nhận, phân loại và đề xuất người xử lý cho mọi ticket mới. Độ tin cậy thấp thì chuyển người kiểm tra.",
    graph: graph(
      [
        node("start", "ticket_created", "Ticket mới", [0, 1]),
        node("intake", "run_agent", "Intake Agent", [1, 1], { agentId: "AG-01" }),
        node("classify", "run_agent", "Classification Agent", [2, 1], { agentId: "AG-02" }),
        node("check", "if_else", "Kiểm tra độ tin cậy", [3, 1], { threshold: "70" }),
        node("review", "manager_approval", "Người kiểm tra phân loại", [4, 2]),
        node("route", "run_agent", "Routing Agent", [5, 1], { agentId: "AG-04" }),
        node("assign", "assign_ticket", "Gán ticket", [6, 1]),
        node("notify", "send_in_app", "Thông báo", [7, 1], {
          message: "Ticket mới đã được phân loại và gán người xử lý",
        }),
      ],
      [
        ["start", "intake"],
        ["intake", "classify"],
        ["classify", "check"],
        ["check", "route", "yes"],
        ["check", "review", "no"],
        ["review", "route"],
        ["route", "assign"],
        ["assign", "notify"],
      ],
    ),
  },
  {
    name: "Đề xuất tri thức",
    description: "Tìm bài hướng dẫn và ticket tương tự, rồi đưa đề xuất vào panel Copilot.",
    graph: graph(
      [
        node("start", "ticket_created", "Ticket mới", [0, 0]),
        node("extract", "data_extraction", "Trích xuất thông tin", [1, 0]),
        node("knowledge", "knowledge_search", "Tìm kho tri thức", [2, 0]),
        node("similar", "run_agent", "Tìm ticket tương tự", [3, 0], { agentId: "AG-03" }),
        node("answer", "response_generation", "Soạn giải pháp", [4, 0]),
        node("suggest", "run_agent", "Hiện đề xuất Copilot", [5, 0], { agentId: "AG-05" }),
      ],
      [
        ["start", "extract"],
        ["extract", "knowledge"],
        ["knowledge", "similar"],
        ["similar", "answer"],
        ["answer", "suggest"],
      ],
    ),
  },
  {
    name: "Chuyển cấp khi sắp quá hạn SLA",
    description: "Kiểm tra người đang xử lý khi SLA sắp hết, gán lại nếu họ không trong ca.",
    graph: graph(
      [
        node("start", "sla_warning", "Cảnh báo SLA", [0, 1]),
        node("status", "condition", "Ticket chưa xử lý xong", [1, 1], {
          check: "ticket_unfinished",
        }),
        node("shift", "condition", "Kỹ thuật viên trong ca", [2, 1], {
          check: "technician_available",
        }),
        node("escalate", "assign_ticket", "Chuyển cấp ticket", [3, 2]),
        node("notify", "send_teams", "Báo nhóm xử lý", [4, 1], {
          message: "Ticket sắp quá hạn SLA, cần ưu tiên xử lý",
        }),
      ],
      [
        ["start", "status"],
        ["status", "shift", "yes"],
        ["shift", "notify", "yes"],
        ["shift", "escalate", "no"],
        ["escalate", "notify"],
      ],
    ),
  },
  {
    name: "Tạo bài tri thức từ ticket",
    description:
      "Tổng hợp cách xử lý của ticket đã đóng thành bài hướng dẫn và chờ duyệt xuất bản.",
    graph: graph(
      [
        node("start", "status_changed", "Ticket đã đóng", [0, 0], { status: "closed" }),
        node("read", "summarization", "Đọc cách xử lý", [1, 0]),
        node("redact", "data_extraction", "Ẩn thông tin cá nhân", [2, 0]),
        node("retry", "retry", "Thử lại nếu Agent lỗi", [3, 0]),
        node("write", "run_agent", "Knowledge Generation Agent", [4, 0], { agentId: "AG-07" }),
        node("approve", "manager_approval", "Duyệt bài viết", [5, 0]),
        node("publish", "publish_article", "Xuất bản bài viết", [6, 0]),
      ],
      [
        ["start", "read"],
        ["read", "redact"],
        ["redact", "retry"],
        ["retry", "write"],
        ["write", "approve"],
        ["approve", "publish"],
      ],
    ),
  },
];
