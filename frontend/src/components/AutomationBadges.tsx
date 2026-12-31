import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleDashed,
  IconClock,
  type Icon,
  IconHandStop,
  IconLoader2,
  IconMessageQuestion,
  IconPlayerPause,
  IconShieldCheck,
  IconUser,
  IconUserCheck,
  IconUserQuestion,
  IconUsersGroup,
} from "@tabler/icons-react";

import {
  AI_STATUS_LABELS,
  HANDOFF_STATUS_LABELS,
  ISSUE_STATUS_LABELS,
} from "@/lib/automationRules";
import type { AiStatus, HandoffStatus, IssueStatus } from "@/types/automation";

import { type PillLook, StatusPill } from "./StatusPill";

const look = (tone: PillLook["tone"], icon: Icon): PillLook => ({ tone, icon });

const AI_LOOKS: Record<AiStatus, PillLook> = {
  not_started: look("muted", IconCircleDashed),
  queued: look("muted", IconClock),
  analyzing: look("strong", IconLoader2),
  decomposing: look("strong", IconLoader2),
  executing: look("strong", IconLoader2),
  verifying: look("strong", IconShieldCheck),
  partially_resolved: look("neutral", IconUserCheck),
  waiting_approval: look("neutral", IconUserQuestion),
  waiting_input: look("neutral", IconMessageQuestion),
  human_required: look("neutral", IconUser),
  completed: look("success", IconCircleCheck),
  failed: look("danger", IconAlertTriangle),
  paused: look("muted", IconPlayerPause),
  cancelled: look("muted", IconHandStop),
};

const ISSUE_LOOKS: Record<IssueStatus, PillLook> = {
  pending: look("muted", IconClock),
  analyzing: look("strong", IconLoader2),
  processing: look("strong", IconLoader2),
  blocked: look("muted", IconHandStop),
  waiting_approval: look("neutral", IconUserQuestion),
  waiting_input: look("neutral", IconMessageQuestion),
  verification_failed: look("danger", IconAlertTriangle),
  resolved: look("success", IconCircleCheck),
  escalated: look("neutral", IconUser),
  human_in_progress: look("neutral", IconUserCheck),
  completed: look("success", IconCircleCheck),
};

const HANDOFF_LOOKS: Record<HandoffStatus, PillLook> = {
  none: look("muted", IconCircleDashed),
  group_queue: look("danger", IconUsersGroup),
  waiting: look("strong", IconUserQuestion),
  accepted: look("neutral", IconUserCheck),
  completed: look("success", IconCircleCheck),
};

export function AiStatusBadge({ status }: { status: AiStatus }) {
  return <StatusPill {...AI_LOOKS[status]}>{AI_STATUS_LABELS[status]}</StatusPill>;
}

export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  return <StatusPill {...ISSUE_LOOKS[status]}>{ISSUE_STATUS_LABELS[status]}</StatusPill>;
}

export function HandoffBadge({ status }: { status: HandoffStatus }) {
  return <StatusPill {...HANDOFF_LOOKS[status]}>{HANDOFF_STATUS_LABELS[status]}</StatusPill>;
}
