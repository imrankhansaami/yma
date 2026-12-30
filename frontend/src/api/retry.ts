import type { AxiosError } from "axios";

/**
 * Retry delays for transient failures (total ≈ 67s).
 *
 * Long enough to ride out Hostinger's lsnode restart window (observed up to
 * 61s between an idle exit and the app being back) and the restart during a
 * deploy; short enough that a genuine validation error still fails fast.
 */
const RETRY_DELAYS_MS = [2_000, 5_000, 10_000, 20_000, 30_000];

/**
 * A failure a later attempt can fix: the request never got an answer
 * (connection refused/reset/timeout — e.g. the server was mid-restart) or the
 * server answered 5xx. 4xx responses are deliberate validation/auth answers —
 * repeating the request would just get the same one.
 */
export function isTransientError(error: unknown): boolean {
  const err = error as AxiosError;
  if (!err?.response) return true;
  return Number(err.response.status) >= 500;
}

/** Runs `run`, retrying transient failures with backoff (see RETRY_DELAYS_MS). */
export async function withTransientRetry<T>(
  run: () => Promise<T>,
  delaysMs: number[] = RETRY_DELAYS_MS,
): Promise<T> {
  let attempt = 0;
  for (;;) {
    try {
      return await run();
    } catch (error) {
      if (!isTransientError(error) || attempt >= delaysMs.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, delaysMs[attempt]));
      attempt += 1;
    }
  }
}
