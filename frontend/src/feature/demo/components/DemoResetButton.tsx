import { Button } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconRestore } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";

import { useApiMutation } from "@/hooks/useApiMutation";
import { api } from "@/lib/apiClient";

export function DemoResetButton() {
  const queryClient = useQueryClient();
  const reset = useApiMutation({
    mutationFn: () => api.post("demo/reset"),
    successMessage: "Đã khôi phục dữ liệu mẫu",
    onSuccess: () => {
      // Pages visited earlier would otherwise open with what they showed before the reset.
      queryClient.removeQueries({ type: "inactive" });
      // Starting from an empty list keeps the sample notifications from popping up as new ones.
      void queryClient.resetQueries({ queryKey: ["notifications"] });
    },
  });
  return (
    <Button
      variant="light"
      color="red"
      leftSection={<IconRestore size={16} />}
      loading={reset.isPending}
      onClick={() =>
        modals.openConfirmModal({
          title: "Khôi phục dữ liệu mẫu?",
          children:
            "Ticket, Agent, workflow và lịch sử bạn đã tạo hoặc sửa sẽ mất, không khôi phục được.",
          labels: { confirm: "Khôi phục", cancel: "Hủy" },
          confirmProps: { color: "red" },
          onConfirm: () => reset.mutate(),
        })
      }
    >
      Khôi phục dữ liệu mẫu
    </Button>
  );
}
