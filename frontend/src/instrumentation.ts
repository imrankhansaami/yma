/**
 * Production keep-alive.
 *
 * Hostinger's lsnode stops each web app after 300 seconds without a request
 * ("lsnode: no request in 300 seconds, exit."). The first request that lands
 * during the restart window is refused — in the admin that surfaces as
 * "Failed to save page sections" even though the payload is valid (observed
 * 2026-12-29 23:42, when the app was down 23:42:12 → 23:43:13).
 *
 * A cheap self-ping every 4 minutes (under the 300s threshold) keeps the
 * process warm. The backend does the same for itself in backend/src/server.ts.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production") return;

  const globals = globalThis as typeof globalThis & { __ymaKeepAlive?: boolean };
  if (globals.__ymaKeepAlive) return;
  globals.__ymaKeepAlive = true;

  const { SITE_URL } = await import("./lib/site-url");
  const intervalMs = 4 * 60 * 1000;
  console.log(`[keep-alive] GET ${SITE_URL}/api/health every ${intervalMs / 1000}s`);

  const ping = async () => {
    try {
      // Cache-buster keeps any CDN/proxy from answering from cache — only a
      // request that reaches the app resets lsnode's idle counter.
      await fetch(`${SITE_URL}/api/health?t=${Date.now()}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      // The app itself is up (this code is running); log and retry in 4 min.
      // Failures are rare, so this won't flood the log.
      console.log(
        `[keep-alive] ping failed: ${(error as Error)?.message ?? error}`,
      );
    }
  };

  const loop = () => {
    setTimeout(async () => {
      await ping();
      loop();
    }, intervalMs);
  };
  loop();
}
