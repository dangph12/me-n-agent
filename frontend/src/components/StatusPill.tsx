import type { Icon } from "@tabler/icons-react";
import type { ReactNode } from "react";

import classes from "./StatusPill.module.css";

export type PillTone = "neutral" | "strong" | "muted" | "success" | "danger" | "critical";

export interface PillLook {
  tone: PillTone;
  icon: Icon;
}

interface StatusPillProps extends PillLook {
  children: ReactNode;
}

export function StatusPill({ tone, icon: PillIcon, children }: StatusPillProps) {
  return (
    <span className={classes.pill} data-tone={tone}>
      <PillIcon size={13} stroke={2} aria-hidden="true" />
      {children}
    </span>
  );
}
