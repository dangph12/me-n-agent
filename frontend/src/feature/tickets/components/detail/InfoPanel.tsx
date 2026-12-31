import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Panel } from "@/components/Page";
import { SlaBadge } from "@/components/TicketBadges";
import { formatDateTime } from "@/lib/format";
import { TICKET_TYPE_LABELS } from "@/lib/ticketRules";
import type { TicketDetail } from "@/types/ticket";

import classes from "./TicketDetail.module.css";

export function InfoPanel({ ticket }: { ticket: TicketDetail }) {
  const { requester, agent } = ticket;
  const facts: [string, ReactNode][] = [
    ["Người yêu cầu", requester.name],
    ["Email", requester.email],
    ["Phòng ban", requester.department],
    ["P&L", ticket.businessUnit.name],
    ["Mã đại lý", ticket.dealerCode || "Chưa có"],
    ["Số VIN", ticket.vin || "Chưa có"],
    ["Mã lỗi", ticket.errorCode || "Chưa có"],
    ["Loại", TICKET_TYPE_LABELS[ticket.type]],
    ["Danh mục", ticket.category.name],
    ["Danh mục con", ticket.subcategory || "Chưa có"],
    ["Nhóm xử lý", ticket.group?.name ?? "Chưa có"],
    ["Kỹ thuật viên", ticket.technician?.name ?? "Chưa phân công"],
    [
      "AI Agent",
      agent ? (
        <Link to="/agents/$agentId" params={{ agentId: agent.id }} className={classes.textLink}>
          {agent.name}
        </Link>
      ) : (
        "Chưa gán"
      ),
    ],
    ["SLA", <SlaBadge key="sla" ticket={ticket} />],
    ["Hạn SLA", formatDateTime(ticket.slaDueAt)],
    ["Tạo lúc", formatDateTime(ticket.createdAt)],
    ["Cập nhật", formatDateTime(ticket.updatedAt)],
  ];
  return (
    <Panel title="Thông tin">
      <dl className={classes.facts}>
        {facts.flatMap(([label, value]) => [
          <dt key={`${label}-name`}>{label}</dt>,
          <dd key={`${label}-value`}>{value}</dd>,
        ])}
      </dl>
    </Panel>
  );
}
