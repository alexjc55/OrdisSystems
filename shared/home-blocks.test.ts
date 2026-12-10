import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_HOME_BLOCK_ORDER_BOTTOM,
  DEFAULT_HOME_BLOCK_ORDER_TOP,
  HOME_BLOCK_IDS,
  deriveInfoBlocksPosition,
  resolveHomeBlockOrder,
  sanitizeHomeBlockOrder,
} from "./home-blocks";

test("resolveHomeBlockOrder preserves legacy top position when homeBlockOrder is null", () => {
  assert.deepEqual(
    resolveHomeBlockOrder(null, "top"),
    DEFAULT_HOME_BLOCK_ORDER_TOP,
  );
  assert.deepEqual(
    resolveHomeBlockOrder(undefined, undefined),
    DEFAULT_HOME_BLOCK_ORDER_TOP,
  );
});

test("resolveHomeBlockOrder preserves legacy bottom position when homeBlockOrder is null", () => {
  assert.deepEqual(
    resolveHomeBlockOrder(null, "bottom"),
    DEFAULT_HOME_BLOCK_ORDER_BOTTOM,
  );
  assert.deepEqual(
    resolveHomeBlockOrder([], "bottom"),
    DEFAULT_HOME_BLOCK_ORDER_BOTTOM,
  );
});

test("resolveHomeBlockOrder preserves explicit order and appends missing blocks", () => {
  const resolved = resolveHomeBlockOrder(
    ["about_us", "categories", "special_offers"],
    "top",
  );
  assert.deepEqual(resolved, [
    "about_us",
    "categories",
    "special_offers",
    "info_blocks",
    "bottom_banners",
  ]);
});

test("resolveHomeBlockOrder drops invalid/duplicate IDs and keeps every canonical block once", () => {
  const resolved = resolveHomeBlockOrder(
    ["unknown_block", "about_us", "about_us", 42, "bottom_banners"],
    "bottom",
  );
  assert.equal(resolved.length, HOME_BLOCK_IDS.length);
  assert.equal(resolved[0], "about_us");
  assert.equal(resolved[1], "bottom_banners");
  assert.equal(new Set(resolved).size, HOME_BLOCK_IDS.length);
});

test("deriveInfoBlocksPosition reflects whether info_blocks precedes categories", () => {
  assert.equal(
    deriveInfoBlocksPosition(["info_blocks", "categories", "special_offers", "about_us", "bottom_banners"]),
    "top",
  );
  assert.equal(
    deriveInfoBlocksPosition(["categories", "about_us", "info_blocks", "special_offers", "bottom_banners"]),
    "bottom",
  );
});

test("sanitizeHomeBlockOrder returns null for empty or fully invalid inputs", () => {
  assert.equal(sanitizeHomeBlockOrder(null), null);
  assert.equal(sanitizeHomeBlockOrder([]), null);
  assert.equal(sanitizeHomeBlockOrder(["not_a_block"]), null);
  assert.deepEqual(sanitizeHomeBlockOrder(["bottom_banners", "about_us"]), [
    "bottom_banners",
    "about_us",
    "info_blocks",
    "categories",
    "special_offers",
  ]);
});
