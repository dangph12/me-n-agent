import type { MatchWeights, TechnicianMatch } from "@/types/automation";
import type { TechnicianWithLoad } from "@/types/common";
import type { TicketPriority } from "@/types/ticket";

export interface MatchRequest {
  requiredSkills: string[];
  categoryId: string;
  priority: TicketPriority;
  weights: MatchWeights;
  /** Kept when eligible, so one person does not lose a ticket they already know. */
  preferredId?: string | null;
}

const EXPERIENCE = { L1: 0.4, L2: 0.7, L3: 1 };
const URGENT_FIT = { L1: 0.3, L2: 0.8, L3: 1 };
/** Routine work goes to junior levels first, so seniors stay free for urgent tickets. */
const ROUTINE_FIT = { L1: 1, L2: 0.8, L3: 0.5 };
const MAX_SKILL = 5;
const MAX_OTHERS = 3;

function hasSkills(person: TechnicianWithLoad, skills: string[]): boolean {
  return skills.every((skill) => person.skills[skill]);
}

/** First hard rule the person breaks, or null when they may take the work. */
export function exclusionReason(person: TechnicianWithLoad, request: MatchRequest): string | null {
  if (!person.permissionScope.includes(request.categoryId)) return "Ngoài phạm vi quyền";
  if (!hasSkills(person, request.requiredSkills)) return "Thiếu kỹ năng bắt buộc";
  if (person.availability === "on_leave") return "Đang nghỉ phép";
  if (person.availability === "offline") return "Đang ngoại tuyến";
  if (!person.onShift) return "Ngoài ca làm việc";
  if (person.openTickets >= person.maxOpenTickets) return "Đã đủ tải công việc";
  return null;
}

export function scoreTechnician(person: TechnicianWithLoad, request: MatchRequest): number {
  const { weights, priority, requiredSkills } = request;
  const levels = requiredSkills.map((skill) => person.skills[skill] ?? 0);
  const skill = levels.length
    ? levels.reduce((total, level) => total + level, 0) / levels.length / MAX_SKILL
    : 1;
  const isUrgent = priority === "P1" || priority === "P2";
  const parts = [
    [weights.skill, skill],
    [weights.workload, 1 - person.openTickets / person.maxOpenTickets],
    [weights.availability, person.availability === "available" ? 1 : 0.4],
    [weights.experience, EXPERIENCE[person.level]],
    [weights.sla, (isUrgent ? URGENT_FIT : ROUTINE_FIT)[person.level]],
  ];
  const total = parts.reduce((sum, [weight]) => sum + weight, 0);
  if (total === 0) return 0;
  return Math.round(
    (parts.reduce((sum, [weight, share]) => sum + weight * share, 0) / total) * 100,
  );
}

/** People from other fields say nothing about the choice, so they are left out of the explanation. */
function isWorthListing(person: TechnicianWithLoad, request: MatchRequest): boolean {
  return request.requiredSkills.length > 0
    ? hasSkills(person, request.requiredSkills)
    : person.permissionScope.includes(request.categoryId);
}

/** Drops everyone who breaks a hard rule, then ranks the rest by weighted score. */
export function matchTechnician(
  people: TechnicianWithLoad[],
  request: MatchRequest,
): TechnicianMatch {
  const excluded: TechnicianMatch["excluded"] = [];
  const eligible: (TechnicianWithLoad & { score: number })[] = [];
  for (const person of people) {
    const reason = exclusionReason(person, request);
    if (!reason) eligible.push({ ...person, score: scoreTechnician(person, request) });
    else if (isWorthListing(person, request)) excluded.push({ name: person.name, reason });
  }
  const ranked = eligible.toSorted(
    (left, right) =>
      Number(right.id === request.preferredId) - Number(left.id === request.preferredId) ||
      right.score - left.score ||
      left.openTickets - right.openTickets ||
      left.id.localeCompare(right.id),
  );
  const [best, ...others] = ranked;
  const skills = request.requiredSkills.join(", ");
  const skillNote = skills ? `có kỹ năng ${skills}` : "đúng phạm vi phụ trách";
  return {
    best: best ? { id: best.id, name: best.name, score: best.score } : null,
    explanation: best
      ? [
          `${best.score}/100 điểm`,
          best.id === request.preferredId ? "đang phụ trách ticket này" : "",
          skillNote,
          `đang giữ ${best.openTickets}/${best.maxOpenTickets} ticket`,
          `bậc ${best.level}, trong ca`,
        ]
          .filter(Boolean)
          .join("; ")
      : `Không có người nào ${skillNote}, đang trong ca và còn nhận thêm được ticket.`,
    others: others.slice(0, MAX_OTHERS).map(({ id, name, score }) => ({ id, name, score })),
    excluded,
  };
}
