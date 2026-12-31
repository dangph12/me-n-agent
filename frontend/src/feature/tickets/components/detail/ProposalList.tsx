import { Checkbox, Text } from "@mantine/core";

import type { TicketDetail, TicketProposal } from "@/types/ticket";

import { useProposalRows } from "../../hooks/useProposalRows";

import classes from "./TicketDetail.module.css";

interface ProposalListProps {
  ticket: TicketDetail;
  proposal: TicketProposal;
  /** Fields left out of the next apply. */
  excluded: (keyof TicketProposal)[];
  onChange: (excluded: (keyof TicketProposal)[]) => void;
  isReadOnly: boolean;
}

export function ProposalList({
  ticket,
  proposal,
  excluded,
  onChange,
  isReadOnly,
}: ProposalListProps) {
  const rows = useProposalRows(ticket, proposal);
  if (rows.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        Ticket đã khớp với đề xuất, không có gì cần thay đổi.
      </Text>
    );
  }
  return (
    <div className={classes.proposal}>
      {rows.map(({ field, label, before, after }) => (
        <Checkbox
          key={field}
          size="sm"
          disabled={isReadOnly}
          checked={!excluded.includes(field)}
          onChange={(event) =>
            onChange(
              event.currentTarget.checked
                ? excluded.filter((item) => item !== field)
                : [...excluded, field],
            )
          }
          label={`${label}: ${after}`}
          description={<span className={classes.before}>{before}</span>}
        />
      ))}
    </div>
  );
}
