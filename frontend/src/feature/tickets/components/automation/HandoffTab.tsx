import { Group, Stack, Text } from "@mantine/core";

import { isWithPeople } from "@/automation/states";
import { HandoffBadge } from "@/components/AutomationBadges";
import { Panel } from "@/components/Page";
import { EmptyState } from "@/components/QueryView";
import { ESCALATION_LABELS } from "@/lib/automationRules";
import { formatDateTime } from "@/lib/format";
import { isFinished } from "@/lib/ticketRules";
import type { TicketAutomation, TicketIssue } from "@/types/automation";
import type { TicketDetail } from "@/types/ticket";

import { AiProgress } from "./AiProgress";
import { AutomationView } from "./AutomationView";
import { CommandButton } from "./CommandButton";
import { IssueActions } from "./IssueActions";
import { IssueHeader } from "./IssueCard";
import { MatchDetails } from "./MatchDetails";
import { References } from "./References";
import { Facts, Section } from "./Section";

import detailClasses from "../detail/TicketDetail.module.css";
import classes from "./Automation.module.css";

function OpenIssue({ issue, isLocked }: { issue: TicketIssue; isLocked: boolean }) {
  const { escalation, nextAction, technician } = issue;
  return (
    <li className={classes.issue}>
      <IssueHeader issue={issue} />
      <p className={classes.text}>
        {technician ? `Người phụ trách: ${technician.name}.` : "Chưa có người phụ trách."}
        {escalation && ` ${ESCALATION_LABELS[escalation.reason]}. ${escalation.detail}`}
      </p>
      {nextAction && (
        <p className={classes.text}>
          <strong>Bước tiếp theo:</strong> {nextAction}
        </p>
      )}
      {!isLocked && <IssueActions issue={issue} />}
    </li>
  );
}

interface HandoffContentProps {
  ticket: TicketDetail;
  automation: TicketAutomation;
}

function HandoffContent({ ticket, automation }: HandoffContentProps) {
  const { handoff, issues, canConfirm } = automation;
  const { doneIssues, openIssues, reasons, match, agentNames, references } = handoff;
  const isLocked = isFinished(ticket.status);

  if (handoff.status === "none") {
    return (
      <Panel>
        <EmptyState
          title="Chưa cần chuyển giao"
          description="Khi có vấn đề Agent không tự giải quyết được, phần bàn giao cho kỹ thuật viên hiện ở đây."
          action={
            canConfirm &&
            !isLocked && <CommandButton ticketId={ticket.id} command="confirm" variant="filled" />
          }
        />
      </Panel>
    );
  }

  const canAccept = openIssues.some((issue) => issue.status === "escalated");
  return (
    <Stack gap="md">
      <Panel
        title="Chuyển giao cho kỹ thuật viên"
        actions={<HandoffBadge status={handoff.status} />}
      >
        <Stack gap="md">
          <Facts
            items={[
              ["Người nhận", handoff.owner?.name ?? "Chưa có người nhận"],
              ["Nhóm xử lý", handoff.group?.name ?? "Chưa có nhóm"],
              ["Chuyển lúc", formatDateTime(handoff.createdAt)],
              [
                "Vấn đề đã xong",
                <AiProgress key="progress" done={doneIssues.length} total={issues.length} />,
              ],
            ]}
          />
          {reasons.length > 0 && (
            <Section heading="h3" title="Lý do chuyển giao">
              <ul className={detailClasses.list}>
                {reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </Section>
          )}
          {!isLocked && (
            <Group gap="xs">
              {canAccept && (
                <CommandButton ticketId={ticket.id} command="accept" variant="filled" />
              )}
              {openIssues.some((issue) => isWithPeople(issue.status)) && (
                <CommandButton ticketId={ticket.id} command="rerun" />
              )}
              <CommandButton
                ticketId={ticket.id}
                command="confirm"
                variant={canConfirm ? "filled" : "default"}
                disabled={!canConfirm}
              />
              {!canConfirm && (
                <Text size="xs" c="dimmed">
                  Xác nhận được khi mọi vấn đề đã xong.
                </Text>
              )}
            </Group>
          )}
        </Stack>
      </Panel>
      {openIssues.length > 0 && (
        <Panel title={`Vấn đề còn lại (${openIssues.length})`} flush>
          <ul className={classes.issues}>
            {openIssues.map((issue) => (
              <OpenIssue key={issue.id} issue={issue} isLocked={isLocked} />
            ))}
          </ul>
        </Panel>
      )}
      {doneIssues.length > 0 && (
        <Panel title={`Vấn đề đã xong (${doneIssues.length})`} flush>
          <ul className={classes.issues}>
            {doneIssues.map((issue) => (
              <li key={issue.id} className={classes.issue}>
                <IssueHeader issue={issue} />
                <p className={classes.text}>{issue.resolution}</p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel title="Thông tin bàn giao">
        <Stack gap="md">
          {match && <MatchDetails match={match} heading="h3" />}
          <Section heading="h3" title="Agent đã tham gia">
            <p className={classes.text}>{agentNames.join(", ") || "Chưa có"}</p>
          </Section>
          {references.length > 0 && (
            <Section heading="h3" title="Tài liệu và ticket tương tự">
              <References items={references} />
            </Section>
          )}
        </Stack>
      </Panel>
    </Stack>
  );
}

export function HandoffTab({ ticket }: { ticket: TicketDetail }) {
  return (
    <AutomationView ticket={ticket}>
      {(automation) => <HandoffContent ticket={ticket} automation={automation} />}
    </AutomationView>
  );
}
