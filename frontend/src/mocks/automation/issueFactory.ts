import { inspectInput } from "@/automation/inputGuard";
import type { InputGuard } from "@/types/agent";
import type { ActionId, IssueKind } from "@/types/automation";
import type { TicketRecord } from "@/types/ticket";

import { type Database, nextId, type StoredIssue, type StoredProcess } from "../database";
import { dependencies } from "./dependencies";
import { issuesOf } from "./processStore";
import { reportFault, WARRANTY_SYNC } from "./simulatedTools";

export const RUN_BUDGET = 12;

export function ticketText(ticket: TicketRecord): string {
  return `${ticket.title}. ${ticket.description}`;
}

/** What the guard finds in everything the requester wrote: the ticket and their replies. */
export function guardOf(db: Database, ticket: TicketRecord): InputGuard {
  const replies = db.comments.filter(
    ({ ticketId, author }) => ticketId === ticket.id && author.id === ticket.requesterId,
  );
  return inspectInput([ticketText(ticket), ...replies.map(({ content }) => content)].join("\n"))
    .guard;
}

function subjectOf(kind: IssueKind, ticket: TicketRecord, description: string): string {
  if (kind === "dms_sync") {
    return /bảo hành/i.test(ticketText(ticket)) ? WARRANTY_SYNC : ticket.dealerCode || "dai-ly";
  }
  if (kind === "dms_lookup") {
    return (
      dependencies.brain.extract({ ...ticket, title: description }).vin || ticket.vin || ticket.id
    );
  }
  if (kind === "network_slow") return ticket.businessUnitId;
  return ticket.requesterId;
}

export function actionFor(kind: IssueKind): ActionId | null {
  const facts = { vin: "", dealerCode: "", errorCode: "" };
  return dependencies.brain.diagnose({
    kind,
    text: "",
    facts,
    hasKnowledge: true,
    extraEvidence: 0,
  }).action;
}

/** Makes every problem the ticket reports exist in the simulated systems. */
export function reportFaults(db: Database, ticket: TicketRecord, text: string, at: string): void {
  for (const draft of dependencies.brain.decompose(text)) {
    const action = actionFor(draft.kind);
    const subject = subjectOf(draft.kind, ticket, draft.description);
    if (action) reportFault(db, { action, subject }, at);
  }
}

export function createIssues(
  db: Database,
  process: StoredProcess,
  ticket: TicketRecord,
  text: string,
): StoredIssue[] {
  const existing = issuesOf(db, ticket.id);
  const drafts = dependencies.brain
    .decompose(inspectInput(text).text)
    .filter((draft) => !existing.some((issue) => issue.kind === draft.kind));
  const created = drafts.map((draft, index) =>
    newIssue(db, process, ticket, {
      ...draft,
      number: existing.length + index + 1,
      subject: subjectOf(draft.kind, ticket, draft.description),
    }),
  );
  const all = [...existing, ...created];
  for (const [index, issue] of created.entries()) {
    issue.dependsOn = all
      .filter((other) => drafts[index].dependsOnKinds.includes(other.kind))
      .map((other) => other.id);
  }
  db.issues.push(...created);
  return created;
}

type IssueSeed = Pick<
  StoredIssue,
  | "kind"
  | "title"
  | "description"
  | "categoryId"
  | "subcategory"
  | "priority"
  | "requiredSkills"
  | "number"
  | "subject"
>;

function newIssue(
  db: Database,
  process: StoredProcess,
  ticket: TicketRecord,
  seed: IssueSeed,
): StoredIssue {
  const { kind, title, description, categoryId, subcategory } = seed;
  return {
    kind,
    title,
    description,
    categoryId,
    subcategory,
    priority: seed.priority,
    requiredSkills: seed.requiredSkills,
    number: seed.number,
    subject: seed.subject,
    id: nextId(db, "VD"),
    ticketId: ticket.id,
    processId: process.id,
    dependsOn: [],
    status: "pending",
    confidence: null,
    agentId: null,
    groupId: null,
    technicianId: null,
    missingData: [],
    approval: null,
    actions: [],
    isActionDone: false,
    verification: null,
    articles: [],
    similarTickets: [],
    resolution: "",
    escalation: null,
    nextAction: "",
    match: null,
    triedAgentIds: [],
    notes: [],
    questionCount: 0,
    runBudget: RUN_BUDGET,
    hasDeepSearch: false,
    isHandoffSent: false,
    startedAt: null,
    finishedAt: null,
  };
}

/** One catch-all issue, for tickets the agents cannot split. */
export function createGeneralIssue(
  db: Database,
  process: StoredProcess,
  ticket: TicketRecord,
): StoredIssue {
  const issue = newIssue(db, process, ticket, {
    kind: "unknown",
    title: "Chưa xác định được vấn đề",
    description: inspectInput(ticket.description).text,
    categoryId: ticket.categoryId,
    subcategory: ticket.subcategory,
    priority: ticket.priority,
    requiredSkills: [],
    number: issuesOf(db, ticket.id).length + 1,
    subject: ticket.requesterId,
  });
  db.issues.push(issue);
  return issue;
}
