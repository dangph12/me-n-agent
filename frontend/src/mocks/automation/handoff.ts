import { isIssueDone, isWithPeople } from "@/automation/states";
import { matchTechnician } from "@/automation/technicianMatcher";
import { AVAILABILITY_LABELS, ESCALATION_LABELS } from "@/lib/automationRules";
import { formatSpan } from "@/lib/format";
import { isFinished, TICKET_PRIORITIES } from "@/lib/ticketRules";
import type { EscalationReason } from "@/types/automation";
import type { Technician, TechnicianAvailability } from "@/types/common";
import type { TicketRecord } from "@/types/ticket";

import { type Database, nextId, type StoredIssue, type StoredProcess } from "../database";
import { technicianLoads } from "../engine/analysis";
import {
  addHistory,
  assignTechnician,
  changeFields,
  nameOf,
  notify,
  SYSTEM_ACTOR,
} from "../engine/ticketChanges";
import { categoryKnowledge } from "../fixtures/catalog";
import { issuePlaybooks } from "../fixtures/issueKinds";
import { groups } from "../fixtures/people";
import { agentActor, issuesOf, logEvent, setIssueStatus, toIso } from "./processStore";

function leadOf(groupId: string | null): string | null {
  return groups.find((group) => group.id === groupId)?.leadId ?? null;
}

function groupFor(db: Database, issue: StoredIssue, ticket: TicketRecord): string {
  const agent = db.agents.find((item) => item.id === issue.agentId);
  const playbookGroup = issue.kind === "unknown" ? null : issuePlaybooks[issue.kind].groupId;
  const category = categoryKnowledge.find((item) => item.id === ticket.categoryId);
  return (
    agent?.config.escalationGroupId ?? playbookGroup ?? category?.defaultGroupId ?? groups[0].id
  );
}

/** Marks the issue as needing a person. Choosing that person is a separate step. */
export function markEscalated(
  db: Database,
  issue: StoredIssue,
  { reason, detail }: { reason: EscalationReason; detail: string },
  at: string,
): void {
  const ticket = db.tickets.find((item) => item.id === issue.ticketId);
  if (!ticket) return;
  setIssueStatus(issue, "escalated", at);
  issue.escalation = { reason, detail, createdAt: at };
  issue.groupId = groupFor(db, issue, ticket);
  issue.isHandoffSent = false;
  addHistory(
    db,
    ticket.id,
    {
      actor: SYSTEM_ACTOR,
      action: "Chuyển vấn đề cho người",
      detail: `${issue.title}\nLý do: ${ESCALATION_LABELS[reason]}. ${detail}`,
    },
    at,
  );
}

/** Picks the technician for one issue, or leaves it in the group queue and tells the lead. */
export function assignIssue(db: Database, issue: StoredIssue, at: string): void {
  const ticket = db.tickets.find((item) => item.id === issue.ticketId);
  if (!ticket || !isWithPeople(issue.status)) return;
  issue.match = matchTechnician(technicianLoads(db), {
    requiredSkills: issue.requiredSkills,
    categoryId: issue.categoryId,
    priority: issue.priority,
    weights: db.automation.weights,
    preferredId: issue.technicianId ?? ticket.technicianId,
  });
  issue.technicianId = issue.match.best?.id ?? null;
  if (issue.technicianId) {
    const { groupId } = db.technicians.find((person) => person.id === issue.technicianId) ?? issue;
    issue.groupId = groupId;
    return;
  }
  notify(
    db,
    {
      kind: "handoff",
      title: `${ticket.id} chưa có người nhận`,
      message: `"${issue.title}" đang trong hàng đợi nhóm ${nameOf(groups, issue.groupId)}. ${issue.match.explanation}`,
      ticketId: ticket.id,
      recipientId: leadOf(issue.groupId),
      isUrgent: true,
    },
    at,
  );
}

