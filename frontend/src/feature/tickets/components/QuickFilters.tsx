import { AI_FILTER_LABELS } from "@/lib/automationRules";
import type { AiFilter, TicketFilters } from "@/types/ticket";

import {
  countFilters,
  patchSearch,
  replaceFilters,
  type TicketSearch,
} from "../utils/ticketSearch";

import classes from "./TicketList.module.css";

const QUICK_FILTERS: { label: string; filters: TicketFilters }[] = [
  ...(Object.keys(AI_FILTER_LABELS) as AiFilter[]).map((ai) => ({
    label: AI_FILTER_LABELS[ai],
    filters: { ai },
  })),
  { label: "Việc của tôi", filters: { mine: true } },
  { label: "Sắp quá hạn SLA", filters: { sla: "warning" } },
];

function isApplied(search: TicketSearch, { ai, mine, sla }: TicketFilters): boolean {
  if (ai) return search.ai === ai;
  if (mine) return search.mine === true;
  return search.sla === sla;
}

interface QuickFiltersProps {
  search: TicketSearch;
  onChange: (search: TicketSearch) => void;
}

/** One quick filter at a time. It narrows the search and the filter panel instead of clearing them. */
export function QuickFilters({ search, onChange }: QuickFiltersProps) {
  const active = QUICK_FILTERS.find(({ filters }) => isApplied(search, filters));
  return (
    <div className={classes.quickFilters} role="group" aria-label="Lọc nhanh theo tình trạng xử lý">
      <button
        type="button"
        className={classes.quickFilter}
        aria-pressed={countFilters(search) === 0}
        onClick={() => onChange(replaceFilters(search, {}))}
      >
        Tất cả ticket
      </button>
      {QUICK_FILTERS.map((quickFilter) => (
        <button
          key={quickFilter.label}
          type="button"
          className={classes.quickFilter}
          aria-pressed={quickFilter === active}
          onClick={() =>
            onChange(
              patchSearch(search, {
                ai: undefined,
                mine: undefined,
                sla: undefined,
                ...quickFilter.filters,
              }),
            )
          }
        >
          {quickFilter.label}
        </button>
      ))}
    </div>
  );
}
