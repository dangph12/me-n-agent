import { delay, SIMULATED_DELAY_MS } from "@/lib/apiClient";

import type { Database } from "./database";
import { advanceClock } from "./engine/clock";
import { MockApiError } from "./errors";
import { agentRoutes } from "./handlers/agents";
import { automationRoutes } from "./handlers/automation";
import { supportRoutes } from "./handlers/support";
import { ticketRoutes } from "./handlers/tickets";
import { workflowRoutes } from "./handlers/workflows";
import { hashText } from "./random";
import { findRoute, type MockRoute } from "./router";
import { followOtherTabs, getDatabase, saveDatabase } from "./storage";

const routes: MockRoute[] = [
  ...automationRoutes,
  ...supportRoutes,
  ...ticketRoutes,
  ...agentRoutes,
  ...workflowRoutes,
];

const LATENCY_SPREAD_MS = 250;
const SLOW_EXTRA_MS = 2500;
const EMPTY_PAGE = { items: [], total: 0, page: 1, pageSize: 20 };

/** Lists that the "error" and "empty" demo scenarios act on. Settings must stay reachable. */
const SCENARIO_PATHS: ReadonlySet<string> = new Set(["/tickets", "/agents", "/runs"]);

function toResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function applyScenario(db: Database, method: string, path: string): Response | null {
  if (method !== "GET" || !SCENARIO_PATHS.has(path)) return null;
  if (db.scenario === "empty") return toResponse(200, EMPTY_PAGE);
  if (db.scenario !== "error") return null;
  throw new MockApiError(
    503,
    "SIMULATED_OUTAGE",
    "Máy chủ tạm thời không phản hồi (kịch bản lỗi đang bật trong Cài đặt).",
  );
}

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.slice(url.pathname.indexOf("/api") + "/api".length);
  const { route, params } = findRoute(routes, request.method, path);
  const text = request.method === "GET" ? "" : await request.text();
  const body: unknown = text ? JSON.parse(text) : {};

  const slowExtra = getDatabase().scenario === "slow" ? SLOW_EXTRA_MS : 0;
  const latency = SIMULATED_DELAY_MS + (hashText(url.href) % LATENCY_SPREAD_MS);
  await delay(latency + slowExtra + (route.thinkingMs ?? 0), request.signal);

  const now = Date.now();
  const db = getDatabase();
  const hasMoved = advanceClock(db, now);
  const override = applyScenario(db, request.method, path);
  if (override) return override;
  try {
    const result = route.handler({
      db,
      params,
      query: url.searchParams,
      body,
      now,
      at: new Date(now).toISOString(),
    });
    return toResponse(200, result);
  } finally {
    if (hasMoved || request.method !== "GET") saveDatabase();
  }
}

/** Stands in for `fetch`: same requests and responses, answered from the local demo database. */
export async function mockFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    return await handle(new Request(input, init));
  } catch (error) {
    if (!(error instanceof MockApiError)) throw error;
    const { status, code, message, details } = error;
    return toResponse(status, { code, message, details });
  }
}

followOtherTabs();
