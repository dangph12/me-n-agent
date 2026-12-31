import { Group, ScrollArea, Select, Table, Text, TextInput } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { ListFooter } from "@/components/ListFooter";
import { Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { api } from "@/lib/apiClient";
import { formatDateTime } from "@/lib/format";
import type { ActorType, Paginated } from "@/types/common";
import type { TicketHistoryEntry } from "@/types/ticket";

import tableClasses from "@/components/DataTable.module.css";

const ACTOR_LABELS: Record<ActorType, string> = {
  human: "Con người",
  agent: "Agent",
  system: "Hệ thống",
};
const ACTOR_OPTIONS = Object.entries(ACTOR_LABELS).map(([value, label]) => ({ value, label }));
const TYPING_PAUSE_MS = 300;

interface AuditParams {
  ticketId: string;
  actorType: string | null;
  page: number;
  pageSize: number;
}

const auditQuery = (params: AuditParams) =>
  queryOptions({
    queryKey: ["audit", params],
    queryFn: ({ signal }) => api.get<Paginated<TicketHistoryEntry>>("audit", params, signal),
    placeholderData: keepPreviousData,
  });

function AuditTable({ entries }: { entries: TicketHistoryEntry[] }) {
  return (
    <ScrollArea type="auto" offsetScrollbars="present">
      <Table className={tableClasses.table} verticalSpacing={8} horizontalSpacing={12}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Thời gian</Table.Th>
            <Table.Th>Ticket</Table.Th>
            <Table.Th>Người thực hiện</Table.Th>
            <Table.Th>Hành động</Table.Th>
            <Table.Th>Chi tiết</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {entries.map(({ id, ticketId, actor, action, detail, createdAt }) => (
            <Table.Tr key={id}>
              <Table.Td>{formatDateTime(createdAt)}</Table.Td>
              <Table.Td>
                <Link to="/tickets/$ticketId" params={{ ticketId }} className={tableClasses.link}>
                  {ticketId}
                </Link>
              </Table.Td>
              <Table.Td>
                {actor.name}
                {actor.type !== "system" && (
                  <Text size="xs" c="dimmed">
                    {ACTOR_LABELS[actor.type]}
                  </Text>
                )}
              </Table.Td>
              <Table.Td>{action}</Table.Td>
              <Table.Td miw={280} style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                {detail}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}

/** Every recorded change on every ticket. Entries can only be read: nothing edits or deletes them. */
export function AuditLogPanel() {
  const [ticketId, setTicketId] = useState("");
  const [actorType, setActorType] = useState<string | null>(null);
  const [paging, setPaging] = useState({ page: 1, pageSize: 20 });
  const [searchedId] = useDebouncedValue(ticketId, TYPING_PAUSE_MS);
  const audit = useQuery(auditQuery({ ticketId: searchedId.trim(), actorType, ...paging }));
  const backToFirstPage = () => setPaging((current) => ({ ...current, page: 1 }));

  return (
    <Panel
      title="Nhật ký kiểm toán"
      flush
      actions={
        <Group gap="xs">
          <TextInput
            size="xs"
            w={150}
            aria-label="Lọc theo mã ticket"
            placeholder="Mã ticket"
            value={ticketId}
            onChange={(event) => {
              setTicketId(event.currentTarget.value);
              backToFirstPage();
            }}
          />
          <Select
            size="xs"
            w={170}
            aria-label="Lọc theo người thực hiện"
            placeholder="Mọi người thực hiện"
            clearable
            data={ACTOR_OPTIONS}
            value={actorType}
            onChange={(value) => {
              setActorType(value);
              backToFirstPage();
            }}
          />
        </Group>
      }
    >
      <QueryView
        query={audit}
        isEmpty={({ total }) => total === 0}
        empty={
          <EmptyState
            title="Không có mục nào"
            description="Mọi thay đổi trên ticket được ghi tại đây. Thử bỏ bớt bộ lọc."
          />
        }
      >
        {({ items, total, page, pageSize }) => (
          <>
            <AuditTable entries={items} />
            <ListFooter total={total} page={page} pageSize={pageSize} onChange={setPaging} />
          </>
        )}
      </QueryView>
    </Panel>
  );
}
