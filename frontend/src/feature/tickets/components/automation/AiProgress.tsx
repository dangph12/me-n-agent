import { Progress } from "@mantine/core";

import { AiStatusBadge } from "@/components/AutomationBadges";
import type { TicketAiSummary } from "@/types/automation";

import classes from "./Automation.module.css";

export function AiProgress({ done, total }: { done: number; total: number }) {
  if (total === 0) return <span className={classes.hint}>Chưa tách vấn đề</span>;
  return (
    <span className={classes.progress}>
      <Progress
        w={56}
        size={4}
        value={(done / total) * 100}
        color={done === total ? "green" : undefined}
        aria-label="Tỷ lệ vấn đề đã xong"
      />
      {done}/{total}
    </span>
  );
}

interface AiSummaryProps {
  ai: TicketAiSummary;
  /** The ticket header sits in a paragraph, which cannot hold the progress bar. */
  hideProgress?: boolean;
}

/** One-line summary for cards and the ticket header; nothing when agents never touched the ticket. */
export function AiSummary({ ai, hideProgress }: AiSummaryProps) {
  if (ai.status === "not_started") return null;
  return (
    <span className={classes.summary}>
      <span className={classes.hint}>AI</span>
      <AiStatusBadge status={ai.status} />
      {!hideProgress && ai.issueCount > 0 && (
        <AiProgress done={ai.doneCount} total={ai.issueCount} />
      )}
    </span>
  );
}
