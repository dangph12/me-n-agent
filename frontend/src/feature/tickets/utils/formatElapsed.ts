import { formatDuration, formatSpan } from "@/lib/format";

const MINUTE_MS = 60_000;

/** Time spent so far, or in total once finished. Short work reads in seconds. */
export function formatElapsed(
  { startedAt, finishedAt }: { startedAt: string | null; finishedAt: string | null },
  now: number,
): string {
  if (!startedAt) return "Chưa bắt đầu";
  const elapsed = (finishedAt ? Date.parse(finishedAt) : now) - Date.parse(startedAt);
  return elapsed < MINUTE_MS ? formatDuration(Math.max(0, elapsed)) : formatSpan(elapsed);
}
