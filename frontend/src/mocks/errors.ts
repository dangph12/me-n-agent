export class MockApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, string> | undefined;

  constructor(status: number, code: string, message: string, details?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function findOrThrow<Item extends { id: string }>(
  items: Item[],
  id: string,
  label: string,
): Item {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new MockApiError(404, "NOT_FOUND", `Không tìm thấy ${label} ${id}.`);
  return item;
}
