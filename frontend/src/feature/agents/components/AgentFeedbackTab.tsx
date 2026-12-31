import { ScrollArea, Table, Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { MetricStrip } from "@/components/MetricStrip";
import { Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { formatDateTime } from "@/lib/format";
import type { Agent, HumanFeedback } from "@/types/agent";

import { agentQueries } from "../queries/agentQueries";
import { countByField, thresholdAdvice } from "../utils/feedbackRules";

import tableClasses from "@/components/DataTable.module.css";

const LATEST_COUNT = 20;

function FeedbackTable({ feedback }: { feedback: HumanFeedback[] }) {
  return (
    <ScrollArea type="auto" offsetScrollbars="present">
      <Table className={tableClasses.table} horizontalSpacing={12} verticalSpacing={8}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Ticket</Table.Th>
            <Table.Th>Trường</Table.Th>
            <Table.Th>Agent đưa ra</Table.Th>
            <Table.Th>Kỹ thuật viên chọn</Table.Th>
            <Table.Th>Người sửa</Table.Th>
            <Table.Th>Thời gian</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {feedback.map(({ id, ticketId, field, predicted, corrected, actorName, createdAt }) => (
            <Table.Tr key={id}>
              <Table.Td>
                <Link to="/tickets/$ticketId" params={{ ticketId }} className={tableClasses.link}>
                  {ticketId}
                </Link>
              </Table.Td>
              <Table.Td>{field}</Table.Td>
              <Table.Td>
                <span className={tableClasses.clip} title={predicted}>
                  {predicted}
                </span>
              </Table.Td>
              <Table.Td>
                <span className={tableClasses.clip} title={corrected}>
                  {corrected}
                </span>
              </Table.Td>
              <Table.Td>{actorName}</Table.Td>
              <Table.Td>{formatDateTime(createdAt)}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}

export function AgentFeedbackTab({ agent }: { agent: Agent }) {
  const feedback = useQuery(agentQueries.feedback(agent.id));
  return (
    <QueryView
      query={feedback}
      isEmpty={(items) => items.length === 0}
      empty={
        <Panel flush>
          <EmptyState
            title="Chưa có phản hồi nào"
            description="Khi kỹ thuật viên sửa giá trị Agent đã điền hoặc từ chối đề xuất, thay đổi đó hiện ở đây."
          />
        </Panel>
      }
    >
      {(items) => {
        const advice = thresholdAdvice(agent, items);
        return (
          <>
            <MetricStrip
              label="Số phản hồi theo trường"
              metrics={[
                { key: "total", label: "Tổng số phản hồi", value: items.length },
                ...countByField(items).map(([field, count]) => ({
                  key: field,
                  label: field,
                  value: count,
                })),
              ]}
            />
            {advice && <Text size="sm">{advice}</Text>}
            <Panel title="Phản hồi gần nhất" flush>
              <FeedbackTable feedback={items.slice(0, LATEST_COUNT)} />
            </Panel>
          </>
        );
      }}
    </QueryView>
  );
}
