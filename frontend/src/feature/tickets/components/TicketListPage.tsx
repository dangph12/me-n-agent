import { Button } from "@mantine/core";
import { useDisclosure, useLocalStorage, useMediaQuery } from "@mantine/hooks";
import { IconPlus } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { ListFooter } from "@/components/ListFooter";
import { MetricStrip } from "@/components/MetricStrip";
import { Page, Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { isAiLive } from "@/lib/automationRules";
import { TICKET_METRIC_FILTERS, TICKET_METRIC_LABELS } from "@/lib/ticketRules";
import type { TicketFilters, TicketMetricKey } from "@/types/ticket";

import { ticketQueries } from "../queries/ticketQueries";
import {
  countFilters,
  getFilters,
  hasExactFilters,
  patchSearch,
  replaceFilters,
  type TicketSearch,
} from "../utils/ticketSearch";
import { BulkActionBar } from "./BulkActionBar";
import { QuickFilters } from "./QuickFilters";
import { TicketCard } from "./TicketCard";
import { DEFAULT_COLUMN_KEYS } from "./ticketColumns";
import { TicketFilterPanel } from "./TicketFilterPanel";
import { TicketKanban } from "./TicketKanban";
import { TicketTable } from "./TicketTable";
import { TicketToolbar } from "./TicketToolbar";

import classes from "./TicketList.module.css";

const DEFAULT_PAGE_SIZE = 20;
const KANBAN_LIMIT = 200;
const ALERT_METRICS: readonly TicketMetricKey[] = ["sla_warning", "sla_breached"];

interface TicketListPageProps {
  title: string;
  description: string;
  /** Filters the page always applies, on top of what the person picks. */
  preset?: TicketFilters;
  /** Metrics worth showing for this page; all of them by default. */
  metricKeys?: TicketMetricKey[];
  search: TicketSearch;
  onSearchChange: (search: TicketSearch) => void;
}

const ALL_METRICS = Object.keys(TICKET_METRIC_LABELS) as TicketMetricKey[];

export function TicketListPage({
  title,
  description,
  preset = {},
  metricKeys = ALL_METRICS,
  search,
  onSearchChange,
}: TicketListPageProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isFilterOpen, filterPanel] = useDisclosure(false);
  const [columnKeys, setColumnKeys] = useLocalStorage({
    key: "me-n-agent:ticket-columns-v2",
    defaultValue: DEFAULT_COLUMN_KEYS,
  });

  const isMobile = useMediaQuery("(max-width: 48em)", false, { getInitialValueInEffect: false });
  const view = search.view ?? (isMobile ? "card" : "table");
  const sort = { key: search.sort ?? "createdAt", order: search.order ?? "desc" } as const;
  const paging =
    view === "kanban"
      ? { page: 1, pageSize: KANBAN_LIMIT }
      : { page: search.page ?? 1, pageSize: search.pageSize ?? DEFAULT_PAGE_SIZE };
  const tickets = useQuery(
    ticketQueries.list({
      ...getFilters(search),
      ...preset,
      sort: sort.key,
      order: sort.order,
      ...paging,
    }),
  );
  const metrics = useQuery(ticketQueries.metrics(preset));
  useLiveRefresh(
    tickets.data?.items.some((ticket) => ticket.activeRunCount > 0 || isAiLive(ticket.ai.status)) ??
      false,
  );

  const update = (next: TicketSearch) => {
    setSelectedIds([]);
    onSearchChange(next);
  };
  const toggle = (id: string) =>
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]));

  return (
    <Page
      title={title}
      description={description}
      actions={
        <Button component={Link} to="/tickets/create" leftSection={<IconPlus size={16} />}>
          Tạo ticket
        </Button>
      }
    >
      <MetricStrip
        label="Lọc nhanh theo chỉ số"
        metrics={metricKeys.map((key) => ({
          key,
          label: TICKET_METRIC_LABELS[key],
          value: metrics.data?.[key] ?? null,
          danger: ALERT_METRICS.includes(key) && (metrics.data?.[key] ?? 0) > 0,
          isActive: hasExactFilters(search, TICKET_METRIC_FILTERS[key]),
          onSelect: () => update(replaceFilters(search, TICKET_METRIC_FILTERS[key])),
        }))}
      />

      <Panel flush>
        {Object.keys(preset).length === 0 && <QuickFilters search={search} onChange={update} />}
        <TicketToolbar
          text={search.q ?? ""}
          onSearch={(q) => update(patchSearch(search, { q }))}
          filterCount={countFilters(search)}
          isFilterOpen={isFilterOpen}
          onToggleFilters={filterPanel.toggle}
          onReset={() => update(replaceFilters(search, {}))}
          view={view}
          onViewChange={(next) => update(patchSearch(search, { view: next }))}
          columnKeys={columnKeys}
          onColumnsChange={setColumnKeys}
        />
        {isFilterOpen && (
          <TicketFilterPanel
            filters={getFilters(search)}
            hiddenKeys={Object.keys(preset) as (keyof TicketFilters)[]}
            onChange={(patch) => update(patchSearch(search, patch))}
          />
        )}
        {selectedIds.length > 0 && (
          <BulkActionBar ids={selectedIds} onDone={() => setSelectedIds([])} />
        )}

        <QueryView
          query={tickets}
          isEmpty={(data) => data.total === 0}
          empty={
            <EmptyState
              title="Không có ticket phù hợp"
              description={
                countFilters(search) > 0
                  ? "Thử bỏ bớt điều kiện lọc hoặc đổi từ khóa."
                  : "Ticket mới sẽ xuất hiện tại đây."
              }
              action={
                countFilters(search) > 0 && (
                  <Button
                    size="xs"
                    variant="default"
                    onClick={() => update(replaceFilters(search, {}))}
                  >
                    Xóa lọc
                  </Button>
                )
              }
            />
          }
        >
          {(data) => (
            <>
              {view === "table" && (
                <TicketTable
                  tickets={data.items}
                  columnKeys={columnKeys}
                  sort={sort}
                  onSort={(next) =>
                    update(patchSearch(search, { sort: next.key, order: next.order }))
                  }
                  selectedIds={selectedIds}
                  onSelect={setSelectedIds}
                />
              )}
              {view === "card" && (
                <div className={classes.cards}>
                  {data.items.map((ticket) => (
                    <TicketCard
                      key={ticket.id}
                      ticket={ticket}
                      isSelected={selectedIds.includes(ticket.id)}
                      onSelect={() => toggle(ticket.id)}
                    />
                  ))}
                </div>
              )}
              {view === "kanban" && <TicketKanban tickets={data.items} />}
              {view !== "kanban" && (
                <ListFooter
                  total={data.total}
                  page={data.page}
                  pageSize={data.pageSize}
                  onChange={(next) => update(patchSearch(search, next))}
                />
              )}
            </>
          )}
        </QueryView>
      </Panel>
    </Page>
  );
}
