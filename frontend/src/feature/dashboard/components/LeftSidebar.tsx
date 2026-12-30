import { Tooltip } from "@mantine/core";
import {
  IconChartBar,
  IconCircleCheck,
  IconInbox,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconSettings,
  IconTicket,
  IconUserCheck,
} from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import type { ComponentType } from "react";

import classes from "./DashboardShell.module.css";

interface SidebarNavItem {
  to: "/" | "/tickets" | "/assigned" | "/resolved" | "/reports" | "/settings";
  label: string;
  exact?: boolean;
  icon: ComponentType<{ size?: number | string; stroke?: number | string }>;
}

const NAV_ITEMS: SidebarNavItem[] = [
  { to: "/", label: "Hộp thư đến", exact: true, icon: IconInbox },
  { to: "/tickets", label: "Tất cả ticket", icon: IconTicket },
  { to: "/assigned", label: "Được giao cho tôi", icon: IconUserCheck },
  { to: "/resolved", label: "Đã xử lý", icon: IconCircleCheck },
  { to: "/reports", label: "Báo cáo", icon: IconChartBar },
  { to: "/settings", label: "Cài đặt", icon: IconSettings },
];

interface LeftSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function LeftSidebar({ collapsed, onToggleCollapse }: LeftSidebarProps) {
  return (
    <aside
      className={collapsed ? `${classes.sidebar} ${classes.collapsed}` : classes.sidebar}
      aria-label="Điều hướng chính"
    >
      <div className={classes.sidebarHeader}>
        <Tooltip
          label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
          position="right"
          offset={10}
        >
          <button
            type="button"
            className={classes.sidebarToggle}
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <IconLayoutSidebarLeftExpand size={22} stroke={1.85} />
            ) : (
              <IconLayoutSidebarLeftCollapse size={22} stroke={1.85} />
            )}
          </button>
        </Tooltip>
      </div>

      <nav className={classes.nav}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const link = (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: Boolean(item.exact) }}
              className={classes.navBtn}
              activeProps={{ className: classes.active }}
              aria-label={collapsed ? item.label : undefined}
            >
              <Icon size={22} stroke={1.85} />
              {!collapsed && <span className={classes.navLabel}>{item.label}</span>}
            </Link>
          );

          return collapsed ? (
            <Tooltip key={item.to} label={item.label} position="right" offset={10}>
              {link}
            </Tooltip>
          ) : (
            link
          );
        })}
      </nav>
    </aside>
  );
}
