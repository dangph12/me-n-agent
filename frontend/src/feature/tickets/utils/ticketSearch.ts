import { AI_FILTER_LABELS } from "@/lib/automationRules";
import {
  SLA_STATE_LABELS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TICKET_TYPE_LABELS,
} from "@/lib/ticketRules";
import type {
  AiFilter,
  SlaState,
  TicketFilters,
  TicketListParams,
  TicketSortKey,
  TicketType,
} from "@/types/ticket";

export const TICKET_VIEWS = ["table", "card", "kanban"] as const;
export type TicketView = (typeof TICKET_VIEWS)[number];

export interface TicketSearch extends TicketListParams {
  view?: TicketView;
}

const SORT_KEYS: readonly TicketSortKey[] = [
  "id",
  "title",
  "priority",
  "status",
  "slaDueAt",
  "createdAt",
  "updatedAt",
];

export const TICKET_TABS = [
  "overview",
  "processing",
  "issues",
  "handoff",
  "conversation",
  "tasks",
  "worklog",
  "history",
  "ai",
  "related",
] as const;
export type TicketTab = (typeof TICKET_TABS)[number];

export interface TicketDetailSearch {
  tab?: TicketTab;
  runId?: string;
}

function readOne<Value extends string>(raw: unknown, allowed: readonly Value[]): Value | undefined {
  return allowed.find((value) => value === raw);
}

function readMany<Value extends string>(raw: unknown, allowed: readonly Value[]) {
  const values = Array.isArray(raw) ? raw : [raw];
  const known = allowed.filter((value) => values.includes(value));
  return known.length > 0 ? known : undefined;
}

function readText(raw: unknown): string | undefined {
  if (typeof raw === "number") return String(raw);
  return typeof raw === "string" && raw.trim() ? raw : undefined;
}

function readPositive(raw: unknown): number | undefined {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : undefined;
}

function readDate(raw: unknown): string | undefined {
  const text = readText(raw);
  return text && !Number.isNaN(Date.parse(text)) ? text : undefined;
}

/** Turns whatever is in the URL into known filters. Unknown or broken values are dropped. */
export function parseTicketSearch(raw: Record<string, unknown>): TicketSearch {
  const search: TicketSearch = {
    q: readText(raw.q),
    type: readOne(raw.type, Object.keys(TICKET_TYPE_LABELS) as TicketType[]),
    status: readMany(raw.status, TICKET_STATUSES),
    priority: readMany(raw.priority, TICKET_PRIORITIES),
    businessUnitId: readText(raw.businessUnitId),
    categoryId: readText(raw.categoryId),
    groupId: readText(raw.groupId),
    technicianId: readText(raw.technicianId),
    agentId: readText(raw.agentId),
    sla: readOne(raw.sla, Object.keys(SLA_STATE_LABELS) as SlaState[]),
    unassigned: raw.unassigned === true || undefined,
    handledByAgent: raw.handledByAgent === true || undefined,
    ai: readOne(raw.ai, Object.keys(AI_FILTER_LABELS) as AiFilter[]),
    mine: raw.mine === true || undefined,
    from: readDate(raw.from),
    to: readDate(raw.to),
    sort: readOne(raw.sort, SORT_KEYS),
    order: readOne(raw.order, ["asc", "desc"] as const),
    page: readPositive(raw.page),
    pageSize: readPositive(raw.pageSize),
    view: readOne(raw.view, TICKET_VIEWS),
  };
  return dropEmpty(search);
}

export function parseTicketDetailSearch(raw: Record<string, unknown>): TicketDetailSearch {
  return { tab: readOne(raw.tab, TICKET_TABS), runId: readText(raw.runId) };
}

function dropEmpty(search: TicketSearch): TicketSearch {
  return Object.fromEntries(
    Object.entries(search).filter(([, value]) => value !== undefined),
  ) as TicketSearch;
}

const FILTER_KEYS = [
  "q",
  "type",
  "status",
  "priority",
  "businessUnitId",
  "categoryId",
  "groupId",
  "technicianId",
  "agentId",
  "sla",
  "unassigned",
  "handledByAgent",
  "ai",
  "mine",
  "from",
  "to",
] as const satisfies (keyof TicketFilters)[];

export function getFilters(search: TicketSearch): TicketFilters {
  return Object.fromEntries(
    FILTER_KEYS.filter((key) => search[key] !== undefined).map((key) => [key, search[key]]),
  );
}

export function countFilters(search: TicketSearch): number {
  return Object.keys(getFilters(search)).length;
}

/** Replaces every filter but keeps how the list is shown: view, sorting and page size. */
export function replaceFilters(search: TicketSearch, filters: TicketFilters): TicketSearch {
  const { view, sort, order, pageSize } = search;
  return dropEmpty({ view, sort, order, pageSize, ...filters });
}

/** Changes some values and goes back to the first page unless the page itself is changed. */
export function patchSearch(search: TicketSearch, patch: Partial<TicketSearch>): TicketSearch {
  return dropEmpty({ ...search, page: undefined, ...patch });
}

function isSameValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function hasExactFilters(search: TicketSearch, filters: TicketFilters): boolean {
  return FILTER_KEYS.every((key) => isSameValue(search[key], filters[key]));
}
