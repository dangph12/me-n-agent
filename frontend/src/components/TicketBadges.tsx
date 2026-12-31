import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowUp,
  IconBan,
  IconCircleCheck,
  IconCircleDashed,
  IconClock,
  IconClockPause,
  IconFlame,
  IconLock,
  IconMinus,
  IconPlayerPlay,
  IconSparkles,
  IconUserCheck,
  IconUserQuestion,
} from "@tabler/icons-react";

import { useNow } from "@/hooks/useNow";
import { formatDateTime, formatSpan } from "@/lib/format";
import {
  getSlaState,
  SLA_STATE_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
} from "@/lib/ticketRules";
import type { SlaState, TicketPriority, TicketRecord, TicketStatus } from "@/types/ticket";

import { type PillLook, StatusPill } from "./StatusPill";

const STATUS_LOOKS: Record<TicketStatus, PillLook> = {
  new: { tone: "neutral", icon: IconSparkles },
  open: { tone: "neutral", icon: IconUserCheck },
  in_progress: { tone: "strong", icon: IconPlayerPlay },
  pending: { tone: "muted", icon: IconClockPause },
  waiting_approval: { tone: "muted", icon: IconUserQuestion },
  waiting_third_party: { tone: "muted", icon: IconCircleDashed },
  resolved: { tone: "success", icon: IconCircleCheck },
  closed: { tone: "muted", icon: IconLock },
  cancelled: { tone: "muted", icon: IconBan },
};

const PRIORITY_LOOKS: Record<TicketPriority, PillLook> = {
  P1: { tone: "critical", icon: IconFlame },
  P2: { tone: "danger", icon: IconArrowUp },
  P3: { tone: "neutral", icon: IconMinus },
  P4: { tone: "muted", icon: IconArrowDown },
};

const SLA_LOOKS: Record<SlaState, PillLook> = {
  on_track: { tone: "neutral", icon: IconClock },
  warning: { tone: "danger", icon: IconClock },
  breached: { tone: "critical", icon: IconAlertTriangle },
  paused: { tone: "muted", icon: IconClockPause },
  met: { tone: "success", icon: IconCircleCheck },
  missed: { tone: "danger", icon: IconAlertTriangle },
};

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  return <StatusPill {...STATUS_LOOKS[status]}>{TICKET_STATUS_LABELS[status]}</StatusPill>;
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return (
    <StatusPill {...PRIORITY_LOOKS[priority]}>
      {priority} {TICKET_PRIORITY_LABELS[priority]}
    </StatusPill>
  );
}

type SlaTicket = Pick<
  TicketRecord,
  "status" | "priority" | "slaDueAt" | "slaPausedAt" | "resolvedAt"
>;

const SLA_COUNTDOWN: Partial<Record<SlaState, string>> = {
  on_track: "Còn",
  warning: "Còn",
  breached: "Quá",
};

export function SlaBadge({ ticket }: { ticket: SlaTicket }) {
  const now = useNow();
  if (ticket.status === "cancelled") {
    return (
      <StatusPill tone="muted" icon={IconClockPause}>
        Không tính SLA
      </StatusPill>
    );
  }
  const state = getSlaState(ticket, now);
  const prefix = SLA_COUNTDOWN[state];
  return (
    <span title={`${SLA_STATE_LABELS[state]}. Hạn SLA ${formatDateTime(ticket.slaDueAt)}`}>
      <StatusPill {...SLA_LOOKS[state]}>
        {prefix
          ? `${prefix} ${formatSpan(Date.parse(ticket.slaDueAt) - now)}`
          : SLA_STATE_LABELS[state]}
      </StatusPill>
    </span>
  );
}
