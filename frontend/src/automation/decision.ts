import type { ExecutionMode } from "@/types/agent";
import type { EscalationReason, RiskLevel } from "@/types/automation";

export interface DecisionInput {
  confidence: number;
  /** At or above it the agent may act alone. */
  autoThreshold: number;
  /** Below it the agent stops. */
  reviewThreshold: number;
  executionMode: ExecutionMode;
  missingData: string[];
  hasAction: boolean;
  isActionPermitted: boolean;
  approvalRequired: boolean;
  risk: RiskLevel;
}

export type Decision =
  | { kind: "execute" }
  | { kind: "review" }
  | { kind: "approve" }
  | { kind: "ask" }
  | { kind: "escalate"; reason: EscalationReason };

export function requiresApproval({
  approvalRequired,
  risk,
  executionMode,
}: Pick<DecisionInput, "approvalRequired" | "risk" | "executionMode">): boolean {
  return approvalRequired || risk === "high" || executionMode === "human_in_the_loop";
}

/**
 * Hard rules on top of the agent's diagnosis. Confidence alone never allows an action: data,
 * permission, risk and policy are checked as well.
 */
export function decide(input: DecisionInput): Decision {
  if (input.missingData.length > 0) return { kind: "ask" };
  if (input.confidence < input.reviewThreshold) {
    return { kind: "escalate", reason: "low_confidence" };
  }
  if (!input.hasAction) return { kind: "escalate", reason: "needs_expert" };
  if (!input.isActionPermitted) return { kind: "escalate", reason: "not_permitted" };
  if (requiresApproval(input)) return { kind: "approve" };
  const canActAlone =
    input.confidence >= input.autoThreshold && input.executionMode === "autonomous";
  return { kind: canActAlone ? "execute" : "review" };
}
