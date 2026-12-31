import { ActionIcon, Menu } from "@mantine/core";
import {
  IconArrowMerge,
  IconArrowsExchange,
  IconCopy,
  IconDots,
  IconEdit,
  IconFlag,
  IconHandGrab,
  IconPlayerPlay,
  IconProgress,
  IconRobot,
} from "@tabler/icons-react";
import { Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { openRunAgentDialog } from "@/feature/agents";
import {
  getNextStatuses,
  isFinished,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
} from "@/lib/ticketRules";
import type { Ticket } from "@/types/ticket";

import { useTicketActions } from "../hooks/useTicketActions";

const ICON_SIZE = 16;

interface TicketActionMenuProps {
  ticket: Ticket;
  /** Trigger element; a compact three-dot button when left out. */
  target?: ReactNode;
}

export function TicketActionMenu({ ticket, target }: TicketActionMenuProps) {
  const actions = useTicketActions();
  const navigate = useNavigate();
  const isDone = isFinished(ticket.status);
  const nextStatuses = getNextStatuses(ticket);

  const runAgent = () =>
    openRunAgentDialog({
      ticketId: ticket.id,
      onStarted: (run) =>
        void navigate({
          to: "/tickets/$ticketId",
          params: { ticketId: ticket.id },
          search: { runId: run.id },
        }),
    });

  return (
    <Menu position="bottom-end" width={230}>
      <Menu.Target>
        {target ?? (
          <ActionIcon variant="subtle" aria-label={`Thao tác với ${ticket.id}`}>
            <IconDots size={ICON_SIZE} />
          </ActionIcon>
        )}
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item
          renderRoot={(props) => (
            <Link to="/tickets/$ticketId/edit" params={{ ticketId: ticket.id }} {...props} />
          )}
          leftSection={<IconEdit size={ICON_SIZE} />}
        >
          Chỉnh sửa
        </Menu.Item>
        <Menu.Item
          leftSection={<IconHandGrab size={ICON_SIZE} />}
          disabled={isDone}
          onClick={() => actions.claim(ticket)}
        >
          Nhận xử lý
        </Menu.Item>
        <Menu.Item
          leftSection={<IconArrowsExchange size={ICON_SIZE} />}
          disabled={isDone}
          onClick={() => actions.assign(ticket)}
        >
          {ticket.technicianId ? "Chuyển giao" : "Phân công"}
        </Menu.Item>

        <Menu.Sub>
          <Menu.Sub.Target>
            <Menu.Sub.Item
              leftSection={<IconProgress size={ICON_SIZE} />}
              disabled={nextStatuses.length === 0}
            >
              Đổi trạng thái
            </Menu.Sub.Item>
          </Menu.Sub.Target>
          <Menu.Sub.Dropdown>
            {nextStatuses.map((status) => (
              <Menu.Item
                key={status}
                color={status === "cancelled" ? "red" : undefined}
                onClick={() => actions.changeStatus(ticket, status)}
              >
                {TICKET_STATUS_LABELS[status]}
              </Menu.Item>
            ))}
          </Menu.Sub.Dropdown>
        </Menu.Sub>
        <Menu.Sub>
          <Menu.Sub.Target>
            <Menu.Sub.Item leftSection={<IconFlag size={ICON_SIZE} />} disabled={isDone}>
              Đổi mức ưu tiên
            </Menu.Sub.Item>
          </Menu.Sub.Target>
          <Menu.Sub.Dropdown>
            {TICKET_PRIORITIES.map((priority) => (
              <Menu.Item
                key={priority}
                disabled={priority === ticket.priority}
                onClick={() => actions.changePriority(ticket, priority)}
              >
                {priority} {TICKET_PRIORITY_LABELS[priority]}
              </Menu.Item>
            ))}
          </Menu.Sub.Dropdown>
        </Menu.Sub>

        <Menu.Divider />
        <Menu.Item
          leftSection={<IconPlayerPlay size={ICON_SIZE} />}
          disabled={isDone && ticket.status !== "closed"}
          onClick={runAgent}
        >
          Chạy Agent
        </Menu.Item>
        <Menu.Item
          leftSection={<IconRobot size={ICON_SIZE} />}
          onClick={() => actions.assignAgent(ticket)}
        >
          Gán Agent phụ trách
        </Menu.Item>

        <Menu.Divider />
        <Menu.Item
          leftSection={<IconCopy size={ICON_SIZE} />}
          onClick={() => actions.duplicate(ticket)}
        >
          Nhân bản
        </Menu.Item>
        <Menu.Item
          leftSection={<IconArrowMerge size={ICON_SIZE} />}
          disabled={ticket.mergedIntoId !== null}
          onClick={() => actions.merge(ticket)}
        >
          Gộp vào ticket khác
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
