import ky, { HTTPError, NetworkError, TimeoutError } from "ky";

export const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:3001";

export const SIMULATED_DELAY_MS = 350;

/** The mock answers unless this is exactly "false", so a fresh clone runs without a backend. */
const isMockEnabled = import.meta.env.VITE_USE_MOCK_API !== "false";

async function mockFetch(request: Request): Promise<Response> {
  const mock = await import("@/mocks/mockFetch");
  return mock.mockFetch(request);
}

export const apiClient = ky.create({
  prefix: `${API_BASE}/api`,
  timeout: 10_000,
  // Let TanStack Query own retries to avoid nested retry multipliers.
  retry: 0,
  ...(isMockEnabled ? { fetch: mockFetch } : {}),
});

/** Error every screen can show as is: `message` is Vietnamese, `code` is stable for branching. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, code: string, message: string, fieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

interface ErrorBody {
  code?: string;
  message?: string;
  details?: Record<string, string>;
}

function toApiError(error: unknown): unknown {
  if (error instanceof HTTPError) {
    const body: ErrorBody = typeof error.data === "object" && error.data ? error.data : {};
    const fallback = `Máy chủ trả về lỗi ${error.response.status}. Vui lòng thử lại.`;
    return new ApiError(
      error.response.status,
      body.code ?? "HTTP_ERROR",
      body.message ?? fallback,
      body.details,
    );
  }
  if (error instanceof TimeoutError) {
    return new ApiError(0, "TIMEOUT", "Máy chủ phản hồi quá lâu. Vui lòng thử lại.");
  }
  if (error instanceof NetworkError) {
    return new ApiError(0, "NETWORK", "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.");
  }
  return error;
}

function toSearchParams(params: object): URLSearchParams {
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== "" && value !== false)
    .map(([key, value]) => [key, Array.isArray(value) ? value.join(",") : String(value)])
    .filter(([, value]) => value !== "");
  return new URLSearchParams(entries);
}

async function send<Result>(request: () => Promise<Result>): Promise<Result> {
  try {
    return await request();
  } catch (error) {
    throw toApiError(error);
  }
}

export const api = {
  get: <Result>(path: string, params: object = {}, signal?: AbortSignal) =>
    send(() =>
      apiClient.get(path, { searchParams: toSearchParams(params), signal }).json<Result>(),
    ),
  post: <Result>(path: string, body: object = {}) =>
    send(() => apiClient.post(path, { json: body }).json<Result>()),
  patch: <Result>(path: string, body: object) =>
    send(() => apiClient.patch(path, { json: body }).json<Result>()),
  delete: <Result>(path: string) => send(() => apiClient.delete(path).json<Result>()),
};

export function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) {
    return Promise.reject(
      signal.reason instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError"),
    );
  }
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(
        signal?.reason instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError"),
      );
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
