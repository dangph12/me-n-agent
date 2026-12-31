import type { AgentBrain, IssueDraft } from "@/automation/brain";
import { ISSUE_KIND_LABELS } from "@/lib/automationRules";
import { normalizeText } from "@/lib/format";
import type { IssueKind } from "@/types/automation";

import { classify, extractData } from "../engine/analysis";
import { type IssuePlaybook, issuePlaybooks, VAGUE_TICKET_QUESTIONS } from "../fixtures/issueKinds";

type KnownKind = Exclude<IssueKind, "unknown">;

const CLAUSE_BREAK = /[,;\n]|\.(?=\s|$)| và | đồng thời | ngoài ra /i;
const HUMAN_REQUEST =
  /(gap|noi chuyen voi|goi) (truc tiep )?(nguoi|ky thuat vien|nhan vien)|can nguoi ho tro/;
const DATA_LABELS = { vin: "Số VIN gồm 17 ký tự", dealerCode: "Mã đại lý, ví dụ DL1001" };
const NO_KNOWLEDGE_PENALTY = 15;
const MAX_EXTRA_EVIDENCE = 5;
const UNKNOWN_CONFIDENCE = 35;

const entries = Object.entries(issuePlaybooks) as [KnownKind, IssuePlaybook][];

function kindsInClause(clause: string): KnownKind[] {
  const text = normalizeText(clause);
  const matches = entries.filter(([, playbook]) => playbook.pattern.test(text));
  const found = new Set<IssueKind>(matches.map(([kind]) => kind));
  return matches
    .filter(([, playbook]) => !playbook.yieldsTo?.some((kind) => found.has(kind)))
    .map(([kind]) => kind);
}

function decompose(text: string): IssueDraft[] {
  const drafts = new Map<IssueKind, IssueDraft>();
  for (const clause of text.split(CLAUSE_BREAK).map((part) => part.trim())) {
    for (const kind of kindsInClause(clause)) {
      if (drafts.has(kind)) continue;
      const playbook = issuePlaybooks[kind];
      drafts.set(kind, {
        kind,
        title: ISSUE_KIND_LABELS[kind],
        description: clause,
        categoryId: playbook.categoryId,
        subcategory: playbook.subcategory,
        priority: playbook.priority,
        requiredSkills: playbook.skills,
        dependsOnKinds: playbook.dependsOn ?? [],
      });
    }
  }
  return [...drafts.values()];
}

/** Rule-based stand-in for a language model: the same ticket always gives the same answer. */
export const mockBrain: AgentBrain = {
  classify,
  extract: extractData,
  decompose,
  diagnose: ({ kind, facts, hasKnowledge, extraEvidence }) => {
    if (kind === "unknown") {
      return {
        confidence: UNKNOWN_CONFIDENCE,
        summary: "Nội dung chưa nói rõ hệ thống và lỗi gặp phải nên chưa thể kết luận.",
        missingData: VAGUE_TICKET_QUESTIONS,
        action: null,
        resolution: "",
        nextAction: "Liên hệ người yêu cầu để làm rõ lỗi.",
      };
    }
    const playbook = issuePlaybooks[kind];
    const missing = (playbook.requiredData ?? []).filter((field) => !facts[field]);
    const penalty = hasKnowledge ? 0 : NO_KNOWLEDGE_PENALTY;
    return {
      confidence: Math.min(
        98,
        playbook.confidence - penalty + Math.min(MAX_EXTRA_EVIDENCE, extraEvidence),
      ),
      summary: playbook.diagnosis,
      missingData: missing.map((field) => DATA_LABELS[field]),
      action: playbook.action,
      resolution: playbook.resolution,
      nextAction: playbook.nextAction,
    };
  },
  wantsHuman: (text) => HUMAN_REQUEST.test(normalizeText(text)),
};
