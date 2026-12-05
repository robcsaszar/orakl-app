import { promisify } from "node:util";
import { gzip as gzipCb } from "node:zlib";

const gzip = promisify(gzipCb);

export const COMPRESS_MIN_BYTES = 1024;

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
function acceptsGzip(header: string | null): boolean {
  if (!header) return false;
  for (const part of header.split(",")) {
    const [coding, ...params] = part.trim().split(";");
    if (coding.trim().toLowerCase() !== "gzip") continue;
    const q = params.find((p) => p.trim().toLowerCase().startsWith("q="));
    return !q || Number(q.split("=")[1]) > 0;
  }
  return false;
}

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
function cloneHeaders(src: Headers): Headers {
  const headers = new Headers(src);
  const cookies = src.getSetCookie?.() ?? [];
  if (cookies.length) {
    headers.delete("set-cookie");
    for (const c of cookies) headers.append("set-cookie", c);
  }
  return headers;
}

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
export async function maybeGzipJson(
  response: Response,
  acceptEncoding: string | null,
): Promise<Response> {
  if (!acceptsGzip(acceptEncoding)) return response;

  const contentType = response.headers.get("content-type") ?? "";
  if (
    !contentType.includes("application/json") ||
    response.headers.has("content-encoding") ||
    !response.body
  ) {
    return response;
  }

  const raw = Buffer.from(await response.arrayBuffer());
  const headers = cloneHeaders(response.headers);

  if (raw.byteLength < COMPRESS_MIN_BYTES) {
    headers.set("content-length", String(raw.byteLength));
    return new Response(raw, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  const gz = await gzip(raw);
  headers.set("content-encoding", "gzip");
  headers.set("content-length", String(gz.byteLength));
  const vary = headers.get("vary");
  if (!vary) headers.set("vary", "Accept-Encoding");
  else if (!/\bAccept-Encoding\b/i.test(vary))
    headers.set("vary", `${vary}, Accept-Encoding`);

  return new Response(gz, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
