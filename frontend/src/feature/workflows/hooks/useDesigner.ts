import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useApiMutation } from "@/hooks/useApiMutation";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { validateWorkflow } from "@/lib/workflowRules";
import type { NodeKind, Workflow, WorkflowNodeData } from "@/types/workflow";

import { workflowApi } from "../api/workflowApi";
import type { LogTab } from "../components/designer/DesignerLog";
import { openTestDialog } from "../components/designer/openTestDialog";
import type { Selection } from "../components/designer/WorkflowCanvas";
import { workflowQueries } from "../queries/workflowQueries";
import { addNode, duplicateNode, removeParts, updateNode } from "../utils/graphEdits";
import { useGraphHistory } from "./useGraphHistory";

const NEW_NODE_GAP = 96;

/** State and actions of one open workflow. The server copy only changes on save and publish. */
export function useDesigner(workflow: Workflow) {
  const history = useGraphHistory(workflow.draft);
  const [info, setInfo] = useState({ name: workflow.name, description: workflow.description });
  const [selection, setSelection] = useState<Selection>(null);
  const [logTab, setLogTab] = useState<LogTab>("test");
  const [testRunId, setTestRunId] = useState<string | null>(null);

  const testRun = useQuery({
    ...workflowQueries.run(testRunId ?? ""),
    enabled: testRunId !== null,
  });
  useLiveRefresh(testRun.data?.status === "running");

  const { graph, commit } = history;
  const issues = validateWorkflow(graph);
  const isDirty =
    JSON.stringify([graph, info.name, info.description]) !==
    JSON.stringify([workflow.draft, workflow.name, workflow.description]);

  const save = useApiMutation({
    mutationFn: () => workflowApi.update(workflow.id, { ...info, draft: graph }),
  });
  const publish = useApiMutation({
    mutationFn: async () => {
      await workflowApi.update(workflow.id, { ...info, draft: graph });
      return workflowApi.publish(workflow.id);
    },
    successMessage: ({ versions }) => `Đã xuất bản phiên bản ${versions.at(-1)?.version}`,
  });

  const isReady = () => {
    if (issues.length === 0) return true;
    setLogTab("issues");
    notifications.show({
      color: "red",
      title: "Sơ đồ chưa hợp lệ",
      message: issues[0].message,
    });
    return false;
  };

  const selectedNode =
    selection?.type === "node" ? graph.nodes.find((node) => node.id === selection.id) : undefined;

  const placeNode = (kind: NodeKind, position: WorkflowNodeData["position"]) => {
    const added = addNode(graph, kind, position);
    commit(added.graph);
    setSelection({ type: "node", id: added.id });
  };

  return {
    history,
    info,
    setInfo,
    selection,
    setSelection,
    selectedNode,
    issues,
    isDirty,
    isBusy: save.isPending || publish.isPending,
    logTab,
    setLogTab,
    testRun: testRunId ? testRun.data : undefined,
    placeNode,
    /** Adds without a drop position: below the selected node, or below the last one. */
    appendNode: (kind: NodeKind) => {
      const anchor = selectedNode ?? graph.nodes.at(-1);
      placeNode(kind, {
        x: anchor?.position.x ?? 0,
        y: (anchor?.position.y ?? -NEW_NODE_GAP) + NEW_NODE_GAP,
      });
    },
    changeNode: (id: string, changes: Partial<Pick<WorkflowNodeData, "label" | "config">>) =>
      commit(updateNode(graph, id, changes)),
    duplicate: (id: string) => {
      const copy = duplicateNode(graph, id);
      commit(copy.graph);
      setSelection({ type: "node", id: copy.id });
    },
    removeSelection: () => {
      if (!selection) return;
      const { type, id } = selection;
      commit(removeParts(graph, type === "node" ? { nodeIds: [id] } : { edgeIds: [id] }));
      setSelection(null);
    },
    save: () =>
      save.mutate(undefined, {
        onSuccess: () => notifications.show({ color: "green", message: "Đã lưu bản nháp" }),
      }),
    test: async () => {
      if (!isReady()) return;
      if (isDirty && !(await save.mutateAsync().catch(() => null))) return;
      openTestDialog({
        workflowId: workflow.id,
        onStarted: (run) => {
          setTestRunId(run.id);
          setLogTab("test");
        },
      });
    },
    publish: () => {
      if (!isReady()) return;
      modals.openConfirmModal({
        title: "Xuất bản workflow?",
        children:
          "Phiên bản mới áp dụng cho các lượt chạy sau. Lượt đang chạy vẫn theo phiên bản cũ.",
        labels: { confirm: "Xuất bản", cancel: "Hủy" },
        onConfirm: () => publish.mutate(),
      });
    },
  };
}
