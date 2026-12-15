// A message for the user, in the app language, for an error a screen caught.
//
// Raw errors are English and technical: fetch's "Network request failed",
// Supabase, Postgres and Storage messages. They are never shown as they are.
// A connection failure becomes a translated "no connection" line, anything else
// the screen's own translated fallback. A message the app wrote for the user
// itself (already translated) is thrown with userError() and shown as it is.
// The default lines reuse authErr.network / authErr.generic, whose wording is
// generic ("No connection. Check your internet and try again.").

type TFunc = (key: string, values?: Record<string, string | number>) => string;

/** An Error whose message is already written (and translated) for the user. */
export function userError(message: string): Error {
  return Object.assign(new Error(message), { userFacing: true as const });
}

function isUserError(e: unknown): e is Error {
  return !!e && typeof e === "object" && (e as { userFacing?: unknown }).userFacing === true;
}

/** True for a failure to reach the server (offline, airplane mode, timeout). */
export function isNetworkError(e: unknown): boolean {
  if (!e) return false;
  const err = e as { name?: unknown; message?: unknown };
  const name = typeof err.name === "string" ? err.name : "";
  const raw = typeof err.message === "string" ? err.message : typeof e === "string" ? e : "";
  const msg = raw.toLowerCase();
  return (
    name === "AuthRetryableFetchError" ||
    msg.includes("network request failed") ||
    msg.includes("failed to fetch") ||
    msg.includes("network error") ||
    msg.includes("networkerror") ||
    msg.includes("timed out") ||
    msg.includes("timeout") ||
    msg.includes("load failed") ||
    msg.includes("internet connection appears to be offline")
  );
}

/**
 * The text to show for `e`: the app's own message, else the translated
 * no-connection line (`networkKey`), else the translated `fallbackKey`.
 */
export function errorText(e: unknown, t: TFunc, fallbackKey: string, networkKey = "authErr.network"): string {
  if (isUserError(e)) return e.message;
  return isNetworkError(e) ? t(networkKey) : t(fallbackKey);
}
