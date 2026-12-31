import { ActionIcon, Avatar, Button, Menu, Text, UnstyledButton } from "@mantine/core";
import {
  IconPlus,
  IconRobot,
  IconSettings,
  IconSitemap,
  IconTicket,
  IconUserCheck,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { useApiMutation } from "@/hooks/useApiMutation";
import { automationApi } from "@/lib/automationApi";
import { referenceQueries } from "@/lib/referenceQueries";
import type { Technician } from "@/types/common";

import { UserSwitcher } from "./UserSwitcher";

export function QuickActions({ isCompact }: { isCompact: boolean }) {
  return (
    <Menu position="bottom-end" width={200}>
      <Menu.Target>
        {isCompact ? (
          <ActionIcon size="lg" aria-label="Tạo mới">
            <IconPlus size={18} />
          </ActionIcon>
        ) : (
          <Button size="sm" leftSection={<IconPlus size={16} />}>
            Tạo mới
          </Button>
        )}
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item component={Link} to="/tickets/create" leftSection={<IconTicket size={16} />}>
          Ticket
        </Menu.Item>
        <Menu.Item component={Link} to="/agents/create" leftSection={<IconRobot size={16} />}>
          Agent
        </Menu.Item>
        <Menu.Item component={Link} to="/agents/workflows" leftSection={<IconSitemap size={16} />}>
          Workflow
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

function initials(name: string): string {
  return name
    .split(" ")
    .slice(-2)
    .map((word) => word.charAt(0))
    .join("");
}

function DoNotDisturbItem({ me }: { me: Technician }) {
  const change = useApiMutation({
    mutationFn: (isOn: boolean) => automationApi.setDoNotDisturb(me.id, isOn),
  });
  return (
    <Menu.CheckboxItem
      checked={change.isPending ? change.variables : me.isDoNotDisturb}
      onChange={(isOn) => change.mutate(isOn)}
    >
      Không làm phiền
      <Text size="xs" c="dimmed">
        Chỉ thông báo khẩn bật lên màn hình
      </Text>
    </Menu.CheckboxItem>
  );
}

interface AccountMenuProps {
  /** Called after a link is followed, so a drawer can close itself. */
  onNavigate?: () => void;
}

export function AccountMenu({ onNavigate }: AccountMenuProps) {
  const me = useQuery(referenceQueries.me());
  return (
    <Menu position="bottom-end" width={290}>
      <Menu.Target>
        <UnstyledButton aria-label="Tài khoản">
          <Avatar size={34} radius="xl" color="appleGray" variant="light">
            {me.data ? initials(me.data.name) : ""}
          </Avatar>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        {me.data && (
          <Menu.Label>
            <Text size="sm" fw={600} c="var(--foreground)">
              {me.data.name}
            </Text>
            <Text size="xs">
              Kỹ thuật viên {me.data.level}, {me.data.email}
            </Text>
          </Menu.Label>
        )}
        <Menu.Item
          component={Link}
          to="/assigned"
          leftSection={<IconUserCheck size={16} />}
          onClick={onNavigate}
        >
          Việc của tôi
        </Menu.Item>
        <Menu.Item
          component={Link}
          to="/settings"
          leftSection={<IconSettings size={16} />}
          onClick={onNavigate}
        >
          Cài đặt
        </Menu.Item>
        {me.data && <DoNotDisturbItem me={me.data} />}
        <Menu.Divider />
        <UserSwitcher />
      </Menu.Dropdown>
    </Menu>
  );
}
