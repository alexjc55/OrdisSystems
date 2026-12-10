// Isolated Chromium drag-and-drop coverage for HomeBlocksEditor (@dnd-kit):
// 1. Desktop mouse drag-and-drop via PointerSensor (real CDP mouse events)
// 2. Mobile touch drag-and-drop via TouchSensor on a narrow 390x844 viewport
// Run: npm run test:home-blocks-dnd
import assert from "node:assert/strict";
import { test } from "node:test";
import { launchChromium } from "./helpers/chromium-session";
import { createHomeBlocksHarness, FIXTURE_PHOTOS } from "./helpers/home-blocks-harness";

const SKIP = process.env.HOME_BLOCKS_BROWSER_TESTS !== "1";

async function openVisualsTab(page: Awaited<ReturnType<Awaited<ReturnType<typeof launchChromium>>["page"]>>) {
  await page.navigate("/?view=theme-manager&lang=ru");
  await page.wait("window.fixtureReady && document.body.innerText.includes('Основная тема')");
  await page.evaluate(`(() => {
    const btn = document.querySelector('[data-testid="theme-edit-theme_active_fixture"]');
    if (!btn) throw new Error('Edit theme button not found');
    btn.click();
  })()`);
  await page.wait("!!document.querySelector('[role=\"dialog\"]')");
  await page.evaluate(`(() => {
    const tab = [...document.querySelectorAll('[role="tab"]')]
      .find(t => /Визуал|Visual/i.test(t.textContent || ''));
    if (!tab) throw new Error('Visuals tab not found');
    tab.click();
  })()`);
  await page.wait("document.querySelectorAll('[data-block-id]').length === 5");
}

