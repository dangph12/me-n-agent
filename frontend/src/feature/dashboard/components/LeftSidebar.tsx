import { Tooltip } from "@mantine/core";
import {
  IconChartBar,
  IconCircleCheck,
  type Icon,
  IconLayoutDashboard,
  IconRobot,
  IconSettings,
  IconTicket,
  IconUserCheck,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { referenceQueries } from "@/lib/referenceQueries";

import { AccountMenu } from "./HeaderMenus";

import classes from "./DashboardShell.module.css";

interface SidebarNavItem {
  to: "/" | "/tickets" | "/assigned" | "/resolved" | "/agents" | "/reports" | "/settings";
  label: string;
  exact?: boolean;
  icon: Icon;
}

const NAV_ITEMS: SidebarNavItem[] = [
  { to: "/", label: "Tổng quan", exact: true, icon: IconLayoutDashboard },
  { to: "/tickets", label: "Tất cả ticket", icon: IconTicket },
  { to: "/assigned", label: "Việc của tôi", icon: IconUserCheck },
  { to: "/resolved", label: "Đã xử lý", icon: IconCircleCheck },
  { to: "/agents", label: "AI Agent", icon: IconRobot },
  { to: "/reports", label: "Báo cáo", icon: IconChartBar },
  { to: "/settings", label: "Cài đặt", icon: IconSettings },
];

interface LeftSidebarProps {
  collapsed: boolean;
  /** Called after a link is followed, so a drawer can close itself. */
  onNavigate?: () => void;
}

export function LeftSidebar({ collapsed, onNavigate }: LeftSidebarProps) {
  const me = useQuery(referenceQueries.me());

  return (
    <aside
      className={collapsed ? `${classes.sidebar} ${classes.collapsed}` : classes.sidebar}
      aria-label="Điều hướng chính"
    >
      <Link to="/" className={classes.brand} onClick={onNavigate} aria-label="Về trang tổng quan">
        <span className={classes.brandMark} aria-hidden="true">
          <IconTicket size={18} stroke={1.9} />
        </span>
        {!collapsed && (
          <span className={classes.brandName}>
            ManageEngine
            <br />& Agent Workflow
          </span>
        )}
      </Link>

      <nav className={classes.nav}>
        {NAV_ITEMS.map(({ to, label, exact, icon: NavIcon }) => (
          <Tooltip key={to} label={label} position="right" offset={10} disabled={!collapsed}>
            <Link
              to={to}
              activeOptions={{ exact: Boolean(exact), includeSearch: false }}
              className={classes.navBtn}
              activeProps={{ className: classes.active }}
              aria-label={collapsed ? label : undefined}
              onClick={onNavigate}
            >
              <NavIcon size={20} stroke={1.85} />
              {!collapsed && <span className={classes.navLabel}>{label}</span>}
            </Link>
          </Tooltip>
        ))}
      </nav>

      {me.data && !collapsed && (
        <div className={classes.account}>
          <div className={classes.accountText}>
            <span className={classes.accountName}>{me.data.name}</span>
            <span className={classes.accountRole}>
              Kỹ thuật viên {me.data.level}, {me.data.openTickets} ticket đang mở
            </span>
          </div>
          {/* The header has no room for this menu on phones, where the sidebar is a drawer. */}
          {onNavigate && <AccountMenu onNavigate={onNavigate} />}
        </div>
      )}
    </aside>
  );
}
