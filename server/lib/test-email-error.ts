import type { TestEmailErrorCode } from "@shared/test-email";

// Never return SMTP response text: it can contain addresses or credentials.
export function classifyTestEmailError(error: unknown): TestEmailErrorCode {
  const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
  if (code === "ETIMEDOUT" || code === "ESOCKETTIMEDOUT") return "timeout";
  if (code === "EAUTH") return "auth";
  if (["ECONNECTION", "ECONNREFUSED", "ECONNRESET", "ESOCKET", "ENOTFOUND", "EAI_AGAIN", "EDNS"].includes(String(code))) return "connection";
  if (["ETLS", "CERT_HAS_EXPIRED", "DEPTH_ZERO_SELF_SIGNED_CERT",
    "ERR_TLS_CERT_ALTNAME_INVALID", "ERR_SSL_WRONG_VERSION_NUMBER"].includes(String(code))) return "tls";
  if (code === "EENVELOPE" || code === "EMESSAGE") return "rejected";
  return "failed";
}
