import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/apiClient";
import type {
  AutomationActivity,
  AutomationMetrics,
  AutomationSettings,
  DemoScenarioInfo,
  MyWork,
  TicketAutomation,
  TicketIssue,
} from "@/types/automation";
import type { TechnicianAvailability, TechnicianWithLoad } from "@/types/common";

const LIVE_POLL_MS = 1000;
const IDLE_POLL_MS = 5000;

/** Agents are moving, or a ticket is about to start. A paused queue is not live. */
export function isActivityLive(activity: AutomationActivity | undefined): boolean {
  if (!activity) return false;
  return activity.runs.length > 0 || (activity.queue.length > 0 && !activity.settings.isPaused);
}

export const automationQueries = {
  ticket: (ticketId: string) =>
    queryOptions({
      queryKey: ["automation", "ticket", ticketId],
      /** Null when the ticket never went through the agents. */
      queryFn: ({ signal }) =>
        api.get<TicketAutomation | null>(`tickets/${ticketId}/automation`, {}, signal),
    }),
  activity: () =>
    queryOptions({
      queryKey: ["automation", "activity"],
      queryFn: ({ signal }) => api.get<AutomationActivity>("automation/activity", {}, signal),
      refetchInterval: (query) => (isActivityLive(query.state.data) ? LIVE_POLL_MS : IDLE_POLL_MS),
    }),
  metrics: () =>
    queryOptions({
      queryKey: ["automation", "metrics"],
      queryFn: ({ signal }) => api.get<AutomationMetrics>("automation/metrics", {}, signal),
    }),
  scenarios: () =>
    queryOptions({
      queryKey: ["automation", "scenarios"],
      queryFn: ({ signal }) => api.get<DemoScenarioInfo[]>("automation/scenarios", {}, signal),
      staleTime: Infinity,
    }),
  myWork: () =>
    queryOptions({
      queryKey: ["my-work"],
      queryFn: ({ signal }) => api.get<MyWork>("my-work", {}, signal),
    }),
};

export type SettingsPatch = Partial<Omit<AutomationSettings, "weights" | "faults">> & {
  weights?: Partial<AutomationSettings["weights"]>;
  faults?: Partial<AutomationSettings["faults"]>;
};

type TicketCommand = "start" | "pause" | "resume" | "takeover" | "accept" | "rerun" | "confirm";

export const automationApi = {
  /**
   * start: run by hand. pause/resume: hold this ticket only. takeover: agents stop, I continue.
   * accept: take the handover. rerun: agents retry every open issue. confirm: resolve the ticket.
   */
  command: (ticketId: string, command: TicketCommand) =>
    api.post<TicketAutomation>(`tickets/${ticketId}/automation/${command}`),

  acceptIssue: (id: string) => api.post<TicketIssue>(`issues/${id}/accept`),
  addIssueNote: (id: string, content: string) =>
    api.post<TicketIssue>(`issues/${id}/note`, { content }),
  rerunIssue: (id: string) => api.post<TicketIssue>(`issues/${id}/rerun`),
  completeIssue: (id: string, resolution: string) =>
    api.post<TicketIssue>(`issues/${id}/complete`, { resolution }),
  transferIssue: (id: string, body: { technicianId: string; reason: string }) =>
    api.post<TicketIssue>(`issues/${id}/transfer`, body),
  approveIssue: (id: string) => api.post<TicketIssue>(`issues/${id}/approve`),
  rejectIssue: (id: string, reason: string) =>
    api.post<TicketIssue>(`issues/${id}/reject`, { reason }),
  /** Answers on behalf of the requester, because the demo has no mailbox. */
  replyIssue: (id: string, content: string) =>
    api.post<TicketIssue>(`issues/${id}/reply`, { content }),

  updateSettings: (patch: SettingsPatch) =>
    api.patch<AutomationSettings>("automation/settings", patch),
  /** Creates the scenario's ticket and returns its id. */
  runScenario: (id: string) => api.post<{ ticketId: string }>(`automation/scenarios/${id}`),
  createMany: (count: number) => api.post<{ ticketIds: string[] }>("automation/bulk", { count }),
  switchUser: (technicianId: string) => api.post<TechnicianWithLoad>("me", { technicianId }),
  setAvailability: (technicianId: string, availability: TechnicianAvailability) =>
    api.patch<TechnicianWithLoad>(`technicians/${technicianId}`, { availability }),
  setDoNotDisturb: (technicianId: string, isDoNotDisturb: boolean) =>
    api.patch<TechnicianWithLoad>(`technicians/${technicianId}`, { isDoNotDisturb }),
};
