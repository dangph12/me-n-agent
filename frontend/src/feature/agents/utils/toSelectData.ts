/** Turns a label map into the options a select expects. */
export function toSelectData(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}
