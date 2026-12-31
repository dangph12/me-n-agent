import { describe, expect, it } from "vitest";

import { DEFAULT_AGENT_CONFIG } from "@/lib/agentCatalog";
import type { Agent, HumanFeedback } from "@/types/agent";

import { countByField, thresholdAdvice } from "./feedbackRules";

const agent = {
  executionMode: "autonomous",
  updatedAt: "2026-06-10T00:00:00.000Z",
  config: { ...DEFAULT_AGENT_CONFIG, confidenceThreshold: 75 },
} as Agent;

function corrections(field: string, count: number, createdAt = "2026-06-12T00:00:00.000Z") {
  return Array.from({ length: count }, () => ({ field, createdAt }) as HumanFeedback);
}

describe("countByField", () => {
  it("puts the most corrected field first", () => {
    const feedback = [...corrections("Danh mục", 1), ...corrections("Mức ưu tiên", 2)];
    expect(countByField(feedback)).toEqual([
      ["Mức ưu tiên", 2],
      ["Danh mục", 1],
    ]);
  });
});

describe("thresholdAdvice", () => {
  it("names the field once it was corrected three times", () => {
    expect(thresholdAdvice(agent, corrections("Danh mục", 2))).toBeNull();
    expect(thresholdAdvice(agent, corrections("Danh mục", 3))).toContain("3 lần trường Danh mục");
  });

  it("stays silent when a higher threshold would not help", () => {
    const old = corrections("Danh mục", 3, "2026-06-01T00:00:00.000Z");
    expect(thresholdAdvice(agent, old)).toBeNull();
    expect(thresholdAdvice(agent, corrections("Toàn bộ đề xuất", 5))).toBeNull();
    const copilot: Agent = { ...agent, executionMode: "copilot" };
    expect(thresholdAdvice(copilot, corrections("Danh mục", 3))).toBeNull();
  });
});
