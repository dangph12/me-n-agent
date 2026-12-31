import type { WorkflowGraph } from "@/types/workflow";

const LEVEL_HEIGHT = 96;
const LANE_WIDTH = 240;

/**
 * Places every node one level below its furthest predecessor and spreads nodes of a level sideways.
 * Cycles are cut by capping the level at the number of nodes.
 */
export function autoLayout(graph: WorkflowGraph): WorkflowGraph {
  const levels = new Map(graph.nodes.map((node) => [node.id, 0]));
  for (let pass = 0; pass < graph.nodes.length; pass += 1) {
    for (const { source, target } of graph.edges) {
      const next = Math.min((levels.get(source) ?? 0) + 1, graph.nodes.length);
      if (next > (levels.get(target) ?? 0)) levels.set(target, next);
    }
  }

  const sizes = new Map<number, number>();
  const lanes = new Map<string, number>();
  for (const { id } of graph.nodes) {
    const level = levels.get(id) ?? 0;
    const lane = sizes.get(level) ?? 0;
    lanes.set(id, lane);
    sizes.set(level, lane + 1);
  }

  return {
    ...graph,
    nodes: graph.nodes.map((node) => {
      const level = levels.get(node.id) ?? 0;
      const centre = ((sizes.get(level) ?? 1) - 1) / 2;
      return {
        ...node,
        position: {
          x: ((lanes.get(node.id) ?? 0) - centre) * LANE_WIDTH,
          y: level * LEVEL_HEIGHT,
        },
      };
    }),
  };
}
