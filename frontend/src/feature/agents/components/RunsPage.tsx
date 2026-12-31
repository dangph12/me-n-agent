import { Select } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";

import { ListFooter } from "@/components/ListFooter";
import { Page, Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { isRunLive, RUN_STATUS_LABELS } from "@/lib/agentCatalog";
import { toOptions } from "@/lib/referenceQueries";
import type { RunStatus } from "@/types/agent";

import { agentQueries } from "../queries/agentQueries";
import type { RunSearch } from "../utils/agentSearch";
import { AgentAreaTabs } from "./AgentAreaTabs";
import { RunDetailDrawer } from "./RunDetailDrawer";
import { RunsTable } from "./RunsTable";

import classes from "./AgentList.module.css";

interface RunHistoryProps {
  search: RunSearch;
  onSearchChange: (search: RunSearch) => void;
  /** Set on an agent's own page, where the agent cannot be changed. */
  fixedAgentId?: string;
}

export function RunHistory({ search, onSearchChange, fixedAgentId }: RunHistoryProps) {
  const { runId, ...filters } = search;
  const params = { pageSize: 20, ...filters, agentId: fixedAgentId ?? filters.agentId };
  const runs = useQuery(agentQueries.runs(params));
  const agents = useQuery(agentQueries.options());
  useLiveRefresh(runs.data?.items.some((run) => isRunLive(run.status)) ?? false);
  const patch = (changes: Partial<RunSearch>) =>
    onSearchChange({ ...search, page: undefined, ...changes });

  return (
    <Panel flush>
      <div className={classes.toolbar}>
        <Select
          className={classes.select}
          aria-label="Trạng thái lượt chạy"
          placeholder="Mọi trạng thái"
          clearable
          data={Object.entries(RUN_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
          value={search.status ?? null}
          onChange={(value) => patch({ status: (value as RunStatus | null) ?? undefined })}
        />
        {!fixedAgentId && (
          <Select
            className={classes.select}
            aria-label="Agent"
            placeholder="Mọi Agent"
            clearable
            data={toOptions(agents.data?.items)}
            value={search.agentId ?? null}
            onChange={(value) => patch({ agentId: value ?? undefined })}
          />
        )}
      </div>
      <QueryView
        query={runs}
        isEmpty={(data) => data.total === 0}
        empty={
          <EmptyState
            title="Chưa có lượt chạy phù hợp"
            description="Lượt chạy xuất hiện khi Agent xử lý ticket hoặc khi bạn chạy thử."
          />
        }
      >
        {(data) => (
          <>
            <RunsTable
              runs={data.items}
              hideAgent={Boolean(fixedAgentId)}
              onOpen={(id) => onSearchChange({ ...search, runId: id })}
            />
            <ListFooter
              total={data.total}
              page={data.page}
              pageSize={data.pageSize}
              onChange={(next) => patch(next)}
            />
          </>
        )}
      </QueryView>
      <RunDetailDrawer
        runId={runId}
        onClose={() => onSearchChange({ ...search, runId: undefined })}
      />
    </Panel>
  );
}

export function RunsPage(props: Omit<RunHistoryProps, "fixedAgentId">) {
  return (
    <Page
      title="Lượt chạy"
      description="Nhật ký thực thi của mọi Agent, gồm cả lượt chờ phê duyệt và lượt lỗi cần chạy lại."
    >
      <AgentAreaTabs />
      <RunHistory {...props} />
    </Page>
  );
}
