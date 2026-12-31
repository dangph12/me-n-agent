import type { Classification, TicketText } from "@/automation/brain";
import { inspectInput } from "@/automation/inputGuard";
import { isIssueDone } from "@/automation/states";
import { matchTechnician } from "@/automation/technicianMatcher";
import { normalizeText } from "@/lib/format";
import { isFinished, TICKET_PRIORITY_LABELS, TICKET_TYPE_LABELS } from "@/lib/ticketRules";
import type { KnowledgeArticle, TechnicianWithLoad } from "@/types/common";
import type {
  TicketAnalysis,
  TicketPriority,
  TicketProposal,
  TicketRecord,
  TicketType,
} from "@/types/ticket";

import type { Database } from "../database";
import { categoryKnowledge, type CategoryKnowledge } from "../fixtures/catalog";
import { businessUnits, groups, requesters } from "../fixtures/people";
import { hashText } from "../random";

const VIN_PATTERN = /\b[A-HJ-NPR-Z0-9]{17}\b/;
const DEALER_PATTERN = /\bDL\d{4}\b/;
const ERROR_CODE_PATTERN = /\b(?!DL)[A-Z]{2,5}-[A-Z]?\d{3,8}\b/;

const REQUEST_WORDS = [
  "yeu cau",
  "cap quyen",
  "cap license",
  "nho cap",
  "tang dung luong",
  "reset",
];
const FAILURE_WORDS = ["loi", "khong dang nhap", "khong nhan", "khong ket noi", "mat ket noi"];
const URGENT_WORDS = ["khach hang", "khach dang cho", "chieu nay", "toan bo", "ngung", "khan"];
const HIGH_WORDS = ["khong dang nhap", "khong vao duoc", "dong bo", "khong tra cuu", "cong tac"];

const MAX_SUGGESTIONS = 4;

function countMatches(text: string, words: string[]): number {
  return words.filter((word) => text.includes(word)).length;
}

function rankCategories(text: string): { category: CategoryKnowledge; score: number }[] {
  return categoryKnowledge
    .map((category) => {
      const subcategoryHits = countMatches(text, category.subcategories.map(normalizeText));
      return { category, score: countMatches(text, category.keywords) + subcategoryHits * 2 };
    })
    .toSorted((left, right) => right.score - left.score);
}

function pickSubcategory(category: CategoryKnowledge, text: string): string {
  const exact = category.subcategories.find((name) => text.includes(normalizeText(name)));
  if (exact) return exact;
  const byWord = category.subcategories
    .map((name) => ({ name, hits: countMatches(text, normalizeText(name).split(" ")) }))
    .toSorted((left, right) => right.hits - left.hits);
  return byWord[0].name;
}

function detectType(text: string): TicketType {
  const requestHits = countMatches(text, REQUEST_WORDS);
  return requestHits > countMatches(text, FAILURE_WORDS) ? "service_request" : "incident";
}

function detectPriority(text: string, type: TicketType): TicketPriority {
  if (type === "service_request") return countMatches(text, URGENT_WORDS) > 0 ? "P3" : "P4";
  if (countMatches(text, URGENT_WORDS) > 0) return "P1";
  return countMatches(text, HIGH_WORDS) > 0 ? "P2" : "P3";
}

export function extractData(ticket: TicketText) {
  const text = `${ticket.title} ${ticket.description}`;
  return {
    vin: text.match(VIN_PATTERN)?.[0] ?? "",
    dealerCode: text.match(DEALER_PATTERN)?.[0] ?? "",
    errorCode: text.match(ERROR_CODE_PATTERN)?.[0] ?? "",
  };
}

export function classify(ticket: TicketText): Classification {
  const text = normalizeText(`${ticket.title} ${ticket.description}`);
  const [best, second] = rankCategories(text);
  const type = detectType(text);
  const mentionedUnit = businessUnits.find((unit) => text.includes(normalizeText(unit.name)));
  const requester = requesters.find((person) => person.id === ticket.requesterId);

  const evidence = Math.min(best.score, 4) * 9;
  const ambiguity = best.score > 0 && best.score === second.score ? 15 : 0;
  const variation = hashText(ticket.title) % 7;
  const confidence = Math.max(35, Math.min(98, 56 + evidence - ambiguity + variation));

  return {
    category: best.category,
    confidence: best.score === 0 ? 38 + variation : confidence,
    proposal: {
      type,
      categoryId: best.category.id,
      subcategory: pickSubcategory(best.category, text),
      priority: detectPriority(text, type),
      businessUnitId: mentionedUnit?.id ?? requester?.businessUnitId ?? businessUnits[0].id,
    },
  };
}

export function technicianLoads(db: Database): TechnicianWithLoad[] {
  const owners = new Map(
    db.tickets
      .filter((ticket) => !isFinished(ticket.status))
      .map((ticket) => [ticket.id, ticket.technicianId]),
  );
  // An issue on somebody else's ticket is work too; one on their own ticket is already counted.
  const extra = db.issues.filter(
    (issue) =>
      !isIssueDone(issue.status) &&
      owners.has(issue.ticketId) &&
      owners.get(issue.ticketId) !== issue.technicianId,
  );
  return db.technicians.map((technician) => ({
    ...technician,
    openTickets:
      [...owners.values()].filter((id) => id === technician.id).length +
      extra.filter((issue) => issue.technicianId === technician.id).length,
  }));
}

