import { useQuery } from "@tanstack/react-query";

import { referenceQueries } from "@/lib/referenceQueries";
import { TICKET_PRIORITY_LABELS, TICKET_TYPE_LABELS } from "@/lib/ticketRules";
import type { TicketFields, TicketProposal } from "@/types/ticket";

const FIELD_LABELS: Record<keyof TicketProposal, string> = {
  type: "Loại",
  businessUnitId: "P&L",
  categoryId: "Danh mục",
  subcategory: "Danh mục con",
  priority: "Ưu tiên",
  groupId: "Nhóm xử lý",
  technicianId: "Kỹ thuật viên",
  vin: "Số VIN",
  dealerCode: "Mã đại lý",
  errorCode: "Mã lỗi",
};

export interface ProposalRow {
  field: keyof TicketProposal;
  label: string;
  before: string;
  after: string;
}

/** Turns a proposal of ids and codes into rows a person can compare with the ticket. */
export function useProposalRows(
  current: Pick<TicketFields, keyof TicketProposal>,
  proposal: TicketProposal,
): ProposalRow[] {
  const units = useQuery(referenceQueries.businessUnits());
  const categories = useQuery(referenceQueries.categories());
  const groups = useQuery(referenceQueries.groups());
  const technicians = useQuery(referenceQueries.technicians());

  const nameIn = (items: { id: string; name: string }[] | undefined, id: string) =>
    items?.find((item) => item.id === id)?.name ?? id;
  const describe = (values: TicketProposal, field: keyof TicketProposal): string => {
    const value = values[field];
    if (!value) return "Chưa có";
    switch (field) {
      case "type":
        return TICKET_TYPE_LABELS[value as TicketFields["type"]];
      case "priority":
        return `${value} ${TICKET_PRIORITY_LABELS[value as TicketFields["priority"]]}`;
      case "businessUnitId":
        return nameIn(units.data, value);
      case "categoryId":
        return nameIn(categories.data, value);
      case "groupId":
        return nameIn(groups.data, value);
      case "technicianId":
        return nameIn(technicians.data, value);
      default:
        return value;
    }
  };

  return (Object.keys(FIELD_LABELS) as (keyof TicketProposal)[])
    .filter((field) => proposal[field] !== undefined)
    .map((field) => ({
      field,
      label: FIELD_LABELS[field],
      before: describe(current, field),
      after: describe(proposal, field),
    }));
}
