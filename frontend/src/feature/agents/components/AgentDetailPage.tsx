import { Button, Group, Tabs } from "@mantine/core";
import { IconFlask, IconPlayerPlay } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";

import { AgentIcon, AgentStatusBadge, ExecutionModeBadge } from "@/components/AgentBadges";
import { Page } from "@/components/Page";
import { QueryView, RowsSkeleton } from "@/components/QueryView";
import type { Agent } from "@/types/agent";

import { useAgentActions } from "../hooks/useAgentActions";
import { agentQueries } from "../queries/agentQueries";
import {
  AGENT_TABS,
  type AgentDetailSearch,
  type AgentTab,
  type RunSearch,
} from "../utils/agentSearch";
import { AgentActionMenu } from "./AgentActionMenu";
import { AgentFeedbackTab } from "./AgentFeedbackTab";
import { AgentOverviewTab } from "./AgentOverviewTab";
import { AgentConfigTab, AgentTicketsTab, AgentToolsTab, AgentVersionsTab } from "./AgentTabs";
import { openRunAgentDialog } from "./openRunAgentDialog";
import { RunDetailDrawer } from "./RunDetailDrawer";
import { RunHistory } from "./RunsPage";

const TAB_LABELS: Record<AgentTab, string> = {
  overview: "Tổng quan",
  config: "Cấu hình",
  workflow: "Workflow",
  tools: "Công cụ",
  runs: "Lịch sử thực thi",
  tickets: "Ticket liên quan",
  feedback: "Phản hồi",
  versions: "Phiên bản",
};

interface AgentDetailPageProps {
  agentId: string;
  search: AgentDetailSearch;
  onSearchChange: (search: AgentDetailSearch) => void;
  /** Workflows that call this agent, passed in because they belong to another feature. */
  workflowPanel: ReactNode;
}

function AgentDetail({
  agent,
  search,
  onSearchChange,
  workflowPanel,
}: Omit<AgentDetailPageProps, "agentId"> & { agent: Agent }) {
  const actions = useAgentActions();
  const [runFilters, setRunFilters] = useState<RunSearch>({});
  const tab = search.tab ?? "overview";
  const openRun = (runId: string) => onSearchChange({ ...search, runId });
  const isActive = agent.status === "active";

  const run = (isTest: boolean) =>
    openRunAgentDialog({
      agentId: agent.id,
      isTest,
      onStarted: (started) => onSearchChange({ tab: "runs", runId: started.id }),
    });

  return (
    <Page
      title={
        <Group gap="sm" component="span" wrap="nowrap">
          <AgentIcon type={agent.type} />
          {agent.name}
        </Group>
      }
      description={agent.description}
      actions={
        <Group gap="xs">
          <Button variant="default" leftSection={<IconFlask size={16} />} onClick={() => run(true)}>
            Chạy thử
          </Button>
          {isActive ? (
            <Button leftSection={<IconPlayerPlay size={16} />} onClick={() => run(false)}>
              Chạy Agent
            </Button>
          ) : (
            <Button
              leftSection={<IconPlayerPlay size={16} />}
              onClick={() => actions.activate(agent)}
            >
              Bật hoạt động
            </Button>
          )}
          <AgentActionMenu agent={agent} />
        </Group>
      }
    >
      <Group gap={6}>
        <AgentStatusBadge status={agent.status} />
        <ExecutionModeBadge mode={agent.executionMode} />
      </Group>
      <Tabs
        value={tab}
        keepMounted={false}
        onChange={(value) => onSearchChange({ tab: (value ?? "overview") as AgentTab })}
      >
        <Tabs.List style={{ flexWrap: "nowrap", overflowX: "auto", scrollbarWidth: "none" }}>
          {AGENT_TABS.map((key) => (
            <Tabs.Tab key={key} value={key} style={{ flexShrink: 0 }}>
              {TAB_LABELS[key]}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>

      {tab === "overview" && (
        <AgentOverviewTab
          agent={agent}
          onOpenRun={openRun}
          onShowAllRuns={() => onSearchChange({ tab: "runs" })}
        />
      )}
      {tab === "config" && <AgentConfigTab agent={agent} />}
      {tab === "workflow" && workflowPanel}
      {tab === "tools" && <AgentToolsTab agent={agent} />}
      {tab === "runs" && (
        <RunHistory
          fixedAgentId={agent.id}
          search={{ ...runFilters, runId: search.runId }}
          onSearchChange={({ runId, ...filters }) => {
            setRunFilters(filters);
            if (runId !== search.runId) onSearchChange({ ...search, runId });
          }}
        />
      )}
      {tab === "tickets" && <AgentTicketsTab agentId={agent.id} />}
      {tab === "feedback" && <AgentFeedbackTab agent={agent} />}
      {tab === "versions" && <AgentVersionsTab agent={agent} />}

      {tab !== "runs" && (
        <RunDetailDrawer
          runId={search.runId}
          onClose={() => onSearchChange({ ...search, runId: undefined })}
        />
      )}
    </Page>
  );
}

export function AgentDetailPage({ agentId, ...props }: AgentDetailPageProps) {
  const agent = useQuery(agentQueries.detail(agentId));
  return (
    <QueryView query={agent} loading={<RowsSkeleton rows={8} height={36} />}>
      {(data) => <AgentDetail agent={data} {...props} />}
    </QueryView>
  );
}
