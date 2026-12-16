import { getStoreUrl } from "@/lib/config";

const IMAGE_FILE = /\.(avif|gif|jpe?g|png|webp)$/i;
const SAFE_SEGMENT = /^[\w.@()~+-]+$/;

/**
 * Serves images from the store's uploads folder on the storefront's own origin,
 * so the browser never contacts the store.
 *
 * It only ever fetches <store>/wp-content/uploads/<path>, where <path> is made
 * of plain file-name segments and ends in an image extension. It cannot be
 * pointed at another host or another part of the store.
 */
export async function GET(_request: Request, { params }: RouteContext<"/store-media/[...path]">) {
  const { path } = await params;
  const safe =
    path.length > 0 &&
    path.length <= 8 &&
    path.every((segment) => SAFE_SEGMENT.test(segment) && !segment.startsWith(".")) &&
    IMAGE_FILE.test(path[path.length - 1]);
  if (!safe) {
    return new Response("Not found", { status: 404 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${getStoreUrl()}/wp-content/uploads/${path.join("/")}`, {
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
      redirect: "error",
    });
  } catch {
    return new Response("The shop is temporarily unavailable.", { status: 502 });
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !contentType.startsWith("image/")) {
    return new Response("Not found", { status: upstream.status === 404 ? 404 : 502 });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
