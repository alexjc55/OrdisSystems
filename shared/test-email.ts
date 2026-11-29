export const testEmailErrorCodes = [
  "timeout", "auth", "connection", "tls", "rejected", "failed",
  "disabled", "recipient", "permission", "network", "response", "gateway",
] as const;
export type TestEmailErrorCode = typeof testEmailErrorCodes[number];

export function isTestEmailErrorCode(value: unknown): value is TestEmailErrorCode {
  return typeof value === "string" && (testEmailErrorCodes as readonly string[]).includes(value);
}
