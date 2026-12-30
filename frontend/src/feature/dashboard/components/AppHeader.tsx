import {
  ActionIcon,
  Group,
  Text,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import { IconMoon, IconSun, IconTicket } from "@tabler/icons-react";
import type { ReactNode } from "react";

import classes from "./DashboardShell.module.css";

interface AppHeaderProps {
  left?: ReactNode;
  right?: ReactNode;
}

export function AppHeader({ left, right }: AppHeaderProps) {
  const { setColorScheme } = useMantineColorScheme();
  const computedScheme = useComputedColorScheme("light", { getInitialValueInEffect: true });

  return (
    <header className={classes.topbar}>
      <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
        <Group gap={10} wrap="nowrap">
          <div className={classes.brandMark} aria-hidden="true">
            <IconTicket size={18} stroke={1.9} />
          </div>
          <Text fw={600} size="sm" lh={1}>
            Hệ thống Ticket
          </Text>
        </Group>

        {left}
      </Group>

      <Group gap="xs" wrap="nowrap">
        {right}

        <Tooltip
          label={computedScheme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
        >
          <ActionIcon
            variant="default"
            size="lg"
            onClick={() => setColorScheme(computedScheme === "dark" ? "light" : "dark")}
            aria-label="Chuyển đổi giao diện sáng tối"
          >
            {computedScheme === "dark" ? <IconSun size={18} /> : <IconMoon size={18} />}
          </ActionIcon>
        </Tooltip>
      </Group>
    </header>
  );
}
