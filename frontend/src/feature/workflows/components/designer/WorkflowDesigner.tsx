import { Drawer } from "@mantine/core";
import { useDisclosure, useHotkeys, useMediaQuery } from "@mantine/hooks";
import { useBlocker } from "@tanstack/react-router";
import { ReactFlowProvider, useReactFlow } from "@xyflow/react";
import { useEffect, useState } from "react";

import type { Workflow } from "@/types/workflow";

import { useDesigner } from "../../hooks/useDesigner";
import { autoLayout } from "../../utils/autoLayout";
import { FIT_OPTIONS } from "./canvasSettings";
import { EdgeConfig, NodeConfig, WorkflowInfoForm } from "./ConfigPanel";
import { LeaveDialog, VersionsDrawer } from "./DesignerDialogs";
import { DesignerLog } from "./DesignerLog";
import { DesignerToolbar } from "./DesignerToolbar";
import { NodeLibrary } from "./NodeLibrary";
import { WorkflowCanvas } from "./WorkflowCanvas";

import classes from "./Designer.module.css";

function Designer({ workflow }: { workflow: Workflow }) {
  const designer = useDesigner(workflow);
  const { history, selection, selectedNode, setSelection } = designer;
  const { fitView } = useReactFlow();
  const isCompact = useMediaQuery("(max-width: 75em)", false, { getInitialValueInEffect: false });
  const [isLibraryOpen, library] = useDisclosure(false);
  const [isConfigOpen, config] = useDisclosure(false);
  const [areVersionsOpen, versions] = useDisclosure(false);

  useHotkeys([
    ["mod+Z", history.undo],
    ["mod+shift+Z", history.redo],
    ["mod+Y", history.redo],
  ]);
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => designer.isDirty && current.pathname !== next.pathname,
    enableBeforeUnload: () => designer.isDirty,
    withResolver: true,
  });
  const [fitRequests, setFitRequests] = useState(0);
  const fitSoon = () => setFitRequests((count) => count + 1);
  // Runs after the canvas has received the changed nodes, so the new ones are part of the fit.
  useEffect(() => {
    if (fitRequests > 0) void fitView(FIT_OPTIONS);
  }, [fitRequests, fitView]);

  const nodeLibrary = (
    <NodeLibrary
      onAdd={(kind) => {
        designer.appendNode(kind);
        fitSoon();
      }}
    />
  );
  const configPanel = (
    <>
      {selectedNode && (
        <NodeConfig
          node={selectedNode}
          issues={designer.issues}
          onChange={(changes) => designer.changeNode(selectedNode.id, changes)}
          onDuplicate={() => designer.duplicate(selectedNode.id)}
          onDelete={designer.removeSelection}
        />
      )}
      {selection?.type === "edge" && <EdgeConfig onDelete={designer.removeSelection} />}
      {!selection && <WorkflowInfoForm info={designer.info} onChange={designer.setInfo} />}
    </>
  );

  return (
    <div className={classes.designer}>
      <DesignerToolbar
        workflow={workflow}
        name={designer.info.name}
        history={history}
        isDirty={designer.isDirty}
        isBusy={designer.isBusy}
        isCompact={isCompact}
        onOpenLibrary={library.open}
        onOpenConfig={config.open}
        onAutoLayout={() => {
          history.commit(autoLayout(history.graph));
          fitSoon();
        }}
        onOpenVersions={versions.open}
        onSave={designer.save}
        onTest={() => void designer.test()}
        onPublish={designer.publish}
      />
      <div className={classes.workspace}>
        {!isCompact && <aside className={classes.side}>{nodeLibrary}</aside>}
        <div className={classes.centre}>
          <WorkflowCanvas
            history={history}
            selection={selection}
            onSelect={setSelection}
            issues={designer.issues}
            run={designer.testRun}
            onDropNode={designer.placeNode}
          />
          <DesignerLog
            workflowId={workflow.id}
            tab={designer.logTab}
            onTabChange={designer.setLogTab}
            testRun={designer.testRun}
            issues={designer.issues}
            onPickNode={(id) => setSelection({ type: "node", id })}
          />
        </div>
        {!isCompact && (
          <aside className={classes.side} aria-label="Cấu hình">
            {configPanel}
          </aside>
        )}
      </div>

      {isCompact && (
        <>
          <Drawer opened={isLibraryOpen} onClose={library.close} title="Thêm node" size={300}>
            {nodeLibrary}
          </Drawer>
          <Drawer
            opened={isConfigOpen}
            onClose={config.close}
            title="Cấu hình"
            position="right"
            size={320}
          >
            {configPanel}
          </Drawer>
        </>
      )}
      <VersionsDrawer
        isOpen={areVersionsOpen}
        onClose={versions.close}
        versions={workflow.versions}
        onRestore={(graph) => {
          history.commit(structuredClone(graph));
          setSelection(null);
          versions.close();
          fitSoon();
        }}
      />
      <LeaveDialog
        isOpen={blocker.status === "blocked"}
        onStay={() => blocker.reset?.()}
        onLeave={() => blocker.proceed?.()}
      />
    </div>
  );
}

export default function WorkflowDesigner({ workflow }: { workflow: Workflow }) {
  return (
    <ReactFlowProvider>
      <Designer workflow={workflow} />
    </ReactFlowProvider>
  );
}
