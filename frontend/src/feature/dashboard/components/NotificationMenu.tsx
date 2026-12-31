import { ActionIcon, Button, Indicator, Popover, ScrollArea, Text } from "@mantine/core";
import {
  IconBell,
  IconClock,
  type Icon,
  IconRobot,
  IconSitemap,
  IconTicket,
  IconUserQuestion,
  IconUserShare,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { EmptyState, QueryView } from "@/components/QueryView";
import { useApiMutation } from "@/hooks/useApiMutation";
import { formatRelative } from "@/lib/format";
import { referenceQueries } from "@/lib/referenceQueries";
import type { AppNotification, NotificationKind } from "@/types/common";

import { useNotificationToasts } from "../hooks/useNotificationToasts";
import { markNotificationsRead, shellQueries } from "../queries/shellQueries";

import classes from "./NotificationMenu.module.css";

const VISIBLE_COUNT = 30;

const KIND_ICONS: Record<NotificationKind, Icon> = {
  ticket: IconTicket,
  sla: IconClock,
  agent: IconRobot,
  approval: IconUserQuestion,
  workflow: IconSitemap,
  handoff: IconUserShare,
};

export function NotificationMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const notifications = useQuery(shellQueries.notifications());
  const me = useQuery(referenceQueries.me());
  const markRead = useApiMutation({ mutationFn: markNotificationsRead });
  const navigate = useNavigate();
  const unreadCount = notifications.data?.filter((item) => !item.read).length ?? 0;

  const open = ({ id, kind, read, ticketId, runId, workflowId }: AppNotification) => {
    setIsOpen(false);
    if (!read) markRead.mutate([id]);
    if (ticketId) {
      void navigate({
        to: "/tickets/$ticketId",
        params: { ticketId },
        search: kind === "handoff" ? { tab: "handoff" } : { runId: runId ?? undefined },
      });
    } else if (runId) void navigate({ to: "/agents/runs", search: { runId } });
    else if (workflowId) {
      void navigate({ to: "/agents/workflows/$workflowId", params: { workflowId } });
    }
  };
  useNotificationToasts(notifications.data, open, me.data?.isDoNotDisturb ?? false);

  return (
    <Popover
      opened={isOpen}
      onChange={setIsOpen}
      width="min(380px, calc(100vw - 24px))"
      position="bottom-end"
      trapFocus
    >
      <Popover.Target>
        <Indicator
          label={unreadCount > 99 ? "99+" : unreadCount}
          size={16}
          color="red"
          disabled={unreadCount === 0}
          offset={4}
        >
          <ActionIcon
            variant="default"
            size="lg"
            aria-label={`Thông báo, ${unreadCount} chưa đọc`}
            onClick={() => setIsOpen((current) => !current)}
          >
            <IconBell size={18} />
          </ActionIcon>
        </Indicator>
      </Popover.Target>
      <Popover.Dropdown p={0}>
        <div className={classes.header}>
          <Text fw={600} size="sm">
            Thông báo
          </Text>
          <Button
            size="compact-xs"
            variant="subtle"
            disabled={unreadCount === 0}
            loading={markRead.isPending}
            onClick={() => markRead.mutate(undefined)}
          >
            Đánh dấu đã đọc
          </Button>
        </div>
        <ScrollArea.Autosize mah={440}>
          <QueryView
            query={notifications}
            isEmpty={(items) => items.length === 0}
            empty={<EmptyState title="Chưa có thông báo" />}
          >
            {(items) =>
              items.slice(0, VISIBLE_COUNT).map((item) => {
                const KindIcon = KIND_ICONS[item.kind];
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={classes.item}
                    data-unread={!item.read}
                    onClick={() => open(item)}
                  >
                    <KindIcon size={16} stroke={1.8} aria-hidden="true" />
                    <span className={classes.text}>
                      <span className={classes.title}>{item.title}</span>
                      <span className={classes.message}>{item.message}</span>
                      <span className={classes.time}>{formatRelative(item.createdAt)}</span>
                    </span>
                  </button>
                );
              })
            }
          </QueryView>
        </ScrollArea.Autosize>
      </Popover.Dropdown>
    </Popover>
  );
}
