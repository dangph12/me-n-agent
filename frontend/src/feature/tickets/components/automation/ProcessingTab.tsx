import { Group, Stack, Text } from "@mantine/core";
import { IconHandStop, IconPlayerPause, IconPlayerPlay } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";

import { isIssueDone } from "@/automation/states";
import { AiStatusBadge } from "@/components/AutomationBadges";
import { Panel } from "@/components/Page";
import { EmptyState } from "@/components/QueryView";
import { isRunLive } from "@/lib/agentCatalog";
import { AUTOMATION_TRIGGER_LABELS, isAiLive } from "@/lib/automationRules";
import { formatDateTime, formatPercent } from "@/lib/format";
import { isFinished } from "@/lib/ticketRules";
import type { AiStatus, AutomationEvent, TicketAutomation } from "@/types/automation";
import type { TicketDetail } from "@/types/ticket";

import { ticketQueries } from "../../queries/ticketQueries";
import { formatElapsed } from "../../utils/formatElapsed";
import { ACTOR_ICONS } from "../detail/actorIcons";
import { AiProgress } from "./AiProgress";
import { AutomationView } from "./AutomationView";
import { CommandButton } from "./CommandButton";
import { Facts } from "./Section";
import { StageList } from "./StageList";

import detailClasses from "../detail/TicketDetail.module.css";

const ICON_SIZE = 14;
const STOPPABLE_STATUSES: readonly AiStatus[] = ["paused", "waiting_approval", "waiting_input"];

const SOURCE_LABELS: Record<AutomationEvent["source"], string> = {
  human: "con người",
  agent: "Agent",
  system: "hệ thống",
};

function ProcessControls({ ticketId, status }: { ticketId: string; status: AiStatus }) {
  const isLive = isAiLive(status);
  return (
    <Group gap="xs">
      {status === "cancelled" && (
        <CommandButton ticketId={ticketId} command="start" variant="filled" />
      )}
      {status === "paused" && (
        <CommandButton
          ticketId={ticketId}
          command="resume"
          variant="filled"
          leftSection={<IconPlayerPlay size={ICON_SIZE} />}
        />
      )}
      {isLive && (
        <CommandButton
          ticketId={ticketId}
          command="pause"
          leftSection={<IconPlayerPause size={ICON_SIZE} />}
        />
      )}
      {(isLive || STOPPABLE_STATUSES.includes(status)) && (
        <CommandButton
          ticketId={ticketId}
          command="takeover"
          leftSection={<IconHandStop size={ICON_SIZE} />}
          confirmation={{
            title: `Tiếp quản ${ticketId}?`,
            description:
              "Các Agent dừng những bước chưa chạy. Kết quả đã có được giữ nguyên và các vấn đề còn mở chuyển sang cho bạn.",
          }}
        />
      )}
    </Group>
  );
}

function EventLog({ events }: { events: AutomationEvent[] }) {
  if (events.length === 0) return <EmptyState title="Chưa có sự kiện nào" />;
  return (
    <ol className={detailClasses.timeline}>
      {events.map(({ id, kind, source, outcome, createdAt }) => {
        const SourceIcon = ACTOR_ICONS[source];
        return (
          <li key={id} className={detailClasses.event}>
            <SourceIcon size={15} aria-hidden="true" />
            <span>
              <strong>{AUTOMATION_TRIGGER_LABELS[kind]}</strong> từ {SOURCE_LABELS[source]}
            </span>
            <time className={detailClasses.time} dateTime={createdAt}>
              {formatDateTime(createdAt)}
            </time>
            <span className={detailClasses.eventDetail}>{outcome}</span>
          </li>
        );
      })}
    </ol>
  );
}

interface ProcessingProps {
  ticket: TicketDetail;
  automation: TicketAutomation;
  now: number;
}

function Processing({ ticket, automation, now }: ProcessingProps) {
  const { process, stages, issues, events, agentCount, confidence } = automation;
  const runs = useQuery(ticketQueries.agentRuns(ticket.id));
  const runningAgents = new Set(
    runs.data?.filter((run) => isRunLive(run.status)).map((run) => run.agentName),
  );
  const doneStages = stages.filter(({ status }) => status === "success");
  return (
    <Stack gap="md">
      <Panel title="Tình trạng xử lý" actions={<AiStatusBadge status={process.status} />}>
        <Stack gap="md">
          <Facts
            items={[
              ["Agent đang chạy", [...runningAgents].join(", ") || "Không có"],
              ["Agent đã tham gia", agentCount],
              ["Giai đoạn đã xong", `${doneStages.length}/${stages.length}`],
              ["Thời gian xử lý", formatElapsed(process, now)],
              ["Độ tin cậy", formatPercent(confidence)],
              ["Bắt đầu do", AUTOMATION_TRIGGER_LABELS[process.trigger]],
              [
                "Vấn đề đã xong",
                <AiProgress
                  key="progress"
                  done={issues.filter((issue) => isIssueDone(issue.status)).length}
                  total={issues.length}
                />,
              ],
            ]}
          />
          {process.isAssisting && (
            <Text size="sm" c="dimmed">
              Kỹ thuật viên đang phụ trách. Agent chỉ hỗ trợ khi được yêu cầu.
            </Text>
          )}
          {!isFinished(ticket.status) && (
            <ProcessControls ticketId={ticket.id} status={process.status} />
          )}
        </Stack>
      </Panel>
      <Panel title="Các giai đoạn">
        <StageList stages={stages} />
      </Panel>
      <Panel title="Sự kiện tự động">
        <EventLog events={events} />
      </Panel>
    </Stack>
  );
}

export function ProcessingTab({ ticket }: { ticket: TicketDetail }) {
  return (
    <AutomationView ticket={ticket}>
      {(automation, now) => <Processing ticket={ticket} automation={automation} now={now} />}
    </AutomationView>
  );
}
