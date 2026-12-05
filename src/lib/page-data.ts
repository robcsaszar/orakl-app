import { error, redirect } from "@sveltejs/kit";
import { Either, Schema } from "effect";

export const API_UNAVAILABLE_MESSAGE =
  "The game server is unreachable. Try again in a moment.";

export const isApiUnavailable = (status: number) =>
  status === 502 || status === 503 || status === 504;

export const API_RETRY_LIMIT = 2;

export const API_RETRY_BACKOFF_MS = 250;

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
export async function fetchWithRetry(
  fetch: typeof globalThis.fetch,
  url: string,
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const last = attempt >= API_RETRY_LIMIT;
    try {
      const res = await fetch(url);
      if (last || !isApiUnavailable(res.status)) return res;
    } catch {
      // WHY: docs/adr/0035-access-gates-and-api-runtime.md
      if (last) failLoad(503);
    }
    await new Promise((r) =>
      setTimeout(r, API_RETRY_BACKOFF_MS * (attempt + 1)),
    );
  }
}

export function failLoad(status: number): never {
  if (isApiUnavailable(status)) error(503, API_UNAVAILABLE_MESSAGE);
  error(status, "Failed to load");
}

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
export async function pageData<A, I>(
  res: Response,
  schema: Schema.Schema<A, I>,
): Promise<A>;
export async function pageData<T>(res: Response): Promise<T>;
export async function pageData(
  res: Response,
  schema?: Schema.Schema<unknown, unknown>,
): Promise<unknown> {
  if (!res.ok) {
    const body = (await res
      .clone()
      .json()
      .catch(() => ({}))) as {
      error?: string;
      route?: string;
      message?: string;
    };
    if (body.error === "redirect" && body.route) {
      redirect(303, body.route);
    }
    if (body.message && !isApiUnavailable(res.status)) {
      error(res.status, body.message);
    }
    failLoad(res.status);
  }
  const body: unknown = await res.json();
  if (!schema) return body;
  const decoded = Schema.decodeUnknownEither(schema)(body);
  if (Either.isLeft(decoded)) error(502, "Malformed response");
  return decoded.right;
}
