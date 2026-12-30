import { useState, type ReactNode } from "react";

import { AppHeader } from "./AppHeader";
import { LeftSidebar } from "./LeftSidebar";

import classes from "./DashboardShell.module.css";

interface DashboardShellProps {
  children?: ReactNode;
  topbarLeft?: ReactNode;
  topbarRight?: ReactNode;
}

export function DashboardShell({ children, topbarLeft, topbarRight }: DashboardShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className={classes.shell}>
      <LeftSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((collapsed) => !collapsed)}
      />
      <div className={classes.workspace}>
        <AppHeader left={topbarLeft} right={topbarRight} />
        <main className={classes.main}>{children}</main>
      </div>
    </div>
  );
}
