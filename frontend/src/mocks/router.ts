import type { Database } from "./database";
import { MockApiError } from "./errors";

export interface MockRequest {
  db: Database;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
  /** Simulation time of this request, in milliseconds. */
  now: number;
  at: string;
}

export interface MockRoute {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  /** Path below `/api`, with `:name` for parameters. Earlier routes win. */
  path: string;
  handler: (request: MockRequest) => unknown;
  /** Extra time that imitates a model call, on top of the network latency. */
  thinkingMs?: number;
}

function matchPath(pattern: string, path: string): Record<string, string> | null {
  const expected = pattern.split("/");
  const actual = path.split("/");
  if (expected.length !== actual.length) return null;
  const params: Record<string, string> = {};
  for (const [index, segment] of expected.entries()) {
    if (segment.startsWith(":")) params[segment.slice(1)] = decodeURIComponent(actual[index]);
    else if (segment !== actual[index]) return null;
  }
  return params;
}

export function findRoute(routes: MockRoute[], method: string, path: string) {
  for (const route of routes) {
    const params = route.method === method ? matchPath(route.path, path) : null;
    if (params) return { route, params };
  }
  throw new MockApiError(404, "UNKNOWN_ENDPOINT", `Mock API chưa có ${method} ${path}.`);
}

export function readBody<Body extends object>(body: unknown): Partial<Body> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new MockApiError(400, "INVALID_BODY", "Dữ liệu gửi lên không hợp lệ.");
  }
  return body as Partial<Body>;
}

export function requireText(value: unknown, field: string, message: string): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  throw new MockApiError(422, "VALIDATION_ERROR", message, { [field]: message });
}

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 500;

export function paginate<Item>(items: Item[], query: URLSearchParams) {
  const requestedSize = Number(query.get("pageSize")) || DEFAULT_PAGE_SIZE;
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, requestedSize));
  const lastPage = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(lastPage, Math.max(1, Number(query.get("page")) || 1));
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize,
  };
}
