import dayjs from "dayjs";

import { normalizeText } from "@/lib/format";
import { getSlaState, TICKET_PRIORITIES, TICKET_STATUSES } from "@/lib/ticketRules";
import type { AppNotification } from "@/types/common";
import type {
  DashboardStatistics,
  DailyRuns,
  DemoScenario,
  SearchResults,
} from "@/types/statistics";

import type { Database, StoredRun } from "../database";
import { technicianLoads } from "../engine/analysis";
import { currentActor } from "../engine/ticketChanges";
import { findOrThrow, MockApiError } from "../errors";
import { categoryKnowledge } from "../fixtures/catalog";
import { businessUnits, groups, requesters } from "../fixtures/people";
import { type MockRequest, type MockRoute, paginate, readBody } from "../router";
import { average, summarizeRuns } from "../serializers";
import { resetDatabase } from "../storage";
import { summarizeAgents } from "./agents";
import { countMetrics } from "./tickets";

const TREND_DAYS = 14;
const SEARCH_LIMIT = 6;

function lastDays(now: number): string[] {
  return Array.from({ length: TREND_DAYS }, (_, index) =>
    dayjs(now)
      .subtract(TREND_DAYS - 1 - index, "day")
      .format("YYYY-MM-DD"),
  );
}

function isOnDay(value: string | null, day: string): boolean {
  return value !== null && dayjs(value).format("YYYY-MM-DD") === day;
}

function countDailyRuns(runs: StoredRun[], now: number): DailyRuns[] {
  return lastDays(now).map((day) => {
    const dayRuns = runs.filter((run) => isOnDay(run.startedAt, day));
    return {
      date: day,
      success: dayRuns.filter((run) => run.status === "success").length,
      failed: dayRuns.filter((run) => run.status === "failed").length,
    };
  });
}

function countBy(items: { id: string; name: string }[], ids: string[]) {
  return items
    .map(({ id, name }) => ({ name, count: ids.filter((candidate) => candidate === id).length }))
    .filter(({ count }) => count > 0)
    .toSorted((left, right) => right.count - left.count);
}

function buildStatistics({ db, now }: MockRequest): DashboardStatistics {
  // Cancelled and merged tickets never reach a resolution of their own, so they are left out.
  const resolved = db.tickets.filter(
    (ticket) => ticket.resolvedAt && ticket.status !== "cancelled" && !ticket.mergedIntoId,
  );
  const onTime = resolved.filter((ticket) => getSlaState(ticket, now) === "met");
  const runs = db.runs.filter((run) => !run.isTest);
  return {
    tickets: countMetrics(db, db.tickets, now),
    agents: summarizeAgents(db),
    slaCompliance: resolved.length > 0 ? (onTime.length / resolved.length) * 100 : null,
    averageResolutionMs: average(
      resolved.map((ticket) => Date.parse(ticket.resolvedAt ?? "") - Date.parse(ticket.createdAt)),
    ),
    byStatus: TICKET_STATUSES.map((status) => ({
      status,
      count: db.tickets.filter((ticket) => ticket.status === status).length,
    })),
    byPriority: TICKET_PRIORITIES.map((priority) => ({
      priority,
      count: db.tickets.filter((ticket) => ticket.priority === priority).length,
    })),
    byBusinessUnit: countBy(
      businessUnits,
      db.tickets.map((ticket) => ticket.businessUnitId),
    ),
    byCategory: countBy(
      categoryKnowledge,
      db.tickets.map((ticket) => ticket.categoryId),
    ),
    daily: lastDays(now).map((day) => ({
      date: day,
      created: db.tickets.filter((ticket) => isOnDay(ticket.createdAt, day)).length,
      resolved: resolved.filter((ticket) => isOnDay(ticket.resolvedAt, day)).length,
    })),
    dailyRuns: countDailyRuns(runs, now),
    agentPerformance: db.agents
      .filter((agent) => agent.status !== "archived")
      .map(({ id, name }) => {
        const stats = summarizeRuns(runs.filter((run) => run.agentId === id));
        return { id, name, runs: stats.totalRuns, successRate: stats.successRate };
      }),
  };
}

