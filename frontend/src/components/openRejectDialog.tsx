import { modals } from "@mantine/modals";

import { RejectDialog, type RejectDialogProps } from "./RejectDialog";

export function openRejectDialog(props: RejectDialogProps): void {
  modals.open({ title: `Từ chối ${props.runId}`, children: <RejectDialog {...props} /> });
}
