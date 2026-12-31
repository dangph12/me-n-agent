import { defaultNodeConfig, hasCycle, NODE_DEFINITIONS } from "@/lib/workflowRules";
import type { NodeKind, WorkflowEdgeData, WorkflowGraph, WorkflowNodeData } from "@/types/workflow";

const DUPLICATE_OFFSET = 40;

function createId(): string {
  return `node-${crypto.randomUUID().slice(0, 8)}`;
}

export function addNode(
  graph: WorkflowGraph,
  kind: NodeKind,
  position: WorkflowNodeData["position"],
): { graph: WorkflowGraph; id: string } {
  const id = createId();
  const { label } = NODE_DEFINITIONS[kind];
  const node = { id, kind, label, position, config: defaultNodeConfig(kind) };
  return { graph: { ...graph, nodes: [...graph.nodes, node] }, id };
}

export function updateNode(
  graph: WorkflowGraph,
  id: string,
  changes: Partial<Pick<WorkflowNodeData, "label" | "config" | "position">>,
): WorkflowGraph {
  return {
    ...graph,
    nodes: graph.nodes.map((node) => (node.id === id ? { ...node, ...changes } : node)),
  };
}

/** Removes nodes with every connection they had, and any connection named on its own. */
export function removeParts(
  graph: WorkflowGraph,
  { nodeIds = [], edgeIds = [] }: { nodeIds?: string[]; edgeIds?: string[] },
): WorkflowGraph {
  return {
    nodes: graph.nodes.filter((node) => !nodeIds.includes(node.id)),
    edges: graph.edges.filter(
      ({ id, source, target }) =>
        !edgeIds.includes(id) && !nodeIds.includes(source) && !nodeIds.includes(target),
    ),
  };
}

export function duplicateNode(
  graph: WorkflowGraph,
  id: string,
): { graph: WorkflowGraph; id: string } {
  const source = graph.nodes.find((node) => node.id === id);
  if (!source) return { graph, id };
  const copy: WorkflowNodeData = {
    ...source,
    id: createId(),
    label: `${source.label} (bản sao)`,
    position: {
      x: source.position.x + DUPLICATE_OFFSET,
      y: source.position.y + DUPLICATE_OFFSET,
    },
    config: { ...source.config },
  };
  return { graph: { ...graph, nodes: [...graph.nodes, copy] }, id: copy.id };
}

type Link = Pick<WorkflowEdgeData, "source" | "target" | "sourceHandle">;

function toEdge({ source, target, sourceHandle }: Link): WorkflowEdgeData {
  return { id: `${source}-${sourceHandle ?? "next"}-${target}`, source, target, sourceHandle };
}

/** Triggers start a workflow, so nothing leads into them, and a workflow never loops back. */
export function canConnect(graph: WorkflowGraph, link: Link): boolean {
  const target = graph.nodes.find((node) => node.id === link.target);
  if (!target || NODE_DEFINITIONS[target.kind].category === "trigger") return false;
  const edge = toEdge(link);
  if (graph.edges.some((item) => item.id === edge.id)) return false;
  return !hasCycle({ ...graph, edges: [...graph.edges, edge] });
}

export function connect(graph: WorkflowGraph, link: Link): WorkflowGraph {
  if (!canConnect(graph, link)) return graph;
  return { ...graph, edges: [...graph.edges, toEdge(link)] };
}
