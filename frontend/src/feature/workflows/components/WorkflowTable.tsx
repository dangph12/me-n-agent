import { ActionIcon, Group, ScrollArea, Switch, Table, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconAlertTriangle, IconTrash } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";

import { useApiMutation } from "@/hooks/useApiMutation";
import { formatRelative } from "@/lib/format";
import type { WorkflowStatus, WorkflowSummary } from "@/types/workflow";

import { workflowApi } from "../api/workflowApi";
import { WorkflowStatusBadge } from "./WorkflowStatusBadge";

import tableClasses from "@/components/DataTable.module.css";

export function WorkflowTable({ workflows }: { workflows: WorkflowSummary[] }) {
  const setStatus = useApiMutation({
    mutationFn: ({ id, status }: { id: string; status: WorkflowStatus }) =>
      workflowApi.update(id, { status }),
    successMessage: ({ name, status }) => `${status === "published" ? "Đã bật" : "Đã tắt"} ${name}`,
  });
  const remove = useApiMutation({
    mutationFn: workflowApi.remove,
    successMessage: "Đã xóa workflow",
  });
  const confirmRemove = ({ id, name }: WorkflowSummary) =>
    modals.openConfirmModal({
      title: `Xóa ${name}?`,
      children:
        "Sơ đồ và mọi phiên bản sẽ mất, không khôi phục được. Nhật ký chạy trên ticket vẫn được giữ.",
      labels: { confirm: "Xóa workflow", cancel: "Hủy" },
      confirmProps: { color: "red" },
      onConfirm: () => remove.mutate(id),
    });

  return (
    <ScrollArea type="auto" offsetScrollbars="present">
      <Table
        className={tableClasses.table}
        highlightOnHover
        horizontalSpacing={16}
        verticalSpacing={10}
      >
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Workflow</Table.Th>
            <Table.Th>Trạng thái</Table.Th>
            <Table.Th>Phiên bản</Table.Th>
            <Table.Th>Số node</Table.Th>
            <Table.Th>Lượt chạy</Table.Th>
            <Table.Th>Cập nhật</Table.Th>
            <Table.Th>Bật</Table.Th>
            <Table.Th aria-label="Thao tác" />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {workflows.map((workflow) => {
            const { id, name, description, status, version, unavailableAgents } = workflow;
            return (
              <Table.Tr key={id}>
                <Table.Td style={{ whiteSpace: "normal", minWidth: 280, maxWidth: 460 }}>
                  <Link
                    to="/agents/workflows/$workflowId"
                    params={{ workflowId: id }}
                    className={tableClasses.link}
                  >
                    {name}
                  </Link>
                  <Text size="xs" c="dimmed" mt={2}>
                    {description}
                  </Text>
                  {unavailableAgents.length > 0 && (
                    <Group gap={4} mt={4} wrap="nowrap" c="var(--destructive)">
                      <IconAlertTriangle size={14} aria-hidden="true" />
                      <Text size="xs">
                        Agent không hoạt động: {unavailableAgents.join(", ")}. Workflow sẽ lỗi ở
                        bước đó.
                      </Text>
                    </Group>
                  )}
                </Table.Td>
                <Table.Td>
                  <WorkflowStatusBadge status={status} />
                </Table.Td>
                <Table.Td>{version > 0 ? `v${version}` : "Chưa xuất bản"}</Table.Td>
                <Table.Td>{workflow.nodeCount}</Table.Td>
                <Table.Td>{workflow.runCount}</Table.Td>
                <Table.Td>{formatRelative(workflow.updatedAt)}</Table.Td>
                <Table.Td>
                  <Switch
                    size="sm"
                    aria-label={`Bật ${name}`}
                    title={version === 0 ? "Xuất bản workflow trước khi bật" : undefined}
                    disabled={version === 0 || setStatus.isPending}
                    checked={status === "published"}
                    onChange={(event) =>
                      setStatus.mutate({
                        id,
                        status: event.currentTarget.checked ? "published" : "disabled",
                      })
                    }
                  />
                </Table.Td>
                <Table.Td>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    aria-label={`Xóa ${name}`}
                    onClick={() => confirmRemove(workflow)}
                  >
                    <IconTrash size={16} />
                  </ActionIcon>
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}
