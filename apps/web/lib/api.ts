/** Same-origin API base (Next rewrites /api/* to the Fastify server so cookies stay first-party). */
export const API = "/api";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function parseError(res: Response): Promise<ApiError> {
  let code = "ERROR";
  let message = res.statusText || `Request failed (${res.status})`;
  try {
    const body = (await res.json()) as { error?: string; message?: string };
    if (body?.error) code = body.error;
    if (body?.message) message = body.message;
  } catch {
    /* non-JSON error */
  }
  return new ApiError(res.status, code, message);
}

export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, headers, ...rest } = init ?? {};
  const h = new Headers(headers);
  let body = rest.body;
  if (json !== undefined) {
    h.set("content-type", "application/json");
    body = JSON.stringify(json);
  }
  if (!h.has("accept")) h.set("accept", "application/json");
  let res: Response;
  try {
    res = await fetch(`${API}${path.startsWith("/") ? path : `/${path}`}`, {
      ...rest,
      method: rest.method ?? (json !== undefined ? "POST" : "GET"),
      headers: h,
      body,
      credentials: "include",
    });
  } catch (e) {
    throw new ApiError(0, "NETWORK", (e as Error)?.message || "Network error");
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Upload a token image (png/jpg/webp/gif, ≤2MB). Returns the public URL. */
export async function uploadImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const r = await api<{ url: string }>("/uploads", { method: "POST", body: fd });
  return r.url;
}
