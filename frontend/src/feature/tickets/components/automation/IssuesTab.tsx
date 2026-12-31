import { Panel } from "@/components/Page";
import { EmptyState } from "@/components/QueryView";
import { isFinished } from "@/lib/ticketRules";
import type { TicketDetail } from "@/types/ticket";

import { AutomationView } from "./AutomationView";
import { IssueCard } from "./IssueCard";

import classes from "./Automation.module.css";

export function IssuesTab({ ticket }: { ticket: TicketDetail }) {
  return (
    <AutomationView ticket={ticket}>
      {({ issues }, now) => (
        <Panel title={`Vấn đề trong ticket (${issues.length})`} flush>
          {issues.length === 0 ? (
            <EmptyState
              title="Chưa tách vấn đề"
              description="Danh sách xuất hiện khi Agent đọc xong nội dung ticket."
            />
          ) : (
            <ul className={classes.issues}>
              {issues.map((issue) => (
                <IssueCard
                  key={issue.id}
                  issue={issue}
                  issues={issues}
                  now={now}
                  isLocked={isFinished(ticket.status)}
                />
              ))}
            </ul>
          )}
        </Panel>
      )}
    </AutomationView>
  );
}
