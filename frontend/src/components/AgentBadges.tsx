import {
  IconAlertTriangle,
  IconAppWindow,
  IconArchive,
  IconArrowsSplit2,
  IconBan,
  IconBook2,
  IconBuildingBank,
  IconCar,
  IconChartHistogram,
  IconCircleCheck,
  IconClipboardCheck,
  IconClock,
  IconCloud,
  IconFileImport,
  IconFilePencil,
  type Icon,
  IconHandStop,
  IconKey,
  IconListTree,
  IconLoader2,
  IconMessageChatbot,
  IconNetwork,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconReplace,
  IconRobot,
  IconShieldCheck,
  IconTags,
  IconUserQuestion,
} from "@tabler/icons-react";

import { AGENT_STATUS_LABELS, EXECUTION_MODE_LABELS, RUN_STATUS_LABELS } from "@/lib/agentCatalog";
import type { AgentStatus, AgentType, ExecutionMode, RunStatus } from "@/types/agent";

import { type PillLook, StatusPill } from "./StatusPill";

import classes from "./AgentBadges.module.css";

const AGENT_ICONS: Record<AgentType, Icon> = {
  intake: IconFileImport,
  classification: IconTags,
  knowledge: IconBook2,
  routing: IconArrowsSplit2,
  copilot: IconMessageChatbot,
  change: IconReplace,
  knowledge_generation: IconFilePencil,
  analytics: IconChartHistogram,
  decomposition: IconListTree,
  identity: IconKey,
  microsoft365: IconCloud,
  newdms: IconCar,
  sap: IconBuildingBank,
  infrastructure: IconNetwork,
  application: IconAppWindow,
  resolution: IconClipboardCheck,
  verification: IconShieldCheck,
};

const AGENT_STATUS_LOOKS: Record<AgentStatus, PillLook> = {
  draft: { tone: "neutral", icon: IconPencil },
  active: { tone: "success", icon: IconCircleCheck },
  paused: { tone: "muted", icon: IconPlayerPause },
  error: { tone: "danger", icon: IconAlertTriangle },
  archived: { tone: "muted", icon: IconArchive },
};

const RUN_STATUS_LOOKS: Record<RunStatus, PillLook> = {
  queued: { tone: "muted", icon: IconClock },
  running: { tone: "strong", icon: IconLoader2 },
  success: { tone: "success", icon: IconCircleCheck },
  failed: { tone: "danger", icon: IconAlertTriangle },
  waiting_approval: { tone: "neutral", icon: IconUserQuestion },
  cancelled: { tone: "muted", icon: IconBan },
};

const MODE_LOOKS: Record<ExecutionMode, PillLook> = {
  copilot: { tone: "neutral", icon: IconHandStop },
  autonomous: { tone: "neutral", icon: IconPlayerPlay },
  human_in_the_loop: { tone: "neutral", icon: IconUserQuestion },
};

export function AgentIcon({ type }: { type: AgentType | null }) {
  const TypeIcon = type ? AGENT_ICONS[type] : IconRobot;
  return (
    <span className={classes.icon} aria-hidden="true">
      <TypeIcon size={18} stroke={1.8} />
    </span>
  );
}

export function AgentStatusBadge({ status }: { status: AgentStatus }) {
  return <StatusPill {...AGENT_STATUS_LOOKS[status]}>{AGENT_STATUS_LABELS[status]}</StatusPill>;
}

export function RunStatusBadge({ status }: { status: RunStatus }) {
  return <StatusPill {...RUN_STATUS_LOOKS[status]}>{RUN_STATUS_LABELS[status]}</StatusPill>;
}

export function ExecutionModeBadge({ mode }: { mode: ExecutionMode }) {
  return <StatusPill {...MODE_LOOKS[mode]}>{EXECUTION_MODE_LABELS[mode]}</StatusPill>;
}
