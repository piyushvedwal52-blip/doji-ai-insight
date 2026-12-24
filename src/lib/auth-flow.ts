/** Allow only same-origin app paths; never bounce back to the sign-in page. */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\r\n]/.test(value)) return "/";
  try {
    const url = new URL(value, "https://doji.invalid");
    if (url.origin !== "https://doji.invalid" || url.pathname === "/auth" || url.pathname === "/reset-password") return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return "/"; }
}

/** Never expose the provider's account-existence or internal error messages. */
export function authErrorMessage(cause: unknown, step: "send" | "verify"): string {
  const failure = cause as { status?: number; code?: string } | null;
  if (failure?.status === 429 || failure?.code === "over_email_send_rate_limit" || failure?.code === "over_request_rate_limit") return "Please wait a minute and try again";
  if (step === "verify") return "That code is incorrect or has expired. Please try again or request a new code.";
  return "Could not send a code right now. Please try again.";
}