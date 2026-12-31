import { Checkbox, ScrollArea, Table } from "@mantine/core";
import { IconArrowDown, IconArrowsSort, IconArrowUp } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";

import type { Ticket, TicketSortKey } from "@/types/ticket";

import { TicketActionMenu } from "./TicketActionMenu";
import { TICKET_COLUMNS, type TicketColumn } from "./ticketColumns";

import classes from "./TicketList.module.css";
import tableClasses from "@/components/DataTable.module.css";

export interface TicketSort {
  key: TicketSortKey;
  order: "asc" | "desc";
}

interface SortHeaderProps {
  column: TicketColumn;
  sort: TicketSort;
  onSort: (sort: TicketSort) => void;
}

function SortHeader({ column, sort, onSort }: SortHeaderProps) {
  const { sortKey, label } = column;
  if (!sortKey) return label;
  const isActive = sort.key === sortKey;
  const ActiveIcon = sort.order === "asc" ? IconArrowUp : IconArrowDown;
  const SortIcon = isActive ? ActiveIcon : IconArrowsSort;
  const nextOrder = isActive && sort.order === "asc" ? "desc" : "asc";
  return (
    <button
      type="button"
      className={classes.sortButton}
      onClick={() => onSort({ key: sortKey, order: nextOrder })}
    >
      {label}
      <SortIcon size={13} aria-hidden="true" />
    </button>
  );
}

function getAriaSort(column: TicketColumn, sort: TicketSort) {
  if (!column.sortKey) return undefined;
  if (column.sortKey !== sort.key) return "none";
  return sort.order === "asc" ? "ascending" : "descending";
}

interface TicketTableProps {
  tickets: Ticket[];
  columnKeys: string[];
  sort: TicketSort;
  onSort: (sort: TicketSort) => void;
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
}

export function TicketTable({
  tickets,
  columnKeys,
  sort,
  onSort,
  selectedIds,
  onSelect,
}: TicketTableProps) {
  const columns = TICKET_COLUMNS.filter((column) => columnKeys.includes(column.key));
  const isAllSelected = tickets.every((ticket) => selectedIds.includes(ticket.id));
  const toggle = (id: string) =>
    onSelect(
      selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id],
    );

  return (
    <ScrollArea type="auto" offsetScrollbars="present">
      <Table
        className={tableClasses.table}
        highlightOnHover
        verticalSpacing={7}
        horizontalSpacing={12}
      >
        <Table.Thead>
          <Table.Tr>
            <Table.Th w={40}>
              <Checkbox
                size="xs"
                aria-label="Chọn tất cả ticket trong trang"
                checked={isAllSelected}
                indeterminate={!isAllSelected && selectedIds.length > 0}
                onChange={() => onSelect(isAllSelected ? [] : tickets.map((ticket) => ticket.id))}
              />
            </Table.Th>
            <Table.Th>Mã</Table.Th>
            {columns.map((column) => (
              <Table.Th key={column.key} aria-sort={getAriaSort(column, sort)}>
                <SortHeader column={column} sort={sort} onSort={onSort} />
              </Table.Th>
            ))}
            <Table.Th w={48} aria-label="Thao tác" />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {tickets.map((ticket) => {
            const isSelected = selectedIds.includes(ticket.id);
            return (
              <Table.Tr key={ticket.id} bg={isSelected ? "var(--muted)" : undefined}>
                <Table.Td>
                  <Checkbox
                    size="xs"
                    aria-label={`Chọn ${ticket.id}`}
                    checked={isSelected}
                    onChange={() => toggle(ticket.id)}
                  />
                </Table.Td>
                <Table.Td>
                  <Link
                    to="/tickets/$ticketId"
                    params={{ ticketId: ticket.id }}
                    className={tableClasses.muted}
                    tabIndex={-1}
                  >
                    {ticket.id}
                  </Link>
                </Table.Td>
                {columns.map((column) => (
                  <Table.Td key={column.key}>{column.render(ticket)}</Table.Td>
                ))}
                <Table.Td>
                  <TicketActionMenu ticket={ticket} />
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}
