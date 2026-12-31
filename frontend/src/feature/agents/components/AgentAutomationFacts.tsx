import { SimpleGrid } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";

import { Panel } from "@/components/Page";
import { isSpecialist } from "@/lib/agentCatalog";
import { ACTIONS, ISSUE_KIND_LABELS } from "@/lib/automationRules";
import { referenceQueries } from "@/lib/referenceQueries";
import type { Agent, AgentConfig } from "@/types/agent";

import { agentQueries } from "../queries/agentQueries";

import classes from "./RunDetail.module.css";

/** Falls back to the id while names load, or when the item no longer exists. */
function nameOf(items: { id: string; name: string }[] | undefined, id: string): string {
  return items?.find((item) => item.id === id)?.name ?? id;
}

function SpecialistFacts({ config }: { config: AgentConfig }) {
  const agents = useQuery(agentQueries.options());
  const groups = useQuery(referenceQueries.groups());
  const categories = useQuery(referenceQueries.categories());
  const { supportedKinds, supportedCategoryIds, allowedActions } = config;
  const { fallbackAgentId, escalationGroupId } = config;
  return (
    <dl className={classes.facts}>
      <dt>Vấn đề xử lý được</dt>
      <dd>{supportedKinds.map((kind) => ISSUE_KIND_LABELS[kind]).join(", ") || "Chưa chọn"}</dd>
      <dt>Danh mục hỗ trợ</dt>
      <dd>
        {supportedCategoryIds.map((id) => nameOf(categories.data, id)).join(", ") || "Mọi danh mục"}
      </dd>
      <dt>Hành động được phép</dt>
      <dd>{allowedActions.map((action) => ACTIONS[action].label).join(", ") || "Không có"}</dd>
      <dt>Agent thay thế</dt>
      <dd>{fallbackAgentId ? nameOf(agents.data?.items, fallbackAgentId) : "Không có"}</dd>
      <dt>Nhóm nhận khi chuyển người</dt>
      <dd>{escalationGroupId ? nameOf(groups.data, escalationGroupId) : "Theo loại vấn đề"}</dd>
      <dt>Xác minh kết quả</dt>
      <dd>{config.verificationRequired ? "Agent xác minh" : "Kỹ thuật viên tự xác minh"}</dd>
    </dl>
  );
}

/** How the orchestrator may use this agent, read from its saved config. */
export function AgentAutomationFacts({ agent }: { agent: Agent }) {
  const { config } = agent;
  return (
    <Panel title="Xử lý tự động">
      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <dl className={classes.facts}>
          <dt>Tự chạy</dt>
          <dd>{config.autoRun ? "Bật" : "Tắt, chỉ chạy khi có người bấm"}</dd>
          <dt>Ngưỡng tự thực hiện</dt>
          <dd>{config.confidenceThreshold}%</dd>
          <dt>Ngưỡng cần người duyệt</dt>
          <dd>{config.reviewThreshold}%</dd>
          <dt>Số lượt chạy cùng lúc</dt>
          <dd>{config.maxConcurrentRuns}</dd>
          <dt>Số lần thử lại</dt>
          <dd>{config.retryCount}</dd>
          <dt>Thời gian chờ</dt>
          <dd>{config.timeoutSeconds} giây</dd>
        </dl>
        {isSpecialist(agent.type) && <SpecialistFacts config={config} />}
      </SimpleGrid>
    </Panel>
  );
}
