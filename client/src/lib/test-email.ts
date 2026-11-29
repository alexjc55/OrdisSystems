import { isTestEmailErrorCode, type TestEmailErrorCode } from "@shared/test-email";

export class TestEmailError extends Error {
  constructor(public readonly code: TestEmailErrorCode) {
    super(code);
    this.name = "TestEmailError";
  }
}

// Proxy errors can be HTML, empty, or malformed JSON. Never display their body.
export async function requestTestEmail(toEmail: string, options: {
  fetch?: typeof fetch; timeoutMs?: number;
} = {}): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 40_000);
  try {
    const response = await (options.fetch ?? fetch)("/api/test-email", {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toEmail }), signal: controller.signal,
    });
    const text = await response.text();
    let body: { success?: unknown; code?: unknown } | undefined;
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed;
    } catch { /* A reverse proxy is not required to return JSON. */ }
    if (response.status === 401 || response.status === 403) throw new TestEmailError("permission");
    if (!response.ok || body?.success !== true) {
      const code = isTestEmailErrorCode(body?.code) ? body.code
        : response.status === 504 || response.status === 408 ? "timeout"
        : response.status === 502 || response.status === 503 ? "gateway"
        : !response.ok ? "failed" : "response";
      throw new TestEmailError(code);
    }
  } catch (error) {
    if (error instanceof TestEmailError) throw error;
    throw new TestEmailError(controller.signal.aborted ? "timeout" : "network");
  } finally { clearTimeout(timeout); }
}
