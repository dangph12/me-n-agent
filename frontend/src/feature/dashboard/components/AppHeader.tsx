import {
  ActionIcon,
  Group,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import { IconMoon, IconSun } from "@tabler/icons-react";
import type { ReactNode } from "react";

import classes from "./DashboardShell.module.css";

interface AppHeaderProps {
  left?: ReactNode;
  center?: ReactNode;
  right?: ReactNode;
}

export function AppHeader({ left, center, right }: AppHeaderProps) {
  const { setColorScheme } = useMantineColorScheme();
  const computedScheme = useComputedColorScheme("light", { getInitialValueInEffect: true });

  return (
    <header className={classes.topbar}>
      <div className={classes.topbarLeft}>{left}</div>
      {center && <div className={classes.topbarCenter}>{center}</div>}

      <Group gap="xs" wrap="nowrap">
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
        {right}
      </Group>
    </header>
  );
}
