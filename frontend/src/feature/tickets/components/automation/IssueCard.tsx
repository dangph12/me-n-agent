import { Button } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-react";
import dayjs from "dayjs";
import { type ReactNode, useId } from "react";

import { IssueStatusBadge } from "@/components/AutomationBadges";
import { PriorityBadge } from "@/components/TicketBadges";
import { formatPercent } from "@/lib/format";
import type { TicketIssue } from "@/types/automation";

import { formatElapsed } from "../../utils/formatElapsed";
import { IssueActions } from "./IssueActions";
import { IssueDetails } from "./IssueDetails";
import { PendingApproval } from "./PendingApproval";
import { Facts } from "./Section";

import classes from "./Automation.module.css";

/** The description of a short ticket often repeats the title in the requester's own spelling. */
function isSameText(first: string, second: string): boolean {
  const normalize = (text: string) => text.trim().replace(/\.$/, "").toLowerCase();
  return normalize(first) === normalize(second);
}

export function IssueHeader({ issue }: { issue: TicketIssue }) {
  return (
    <div className={classes.issueHeader}>
      <h3 className={classes.issueTitle}>
        {issue.number}. {issue.title} <span className={classes.hint}>{issue.id}</span>
      </h3>
      <IssueStatusBadge status={issue.status} />
    </div>
  );
}

interface IssueCardProps {
  issue: TicketIssue;
  /** Every issue of the ticket, to name the ones this issue depends on. */
  issues: TicketIssue[];
  now: number;
  /** The ticket is finished, so nothing can be changed. */
  isLocked: boolean;
}

export function IssueCard({ issue, issues, now, isLocked }: IssueCardProps) {
  const [isOpen, details] = useDisclosure(false);
  const detailsId = useId();
  const { approval } = issue;
  const ToggleIcon = isOpen ? IconChevronUp : IconChevronDown;
  const dependencies = issues
    .filter((other) => issue.dependsOn.includes(other.id))
    .map((other) => other.number)
    .join(", ");
  const facts: [string, ReactNode][] = [
    ["Agent", issue.agent?.name ?? "Chưa có"],
    ["Kỹ thuật viên", issue.technician?.name ?? "Chưa phân công"],
    ["Nhóm xử lý", issue.group?.name ?? "Chưa có nhóm"],
    ["Ưu tiên", <PriorityBadge key="priority" priority={issue.priority} />],
    ["Độ tin cậy", formatPercent(issue.confidence)],
    ["Thời gian xử lý", formatElapsed(issue, now)],
  ];
  if (dependencies) {
    const prefix = issue.status === "blocked" ? "Chờ vấn đề" : "Sau vấn đề";
    facts.push(["Phụ thuộc", `${prefix} ${dependencies}`]);
  }
  if (approval?.expiresAt && issue.status === "processing" && !issue.isActionDone) {
    const time = dayjs(approval.expiresAt).format("HH:mm");
    const isValid = Date.parse(approval.expiresAt) > now;
    const label = isValid ? "Có hiệu lực đến" : "Đã hết hiệu lực lúc";
    facts.push([`Phê duyệt ${approval.id}`, `${label} ${time}`]);
  }

  return (
    <li className={classes.issue}>
      <IssueHeader issue={issue} />
      {!isSameText(issue.description, issue.title) && (
        <p className={classes.text}>{issue.description}</p>
      )}
      <Facts items={facts} />
      {issue.resolution && (
        <p className={classes.text}>
          <strong>Kết quả:</strong> {issue.resolution}
        </p>
      )}
      {issue.status === "waiting_approval" && approval && (
        <PendingApproval issue={issue} approval={approval} />
      )}
      {!isLocked && <IssueActions issue={issue} />}
      <div>
        <Button
          size="compact-xs"
          variant="subtle"
          rightSection={<ToggleIcon size={14} />}
          aria-expanded={isOpen}
          aria-controls={isOpen ? detailsId : undefined}
          aria-label={`${isOpen ? "Thu gọn" : "Xem chi tiết"} vấn đề ${issue.number}`}
          onClick={details.toggle}
        >
          {isOpen ? "Thu gọn" : "Xem chi tiết"}
        </Button>
      </div>
      {isOpen && (
        <div id={detailsId} className={classes.details}>
          <IssueDetails issue={issue} />
        </div>
      )}
    </li>
  );
}
