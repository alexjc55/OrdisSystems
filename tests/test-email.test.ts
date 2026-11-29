import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import net, { type Socket } from "node:net";
import { test } from "node:test";
import { EmailService, TEST_SMTP_TIMEOUTS } from "../server/email-service";
import { classifyTestEmailError } from "../server/lib/test-email-error";
import { requestTestEmail, TestEmailError } from "../client/src/lib/test-email";
import { testEmailErrorCodes } from "../shared/test-email";

test("test-email client accepts JSON confirmation and sends the expected authenticated request", async () => {
  await requestTestEmail("recipient@example.invalid", { fetch: async (url, init) => {
    assert.equal(url, "/api/test-email");
    assert.equal(init?.credentials, "include");
    assert.equal(init?.method, "POST");
    assert.deepEqual(JSON.parse(String(init?.body)), { toEmail: "recipient@example.invalid" });
    return Response.json({ success: true });
  } });
});

for (const [status, text, expected] of [
  [504, "<html>Gateway timeout private upstream data</html>", "timeout"],
  [502, "Bad Gateway", "gateway"],
  [500, "", "failed"],
  [200, "<html>Sign in</html>", "response"],
  [200, "{broken", "response"],
  [200, "null", "response"],
  [200, '{"success":false}', "response"],
  [401, "<html>Sign in</html>", "permission"],
  [403, "", "permission"],
  [400, '{"success":false,"code":"auth","detail":"private-password"}', "auth"],
  [500, '{"code":"private-password","message":"private-password"}', "failed"],
] as const) {
  test(`test-email client handles ${status} ${expected} without parsing or exposing raw bodies`, async () => {
    await assert.rejects(requestTestEmail("recipient@example.invalid", {
      fetch: async () => new Response(text, { status }),
    }), error => error instanceof TestEmailError && error.code === expected &&
      !error.message.includes("private"));
  });
}

test("test-email client bounds even a stalled response body and clears its wait", async () => {
  let aborted = false;
  await assert.rejects(requestTestEmail("recipient@example.invalid", {
    timeoutMs: 25,
    fetch: async (_url, init) => ({
      status: 200, ok: true,
      text: () => new Promise<string>((_resolve, reject) => {
        init!.signal!.addEventListener("abort", () => { aborted = true; reject(new Error("Aborted")); });
      }),
    } as Response),
  }), error => error instanceof TestEmailError && error.code === "timeout");
  assert.equal(aborted, true);
});

test("test-email client handles a dropped network connection", async () => {
  await assert.rejects(requestTestEmail("recipient@example.invalid", {
    fetch: async () => { throw new TypeError("private network diagnostic"); },
  }), error => error instanceof TestEmailError && error.code === "network");
});

test("SMTP diagnostics expose only fixed error codes", () => {
  for (const [code, expected] of [
    ["ETIMEDOUT", "timeout"], ["EAUTH", "auth"], ["ECONNREFUSED", "connection"],
    ["EDNS", "connection"], ["ETLS", "tls"], ["EENVELOPE", "rejected"],
    ["EMESSAGE", "rejected"], ["unexpected-private-code", "failed"],
  ]) {
    assert.equal(classifyTestEmailError({ code, message: "private-password", response: "private response" }), expected);
  }
  assert.equal(classifyTestEmailError(null), "failed");
  assert.ok(TEST_SMTP_TIMEOUTS.connectionTimeout <= 8000);
  assert.ok(TEST_SMTP_TIMEOUTS.greetingTimeout <= 8000);
  assert.ok(TEST_SMTP_TIMEOUTS.socketTimeout <= 10000);
});

test("test-email diagnostics and success messages exist in all four languages", () => {
  for (const language of ["ru", "en", "he", "ar"]) {
    const strings = JSON.parse(readFileSync(`client/src/locales/${language}/admin.json`, "utf8")).storeSettings;
    for (const code of testEmailErrorCodes) assert.ok(strings.emailTestErrors[code]?.length > 10);
    assert.ok(strings.emailTestSuccess && strings.emailTestSuccessTitle && strings.emailTestErrorTitle);
  }
});