/** Best person in the group for new work, or null when nobody may take it. */
export function findTechnician(
  db: Database,
  groupId: string,
  priority: TicketPriority,
  excludedId?: string | null,
): TechnicianWithLoad | null {
  const team = technicianLoads(db).filter(
    (person) => person.groupId === groupId && person.id !== excludedId,
  );
  const { best } = matchTechnician(team, {
    requiredSkills: [],
    // Colleagues share the scope of their group, so any category the group owns checks it.
    categoryId: categoryKnowledge.find((item) => item.defaultGroupId === groupId)?.id ?? "",
    priority,
    weights: db.automation.weights,
  });
  return team.find((person) => person.id === best?.id) ?? null;
}

/** The copy agents work on: what people typed, without passwords, codes and personal numbers. */
export function withoutSecrets(ticket: TicketRecord): TicketRecord {
  return {
    ...ticket,
    title: inspectInput(ticket.title).text,
    description: inspectInput(ticket.description).text,
    resolution: inspectInput(ticket.resolution).text,
  };
}

export function findSimilarTickets(
  db: Database,
  ticket: TicketText,
  categoryId: string,
): TicketRecord[] {
  const words = new Set(
    normalizeText(ticket.title)
      .split(/\s+/)
      .filter((word) => word.length > 2),
  );
  return db.tickets
    .filter((other) => other.id !== ticket.id && other.categoryId === categoryId)
    .map((other) => ({ other, hits: countMatches(normalizeText(other.title), [...words]) }))
    .filter(({ hits }) => hits >= Math.min(3, words.size))
    .toSorted((left, right) => right.hits - left.hits)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ other }) => withoutSecrets(other));
}

export function findArticles(db: Database, categoryId: string, text: string): KnowledgeArticle[] {
  const words = normalizeText(text)
    .split(/\s+/)
    .filter((word) => word.length > 2);
  return db.articles
    .filter((article) => article.status === "published" && article.categoryId === categoryId)
    .map((article) => ({ article, hits: countMatches(normalizeText(article.title), words) }))
    .toSorted((left, right) => right.hits - left.hits)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ article }) => article);
}

/** Keeps only the proposed values that would actually change the ticket. */
export function onlyChanges(ticket: TicketRecord, proposal: TicketProposal): TicketProposal {
  const changes = Object.entries(proposal).filter(
    ([field, value]) => value && ticket[field as keyof TicketProposal] !== value,
  );
  return Object.fromEntries(changes) as TicketProposal;
}

export function routeTicket(db: Database, ticket: TicketRecord) {
  const category = categoryKnowledge.find((item) => item.id === ticket.categoryId);
  const groupId = category?.defaultGroupId ?? groups[0].id;
  const technician = findTechnician(db, groupId, ticket.priority);
  return { groupId, technician };
}

function buildReply(requesterName: string, solution: string[], isIncident: boolean): string {
  const opening = isIncident
    ? "Đội IT đã nhận được thông tin sự cố và đang kiểm tra."
    : "Đội IT đã nhận được yêu cầu của anh/chị.";
  return [
    `Chào ${requesterName},`,
    "",
    opening,
    `Bước tiếp theo: ${solution[0].charAt(0).toLowerCase()}${solution[0].slice(1)}`,
    "Nếu có thêm ảnh chụp màn hình hoặc mã lỗi, anh/chị gửi bổ sung vào ticket này giúp đội.",
    "",
    "Trân trọng,",
    "Đội IT Helpdesk",
  ].join("\n");
}

export function buildAnalysis(
  db: Database,
  source: TicketRecord,
): Omit<TicketAnalysis, "runId" | "analyzedAt"> {
  const ticket = withoutSecrets(source);
  const { category, confidence, proposal } = classify(ticket);
  const extracted = extractData(ticket);
  const requester = requesters.find((person) => person.id === ticket.requesterId);
  const routed = routeTicket(db, { ...ticket, ...proposal });
  const similar = findSimilarTickets(db, ticket, category.id);
  const isIncident = proposal.type === "incident";
  const reference = [extracted.errorCode, extracted.vin, extracted.dealerCode].filter(Boolean);

  return {
    confidence,
    summary: [
      `${requester?.name ?? "Người yêu cầu"} (${requester?.department ?? "chưa rõ phòng ban"}) gửi ${TICKET_TYPE_LABELS[proposal.type].toLowerCase()} về ${category.name}, mục ${proposal.subcategory}.`,
      `Mức ưu tiên phù hợp là ${TICKET_PRIORITY_LABELS[proposal.priority].toLowerCase()}.`,
      reference.length > 0 ? `Dữ liệu nhận diện được: ${reference.join(", ")}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    proposal: onlyChanges(ticket, {
      ...proposal,
      ...extracted,
      groupId: routed.groupId,
      technicianId: ticket.technicianId ?? routed.technician?.id,
    }),
    similarTickets: similar.map(({ id, title, status }) => ({ id, title, status })),
    articles: findArticles(db, category.id, ticket.title).map(({ id, title }) => ({ id, title })),
    causes: category.causes,
    solution: category.solution,
    replyDraft: buildReply(requester?.name ?? "anh/chị", category.solution, isIncident),
    jira:
      isIncident && extracted.errorCode && ["CAT-DMS", "CAT-WEB"].includes(category.id)
        ? {
            title: `[${category.name}] ${ticket.title}`,
            reason: `Có mã lỗi ${extracted.errorCode}, nhiều khả năng cần đội phát triển kiểm tra mã nguồn.`,
          }
        : null,
  };
}