/** An urgent ticket reaches people at once, while the agents keep analysing it. */
export function alertGroup(
  db: Database,
  process: StoredProcess,
  reason: "critical" | "sla_risk",
  now: number,
): void {
  const ticket = db.tickets.find((item) => item.id === process.ticketId);
  if (!ticket || process.isGroupAlerted || isFinished(ticket.status)) return;
  process.isGroupAlerted = true;
  const at = toIso(now);
  const category = categoryKnowledge.find((item) => item.id === ticket.categoryId);
  const groupId = ticket.groupId ?? category?.defaultGroupId ?? groups[0].id;
  const team = db.technicians.filter((person) => person.groupId === groupId);
  for (const person of team.filter((member) => member.onShift)) {
    notify(
      db,
      {
        kind: "handoff",
        title: `${ESCALATION_LABELS[reason]}: ${ticket.id}`,
        message: `${ticket.title}. SLA còn ${formatSpan(Date.parse(ticket.slaDueAt) - now)}. Agent vẫn đang phân tích song song.`,
        ticketId: ticket.id,
        recipientId: person.id,
        isUrgent: true,
      },
      at,
    );
  }
  const outcome = `Đã báo nhóm ${nameOf(groups, groupId)}, Agent tiếp tục phân tích`;
  logEvent(
    db,
    {
      kind: reason === "critical" ? "ticket_priority_changed" : "ticket_sla_warning",
      ticketId: ticket.id,
      source: "system",
      outcome,
    },
    at,
  );
  if (ticket.technicianId) return;
  const match = matchTechnician(
    technicianLoads(db).filter((person) => person.groupId === groupId),
    {
      requiredSkills: [],
      categoryId: ticket.categoryId,
      priority: ticket.priority,
      weights: db.automation.weights,
    },
  );
  const context = {
    actor: SYSTEM_ACTOR,
    at,
    reason: `${ESCALATION_LABELS[reason]}, giao người ngay`,
  };
  if (match.best) {
    assignTechnician(db, ticket, match.best.id, { ...context, isSilent: true });
  } else {
    changeFields(db, ticket, { groupId }, context);
  }
}

/** The issue whose technician leads the ticket: the most urgent one that somebody has. */
function mainOf(open: StoredIssue[]): StoredIssue {
  return open.toSorted(
    (left, right) =>
      Number(left.technicianId === null) - Number(right.technicianId === null) ||
      TICKET_PRIORITIES.indexOf(left.priority) - TICKET_PRIORITIES.indexOf(right.priority),
  )[0];
}

function pickOwner(db: Database, ticket: TicketRecord, open: StoredIssue[], at: string): void {
  if (ticket.technicianId && ticket.manualFields.includes("technicianId")) return;
  const main = mainOf(open);
  const context = { actor: SYSTEM_ACTOR, at, reason: main.match?.explanation, isSilent: true };
  if (!main.technicianId) {
    if (!ticket.technicianId) changeFields(db, ticket, { groupId: main.groupId }, context);
    return;
  }
  if (open.some((issue) => issue.technicianId === ticket.technicianId)) return;
  assignTechnician(db, ticket, main.technicianId, context);
}

function tellRequester(db: Database, ticket: TicketRecord, issues: StoredIssue[], at: string) {
  const done = issues.filter((issue) => isIssueDone(issue.status));
  const author = db.agents.find(
    (agent) => agent.type === "resolution" && agent.status === "active",
  );
  if (done.length === 0 || !author) return;
  const open = issues.filter((issue) => isWithPeople(issue.status));
  const content = [
    `Đã giải quyết ${done.length}/${issues.length} vấn đề:`,
    ...done.map((issue) => `- ${issue.title}: ${issue.resolution}`),
    "Kỹ thuật viên đang tiếp tục:",
    ...open.map((issue) => `- ${issue.title}`),
  ].join("\n");
  const { id, name } = author;
  db.comments.push({
    id: nextId(db, "BL"),
    ticketId: ticket.id,
    author: agentActor({ id, name }),
    visibility: "public",
    content,
    createdAt: at,
  });
}

/**
 * Hands what the agents left open to people: one owner for the ticket, one technician per issue,
 * and a message to each of them. It runs once the agents have nothing left to do on the ticket.
 */
export function sendHandoffs(db: Database, process: StoredProcess, now: number): void {
  const ticket = db.tickets.find((item) => item.id === process.ticketId);
  const issues = issuesOf(db, process.ticketId);
  const open = issues.filter((issue) => isWithPeople(issue.status));
  const unsent = open.filter((issue) => !issue.isHandoffSent);
  if (!ticket || unsent.length === 0) return;
  const at = toIso(now);
  pickOwner(db, ticket, open, at);
  tellRequester(db, ticket, issues, at);

  const doneCount = issues.filter((issue) => isIssueDone(issue.status)).length;
  const remaining = Date.parse(ticket.slaDueAt) - now;
  const sla = remaining > 0 ? `SLA còn lại ${formatSpan(remaining)}.` : "Ticket đã quá hạn SLA.";
  const recipients = new Set(unsent.flatMap((issue) => issue.technicianId ?? []));
  for (const recipientId of recipients) {
    const mine = unsent.filter((issue) => issue.technicianId === recipientId);
    const what = ticket.technicianId === recipientId ? "Ticket" : "vấn đề của Ticket";
    const topics = mine.map((issue) => issue.title).join(", ");
    notify(
      db,
      {
        kind: "handoff",
        title: `AI đã chuyển ${what} ${ticket.id} cho bạn`,
        message: `Đã xử lý thành công ${doneCount}/${issues.length} vấn đề. Còn ${mine.length} vấn đề: ${topics}. ${sla}`,
        ticketId: ticket.id,
        recipientId,
      },
      at,
    );
  }
  for (const issue of unsent) issue.isHandoffSent = true;
}

