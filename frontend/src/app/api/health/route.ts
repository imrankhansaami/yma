/**
 * Liveness endpoint used by the keep-alive pinger in instrumentation.ts.
 * Always dynamic and uncacheable: a cached answer would never reach the
 * process and couldn't reset lsnode's idle counter.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  // Receipt log: the pinger always sends ?t=<timestamp>, real visitors never
  // hit this route. A `[health] keep-alive ping received` line in the runtime
  // logs proves the ping traversed hcdn + lsnode and reset the idle counter
  // (the timer line alone only proves the pinger is running).
  const t = new URL(request.url).searchParams.get("t");
  if (t) console.log(`[health] keep-alive ping received (t=${t})`);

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
