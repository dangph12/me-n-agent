import { Alert } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { automationQueries } from "@/lib/automationApi";
import { ESCALATION_LABELS } from "@/lib/automationRules";
import { isFinished } from "@/lib/ticketRules";
import type { InputGuard } from "@/types/agent";
import type { TicketAutomation } from "@/types/automation";
import type { TicketDetail } from "@/types/ticket";

import { CommandButton } from "./CommandButton";

/** What the guard changed or found in the requester's text before agents read it. */
function GuardNotice({ masked, isSuspicious }: InputGuard) {
  return (
    <>
      {isSuspicious && (
        <Alert variant="light" color="red" title={ESCALATION_LABELS.suspicious_input}>
          Agent không tự thực hiện hành động nào trên ticket này. Đọc kỹ nội dung trước khi xử lý.
        </Alert>
      )}
      {masked.length > 0 && (
        <Alert variant="light" title="Đã che thông tin nhạy cảm">
          Agent không đọc được các mục sau: {masked.join(", ")}.
        </Alert>
      )}
    </>
  );
}

interface AutomationViewProps {
  ticket: TicketDetail;
  /** `now` is when the data arrived, so running times move forward with every refresh. */
  children: (automation: TicketAutomation, now: number) => ReactNode;
}

/** Loads the agent process of a ticket and offers to start one when there is none. */
export function AutomationView({ ticket, children }: AutomationViewProps) {
  const automation = useQuery(automationQueries.ticket(ticket.id));
  const canStart = !isFinished(ticket.status);
  return (
    <QueryView query={automation}>
      {(data) =>
        data ? (
          <>
            <GuardNotice {...data.guard} />
            {children(data, automation.dataUpdatedAt)}
          </>
        ) : (
          <Panel>
            <EmptyState
              title="Ticket chưa qua xử lý tự động"
              description={
                canStart
                  ? "Các Agent sẽ tách ticket thành từng vấn đề, xử lý phần được phép và chuyển phần còn lại cho kỹ thuật viên."
                  : "Ticket đã kết thúc. Mở lại ticket nếu muốn Agent xử lý."
              }
              action={
                canStart && <CommandButton ticketId={ticket.id} command="start" variant="filled" />
              }
            />
          </Panel>
        )
      }
    </QueryView>
  );
}
