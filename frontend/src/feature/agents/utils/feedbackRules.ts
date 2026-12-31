import type { Agent, HumanFeedback } from "@/types/agent";

const MIN_CORRECTIONS = 3;
/** Fields an agent writes by itself once it is confident, so the threshold decides about them. */
const SELF_WRITTEN_FIELDS = new Set(["Danh mục", "Mức ưu tiên", "Loại yêu cầu"]);

/** How often each field was corrected, the most corrected one first. */
export function countByField(feedback: HumanFeedback[]): [field: string, count: number][] {
  const counts = new Map<string, number>();
  for (const { field } of feedback) counts.set(field, (counts.get(field) ?? 0) + 1);
  return [...counts].toSorted((left, right) => right[1] - left[1]);
}

/**
 * Suggests a stricter threshold when people keep correcting one field. Only corrections made after
 * the agent was last changed count, so the advice goes away once somebody has acted on it.
 */
export function thresholdAdvice(agent: Agent, feedback: HumanFeedback[]): string | null {
  const { confidenceThreshold } = agent.config;
  if (agent.executionMode !== "autonomous" || confidenceThreshold >= 100) return null;
  const recent = feedback.filter(
    ({ field, createdAt }) => SELF_WRITTEN_FIELDS.has(field) && createdAt > agent.updatedAt,
  );
  const [top] = countByField(recent);
  if (!top || top[1] < MIN_CORRECTIONS) return null;
  return `Từ lần cập nhật Agent gần nhất, kỹ thuật viên sửa ${top[1]} lần trường ${top[0]}. Cân nhắc tăng ngưỡng tự thực hiện, hiện là ${confidenceThreshold}%.`;
}
