import type { ReactNode } from "react";

import classes from "./Automation.module.css";

export function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className={classes.facts}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface SectionProps {
  title: string;
  /** Use `h3` right under a panel title and `h4` inside an issue. */
  heading?: "h3" | "h4";
  children: ReactNode;
}

export function Section({ title, heading: Heading = "h4", children }: SectionProps) {
  return (
    <section>
      <Heading className={classes.sectionTitle}>{title}</Heading>
      {children}
    </section>
  );
}
