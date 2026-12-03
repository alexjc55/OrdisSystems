import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import type { Server } from "node:http";
import express from "express";

if (process.env.PASSWORD_TEST_CLUSTER !== "isolated" ||
    !process.env.PGHOST?.startsWith("/tmp/password-tests.")) {
  throw new Error("Only run via npm run test:passwords (disposable database required)");
}

// Synthetic credentials, used only inside the disposable test process.
const username = "env-admin-fixture";
const password = "Fixture-only-password-42!";
let server: Server;
let baseUrl: string;
let pool: any;
let storage: typeof import("../server/storage").storage;

before(async () => {
  process.env.SUPER_ADMIN_LOGIN = username;
  process.env.SUPER_ADMIN_PASSWORD = password;
  const { getPool, getDB } = await import("../server/db");
  pool = await getPool();
  await pool.query(`CREATE TABLE IF NOT EXISTS "session" (
    sid varchar PRIMARY KEY, sess json NOT NULL, expire timestamp NOT NULL
  )`);
  ({ storage } = await import("../server/storage"));
  const { setupAuth } = await import("../server/auth");
  const { ensureInitialStoreSettings } = await import("../server/initial-store-settings");
  await ensureInitialStoreSettings(await getDB(), { REPLIT_APP_URL: "https://fixture.example.invalid" });

  const app = express();
  app.use(express.json());
  setupAuth(app);
  for (const path of [
    "../server/routes/admin/settings.routes",
    "../server/routes/admin/themes.routes",
    "../server/routes/admin/orders.routes",
    "../server/routes/catalog.routes",
    "../server/routes/integrations/barcode.routes",
    "../server/routes/integrations/catalog-import.routes",
  ]) {
    app.use("/api", (await import(path)).default);
  }
  await new Promise<void>(resolve => { server = app.listen(0, "127.0.0.1", resolve); });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
      server.closeAllConnections();
    });
  }
  await pool?.end();
});

async function request(path: string, method = "GET", cookie?: string, body?: unknown) {
  return fetch(`${baseUrl}/api${path}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

async function login(loginName = username, loginPassword = password) {
  const response = await request("/login", "POST", undefined, {
    username: loginName, password: loginPassword,
  });
  assert.equal(response.status, 200);
  const user = await response.json();
  assert.equal("password" in user, false);
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  return cookie;
}

test("environment administrator saves barcode settings across real Passport session requests without a database user", async () => {
  const cookie = await login();
  const auth = await request("/auth/user", "GET", cookie);
  assert.equal(auth.status, 200);
  assert.equal((await auth.json()).role, "admin");
  assert.equal(await storage.getUser("__superadmin__"), undefined);

  for (const barcodeSystemEnabled of [true, false]) {
    const response = await request("/settings", "PUT", cookie, { barcodeSystemEnabled });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).barcodeSystemEnabled, barcodeSystemEnabled);
    assert.equal((await storage.getStoreSettings())?.barcodeSystemEnabled, barcodeSystemEnabled);
  }

  const barcode = await request("/admin/barcode/config", "PUT", cookie, {
    enabled: true, productCodeStart: 1, productCodeEnd: 5,
    weightStart: 6, weightEnd: 10, weightUnit: "g",
  });
  assert.equal(barcode.status, 200);
  assert.equal((await barcode.json()).config.enabled, true);
  assert.equal(await storage.getUser("__superadmin__"), undefined);
});

test("environment administrator reaches theme, order, catalog and import administrative handlers", async () => {
  const cookie = await login();
  for (const path of ["/admin/themes", "/admin/orders", "/admin/products"]) {
    assert.equal((await request(path, "GET", cookie)).status, 200, path);
  }
  // These requests must reach input validation, not fail authorization.
  const invalidTheme = await request("/admin/themes", "POST", cookie, {});
  assert.equal(invalidTheme.status, 400);
  const invalidImport = await request("/admin/catalog-import/parse-raw", "POST", cookie, {});
  assert.equal(invalidImport.status, 400);
  const token = await request("/settings/regenerate-feed-token", "POST", cookie, {});
  assert.equal(token.status, 200);

  await storage.updateStoreSettings({ paymentProviderConfig: {
    active: "none", grow: { apiKey: "fixture-private-configuration" },
  } } as any);
  const settings = await request("/settings", "GET", cookie);
  assert.equal(settings.status, 200);
  assert.equal((await settings.json()).paymentProviderConfig.grow.apiKey, "fixture-private-configuration");
});

test("ordinary administrators retain access, while workers, customers and anonymous requests cannot save settings", async () => {
  const { hashPassword } = await import("../server/password-hash");
  for (const role of ["admin", "worker", "customer"] as const) {
    const name = `super-access-${role}`;
    await storage.createUser({
      username: name, password: await hashPassword(password), role,
    });
    const cookie = await login(name);
    const expected = role === "admin" ? 200 : 403;
    const original = (await storage.getStoreSettings())!.barcodeSystemEnabled;
    for (const [path, body] of [
      ["/settings", { barcodeSystemEnabled: !original }],
      ["/admin/barcode/config", { enabled: !original, productCodeStart: 1,
        productCodeEnd: 5, weightStart: 6, weightEnd: 10, weightUnit: "g" }],
    ] as const) {
      assert.equal((await request(path, "PUT", cookie, body)).status, expected, `${role} ${path}`);
    }
    if (role !== "admin") {
      assert.equal((await storage.getStoreSettings())!.barcodeSystemEnabled, original);
      assert.equal((await request("/admin/themes", "GET", cookie)).status, 403);
      assert.equal((await request("/admin/catalog-import/parse-raw", "POST", cookie, {})).status, 403);
    }
  }
  assert.equal((await request("/settings", "PUT", undefined, { barcodeSystemEnabled: false })).status, 401);
  assert.equal((await request("/admin/themes")).status, 401);
  const rejected = await request("/login", "POST", undefined, { username, password: "wrong-password" });
  assert.equal(rejected.status, 401);
});
