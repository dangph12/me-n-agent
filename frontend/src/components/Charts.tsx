import { BarChart, LineChart } from "@mantine/charts";
import dayjs from "dayjs";

import type { DailyRuns } from "@/types/statistics";

import classes from "./Charts.module.css";

const CHART_HEIGHT = 220;
const MAX_BAR_SIZE = 22;

function withDayLabel<Row extends { date: string }>(rows: Row[]) {
  return rows.map((row) => ({ ...row, day: dayjs(row.date).format("DD/MM") }));
}

/** Runs per day, stacked. Only failures use red, so a bad day stands out. */
export function DailyRunsChart({ data }: { data: DailyRuns[] }) {
  return (
    <BarChart
      h={CHART_HEIGHT}
      data={withDayLabel(data)}
      dataKey="day"
      type="stacked"
      withLegend
      maxBarWidth={MAX_BAR_SIZE}
      gridAxis="x"
      yAxisProps={{ allowDecimals: false, width: 32 }}
      series={[
        { name: "success", label: "Thành công", color: "var(--chart-main)" },
        { name: "failed", label: "Thất bại", color: "var(--destructive)" },
      ]}
    />
  );
}

export function TicketTrendChart({
  data,
}: {
  data: { date: string; created: number; resolved: number }[];
}) {
  return (
    <LineChart
      h={CHART_HEIGHT}
      data={withDayLabel(data)}
      dataKey="day"
      withLegend
      curveType="linear"
      strokeWidth={2}
      dotProps={{ r: 3 }}
      gridAxis="x"
      yAxisProps={{ allowDecimals: false, width: 32 }}
      series={[
        { name: "created", label: "Ticket mới", color: "var(--chart-soft)" },
        { name: "resolved", label: "Đã xử lý", color: "var(--chart-main)" },
      ]}
    />
  );
}

export interface BarListItem {
  key: string;
  label: string;
  value: number;
  valueLabel?: string;
}

/** Ranked amounts with their names and numbers readable without a legend or a tooltip. */
export function BarList({ items, max }: { items: BarListItem[]; max?: number }) {
  const longest = max ?? Math.max(1, ...items.map((item) => item.value));
  return (
    <ul className={classes.list}>
      {items.map(({ key, label, value, valueLabel }) => (
        <li key={key} className={classes.row}>
          <span className={classes.label}>{label}</span>
          <span className={classes.track} aria-hidden="true">
            <span className={classes.bar} style={{ width: `${(value / longest) * 100}%` }} />
          </span>
          <span className={classes.value}>{valueLabel ?? value}</span>
        </li>
      ))}
    </ul>
  );
}
