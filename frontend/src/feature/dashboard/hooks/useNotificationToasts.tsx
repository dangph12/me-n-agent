import { Button, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useEffect, useRef } from "react";

import type { AppNotification, NotificationKind } from "@/types/common";

const TOAST_KINDS: ReadonlySet<NotificationKind> = new Set(["handoff", "approval"]);
const TOAST_MS = 10_000;

/**
 * Shows one toast when work for a person or something urgent arrives while the app is open. With
 * "do not disturb" only urgent entries pop up; the rest waits in the list. The first list after `items`
 * was undefined only sets the starting point, so clearing the query keeps old entries quiet.
 */
export function useNotificationToasts(
  items: AppNotification[] | undefined,
  onOpen: (item: AppNotification) => void,
  isDoNotDisturb: boolean,
): void {
  const seenIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    const seen = seenIds.current;
    seenIds.current = items ? new Set(items.map(({ id }) => id)) : null;
    if (!items || !seen) return;

    const [newest, ...others] = items.filter(
      ({ id, kind, read, isUrgent }) =>
        !read && !seen.has(id) && (isUrgent || (!isDoNotDisturb && TOAST_KINDS.has(kind))),
    );
    if (!newest) return;

    const toastId = `notification-${newest.id}`;
    notifications.show({
      id: toastId,
      autoClose: TOAST_MS,
      title: newest.title,
      message: (
        <>
          {newest.message}
          {others.length > 0 && (
            <Text size="xs" mt={4}>
              Còn {others.length} thông báo mới khác trong chuông thông báo.
            </Text>
          )}
          <Button
            size="compact-xs"
            variant="default"
            mt={8}
            style={{ display: "block" }}
            onClick={() => {
              notifications.hide(toastId);
              onOpen(newest);
            }}
          >
            {newest.ticketId ? `Mở ${newest.ticketId}` : "Mở chi tiết"}
          </Button>
        </>
      ),
    });
  }, [items, onOpen, isDoNotDisturb]);
}
