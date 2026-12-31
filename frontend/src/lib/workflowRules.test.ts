import { describe, expect, it } from "vitest";

import type { NodeKind, WorkflowGraph } from "@/types/workflow";

import { defaultNodeConfig, validateWorkflow } from "./workflowRules";

/** One node per kind, linked in the given order. Ids are the position in the list. */
function chain(...kinds: NodeKind[]): WorkflowGraph {
  return {
    nodes: kinds.map((kind, index) => ({
      id: String(index),
      kind,
      label: kind,
      position: { x: 0, y: 0 },
      config: defaultNodeConfig(kind),
    })),
    edges: kinds.slice(1).map((_kind, index) => ({
      id: String(index),
      source: String(index),
      target: String(index + 1),
      sourceHandle: null,
    })),
  };
}

const flaggedNodes = (graph: WorkflowGraph) => validateWorkflow(graph).map(({ nodeId }) => nodeId);

describe("retry and loop nodes", () => {
  it("accepts one directly before a step that can run again", () => {
    expect(validateWorkflow(chain("manual", "retry", "create_task", "loop", "ocr"))).toEqual([]);
  });

  it("rejects one that leads nowhere, to an approval or to another repeating node", () => {
    expect(flaggedNodes(chain("manual", "retry"))).toEqual(["1"]);
    expect(flaggedNodes(chain("manual", "loop", "manager_approval"))).toEqual(["2"]);
    expect(flaggedNodes(chain("manual", "loop", "retry", "ocr"))).toEqual(["2"]);
  });

  it("rejects a step that both a retry and a loop node lead to", () => {
    const graph = chain("manual", "retry", "ocr", "loop");
    graph.edges[2] = { id: "a", source: "0", target: "3", sourceHandle: null };
    graph.edges.push({ id: "b", source: "3", target: "2", sourceHandle: null });
    expect(flaggedNodes(graph)).toEqual(["2"]);
  });
});
