import { Button, Group, ScrollArea, Table, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { ListFooter } from "@/components/ListFooter";
import { Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { PriorityBadge, SlaBadge, TicketStatusBadge } from "@/components/TicketBadges";
import { useApiMutation } from "@/hooks/useApiMutation";
import { formatDateTime, formatRelative } from "@/lib/format";
import type { Agent, ToolId } from "@/types/agent";

import { agentApi, type AgentUpdate } from "../api/agentApi";
import { agentQueries } from "../queries/agentQueries";
import { AgentForm } from "./AgentForm";
import { ToolSwitches } from "./ToolSwitches";

import tableClasses from "@/components/DataTable.module.css";

export function AgentConfigTab({ agent }: { agent: Agent }) {
  const { name, description, type, responsibilities, executionMode, config } = agent;
  const save = useApiMutation({
    mutationFn: (values: AgentUpdate) => agentApi.update(agent.id, values),
    successMessage: (saved) => `Đã lưu phiên bản ${saved.version}`,
  });
  return (
    <AgentForm
      // A new version replaces the initial values, so the form starts over from what was saved.
      key={agent.version}
      initialValues={{ name, description, type, responsibilities, executionMode, config }}
      agentId={agent.id}
      submitLabel="Lưu cấu hình"
      withNote
      isPending={save.isPending}
      onSubmit={(values) => save.mutate(values)}
    />
  );
}

export function AgentToolsTab({ agent }: { agent: Agent }) {
  const save = useApiMutation({
    mutationFn: (allowedTools: ToolId[]) =>
      agentApi.update(agent.id, { config: { allowedTools }, note: "Đổi quyền công cụ" }),
    successMessage: "Đã cập nhật quyền công cụ",
  });
  return (
    <Panel title="Công cụ và tích hợp" flush>
      <Text size="sm" c="dimmed" px={16} py={12}>
        Bước cần công cụ chưa cấp quyền sẽ bị bỏ qua và làm giảm độ tin cậy. Mọi tích hợp ngoài đều
        là giả lập.
      </Text>
      <ToolSwitches
        allowed={save.isPending ? save.variables : agent.config.allowedTools}
        isDisabled={save.isPending}
        onChange={(tools) => save.mutate(tools)}
      />
    </Panel>
  );
}

export function AgentTicketsTab({ agentId }: { agentId: string }) {
  const [paging, setPaging] = useState({ page: 1, pageSize: 20 });
  const tickets = useQuery(agentQueries.tickets(agentId, paging));
  return (
    <Panel flush>
      <QueryView
        query={tickets}
        isEmpty={(data) => data.total === 0}
        empty={<EmptyState title="Agent chưa xử lý ticket nào" />}
      >
        {(data) => (
          <>
            <ScrollArea type="auto" offsetScrollbars="present">
              <Table className={tableClasses.table} highlightOnHover horizontalSpacing={12}>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Mã</Table.Th>
                    <Table.Th>Tiêu đề</Table.Th>
                    <Table.Th>Ưu tiên</Table.Th>
                    <Table.Th>Trạng thái</Table.Th>
                    <Table.Th>SLA</Table.Th>
                    <Table.Th>Kỹ thuật viên</Table.Th>
                    <Table.Th>Cập nhật</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {data.items.map((ticket) => (
                    <Table.Tr key={ticket.id}>
                      <Table.Td>
                        <Link
                          to="/tickets/$ticketId"
                          params={{ ticketId: ticket.id }}
                          search={{ tab: "ai" }}
                          className={tableClasses.link}
                        >
                          {ticket.id}
                        </Link>
                      </Table.Td>
                      <Table.Td>
                        <span className={tableClasses.clip}>{ticket.title}</span>
                      </Table.Td>
                      <Table.Td>
                        <PriorityBadge priority={ticket.priority} />
                      </Table.Td>
                      <Table.Td>
                        <TicketStatusBadge status={ticket.status} />
                      </Table.Td>
                      <Table.Td>
                        <SlaBadge ticket={ticket} />
                      </Table.Td>
                      <Table.Td>{ticket.technician?.name ?? "Chưa phân công"}</Table.Td>
                      <Table.Td>{formatRelative(ticket.updatedAt)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </ScrollArea>
            <ListFooter
              total={data.total}
              page={data.page}
              pageSize={data.pageSize}
              onChange={setPaging}
            />
          </>
        )}
      </QueryView>
    </Panel>
  );
}

export function AgentVersionsTab({ agent }: { agent: Agent }) {
  const versions = useQuery(agentQueries.versions(agent.id));
  const restore = useApiMutation({
    mutationFn: agentApi.restoreVersion,
    successMessage: (saved) => `Đã khôi phục, tạo phiên bản ${saved.version}`,
  });
  return (
    <Panel flush>
      <QueryView query={versions}>
        {(items) => (
          <ScrollArea type="auto" offsetScrollbars="present">
            <Table className={tableClasses.table} horizontalSpacing={16} verticalSpacing={10}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Phiên bản</Table.Th>
                  <Table.Th>Ghi chú</Table.Th>
                  <Table.Th>Người lưu</Table.Th>
                  <Table.Th>Thời gian</Table.Th>
                  <Table.Th aria-label="Thao tác" />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {items.map(({ id, version, note, createdBy, createdAt }) => (
                  <Table.Tr key={id}>
                    <Table.Td>v{version}</Table.Td>
                    <Table.Td>{note}</Table.Td>
                    <Table.Td>{createdBy}</Table.Td>
                    <Table.Td>{formatDateTime(createdAt)}</Table.Td>
                    <Table.Td>
                      <Group justify="flex-end">
                        {version === agent.version ? (
                          <Text size="xs" c="dimmed">
                            Đang dùng
                          </Text>
                        ) : (
                          <Button
                            size="compact-xs"
                            variant="default"
                            onClick={() =>
                              modals.openConfirmModal({
                                title: `Khôi phục phiên bản ${version}?`,
                                children:
                                  "Cấu hình hiện tại vẫn được giữ trong lịch sử. Hệ thống tạo một phiên bản mới từ bản này.",
                                labels: { confirm: "Khôi phục", cancel: "Hủy" },
                                onConfirm: () => restore.mutate({ agentId: agent.id, version }),
                              })
                            }
                          >
                            Khôi phục
                          </Button>
                        )}
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        )}
      </QueryView>
    </Panel>
  );
}
