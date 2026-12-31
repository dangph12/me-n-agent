import {
  IconAlertTriangle,
  IconCheck,
  IconClock,
  type Icon,
  IconLoader2,
  IconPlayerSkipForward,
  IconUserQuestion,
} from "@tabler/icons-react";

import { STAGE_LABELS } from "@/lib/automationRules";
import type { StepStatus } from "@/types/agent";
import type { ProcessStage } from "@/types/automation";

import trace from "@/components/StepTrace.module.css";

const STAGE_LOOKS: Record<StepStatus, { icon: Icon; label: string }> = {
  queued: { icon: IconClock, label: "Chưa chạy" },
  running: { icon: IconLoader2, label: "Đang chạy" },
  success: { icon: IconCheck, label: "Xong" },
  failed: { icon: IconAlertTriangle, label: "Lỗi" },
  waiting: { icon: IconUserQuestion, label: "Đang chờ" },
  skipped: { icon: IconPlayerSkipForward, label: "Bỏ qua" },
};

/** The stages of a ticket, drawn like a run trace; a stage has no duration of its own. */
export function StageList({ stages }: { stages: ProcessStage[] }) {
  return (
    <ol className={trace.trace}>
      {stages.map(({ key, status, detail }) => {
        const { icon: StageIcon, label } = STAGE_LOOKS[status];
        return (
          <li
            key={key}
            className={trace.step}
            aria-current={status === "running" ? "step" : undefined}
          >
            <span className={trace.marker} data-status={status}>
              <StageIcon
                size={13}
                stroke={2.2}
                aria-hidden="true"
                className={status === "running" ? trace.spin : undefined}
              />
            </span>
            <div className={trace.body}>
              <div className={trace.row}>
                <span>{STAGE_LABELS[key]}</span>
                <span className={trace.time}>{label}</span>
              </div>
              {detail && <div className={trace.detail}>{detail}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
