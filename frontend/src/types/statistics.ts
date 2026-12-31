import type { AgentOverview } from "./agent";
import type { TicketMetrics, TicketPriority, TicketStatus } from "./ticket";

export interface DailyRuns {
  date: string;
  success: number;
  failed: number;
}

export interface DashboardStatistics {
  tickets: TicketMetrics;
  agents: AgentOverview;
  slaCompliance: number | null;
  averageResolutionMs: number | null;
  byStatus: { status: TicketStatus; count: number }[];
  byPriority: { priority: TicketPriority; count: number }[];
  byBusinessUnit: { name: string; count: number }[];
  byCategory: { name: string; count: number }[];
  daily: { date: string; created: number; resolved: number }[];
  dailyRuns: DailyRuns[];
  agentPerformance: { id: string; name: string; runs: number; successRate: number | null }[];
}

export interface SearchResults {
  tickets: { id: string; title: string }[];
  agents: { id: string; name: string }[];
  articles: { id: string; title: string }[];
}

export type DemoScenario = "normal" | "slow" | "error" | "empty";

export interface DemoSettings {
  scenario: DemoScenario;
}
