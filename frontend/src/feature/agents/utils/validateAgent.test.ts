import { describe, expect, it } from "vitest";

import { DEFAULT_AGENT_CONFIG } from "@/lib/agentCatalog";
import type { AgentConfig } from "@/types/agent";

import { validateAgentDefinition } from "./validateAgent";

const check = (changes: Partial<AgentConfig>) =>
  validateAgentDefinition({
    name: "Agent",
    description: "Mô tả",
    config: { ...DEFAULT_AGENT_CONFIG, ...changes },
  });

describe("validateAgentDefinition", () => {
  it("accepts the defaults and equal thresholds", () => {
    expect(check({})).toEqual({});
    expect(check({ confidenceThreshold: 80, reviewThreshold: 80 })).toEqual({});
  });

  it("keeps the review threshold at or below the automatic one", () => {
    expect(check({ confidenceThreshold: 60, reviewThreshold: 70 })).toEqual({
      "config.reviewThreshold": "Không được cao hơn ngưỡng tự thực hiện.",
    });
  });

  it("rejects numbers that are cleared or out of range", () => {
    const cleared = "" as unknown as number;
    expect(Object.keys(check({ retryCount: cleared, maxConcurrentRuns: 0 }))).toEqual([
      "config.maxConcurrentRuns",
      "config.retryCount",
    ]);
  });
});
