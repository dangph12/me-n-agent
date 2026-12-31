import { IconCircleCheck, IconCircleOff, IconPencil } from "@tabler/icons-react";

import { type PillLook, StatusPill } from "@/components/StatusPill";
import type { WorkflowStatus } from "@/types/workflow";

const STATUS_LOOKS: Record<WorkflowStatus, PillLook & { label: string }> = {
  draft: { tone: "neutral", icon: IconPencil, label: "Bản nháp" },
  published: { tone: "success", icon: IconCircleCheck, label: "Đang bật" },
  disabled: { tone: "muted", icon: IconCircleOff, label: "Đã tắt" },
};

export function WorkflowStatusBadge({ status }: { status: WorkflowStatus }) {
  const { label, ...look } = STATUS_LOOKS[status];
  return <StatusPill {...look}>{label}</StatusPill>;
}
