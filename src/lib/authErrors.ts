// A translated message for a Supabase Auth error (sign-in, sign-up, password
// reset or change). Supabase's own messages are English-only ("Invalid login
// credentials", "Email not confirmed", …) and were shown as they came.

type TFunc = (key: string, values?: Record<string, string | number>) => string;
type AuthLikeError = { code?: string; message?: string; status?: number; name?: string } | null | undefined;

export function authErrorMessage(error: AuthLikeError, t: TFunc): string {
  const code = error?.code ?? "";
  const msg = (error?.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return t("authErr.invalidCredentials");
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) return t("authErr.emailNotConfirmed");
  if (code.startsWith("over_") || error?.status === 429 || msg.includes("rate limit") || msg.includes("too many")) return t("authErr.rateLimited");
  if (code === "weak_password" || msg.includes("password should be")) return t("authErr.weakPassword");
  if (code === "same_password" || msg.includes("different from the old password")) return t("authErr.samePassword");
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered")) return t("authErr.emailTaken");
  if (error?.name === "AuthRetryableFetchError" || msg.includes("network request failed") || msg.includes("failed to fetch")) return t("authErr.network");
  return t("authErr.generic");
}
