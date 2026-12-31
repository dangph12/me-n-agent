import { describe, expect, it } from "vitest";

import type { AiStatus, IssueStatus } from "@/types/automation";

import { canMoveAi, canMoveIssue, settledStatus } from "./states";

describe("canMoveAi", () => {
  it("allows the path of a ticket that agents solve alone", () => {
    const path: AiStatus[] = [
      "not_started",
      "queued",
      "analyzing",
      "decomposing",
      "executing",
      "verifying",
      "completed",
    ];
    for (const [index, status] of path.slice(1).entries()) {
      expect(canMoveAi(path[index], status), `${path[index]} to ${status}`).toBe(true);
    }
  });

  it.each<[AiStatus, AiStatus]>([
    ["not_started", "executing"],
    ["queued", "completed"],
    ["analyzing", "completed"],
    ["decomposing", "verifying"],
    ["completed", "queued"],
    ["cancelled", "executing"],
  ])("blocks %s to %s", (from, to) => {
    expect(canMoveAi(from, to)).toBe(false);
  });
});

describe("canMoveIssue", () => {
  it.each<[IssueStatus, IssueStatus]>([
    ["pending", "resolved"],
    ["pending", "processing"],
    ["analyzing", "resolved"],
    ["blocked", "processing"],
    ["waiting_approval", "resolved"],
    ["waiting_input", "processing"],
    ["verification_failed", "resolved"],
    ["escalated", "resolved"],
    ["human_in_progress", "resolved"],
    ["resolved", "processing"],
    ["completed", "analyzing"],
  ])("blocks %s to %s", (from, to) => {
    expect(canMoveIssue(from, to)).toBe(false);
  });

  it("sends a finished issue back to a person, not to the agents", () => {
    expect(canMoveIssue("resolved", "escalated")).toBe(true);
    expect(canMoveIssue("completed", "escalated")).toBe(true);
  });
});

describe("settledStatus", () => {
  it("is completed only when every issue is done, by agents or by people", () => {
    expect(settledStatus(["resolved", "completed"], false)).toBe("completed");
    expect(settledStatus(["resolved", "waiting_input"], false)).toBe("waiting_input");
    expect(settledStatus([], false)).toBe("human_required");
  });

  it("reports a partial result when people hold the rest", () => {
    expect(settledStatus(["resolved", "human_in_progress"], false)).toBe("partially_resolved");
    expect(settledStatus(["escalated"], false)).toBe("human_required");
  });

  it("puts a pending approval before a pending question", () => {
    const statuses: IssueStatus[] = ["waiting_input", "waiting_approval"];
    expect(settledStatus(statuses, false)).toBe("waiting_approval");
  });

  it("is failed only while nothing is done", () => {
    expect(settledStatus(["escalated"], true)).toBe("failed");
    expect(settledStatus(["resolved", "escalated"], true)).toBe("partially_resolved");
  });
});