const params = {
  from: "sender@example.invalid", fromName: "Fixture", to: "recipient@example.invalid",
  subject: "Local-only SMTP test", text: "Synthetic test message", sensitive: true,
};
const shortTimeouts = { dnsTimeout: 300, connectionTimeout: 300, greetingTimeout: 300, socketTimeout: 300 };

async function smtpFixture(mode: "accept" | "auth" | "greeting-timeout" | "data-timeout") {
  const sockets = new Set<Socket>();
  let accepted = 0;
  const server = net.createServer(socket => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => {});
    if (mode === "greeting-timeout") return;
    socket.setEncoding("utf8");
    socket.write("220 fixture ESMTP\r\n");
    let buffer = "", data = false;
    socket.on("data", chunk => {
      buffer += chunk;
      while (buffer.includes("\r\n")) {
        const end = buffer.indexOf("\r\n");
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (data) {
          if (line !== ".") continue;
          data = false;
          if (mode !== "data-timeout") { accepted++; socket.write("250 Accepted\r\n"); }
        } else if (/^EHLO|^HELO/.test(line)) socket.write("250-fixture\r\n250 AUTH PLAIN LOGIN\r\n");
        else if (/^AUTH/.test(line)) socket.write("535 Invalid credentials\r\n");
        else if (/^MAIL FROM|^RCPT TO/.test(line)) socket.write("250 OK\r\n");
        else if (line === "DATA") { data = true; socket.write("354 End with dot\r\n"); }
        else if (line === "QUIT") socket.end("221 Bye\r\n");
      }
    });
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return {
    settings: { useSendgrid: false, smtpHost: "127.0.0.1", smtpPort: address.port,
      ...(mode === "auth" ? { smtpUser: "synthetic-user", smtpPassword: "synthetic-password" } : {}) },
    get accepted() { return accepted; },
    get connections() { return sockets.size; },
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>(resolve => server.close(() => resolve()));
    },
  };
}

for (const mode of ["accept", "auth", "greeting-timeout", "data-timeout"] as const) {
  test(`real local SMTP: ${mode}`, { timeout: 5000 }, async () => {
    const fixture = await smtpFixture(mode);
    try {
      const sender = new EmailService(shortTimeouts);
      await sender.updateSettings(fixture.settings);
      if (mode === "accept") {
        assert.equal(await sender.sendEmail(params), true);
        assert.equal(fixture.accepted, 1);
      } else {
        const start = Date.now();
        await assert.rejects(sender.sendEmail(params), error =>
          classifyTestEmailError(error) === (mode === "auth" ? "auth" : "timeout"));
        assert.ok(Date.now() - start < 2500, "SMTP must not wait for Nodemailer's multi-minute defaults");
        assert.equal(fixture.accepted, 0);
        await new Promise(resolve => setTimeout(resolve, 30));
        assert.equal(fixture.connections, 0, "Timed-out/rejected SMTP sockets must actually close");
      }
    } finally { await fixture.close(); }
  });
}

test("test delivery does not replace the normal sender's SMTP configuration", { timeout: 5000 }, async () => {
  const ordinary = await smtpFixture("accept");
  const diagnostic = await smtpFixture("auth");
  try {
    const sender = new EmailService(shortTimeouts);
    await sender.updateSettings(ordinary.settings);
    await assert.rejects(sender.sendTestEmail(params, diagnostic.settings),
      error => classifyTestEmailError(error) === "auth");
    assert.equal(await sender.sendEmail(params), true);
    assert.equal(ordinary.accepted, 1);
    assert.equal(diagnostic.accepted, 0);
  } finally { await ordinary.close(); await diagnostic.close(); }
});
