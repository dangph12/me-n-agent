import {
  IconAlertTriangle,
  IconCheck,
  IconClock,
  type Icon,
  IconLoader2,
  IconPlayerSkipForward,
  IconUserQuestion,
} from "@tabler/icons-react";

import { formatDuration } from "@/lib/format";
import type { StepStatus } from "@/types/agent";

import classes from "./StepTrace.module.css";

const STEP_ICONS: Record<StepStatus, Icon> = {
  queued: IconClock,
  running: IconLoader2,
  success: IconCheck,
  failed: IconAlertTriangle,
  waiting: IconUserQuestion,
  skipped: IconPlayerSkipForward,
};

const STEP_LABELS: Record<StepStatus, string> = {
  queued: "Chưa chạy",
  running: "Đang chạy",
  success: "Xong",
  failed: "Lỗi",
  waiting: "Chờ duyệt",
  skipped: "Bỏ qua",
};

export interface TraceStep {
  key: string;
  name: string;
  status: StepStatus;
  durationMs: number;
  detail: string;
  note?: string;
}

/** Vertical log of an execution, used by agent runs and workflow runs. */
export function StepTrace({ steps }: { steps: TraceStep[] }) {
  return (
    <ol className={classes.trace}>
      {steps.map(({ key, name, status, durationMs, detail, note }) => {
        const StepIcon = STEP_ICONS[status];
        const hasDuration = status === "success" || status === "failed";
        return (
          <li key={key} className={classes.step}>
            <span className={classes.marker} data-status={status}>
              <StepIcon
                size={13}
                stroke={2.2}
                aria-hidden="true"
                className={status === "running" ? classes.spin : undefined}
              />
            </span>
            <div className={classes.body}>
              <div className={classes.row}>
                <span>{name}</span>
                <span className={classes.time}>
                  {hasDuration ? formatDuration(durationMs) : STEP_LABELS[status]}
                </span>
              </div>
              {note && <div className={classes.detail}>{note}</div>}
              {detail && <div className={classes.detail}>{detail}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
