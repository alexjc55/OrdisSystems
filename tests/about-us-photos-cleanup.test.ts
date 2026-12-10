import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import * as fs from "node:fs";
import { createServer } from "node:http";
import * as path from "node:path";
import { test } from "node:test";
import express from "express";
import settingsRouter from "../server/routes/admin/settings.routes";
import { storage } from "../server/storage";
import { deleteUploadFile, getRemovedUploadUrls } from "../server/utils/delete-upload-file";

function createUploadVariantFiles(baseName: string, ext: "jpg" | "png" = "jpg") {
  const dirs = [
    path.join(process.cwd(), "uploads", "images"),
    path.join(process.cwd(), "uploads", "optimized"),
    path.join(process.cwd(), "uploads", "thumbnails"),
  ];
  for (const dir of dirs) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const originalFile = path.join(process.cwd(), "uploads", "images", `${baseName}.${ext}`);
  const optimizedFile = path.join(process.cwd(), "uploads", "optimized", `${baseName}.${ext}`);
  const thumbnailFile = path.join(process.cwd(), "uploads", "thumbnails", `${baseName}.jpg`);

  fs.writeFileSync(originalFile, "original");
  fs.writeFileSync(optimizedFile, "optimized");
  fs.writeFileSync(thumbnailFile, "thumb");

  return {
    url: `/uploads/optimized/${baseName}.${ext}`,
    files: [originalFile, optimizedFile, thumbnailFile],
  };
}

function cleanupFiles(files: string[]) {
  for (const file of files) {
    try {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch {
      // ignore cleanup errors
    }
  }
}

test("getRemovedUploadUrls returns only removed local /uploads/ URLs", () => {
  assert.deepEqual(
    getRemovedUploadUrls(
      ["/uploads/optimized/a.jpg", "/uploads/optimized/b.jpg", "https://example.com/c.jpg"],
      ["/uploads/optimized/a.jpg"]
    ),
    ["/uploads/optimized/b.jpg"]
  );

  // Reordering does not mark any photo as removed
  assert.deepEqual(
    getRemovedUploadUrls(
      ["/uploads/optimized/a.jpg", "/uploads/optimized/b.jpg"],
      ["/uploads/optimized/b.jpg", "/uploads/optimized/a.jpg"]
    ),
    []
  );

  // Duplicate entries: keep if at least one remains, deduplicate if all removed
  assert.deepEqual(
    getRemovedUploadUrls(
      ["/uploads/optimized/a.jpg", "/uploads/optimized/a.jpg"],
      ["/uploads/optimized/a.jpg"]
    ),
    []
  );
  assert.deepEqual(
    getRemovedUploadUrls(
      ["/uploads/optimized/a.jpg", "/uploads/optimized/a.jpg"],
      []
    ),
    ["/uploads/optimized/a.jpg"]
  );

  // Null / undefined handling
  assert.deepEqual(getRemovedUploadUrls(null, []), []);
  assert.deepEqual(getRemovedUploadUrls(undefined, []), []);
  assert.deepEqual(
    getRemovedUploadUrls(["/uploads/optimized/a.jpg"], null),
    ["/uploads/optimized/a.jpg"]
  );
});

test("deleteUploadFile blocks path traversal outside uploads/", () => {
  const sentinel = path.join(process.cwd(), "package.json");
  assert.equal(fs.existsSync(sentinel), true);
  deleteUploadFile("/uploads/../package.json");
  assert.equal(fs.existsSync(sentinel), true);
});

test("PUT /api/settings deletes removed aboutUsPhotos from disk and preserves kept photos", async () => {
  const id = randomUUID().slice(0, 8);
  const kept = createUploadVariantFiles(`test-about-kept-${id}`, "jpg");
  const removed = createUploadVariantFiles(`test-about-removed-${id}`, "png");
  const externalUrl = "https://cdn.example.com/about-external.jpg";

  const origGetStoreSettings = storage.getStoreSettings.bind(storage);
  const origUpdateStoreSettings = storage.updateStoreSettings.bind(storage);

  let currentSettings: any = {
    id: 1,
    storeName: "Test Store",
    aboutUsPhotos: [kept.url, removed.url, externalUrl],
  };
  let failNextUpdate = false;

  (storage as any).getStoreSettings = async () => currentSettings;
  (storage as any).updateStoreSettings = async (data: any) => {
    if (failNextUpdate) {
      failNextUpdate = false;
      throw new Error("Simulated DB failure");
    }
    currentSettings = { ...currentSettings, ...data };
    return currentSettings;
  };

  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    req.isAuthenticated = () => true;
    req.user = { id: 1, role: "admin" };
    next();
  });
  app.use("/api", settingsRouter);

  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = (server.address() as { port: number }).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Invalid payload must NOT delete any files
    const invalidRes = await fetch(`${baseUrl}/api/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aboutUsPhotos: "not-an-array" }),
    });
    assert.equal(invalidRes.status, 400);
    for (const file of [...kept.files, ...removed.files]) {
      assert.equal(fs.existsSync(file), true, `Expected ${file} to survive invalid PUT`);
    }

    // 2. DB error must NOT delete any files
    failNextUpdate = true;
    const dbErrRes = await fetch(`${baseUrl}/api/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aboutUsPhotos: [kept.url] }),
    });
    assert.equal(dbErrRes.status, 500);
    for (const file of [...kept.files, ...removed.files]) {
      assert.equal(fs.existsSync(file), true, `Expected ${file} to survive failed DB update`);
    }

    // 3. Partial PUT omitting aboutUsPhotos must NOT delete any files
    const partialRes = await fetch(`${baseUrl}/api/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storeName: "Renamed Store" }),
    });
    assert.equal(partialRes.status, 200);
    for (const file of [...kept.files, ...removed.files]) {
      assert.equal(fs.existsSync(file), true, `Expected ${file} to survive partial PUT`);
    }

    // 4. Removing one photo and external URL deletes only the removed local photo's files
    const removeRes = await fetch(`${baseUrl}/api/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aboutUsPhotos: [kept.url] }),
    });
    assert.equal(removeRes.status, 200);
    const updated = await removeRes.json();
    assert.deepEqual(updated.aboutUsPhotos, [kept.url]);

    for (const file of removed.files) {
      assert.equal(fs.existsSync(file), false, `Expected removed file ${file} to be deleted`);
    }
    for (const file of kept.files) {
      assert.equal(fs.existsSync(file), true, `Expected kept file ${file} to remain`);
    }
  } finally {
    (storage as any).getStoreSettings = origGetStoreSettings;
    (storage as any).updateStoreSettings = origUpdateStoreSettings;
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
      server.closeAllConnections();
    });
    cleanupFiles([...kept.files, ...removed.files]);
  }
});
