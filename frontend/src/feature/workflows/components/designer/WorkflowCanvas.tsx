import "@xyflow/react/dist/base.css";
import { ActionIcon, Group } from "@mantine/core";
import { IconFocusCentered, IconMinus, IconPlus } from "@tabler/icons-react";
import {
  Background,
  type Edge,
  MarkerType,
  type NodeChange,
  Panel,
  ReactFlow,
  useReactFlow,
} from "@xyflow/react";

import { NODE_DEFINITIONS } from "@/lib/workflowRules";
import type { NodeKind, ValidationIssue, WorkflowGraph, WorkflowRun } from "@/types/workflow";

import type { GraphHistory } from "../../hooks/useGraphHistory";
import { canConnect, connect, removeParts, updateNode } from "../../utils/graphEdits";
import { FIT_OPTIONS, NODE_DRAG_TYPE, NODE_HEIGHT, NODE_WIDTH } from "./canvasSettings";
import { FlowNode, type FlowNodeType } from "./FlowNode";

import classes from "./Designer.module.css";

const NODE_TYPES = { step: FlowNode };

export type Selection = { type: "node" | "edge"; id: string } | null;

interface WorkflowCanvasProps {
  history: GraphHistory;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  issues: ValidationIssue[];
  /** Run whose progress is painted on the nodes. */
  run: WorkflowRun | undefined;
  onDropNode: (kind: NodeKind, position: { x: number; y: number }) => void;
}

function toFlowNodes(
  graph: WorkflowGraph,
  { selection, issues, run }: Pick<WorkflowCanvasProps, "selection" | "issues" | "run">,
): FlowNodeType[] {
  return graph.nodes.map(({ id, kind, label, position }) => ({
    id,
    type: "step",
    position,
    // Nodes have one fixed size, so React Flow can place edges without measuring them again.
    measured: { width: NODE_WIDTH, height: NODE_HEIGHT },
    selected: selection?.type === "node" && selection.id === id,
    ariaLabel: label,
    data: {
      kind,
      label,
      status: run?.nodes.find((item) => item.nodeId === id)?.status ?? null,
      hasIssue: issues.some((issue) => issue.nodeId === id),
    },
  }));
}

function toFlowEdges(graph: WorkflowGraph, selection: Selection): Edge[] {
  return graph.edges.map(({ id, source, target, sourceHandle }) => {
    const kind = graph.nodes.find((node) => node.id === source)?.kind;
    const branches = kind ? NODE_DEFINITIONS[kind].branches : undefined;
    return {
      id,
      source,
      target,
      sourceHandle,
      type: "smoothstep",
      label: branches?.find((branch) => branch.id === sourceHandle)?.label,
      selected: selection?.type === "edge" && selection.id === id,
      markerEnd: { type: MarkerType.ArrowClosed, color: "var(--muted-foreground)" },
    };
  });
}

function ZoomButtons() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  return (
    <Panel position="bottom-left">
      <Group gap={4}>
        <ActionIcon variant="default" aria-label="Phóng to" onClick={() => void zoomIn()}>
          <IconPlus size={16} />
        </ActionIcon>
        <ActionIcon variant="default" aria-label="Thu nhỏ" onClick={() => void zoomOut()}>
          <IconMinus size={16} />
        </ActionIcon>
        <ActionIcon
          variant="default"
          aria-label="Vừa khung nhìn"
          onClick={() => void fitView(FIT_OPTIONS)}
        >
          <IconFocusCentered size={16} />
        </ActionIcon>
      </Group>
    </Panel>
  );
}

export function WorkflowCanvas({
  history,
  selection,
  onSelect,
  issues,
  run,
  onDropNode,
}: WorkflowCanvasProps) {
  const { screenToFlowPosition } = useReactFlow();
  const { graph, commit, preview, mark } = history;

  const handleNodesChange = (changes: NodeChange<FlowNodeType>[]) => {
    let next = graph;
    for (const change of changes) {
      if (change.type !== "position" || !change.position) continue;
      next = updateNode(next, change.id, { position: change.position });
    }
    if (next !== graph) preview(next);
  };

  return (
    <div
      className={classes.canvas}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(NODE_DRAG_TYPE)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(event) => {
        const kind = event.dataTransfer.getData(NODE_DRAG_TYPE) as NodeKind | "";
        if (!kind) return;
        event.preventDefault();
        onDropNode(kind, screenToFlowPosition({ x: event.clientX, y: event.clientY }));
      }}
    >
      <ReactFlow
        nodes={toFlowNodes(graph, { selection, issues, run })}
        edges={toFlowEdges(graph, selection)}
        nodeTypes={NODE_TYPES}
        onNodesChange={handleNodesChange}
        onNodeDragStart={mark}
        onNodeClick={(_event, node) => onSelect({ type: "node", id: node.id })}
        onEdgeClick={(_event, edge) => onSelect({ type: "edge", id: edge.id })}
        onPaneClick={() => onSelect(null)}
        isValidConnection={({ source, target, sourceHandle }) =>
          canConnect(graph, { source, target, sourceHandle: sourceHandle ?? null })
        }
        onConnect={(link) => commit(connect(graph, link))}
        onDelete={({ nodes, edges }) => {
          onSelect(null);
          commit(
            removeParts(graph, {
              nodeIds: nodes.map((node) => node.id),
              edgeIds: edges.map((edge) => edge.id),
            }),
          );
        }}
        deleteKeyCode={["Delete", "Backspace"]}
        multiSelectionKeyCode={null}
        selectionKeyCode={null}
        fitView
        fitViewOptions={FIT_OPTIONS}
        minZoom={0.2}
        maxZoom={2}
      >
        <Background gap={20} color="var(--border)" />
        <ZoomButtons />
      </ReactFlow>
    </div>
  );
}
