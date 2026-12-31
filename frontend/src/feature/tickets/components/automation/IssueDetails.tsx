import { IconAlertTriangle, IconCircleCheck } from "@tabler/icons-react";

import { isIssueDone } from "@/automation/states";
import { StatusPill } from "@/components/StatusPill";
import { TOOLS } from "@/lib/agentCatalog";
import { ACTIONS, ESCALATION_LABELS } from "@/lib/automationRules";
import { formatDateTime } from "@/lib/format";
import type { TicketIssue } from "@/types/automation";

import { MatchDetails } from "./MatchDetails";
import { References } from "./References";
import { Facts, Section } from "./Section";

import detailClasses from "../detail/TicketDetail.module.css";
import classes from "./Automation.module.css";

function Outcome({ isSuccess, label }: { isSuccess: boolean; label: string }) {
  return (
    <StatusPill
      tone={isSuccess ? "success" : "danger"}
      icon={isSuccess ? IconCircleCheck : IconAlertTriangle}
    >
      {label}
    </StatusPill>
  );
}

function ActionList({ actions }: Pick<TicketIssue, "actions">) {
  return (
    <ul className={detailClasses.links}>
      {actions.map(({ id, action, tool, agentName, isSuccess, detail, createdAt }) => (
        <li key={id}>
          <div className={detailClasses.linkRow}>
            <strong>{ACTIONS[action].label}</strong>
            <Outcome isSuccess={isSuccess} label={isSuccess ? "Thành công" : "Thất bại"} />
          </div>
          <p className={classes.text}>{detail}</p>
          <span className={classes.hint}>
            {agentName}, công cụ {TOOLS[tool].label}, {formatDateTime(createdAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function IssueDetails({ issue }: { issue: TicketIssue }) {
  const { actions, verification, escalation, match, approval } = issue;
  const references = [...issue.articles, ...issue.similarTickets];
  return (
    <>
      <Facts
        items={[
          ["Danh mục", [issue.category.name, issue.subcategory].filter(Boolean).join(", ")],
          ["Kỹ năng cần có", issue.requiredSkills.join(", ") || "Không yêu cầu"],
        ]}
      />
      {actions.length > 0 && (
        <Section title="Hành động đã thực hiện">
          <ActionList actions={actions} />
        </Section>
      )}
      {verification && (
        <Section title="Kết quả xác minh">
          <Outcome
            isSuccess={verification.isPassed}
            label={verification.isPassed ? "Đạt" : "Không đạt"}
          />
          <p className={classes.text}>{verification.detail}</p>
        </Section>
      )}
      {approval && approval.status !== "pending" && (
        <Section title="Phê duyệt">
          <p className={classes.text}>
            {approval.decidedBy} đã {approval.status === "approved" ? "phê duyệt" : "từ chối"}{" "}
            {approval.id} lúc {formatDateTime(approval.decidedAt)}. {approval.reason}
            {approval.expiresAt && ` Có hiệu lực đến ${formatDateTime(approval.expiresAt)}.`}
          </p>
        </Section>
      )}
      {escalation && (
        <Section title="Lý do chuyển cho người">
          <p className={classes.text}>
            <strong>{ESCALATION_LABELS[escalation.reason]}.</strong> {escalation.detail}
          </p>
        </Section>
      )}
      {issue.nextAction && !isIssueDone(issue.status) && (
        <Section title="Gợi ý bước tiếp theo">
          <p className={classes.text}>{issue.nextAction}</p>
        </Section>
      )}
      {issue.missingData.length > 0 && (
        <Section title="Thông tin còn thiếu">
          <ul className={detailClasses.list}>
            {issue.missingData.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Section>
      )}
      {match && <MatchDetails match={match} />}
      {references.length > 0 && (
        <Section title="Tài liệu và ticket tương tự">
          <References items={references} />
        </Section>
      )}
      {issue.notes.length > 0 && (
        <Section title="Ghi chú">
          <ul className={detailClasses.links}>
            {issue.notes.map(({ author, content, createdAt }) => (
              <li key={`${createdAt}-${content}`}>
                <span className={classes.hint}>
                  {author}, {formatDateTime(createdAt)}
                </span>
                <p className={classes.text}>{content}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