function search(db: Database, query: string): SearchResults {
  const needle = normalizeText(query);
  if (!needle) return { tickets: [], agents: [], articles: [] };
  const isMatch = (...values: string[]) => normalizeText(values.join(" ")).includes(needle);
  return {
    tickets: db.tickets
      .filter((ticket) => isMatch(ticket.id, ticket.title, ticket.vin, ticket.errorCode))
      .toReversed()
      .slice(0, SEARCH_LIMIT)
      .map(({ id, title }) => ({ id, title })),
    agents: db.agents
      .filter((agent) => agent.status !== "archived" && isMatch(agent.id, agent.name))
      .slice(0, SEARCH_LIMIT)
      .map(({ id, name }) => ({ id, name })),
    articles: db.articles
      .filter((article) => article.status === "published" && isMatch(article.id, article.title))
      .slice(0, SEARCH_LIMIT)
      .map(({ id, title }) => ({ id, title })),
  };
}

/** What the current technician should see: their own messages and those for everyone. */
function visibleNotifications(db: Database): AppNotification[] {
  return db.notifications.filter(
    ({ recipientId }) => recipientId === null || recipientId === db.currentTechnicianId,
  );
}

function listAudit({ db, query }: MockRequest) {
  const ticketId = query.get("ticketId")?.trim().toUpperCase() ?? "";
  const actorType = query.get("actorType");
  const entries = db.history
    .filter((entry) => entry.ticketId.includes(ticketId))
    .filter((entry) => !actorType || entry.actor.type === actorType)
    // Reversed first, so entries of the same moment also show the latest on top.
    .toReversed()
    .toSorted((left, right) => right.createdAt.localeCompare(left.createdAt));
  return paginate(entries, query);
}

const SCENARIOS: readonly DemoScenario[] = ["normal", "slow", "error", "empty"];

export const supportRoutes: MockRoute[] = [
  {
    method: "GET",
    path: "/me",
    handler: ({ db }) => findOrThrow(technicianLoads(db), currentActor(db).id, "kỹ thuật viên"),
  },
  { method: "GET", path: "/users", handler: () => requesters },
  { method: "GET", path: "/technicians", handler: ({ db }) => technicianLoads(db) },
  { method: "GET", path: "/groups", handler: () => groups },
  { method: "GET", path: "/business-units", handler: () => businessUnits },
  {
    method: "GET",
    path: "/categories",
    handler: () =>
      categoryKnowledge.map(({ id, name, subcategories, defaultGroupId }) => ({
        id,
        name,
        subcategories,
        defaultGroupId,
      })),
  },
  {
    method: "GET",
    path: "/knowledge-base",
    handler: ({ db, query }) =>
      db.articles
        .filter((article) =>
          normalizeText(article.title).includes(normalizeText(query.get("q") ?? "")),
        )
        .filter(
          (article) => !query.get("categoryId") || article.categoryId === query.get("categoryId"),
        ),
  },
  {
    method: "GET",
    path: "/knowledge-base/:id",
    handler: ({ db, params }) => findOrThrow(db.articles, params.id, "bài hướng dẫn"),
  },
  {
    method: "GET",
    path: "/notifications",
    handler: ({ db }) =>
      visibleNotifications(db).toSorted((left, right) =>
        right.createdAt.localeCompare(left.createdAt),
      ),
  },
  {
    method: "POST",
    path: "/notifications/read",
    handler: ({ db, body }) => {
      const { ids } = readBody<{ ids: string[] }>(body);
      for (const notification of visibleNotifications(db)) {
        if (!ids || ids.includes(notification.id)) notification.read = true;
      }
      return { ok: true };
    },
  },
  { method: "GET", path: "/audit", handler: listAudit },
  { method: "GET", path: "/search", handler: ({ db, query }) => search(db, query.get("q") ?? "") },
  { method: "GET", path: "/dashboard/statistics", handler: buildStatistics },
  {
    method: "GET",
    path: "/agents/:id/daily-runs",
    handler: ({ db, params, now }) =>
      countDailyRuns(
        db.runs.filter((run) => run.agentId === params.id && !run.isTest),
        now,
      ),
  },
  { method: "GET", path: "/demo/settings", handler: ({ db }) => ({ scenario: db.scenario }) },
  {
    method: "PATCH",
    path: "/demo/settings",
    handler: ({ db, body }) => {
      const { scenario } = readBody<{ scenario: DemoScenario }>(body);
      if (!scenario || !SCENARIOS.includes(scenario)) {
        throw new MockApiError(422, "VALIDATION_ERROR", "Kịch bản không hợp lệ.");
      }
      db.scenario = scenario;
      return { scenario };
    },
  },
  {
    method: "POST",
    path: "/demo/reset",
    handler: () => {
      resetDatabase();
      return { ok: true };
    },
  },
];
