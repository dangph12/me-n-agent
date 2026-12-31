import { describe, expect, it } from "vitest";

import { validateWorkflow } from "@/lib/workflowRules";
import type { WorkflowGraph } from "@/types/workflow";

import { autoLayout } from "./autoLayout";
import { addNode, canConnect, connect, duplicateNode, removeParts } from "./graphEdits";

const START: WorkflowGraph = {
  nodes: [
    {
      id: "start",
      kind: "ticket_created",
      label: "Ticket mới",
      position: { x: 0, y: 0 },
      config: {},
    },
  ],
  edges: [],
};

function chainOfThree() {
  const first = addNode(START, "classification", { x: 0, y: 0 });
  const second = addNode(first.graph, "assign_ticket", { x: 0, y: 0 });
  const linked = connect(second.graph, { source: "start", target: first.id, sourceHandle: null });
  return {
    graph: connect(linked, { source: first.id, target: second.id, sourceHandle: null }),
    firstId: first.id,
    secondId: second.id,
  };
}

describe("workflow editing", () => {
  it("builds a valid workflow and lays it out from top to bottom", () => {
    const { graph, firstId, secondId } = chainOfThree();
    expect(validateWorkflow(graph)).toEqual([]);
    const levels = new Map(autoLayout(graph).nodes.map((node) => [node.id, node.position.y]));
    expect(levels.get("start")).toBeLessThan(levels.get(firstId) ?? 0);
    expect(levels.get(firstId)).toBeLessThan(levels.get(secondId) ?? 0);
  });

  it("refuses loops, repeated connections and connections into a trigger", () => {
    const { graph, firstId, secondId } = chainOfThree();
    expect(canConnect(graph, { source: secondId, target: firstId, sourceHandle: null })).toBe(
      false,
    );
    expect(canConnect(graph, { source: "start", target: firstId, sourceHandle: null })).toBe(false);
    expect(canConnect(graph, { source: secondId, target: "start", sourceHandle: null })).toBe(
      false,
    );
  });

  it("removes the connections of a deleted node and reports what is cut off", () => {
    const { graph, firstId, secondId } = chainOfThree();
    const cut = removeParts(graph, { nodeIds: [firstId] });
    expect(cut.edges).toEqual([]);
    expect(validateWorkflow(cut).map((issue) => issue.nodeId)).toEqual([secondId]);
  });

  it("duplicates a node without sharing its configuration", () => {
    const { graph, secondId } = chainOfThree();
    const copy = duplicateNode(graph, secondId);
    const [source, clone] = [secondId, copy.id].map((id) =>
      copy.graph.nodes.find((node) => node.id === id),
    );
    expect(copy.id).not.toBe(secondId);
    expect(clone?.config).toEqual(source?.config);
    expect(clone?.config).not.toBe(source?.config);
  });
});
