/**
 * Liveness endpoint used by the keep-alive pinger in instrumentation.ts.
 * Always dynamic and uncacheable: a cached answer would never reach the
 * process and couldn't reset lsnode's idle counter.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { ok: true },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        Pragma: "no-cache",
      },
    },
  );
}
