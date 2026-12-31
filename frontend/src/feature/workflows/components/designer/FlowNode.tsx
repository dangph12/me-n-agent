import {
  IconAlertTriangle,
  IconCheck,
  IconClock,
  type Icon,
  IconLoader2,
  IconPlayerSkipForward,
  IconUserQuestion,
} from "@tabler/icons-react";
import { Handle, type Node, type NodeProps, Position } from "@xyflow/react";

import { NODE_CATEGORY_LABELS, NODE_DEFINITIONS } from "@/lib/workflowRules";
import type { StepStatus } from "@/types/agent";
import type { NodeKind } from "@/types/workflow";

import { NODE_HEIGHT, NODE_WIDTH } from "./canvasSettings";
import { CATEGORY_ICONS } from "./nodeIcons";

import classes from "./Designer.module.css";

export type FlowNodeType = Node<
  { kind: NodeKind; label: string; status: StepStatus | null; hasIssue: boolean },
  "step"
>;

const STATUS_ICONS: Record<StepStatus, Icon> = {
  queued: IconClock,
  running: IconLoader2,
  success: IconCheck,
  failed: IconAlertTriangle,
  waiting: IconUserQuestion,
  skipped: IconPlayerSkipForward,
};

const STATUS_LABELS: Record<StepStatus, string> = {
  queued: "Chưa chạy",
  running: "Đang chạy",
  success: "Đã chạy xong",
  failed: "Lỗi",
  waiting: "Chờ phê duyệt",
  skipped: "Bỏ qua",
};

function branchLeft(index: number, count: number): string {
  return `${((index + 1) / (count + 1)) * 100}%`;
}

export function FlowNode({ data, selected }: NodeProps<FlowNodeType>) {
  const { category, branches } = NODE_DEFINITIONS[data.kind];
  const CategoryIcon = CATEGORY_ICONS[category];
  const StatusIcon = data.status ? STATUS_ICONS[data.status] : null;
  return (
    <div
      className={classes.node}
      data-selected={selected}
      data-status={data.status ?? undefined}
      data-issue={data.hasIssue}
      style={{ width: NODE_WIDTH, height: NODE_HEIGHT }}
    >
      {category !== "trigger" && <Handle type="target" position={Position.Top} />}
      <CategoryIcon size={18} stroke={1.8} aria-hidden="true" />
      <span className={classes.nodeText}>
        <span className={classes.nodeLabel}>{data.label}</span>
        <span className={classes.nodeKind}>{NODE_CATEGORY_LABELS[category]}</span>
      </span>
      {StatusIcon && data.status && (
        <StatusIcon
          size={16}
          aria-label={STATUS_LABELS[data.status]}
          className={data.status === "running" ? classes.spin : undefined}
        />
      )}
      {!StatusIcon && data.hasIssue && (
        <IconAlertTriangle size={16} aria-label="Cần kiểm tra cấu hình" />
      )}
      {branches ? (
        branches.map((branch, index) => (
          <Handle
            key={branch.id}
            id={branch.id}
            type="source"
            position={Position.Bottom}
            title={branch.label}
            style={{ left: branchLeft(index, branches.length) }}
          />
        ))
      ) : (
        <Handle type="source" position={Position.Bottom} />
      )}
    </div>
  );
}
