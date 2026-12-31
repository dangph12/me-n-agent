import { modals } from "@mantine/modals";

import { RunAgentDialog, type RunAgentDialogProps } from "./RunAgentDialog";

export function openRunAgentDialog(props: RunAgentDialogProps): void {
  modals.open({
    title: props.isTest ? "Chạy thử Agent" : "Chạy Agent",
    children: <RunAgentDialog {...props} />,
  });
}
