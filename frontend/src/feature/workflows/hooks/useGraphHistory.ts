import { useReducer } from "react";

import type { WorkflowGraph } from "@/types/workflow";

const MAX_STEPS = 50;

interface HistoryState {
  past: WorkflowGraph[];
  present: WorkflowGraph;
  future: WorkflowGraph[];
}

type HistoryAction =
  | { type: "commit"; graph: WorkflowGraph }
  | { type: "preview"; graph: WorkflowGraph }
  | { type: "mark" }
  | { type: "undo" }
  | { type: "redo" };

function remember({ past, present }: HistoryState): WorkflowGraph[] {
  return [...past, present].slice(-MAX_STEPS);
}

export function historyReducer(state: HistoryState, action: HistoryAction): HistoryState {
  const { past, present, future } = state;
  switch (action.type) {
    case "commit":
      if (action.graph === present) return state;
      return { past: remember(state), present: action.graph, future: [] };
    case "preview":
      return { ...state, present: action.graph };
    case "mark":
      return { past: remember(state), present, future: [] };
    case "undo": {
      const previous = past.at(-1);
      if (!previous) return state;
      return { past: past.slice(0, -1), present: previous, future: [present, ...future] };
    }
    case "redo": {
      const [next, ...rest] = future;
      if (!next) return state;
      return { past: remember(state), present: next, future: rest };
    }
  }
}

/** Undo and redo for the graph being edited. */
export function useGraphHistory(initial: WorkflowGraph) {
  const [state, dispatch] = useReducer(historyReducer, {
    past: [],
    present: initial,
    future: [],
  });
  return {
    graph: state.present,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    commit: (graph: WorkflowGraph) => dispatch({ type: "commit", graph }),
    /** Changes the graph without a step of its own, for every frame of a drag. */
    preview: (graph: WorkflowGraph) => dispatch({ type: "preview", graph }),
    /** Remembers the current graph, called once when a drag starts. */
    mark: () => dispatch({ type: "mark" }),
    undo: () => dispatch({ type: "undo" }),
    redo: () => dispatch({ type: "redo" }),
  };
}

export type GraphHistory = ReturnType<typeof useGraphHistory>;
