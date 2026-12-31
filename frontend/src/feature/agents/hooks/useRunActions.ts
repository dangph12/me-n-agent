import { openRejectDialog } from "@/components/openRejectDialog";
import { useApiMutation } from "@/hooks/useApiMutation";

import { agentApi } from "../api/agentApi";

export function useRunActions() {
  const retry = useApiMutation({ mutationFn: agentApi.retryRun, successMessage: "Đang chạy lại" });
  const cancel = useApiMutation({ mutationFn: agentApi.cancelRun, successMessage: "Đã dừng" });
  const approve = useApiMutation({
    mutationFn: agentApi.approveRun,
    successMessage: "Đã phê duyệt đề xuất từ Agent",
  });
  const apply = useApiMutation({
    mutationFn: agentApi.applyRun,
    successMessage: "Đã áp dụng đề xuất vào ticket",
  });
  return {
    retry,
    cancel,
    approve,
    apply,
    openReject: (runId: string) =>
      openRejectDialog({
        runId,
        description: "Ticket giữ nguyên. Lý do được lưu vào lịch sử của ticket.",
        reject: agentApi.rejectRun,
      }),
  };
}
