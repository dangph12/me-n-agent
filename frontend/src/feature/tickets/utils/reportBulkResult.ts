import { notifications } from "@mantine/notifications";

import type { BulkResult } from "@/types/ticket";

/** One toast for what changed and one, kept longer, for what was refused and why. */
export function reportBulkResult({ updated, skipped }: BulkResult): void {
  if (updated.length > 0) {
    notifications.show({ color: "green", message: `Đã cập nhật ${updated.length} ticket` });
  }
  if (skipped.length === 0) return;
  notifications.show({
    color: "red",
    title: `${skipped.length} ticket không đổi được`,
    message: skipped
      .slice(0, 3)
      .map(({ id, reason }) => `${id}: ${reason}`)
      .join(" "),
    autoClose: 10_000,
  });
}
