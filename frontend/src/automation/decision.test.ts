import { describe, expect, it } from "vitest";

import { decide, type DecisionInput } from "./decision";

const diagnosis = (changes: Partial<DecisionInput> = {}): DecisionInput => ({
  confidence: 95,
  autoThreshold: 90,
  reviewThreshold: 70,
  executionMode: "autonomous",
  missingData: [],
  hasAction: true,
  isActionPermitted: true,
  approvalRequired: false,
  risk: "low",
  ...changes,
});

describe("decide", () => {
  it.each([
    [69, { kind: "escalate", reason: "low_confidence" }],
    [70, { kind: "review" }],
    [89, { kind: "review" }],
    [90, { kind: "execute" }],
  ])("at %i%% confidence answers %o", (confidence, expected) => {
    expect(decide(diagnosis({ confidence }))).toEqual(expected);
  });

  it("asks for missing data before looking at anything else", () => {
    const input = diagnosis({
      missingData: ["Số VIN"],
      confidence: 10,
      hasAction: false,
      isActionPermitted: false,
      risk: "high",
    });
    expect(decide(input)).toEqual({ kind: "ask" });
  });

  it("never lets full confidence stand in for permission", () => {
    const input = diagnosis({ confidence: 100, isActionPermitted: false });
    expect(decide(input)).toEqual({ kind: "escalate", reason: "not_permitted" });
  });

  it("does not ask for approval of an action the agent may not take", () => {
    const input = diagnosis({ isActionPermitted: false, approvalRequired: true, risk: "high" });
    expect(decide(input)).toEqual({ kind: "escalate", reason: "not_permitted" });
  });

  it.each<Partial<DecisionInput>>([
    { approvalRequired: true },
    { risk: "high" },
    { executionMode: "human_in_the_loop" },
  ])("waits for approval at full confidence when %o", (changes) => {
    expect(decide(diagnosis({ confidence: 100, ...changes }))).toEqual({ kind: "approve" });
  });

  it("hands over a problem no action can fix", () => {
    const input = diagnosis({ hasAction: false, isActionPermitted: false });
    expect(decide(input)).toEqual({ kind: "escalate", reason: "needs_expert" });
  });

  it("only proposes when the agent runs as a copilot", () => {
    const input = diagnosis({ confidence: 100, executionMode: "copilot" });
    expect(decide(input)).toEqual({ kind: "review" });
  });
});
