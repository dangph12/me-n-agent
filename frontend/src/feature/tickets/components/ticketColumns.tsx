import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { AiStatusBadge, HandoffBadge } from "@/components/AutomationBadges";
import { PriorityBadge, SlaBadge, TicketStatusBadge } from "@/components/TicketBadges";
import { formatDateTime, formatPercent, formatRelative } from "@/lib/format";
import { TICKET_TYPE_LABELS } from "@/lib/ticketRules";
import type { Ticket, TicketSortKey } from "@/types/ticket";

import { AiProgress } from "./automation/AiProgress";

import tableClasses from "@/components/DataTable.module.css";

export interface TicketColumn {
  key: string;
  label: string;
  sortKey?: TicketSortKey;
  /** Shown before the person customises the table. */
  isDefault: boolean;
  render: (ticket: Ticket) => ReactNode;
}

function orEmpty(name: string | undefined, fallback: string): ReactNode {
  return name ?? <span className={tableClasses.muted}>{fallback}</span>;
}

export const TICKET_COLUMNS: TicketColumn[] = [
  {
    key: "title",
    label: "Tiêu đề",
    sortKey: "title",
    isDefault: true,
    render: ({ id, title }) => (
      <Link
        to="/tickets/$ticketId"
        params={{ ticketId: id }}
        className={`${tableClasses.link} ${tableClasses.clip}`}
        title={title}
      >
        {title}
      </Link>
    ),
  },
  {
    key: "type",
    label: "Loại",
    isDefault: false,
    render: ({ type }) => TICKET_TYPE_LABELS[type],
  },
  {
    key: "requester",
    label: "Người yêu cầu",
    isDefault: true,
    render: ({ requester }) => requester.name,
  },
  {
    key: "businessUnit",
    label: "P&L",
    isDefault: false,
    render: ({ businessUnit }) => businessUnit.name,
  },
  {
    key: "category",
    label: "Danh mục",
    isDefault: false,
    render: ({ category }) => category.name,
  },
  {
    key: "priority",
    label: "Ưu tiên",
    sortKey: "priority",
    isDefault: true,
    render: ({ priority }) => <PriorityBadge priority={priority} />,
  },
  {
    key: "status",
    label: "Trạng thái",
    sortKey: "status",
    isDefault: true,
    render: ({ status }) => <TicketStatusBadge status={status} />,
  },
  {
    key: "sla",
    label: "SLA",
    sortKey: "slaDueAt",
    isDefault: true,
    render: (ticket) => <SlaBadge ticket={ticket} />,
  },
  {
    key: "aiStatus",
    label: "Xử lý AI",
    isDefault: true,
    render: ({ ai }) => <AiStatusBadge status={ai.status} />,
  },
  {
    key: "aiProgress",
    label: "Tiến độ AI",
    isDefault: true,
    render: ({ ai }) => <AiProgress done={ai.doneCount} total={ai.issueCount} />,
  },
  {
    key: "handoff",
    label: "Chuyển giao",
    isDefault: true,
    render: ({ ai }) =>
      ai.handoff === "none" ? (
        orEmpty(undefined, "Không cần")
      ) : (
        <HandoffBadge status={ai.handoff} />
      ),
  },
  {
    key: "currentAgent",
    label: "Agent đang chạy",
    isDefault: false,
    render: ({ ai }) => orEmpty(ai.currentAgent ?? undefined, "Không có"),
  },
  {
    key: "issueCount",
    label: "Số vấn đề",
    isDefault: false,
    render: ({ ai }) => ai.issueCount,
  },
  {
    key: "remainingIssues",
    label: "Vấn đề còn lại",
    isDefault: false,
    render: ({ ai }) => ai.issueCount - ai.doneCount,
  },
  {
    key: "aiConfidence",
    label: "Độ tin cậy AI",
    isDefault: false,
    render: ({ ai }) => formatPercent(ai.confidence),
  },
  {
    key: "group",
    label: "Nhóm xử lý",
    isDefault: false,
    render: ({ group }) => orEmpty(group?.name, "Chưa có nhóm"),
  },
  {
    key: "technician",
    label: "Kỹ thuật viên",
    isDefault: true,
    render: ({ technician }) => orEmpty(technician?.name, "Chưa phân công"),
  },
  {
    key: "agent",
    label: "Agent phụ trách",
    isDefault: false,
    render: ({ agent }) => orEmpty(agent?.name, "Chưa có"),
  },
  {
    key: "createdAt",
    label: "Tạo lúc",
    sortKey: "createdAt",
    isDefault: false,
    render: ({ createdAt }) => formatDateTime(createdAt),
  },
  {
    key: "updatedAt",
    label: "Cập nhật",
    sortKey: "updatedAt",
    isDefault: false,
    render: ({ updatedAt }) => formatRelative(updatedAt),
  },
];

export const DEFAULT_COLUMN_KEYS = TICKET_COLUMNS.filter((column) => column.isDefault).map(
  (column) => column.key,
);
