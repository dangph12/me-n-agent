import { Button, type ButtonProps } from "@mantine/core";
import { modals } from "@mantine/modals";

import { useApiMutation } from "@/hooks/useApiMutation";
import { automationApi } from "@/lib/automationApi";

type TicketCommand = Parameters<typeof automationApi.command>[1];

const COMMANDS: Record<TicketCommand, { label: string; success: string }> = {
  start: { label: "Chạy xử lý tự động", success: "Đã đưa ticket vào hàng đợi xử lý tự động" },
  pause: { label: "Tạm dừng", success: "Agent đã tạm dừng trên ticket này" },
  resume: { label: "Tiếp tục", success: "Agent tiếp tục xử lý ticket" },
  takeover: { label: "Tiếp quản", success: "Bạn đã tiếp quản ticket" },
  accept: { label: "Nhận xử lý", success: "Bạn đã nhận các vấn đề được chuyển giao" },
  rerun: { label: "Yêu cầu AI hỗ trợ lại", success: "Agent đang chạy lại các vấn đề còn mở" },
  confirm: { label: "Xác nhận giải quyết ticket", success: "Đã xác nhận ticket được giải quyết" },
};

interface CommandButtonProps extends ButtonProps {
  ticketId: string;
  command: TicketCommand;
  /** Asks first, for commands that stop work in progress. */
  confirmation?: { title: string; description: string };
}

export function CommandButton({
  ticketId,
  command,
  confirmation,
  ...buttonProps
}: CommandButtonProps) {
  const { label, success } = COMMANDS[command];
  const run = useApiMutation({
    mutationFn: () => automationApi.command(ticketId, command),
    successMessage: success,
  });
  const start = () => run.mutate();
  const ask = () =>
    modals.openConfirmModal({
      title: confirmation?.title,
      children: confirmation?.description,
      labels: { confirm: label, cancel: "Hủy" },
      onConfirm: start,
    });
  return (
    <Button
      size="xs"
      variant="default"
      {...buttonProps}
      loading={run.isPending}
      onClick={confirmation ? ask : start}
    >
      {label}
    </Button>
  );
}
