import type { TicketStatus } from "@/types/ticket";

export interface StatusDialogCopy {
  submitLabel: string;
  description: string;
  isDanger?: boolean;
  needsReason?: boolean;
}

/** Status changes that end or restart the work; the others happen without a dialog. */
export const CONFIRMED_STATUSES: Partial<Record<TicketStatus, StatusDialogCopy>> = {
  resolved: {
    submitLabel: "Hoàn tất xử lý",
    description: "Cách xử lý sẽ gửi cho người yêu cầu và dùng để tạo bài tri thức.",
  },
  closed: {
    submitLabel: "Đóng ticket",
    description: "Ticket đã đóng có thể mở lại sau này nếu sự cố tái diễn.",
  },
  cancelled: {
    submitLabel: "Hủy ticket",
    description: "Ticket bị hủy sẽ không tính vào tỷ lệ đạt SLA.",
    isDanger: true,
    needsReason: true,
  },
};
