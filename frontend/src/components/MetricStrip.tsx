import { Skeleton } from "@mantine/core";

import classes from "./Page.module.css";

export interface Metric {
  key: string;
  label: string;
  value: string | number | null;
  /** Draws the value in red when it needs attention. */
  danger?: boolean;
  isActive?: boolean;
  onSelect?: () => void;
}

export function MetricStrip({ metrics, label }: { metrics: Metric[]; label: string }) {
  return (
    <div className={classes.metrics} role="group" aria-label={label}>
      {metrics.map(({ key, label: name, value, danger, isActive, onSelect }) => {
        const content = (
          <>
            {value === null ? (
              <Skeleton height={24} width={44} />
            ) : (
              <span className={classes.metricValue} data-danger={danger}>
                {value}
              </span>
            )}
            <span className={classes.metricLabel}>{name}</span>
          </>
        );
        return onSelect ? (
          <button
            key={key}
            type="button"
            className={classes.metric}
            aria-pressed={isActive ?? false}
            onClick={onSelect}
          >
            {content}
          </button>
        ) : (
          <div key={key} className={classes.metric}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
