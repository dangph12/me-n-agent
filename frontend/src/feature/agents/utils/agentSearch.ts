import {
  AGENT_STATUS_LABELS,
  AGENT_TYPE_LABELS,
  EXECUTION_MODE_LABELS,
  RUN_STATUS_LABELS,
} from "@/lib/agentCatalog";
import type { AgentListParams, AgentSortKey, RunListParams } from "@/types/agent";

export interface AgentSearch extends AgentListParams {
  view?: "grid" | "table";
}

export interface RunSearch extends RunListParams {
  runId?: string;
}

export const AGENT_TABS = [
  "overview",
  "config",
  "workflow",
  "tools",
  "runs",
  "tickets",
  "feedback",
  "versions",
] as const;
export type AgentTab = (typeof AGENT_TABS)[number];

export interface AgentDetailSearch {
  tab?: AgentTab;
  runId?: string;
}

const SORT_KEYS: readonly AgentSortKey[] = ["name", "updatedAt", "totalRuns", "successRate"];

function readOne<Value extends string>(raw: unknown, allowed: readonly Value[]) {
  return allowed.find((value) => value === raw);
}

function readKey<Key extends string>(raw: unknown, labels: Record<Key, string>) {
  return readOne(raw, Object.keys(labels) as Key[]);
}

function readText(raw: unknown): string | undefined {
  return typeof raw === "string" && raw ? raw : undefined;
}

function readPositive(raw: unknown): number | undefined {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : undefined;
}

export function parseAgentSearch(raw: Record<string, unknown>): AgentSearch {
  return {
    q: readText(raw.q),
    status: readKey(raw.status, AGENT_STATUS_LABELS),
    executionMode: readKey(raw.executionMode, EXECUTION_MODE_LABELS),
    type: readKey(raw.type, AGENT_TYPE_LABELS),
    sort: readOne(raw.sort, SORT_KEYS),
    order: readOne(raw.order, ["asc", "desc"] as const),
    page: readPositive(raw.page),
    pageSize: readPositive(raw.pageSize),
    view: readOne(raw.view, ["grid", "table"] as const),
  };
}

export function parseRunSearch(raw: Record<string, unknown>): RunSearch {
  return {
    agentId: readText(raw.agentId),
    status: readKey(raw.status, RUN_STATUS_LABELS),
    page: readPositive(raw.page),
    pageSize: readPositive(raw.pageSize),
    runId: readText(raw.runId),
  };
}

export function parseAgentDetailSearch(raw: Record<string, unknown>): AgentDetailSearch {
  return { tab: readOne(raw.tab, AGENT_TABS), runId: readText(raw.runId) };
}
