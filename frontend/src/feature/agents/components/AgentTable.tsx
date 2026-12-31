import { ScrollArea, Table } from "@mantine/core";
import { Link } from "@tanstack/react-router";

import { AgentStatusBadge, ExecutionModeBadge } from "@/components/AgentBadges";
import { AGENT_TYPE_LABELS, TOOLS, TRIGGER_LABELS } from "@/lib/agentCatalog";
import { formatDuration, formatPercent, formatRelative } from "@/lib/format";
import type { Agent } from "@/types/agent";

import { AgentActionMenu } from "./AgentActionMenu";

import tableClasses from "@/components/DataTable.module.css";

const HEADERS = [
  "Mã",
  "Tên",
  "Loại",
  "Trạng thái",
  "Chế độ",
  "Model",
  "Kích hoạt",
  "Công cụ",
  "Phiên bản",
  "Ticket",
  "Thành công",
  "Trung bình",
  "Chạy gần nhất",
  "Người tạo",
  "Cập nhật",
];

export function AgentTable({ agents }: { agents: Agent[] }) {
  return (
    <ScrollArea type="auto" offsetScrollbars="present">
      <Table
        className={tableClasses.table}
        highlightOnHover
        verticalSpacing={8}
        horizontalSpacing={12}
      >
        <Table.Thead>
          <Table.Tr>
            {HEADERS.map((header) => (
              <Table.Th key={header}>{header}</Table.Th>
            ))}
            <Table.Th aria-label="Thao tác" />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {agents.map((agent) => {
            const { config, stats } = agent;
            const toolNames = config.allowedTools.map((tool) => TOOLS[tool].label).join(", ");
            return (
              <Table.Tr key={agent.id}>
                <Table.Td className={tableClasses.muted}>{agent.id}</Table.Td>
                <Table.Td>
                  <Link
                    to="/agents/$agentId"
                    params={{ agentId: agent.id }}
                    className={tableClasses.link}
                  >
                    {agent.name}
                  </Link>
                </Table.Td>
                <Table.Td>{AGENT_TYPE_LABELS[agent.type]}</Table.Td>
                <Table.Td>
                  <AgentStatusBadge status={agent.status} />
                </Table.Td>
                <Table.Td>
                  <ExecutionModeBadge mode={agent.executionMode} />
                </Table.Td>
                <Table.Td>{config.model}</Table.Td>
                <Table.Td>{TRIGGER_LABELS[config.trigger]}</Table.Td>
                <Table.Td title={toolNames}>{config.allowedTools.length}</Table.Td>
                <Table.Td>v{agent.version}</Table.Td>
                <Table.Td>{stats.ticketsHandled}</Table.Td>
                <Table.Td>{formatPercent(stats.successRate)}</Table.Td>
                <Table.Td>{formatDuration(stats.averageDurationMs)}</Table.Td>
                <Table.Td>{formatRelative(stats.lastRunAt)}</Table.Td>
                <Table.Td>{agent.createdBy}</Table.Td>
                <Table.Td>{formatRelative(agent.updatedAt)}</Table.Td>
                <Table.Td>
                  <AgentActionMenu agent={agent} />
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}
