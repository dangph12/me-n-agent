import { Link } from "@tanstack/react-router";

import classes from "./AgentAreaTabs.module.css";

const TABS = [
  { to: "/agents", label: "Agent", exact: true },
  { to: "/agents/activity", label: "Hoạt động", exact: false },
  { to: "/agents/runs", label: "Lượt chạy", exact: false },
  { to: "/agents/workflows", label: "Workflow", exact: false },
] as const;

/** Moves between the pages of the agent area. */
export function AgentAreaTabs() {
  return (
    <nav className={classes.tabs} aria-label="Khu vực AI Agent">
      {TABS.map(({ to, label, exact }) => (
        <Link
          key={to}
          to={to}
          activeOptions={{ exact, includeSearch: false }}
          className={classes.tab}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
