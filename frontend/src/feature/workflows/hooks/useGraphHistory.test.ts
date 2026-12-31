import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";

import type { WorkflowGraph } from "@/types/workflow";

import { useGraphHistory } from "./useGraphHistory";

const graphNamed = (id: string): WorkflowGraph => ({
  nodes: [{ id, kind: "ticket_created", label: id, position: { x: 0, y: 0 }, config: {} }],
  edges: [],
});

it("counts a whole drag as one step and drops redo after a new change", () => {
  const { result } = renderHook(() => useGraphHistory(graphNamed("start")));
  const current = () => result.current.graph.nodes[0].id;

  act(() => result.current.mark());
  act(() => result.current.preview(graphNamed("halfway")));
  act(() => result.current.preview(graphNamed("dropped")));
  expect(current()).toBe("dropped");

  act(() => result.current.undo());
  expect(current()).toBe("start");
  expect(result.current.canUndo).toBe(false);

  act(() => result.current.redo());
  expect(current()).toBe("dropped");

  act(() => result.current.undo());
  act(() => result.current.commit(graphNamed("other")));
  expect(result.current.canRedo).toBe(false);
});