const AWAY: ReadonlySet<TechnicianAvailability> = new Set(["on_leave", "offline"]);

/** Records whether a technician can work. Someone who just became unavailable gives up new work. */
export function changeAvailability(
  db: Database,
  person: Technician,
  availability: TechnicianAvailability,
  now: number,
): void {
  const wasAway = AWAY.has(person.availability);
  person.availability = availability;
  if (wasAway || !AWAY.has(availability)) return;
  const held = db.tickets
    .filter((ticket) => !isFinished(ticket.status))
    .flatMap((ticket) => issuesOf(db, ticket.id))
    .filter((issue) => issue.technicianId === person.id);
  const unaccepted = held.filter((issue) => issue.status === "escalated");
  for (const ticketId of new Set(unaccepted.map((issue) => issue.ticketId))) {
    const issues = unaccepted.filter((issue) => issue.ticketId === ticketId);
    passOn(db, person, issues, toIso(now));
  }
  const accepted = held.filter((issue) => issue.status === "human_in_progress");
  if (accepted.length > 0) tellLead(db, person, accepted, toIso(now));
}

/** Matches each issue of one ticket again, once: the group queue is where nobody fits. */
function passOn(db: Database, person: Technician, issues: StoredIssue[], at: string): void {
  const ticket = db.tickets.find((item) => item.id === issues[0].ticketId);
  if (!ticket) return;
  const status = AVAILABILITY_LABELS[person.availability].toLowerCase();
  for (const issue of issues) {
    assignIssue(db, issue, at);
    const receiver = issue.technicianId
      ? nameOf(db.technicians, issue.technicianId)
      : `hàng đợi nhóm ${nameOf(groups, issue.groupId)}`;
    const detail = `${issue.title}\n${person.name} ${status}, chuyển sang ${receiver}`;
    addHistory(db, ticket.id, { actor: SYSTEM_ACTOR, action: "Phân công lại", detail }, at);
  }
  passOnTicket(db, person, ticket, at);

  // Issues the agents have not handed over yet are announced with the rest of their ticket.
  const announced = issues.filter((issue) => issue.isHandoffSent);
  for (const recipientId of new Set(announced.flatMap((issue) => issue.technicianId ?? []))) {
    const mine = announced.filter((issue) => issue.technicianId === recipientId);
    notify(
      db,
      {
        kind: "handoff",
        title: `${ticket.id} được phân công lại cho bạn`,
        message: `${person.name} ${status}. Bạn nhận: ${mine.map((issue) => issue.title).join(", ")}.`,
        ticketId: ticket.id,
        recipientId,
      },
      at,
    );
  }
}

/** Finds the ticket a new owner, unless the person still works on another part of it. */
function passOnTicket(db: Database, person: Technician, ticket: TicketRecord, at: string): void {
  const open = issuesOf(db, ticket.id).filter((issue) => isWithPeople(issue.status));
  const keepsPart = open.some((issue) => issue.technicianId === person.id);
  if (ticket.technicianId !== person.id || keepsPart) return;
  const { technicianId, groupId, match } = mainOf(open);
  const context = { actor: SYSTEM_ACTOR, at, reason: match?.explanation, isSilent: true };
  if (technicianId) assignTechnician(db, ticket, technicianId, context);
  else changeFields(db, ticket, { technicianId, groupId }, context);
}

function tellLead(db: Database, person: Technician, issues: StoredIssue[], at: string): void {
  const leadId = leadOf(person.groupId);
  const ticketIds = [...new Set(issues.map((issue) => issue.ticketId))];
  const status = AVAILABILITY_LABELS[person.availability].toLowerCase();
  notify(
    db,
    {
      kind: "handoff",
      title: `${person.name} ${status}, còn giữ ${issues.length} vấn đề`,
      message: `Các vấn đề đã nhận vẫn thuộc ${person.name}: ${ticketIds.join(", ")}. Chuyển cho người khác nếu cần xử lý ngay.`,
      ticketId: ticketIds[0],
      // A lead who is away cannot step in, so everyone sees it.
      recipientId: leadId === person.id ? null : leadId,
      isUrgent: true,
    },
    at,
  );
}
