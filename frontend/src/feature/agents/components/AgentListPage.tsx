import { Button, SegmentedControl, Select, TextInput } from "@mantine/core";
import { IconPlus, IconSearch } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { ListFooter } from "@/components/ListFooter";
import { Page, Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { AGENT_STATUS_LABELS, AGENT_TYPE_LABELS, EXECUTION_MODE_LABELS } from "@/lib/agentCatalog";
import type { AgentSortKey, AgentStatus, AgentType, ExecutionMode } from "@/types/agent";

import { agentQueries } from "../queries/agentQueries";
import type { AgentSearch } from "../utils/agentSearch";
import { toSelectData } from "../utils/toSelectData";
import { AgentAreaTabs } from "./AgentAreaTabs";
import { AgentCard } from "./AgentCard";
import { AgentMetrics } from "./AgentMetrics";
import { AgentTable } from "./AgentTable";

import classes from "./AgentList.module.css";

const DEFAULT_PAGE_SIZE = 20;

const SORT_OPTIONS: { value: `${AgentSortKey}:${"asc" | "desc"}`; label: string }[] = [
  { value: "name:asc", label: "Tên A–Z" },
  { value: "updatedAt:desc", label: "Mới cập nhật" },
  { value: "totalRuns:desc", label: "Chạy nhiều nhất" },
  { value: "successRate:asc", label: "Thành công thấp nhất" },
];

interface AgentListPageProps {
  search: AgentSearch;
  onSearchChange: (search: AgentSearch) => void;
}

export function AgentListPage({ search, onSearchChange }: AgentListPageProps) {
  const { view = "grid", ...params } = search;
  const agents = useQuery(agentQueries.list({ pageSize: DEFAULT_PAGE_SIZE, ...params }));
  const patch = (changes: Partial<AgentSearch>) =>
    onSearchChange({ ...search, page: undefined, ...changes });

  return (
    <Page
      title="AI Agent"
      description="Cấu hình, theo dõi và kiểm soát các Agent đang phối hợp xử lý ticket."
      actions={
        <Button component={Link} to="/agents/create" leftSection={<IconPlus size={16} />}>
          Tạo Agent
        </Button>
      }
    >
      <AgentAreaTabs />
      <AgentMetrics status={search.status} onStatusChange={(status) => patch({ status })} />
      <Panel flush>
        <div className={classes.toolbar}>
          <TextInput
            className={classes.search}
            aria-label="Tìm Agent"
            placeholder="Tên, mã hoặc mô tả"
            leftSection={<IconSearch size={15} />}
            value={search.q ?? ""}
            onChange={(event) => patch({ q: event.currentTarget.value || undefined })}
          />
          <Select
            className={classes.select}
            aria-label="Trạng thái"
            placeholder="Mọi trạng thái"
            clearable
            data={toSelectData(AGENT_STATUS_LABELS)}
            value={search.status ?? null}
            onChange={(value) => patch({ status: (value as AgentStatus | null) ?? undefined })}
          />
          <Select
            className={classes.select}
            aria-label="Loại Agent"
            placeholder="Mọi loại"
            clearable
            data={toSelectData(AGENT_TYPE_LABELS)}
            value={search.type ?? null}
            onChange={(value) => patch({ type: (value as AgentType | null) ?? undefined })}
          />
          <Select
            className={classes.select}
            aria-label="Chế độ hoạt động"
            placeholder="Mọi chế độ"
            clearable
            data={toSelectData(EXECUTION_MODE_LABELS)}
            value={search.executionMode ?? null}
            onChange={(value) =>
              patch({ executionMode: (value as ExecutionMode | null) ?? undefined })
            }
          />
          <Select
            className={classes.select}
            aria-label="Sắp xếp"
            allowDeselect={false}
            data={SORT_OPTIONS}
            value={`${search.sort ?? "name"}:${search.order ?? "asc"}`}
            onChange={(value) => {
              const [sort, order] = (value ?? "name:asc").split(":");
              patch({ sort: sort as AgentSortKey, order: order as "asc" | "desc" });
            }}
          />
          <span className={classes.spacer} />
          <SegmentedControl
            size="xs"
            aria-label="Kiểu hiển thị"
            data={[
              { value: "grid", label: "Lưới" },
              { value: "table", label: "Bảng" },
            ]}
            value={view}
            onChange={(value) => patch({ view: value as "grid" | "table" })}
          />
        </div>
        <QueryView
          query={agents}
          isEmpty={(data) => data.total === 0}
          empty={
            <EmptyState
              title="Không có Agent phù hợp"
              description="Đổi điều kiện lọc hoặc tạo một Agent mới."
            />
          }
        >
          {(data) => (
            <>
              {view === "grid" ? (
                <div className={classes.grid}>
                  {data.items.map((agent) => (
                    <AgentCard key={agent.id} agent={agent} />
                  ))}
                </div>
              ) : (
                <AgentTable agents={data.items} />
              )}
              <ListFooter
                total={data.total}
                page={data.page}
                pageSize={data.pageSize}
                onChange={(next) => patch(next)}
              />
            </>
          )}
        </QueryView>
      </Panel>
    </Page>
  );
}