test(
  "HomeBlocksEditor drag-and-drop works via mouse PointerSensor and mobile TouchSensor",
  { skip: SKIP, timeout: 180000 },
  async (t) => {
    const harness = await createHomeBlocksHarness();
    let browser: Awaited<ReturnType<typeof launchChromium>> | undefined;

    try {
      browser = await launchChromium();

      await t.test("desktop pointer drag-and-drop reorders blocks in draft and persists to Home storefront", async () => {
        harness.reset("ru", { aboutUsPhotos: [FIXTURE_PHOTOS[0]] });

        const adminPage = await browser!.page(harness.origin, [], {
          viewport: { width: 1280, height: 900 },
        });
        try {
          await openVisualsTab(adminPage);

          const beforeOrder = (await adminPage.evaluate(
            "[...document.querySelectorAll('[data-block-id]')].map(el => el.getAttribute('data-block-id'))"
          )) as string[];
          assert.deepEqual(beforeOrder, [
            "categories",
            "special_offers",
            "about_us",
            "info_blocks",
            "bottom_banners",
          ]);

          // Drag bottom_banners handle onto categories card using real mouse pointer events
          await adminPage.dragPointer(
            '[data-block-id="bottom_banners"] button[aria-label*="Перетащить"]',
            '[data-block-id="categories"]',
            16
          );

          await adminPage.wait(
            "document.querySelectorAll('[data-block-id]')[0]?.getAttribute('data-block-id') === 'bottom_banners'"
          );

          const draftOrder = (await adminPage.evaluate(
            "[...document.querySelectorAll('[data-block-id]')].map(el => el.getAttribute('data-block-id'))"
          )) as string[];
          assert.equal(draftOrder[0], "bottom_banners", "bottom_banners must move to first position in draft");

          // Save theme and verify payload
          const prevSaves = harness.themeUpdates.length;
          await adminPage.evaluate(`(() => {
            const dialog = document.querySelector('[role="dialog"]');
            const submit = dialog?.querySelector('button[type="submit"]');
            if (!submit) throw new Error('Save button not found');
            submit.click();
          })()`);
          await adminPage.wait(() => harness.themeUpdates.length === prevSaves + 1);
          assert.equal(harness.themeUpdates[prevSaves].homeBlockOrder[0], "bottom_banners");
        } finally {
          await adminPage.close();
        }

        // Verify Home storefront renders bottom_banners first
        const homePage = await browser!.page(harness.origin, [], {
          viewport: { width: 1280, height: 900 },
        });
        try {
          await homePage.navigate("/?view=home&lang=ru");
          await homePage.wait("window.fixtureReady && document.querySelectorAll('[data-home-block]').length === 4");
          const renderedOrder = (await homePage.evaluate(
            "[...document.querySelectorAll('[data-home-block]')].map(el => el.getAttribute('data-home-block'))"
          )) as string[];
          assert.equal(renderedOrder[0], "bottom_banners", "Storefront must render dragged block first");
        } finally {
          await homePage.close();
        }
      });

      await t.test("mobile touch drag-and-drop works on 390x844 viewport and persists to Home storefront", async () => {
        harness.reset("ru", { aboutUsPhotos: [FIXTURE_PHOTOS[0]] });

        const mobileAdmin = await browser!.page(harness.origin, [], {
          viewport: { width: 390, height: 844, mobile: true },
        });
        try {
          await openVisualsTab(mobileAdmin);

          // Ensure touch drag handles are visible and sized on mobile width
          const handleRect = (await mobileAdmin.evaluate(`(() => {
            const el = document.querySelector('[data-block-id="info_blocks"] button[aria-label*="Перетащить"]');
            const r = el?.getBoundingClientRect();
            return r ? { width: r.width, height: r.height } : null;
          })()`)) as { width: number; height: number } | null;
          assert.ok(handleRect && handleRect.width > 0 && handleRect.height > 0, "Touch drag handle must be visible on mobile");

          // Hold (>150ms TouchSensor delay) and drag info_blocks handle onto categories card
          await mobileAdmin.dragTouch(
            '[data-block-id="info_blocks"] button[aria-label*="Перетащить"]',
            '[data-block-id="categories"]',
            220,
            16
          );

          await mobileAdmin.wait(
            "document.querySelectorAll('[data-block-id]')[0]?.getAttribute('data-block-id') === 'info_blocks'"
          );

          const draftOrder = (await mobileAdmin.evaluate(
            "[...document.querySelectorAll('[data-block-id]')].map(el => el.getAttribute('data-block-id'))"
          )) as string[];
          assert.equal(draftOrder[0], "info_blocks", "info_blocks must move to top after mobile touch drag");

          const prevSaves = harness.themeUpdates.length;
          await mobileAdmin.evaluate(`(() => {
            const dialog = document.querySelector('[role="dialog"]');
            const submit = dialog?.querySelector('button[type="submit"]');
            if (!submit) throw new Error('Save button not found');
            submit.click();
          })()`);
          await mobileAdmin.wait(() => harness.themeUpdates.length === prevSaves + 1);
          assert.equal(harness.themeUpdates[prevSaves].homeBlockOrder[0], "info_blocks");
          assert.equal(harness.state.theme.infoBlocksPosition, "top");
        } finally {
          await mobileAdmin.close();
        }

        // Verify mobile storefront renders info_blocks before categories
        const mobileHome = await browser!.page(harness.origin, [], {
          viewport: { width: 390, height: 844, mobile: true },
        });
        try {
          await mobileHome.navigate("/?view=home&lang=ru");
          await mobileHome.wait("window.fixtureReady && document.querySelectorAll('[data-home-block]').length === 4");
          const renderedOrder = (await mobileHome.evaluate(
            "[...document.querySelectorAll('[data-home-block]')].map(el => el.getAttribute('data-home-block'))"
          )) as string[];
          assert.equal(renderedOrder[0], "info_blocks", "Mobile storefront must render info_blocks first");
          assert.ok(
            renderedOrder.indexOf("info_blocks") < renderedOrder.indexOf("categories"),
            "info_blocks must precede categories"
          );
        } finally {
          await mobileHome.close();
        }
      });
    } finally {
      if (browser) await browser.close();
      await harness.close();
    }
  }
);
