import { ActionIcon, Button, Group, Text, Tooltip } from "@mantine/core";
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconDeviceFloppy,
  IconFlask,
  IconHistory,
  IconLayoutDistributeVertical,
  IconPlus,
  IconSettings,
  IconUpload,
} from "@tabler/icons-react";

import type { Workflow } from "@/types/workflow";

import type { GraphHistory } from "../../hooks/useGraphHistory";
import { WorkflowStatusBadge } from "../WorkflowStatusBadge";

import classes from "./Designer.module.css";

const ICON_SIZE = 16;

interface DesignerToolbarProps {
  workflow: Workflow;
  name: string;
  history: GraphHistory;
  isDirty: boolean;
  isBusy: boolean;
  isCompact: boolean;
  onOpenLibrary: () => void;
  onOpenConfig: () => void;
  onAutoLayout: () => void;
  onOpenVersions: () => void;
  onSave: () => void;
  onTest: () => void;
  onPublish: () => void;
}

export function DesignerToolbar({
  workflow,
  name,
  history,
  isDirty,
  isBusy,
  isCompact,
  ...actions
}: DesignerToolbarProps) {
  const version = workflow.versions.at(-1)?.version;
  const iconButtons = [
    {
      label: "Hoàn tác (Ctrl+Z)",
      icon: IconArrowBackUp,
      isDisabled: !history.canUndo,
      onClick: history.undo,
    },
    {
      label: "Làm lại (Ctrl+Shift+Z)",
      icon: IconArrowForwardUp,
      isDisabled: !history.canRedo,
      onClick: history.redo,
    },
    {
      label: "Tự sắp xếp",
      icon: IconLayoutDistributeVertical,
      isDisabled: false,
      onClick: actions.onAutoLayout,
    },
    {
      label: "Lịch sử phiên bản",
      icon: IconHistory,
      isDisabled: false,
      onClick: actions.onOpenVersions,
    },
  ];
  return (
    <div className={classes.toolbar}>
      <div className={classes.toolbarTitle}>
        <h1 className={classes.title}>{name}</h1>
        <Group gap={8}>
          <WorkflowStatusBadge status={workflow.status} />
          <Text size="xs" c="dimmed">
            {version ? `Phiên bản ${version}` : "Chưa xuất bản"}
            {isDirty ? ", có thay đổi chưa lưu" : ", đã lưu"}
          </Text>
        </Group>
      </div>
      <Group gap={6}>
        {isCompact && (
          <>
            <Button
              size="xs"
              variant="default"
              leftSection={<IconPlus size={14} />}
              onClick={actions.onOpenLibrary}
            >
              Thêm node
            </Button>
            <Button
              size="xs"
              variant="default"
              leftSection={<IconSettings size={14} />}
              onClick={actions.onOpenConfig}
            >
              Cấu hình
            </Button>
          </>
        )}
        {iconButtons.map(({ label, icon: ButtonIcon, isDisabled, onClick }) => (
          <Tooltip key={label} label={label}>
            <ActionIcon
              variant="default"
              size={30}
              aria-label={label}
              disabled={isDisabled}
              onClick={onClick}
            >
              <ButtonIcon size={ICON_SIZE} />
            </ActionIcon>
          </Tooltip>
        ))}
        <Button
          size="xs"
          variant="default"
          leftSection={<IconDeviceFloppy size={ICON_SIZE} />}
          disabled={!isDirty || isBusy || !name.trim()}
          onClick={actions.onSave}
        >
          Lưu nháp
        </Button>
        <Button
          size="xs"
          variant="default"
          leftSection={<IconFlask size={ICON_SIZE} />}
          disabled={isBusy}
          onClick={actions.onTest}
        >
          Chạy thử
        </Button>
        <Button
          size="xs"
          leftSection={<IconUpload size={ICON_SIZE} />}
          loading={isBusy}
          onClick={actions.onPublish}
        >
          Xuất bản
        </Button>
      </Group>
    </div>
  );
}
