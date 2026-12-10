// Isolated Chromium interaction coverage for:
// 1. Saving homepage block order in the active theme and rendering the same order on Home
// 2. Cancelling unsaved theme edits without changing the live storefront
// 3. Activating another theme applies its block order and showAboutUs flag without clearing About Us content/photos
// 4. About Us section with 0, 1, and 2+ photos across LTR (ru/en) and RTL (he/ar)
// Run: npm run test:home-blocks
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildActivatedThemeVisualSettings } from "../server/utils/theme-activation";
import { launchChromium } from "./helpers/chromium-session";
import {
  ACTIVE_THEME_ID,
  createHomeBlocksHarness,
  FIXTURE_PHOTOS,
  SECOND_THEME_BLOCK_ORDER,
  SECOND_THEME_ID,
} from "./helpers/home-blocks-harness";

const SKIP = process.env.HOME_BLOCKS_BROWSER_TESTS !== "1";

test(
  "homepage block order editor & About Us gallery browser interactions (LTR + RTL)",
  { skip: SKIP, timeout: 180000 },
  async (t) => {
    const harness = await createHomeBlocksHarness();
    let browser: Awaited<ReturnType<typeof launchChromium>> | undefined;

    try {
      browser = await launchChromium();

      await t.test("saving reordered blocks in active theme updates Home DOM order, and cancel leaves storefront unchanged", async () => {
        harness.reset("ru", {
          aboutUsPhotos: [FIXTURE_PHOTOS[0]],
        });

        // 1. Verify initial legacy bottom order on Home before any theme edit
        const homeBefore = await browser!.page(harness.origin);
        try {
          await homeBefore.navigate("/?view=home&lang=ru");
          await homeBefore.wait("window.fixtureReady && document.querySelectorAll('[data-home-block]').length === 4");
          const initialOrder = (await homeBefore.evaluate(
            "[...document.querySelectorAll('[data-home-block]')].map(el => el.getAttribute('data-home-block'))"
          )) as string[];
          // Legacy bottom order: categories -> special_offers -> info_blocks -> bottom_banners (about_us hidden by default)
          assert.deepEqual(initialOrder, [
            "categories",
            "special_offers",
            "info_blocks",
            "bottom_banners",
          ]);
        } finally {
          await homeBefore.close();
        }

        // 2. Open ThemeManager, edit active theme, reorder blocks + enable about_us, save
        const adminPage = await browser!.page(harness.origin);
        try {
          await adminPage.navigate("/?view=theme-manager&lang=ru");
          await adminPage.wait("window.fixtureReady && document.body.innerText.includes('Основная тема')");

          // Click Edit button on active theme card
          await adminPage.evaluate(`(() => {
            const btn = document.querySelector('[data-testid="theme-edit-theme_active_fixture"]');
            if (!btn) throw new Error('Edit theme button not found');
            btn.click();
          })()`);

          await adminPage.wait("!!document.querySelector('[role=\"dialog\"]')");

          // Switch to Visuals tab
          await adminPage.evaluate(`(() => {
            const tab = [...document.querySelectorAll('[role="tab"]')]
              .find(t => /Визуал|Visual/i.test(t.textContent || ''));
            if (!tab) throw new Error('Visuals tab not found');
            tab.click();
          })()`);

          await adminPage.wait("!!document.querySelector('[data-block-id=\"about_us\"]')");

          // Enable About Us visibility toggle
          await adminPage.evaluate(`(() => {
            const row = document.querySelector('[data-block-id="about_us"]');
            const toggleBtn = row?.querySelector('button[aria-pressed]');
            if (!toggleBtn) throw new Error('About Us visibility button not found');
            toggleBtn.click();
          })()`);

          // Move about_us up twice (from index 2 -> index 0, above categories and special_offers)
          for (let i = 0; i < 2; i++) {
            await adminPage.evaluate(`(() => {
              const row = document.querySelector('[data-block-id="about_us"]');
              const upBtn = row?.querySelector('button[aria-label*="выше"], button[aria-label*="up"]');
              if (!upBtn) throw new Error('Move up button not found');
              upBtn.click();
            })()`);
          }

          // Verify draft list order in editor before saving
          const draftOrder = (await adminPage.evaluate(
            "[...document.querySelectorAll('[data-block-id]')].map(el => el.getAttribute('data-block-id'))"
          )) as string[];
          assert.equal(draftOrder[0], "about_us", "about_us should be first in draft order");

          // Save changes
          const prevSaves = harness.themeUpdates.length;
          await adminPage.evaluate(`(() => {
            const dialog = document.querySelector('[role="dialog"]');
            const submit = dialog?.querySelector('button[type="submit"]');
            if (!submit) throw new Error('Save theme button not found');
            submit.click();
          })()`);

          await adminPage.wait(() => harness.themeUpdates.length === prevSaves + 1);
          assert.equal(harness.themeUpdates[prevSaves].showAboutUs, true);
          assert.equal(harness.themeUpdates[prevSaves].homeBlockOrder[0], "about_us");

          // 3. Re-open Edit dialog, make draft changes, and click Cancel — must NOT save
          await adminPage.wait("!document.querySelector('[role=\"dialog\"]')");
          await adminPage.evaluate(`(() => {
            const btn = document.querySelector('[data-testid="theme-edit-theme_active_fixture"]');
            if (!btn) throw new Error('Edit theme button not found on second open');
            btn.click();
          })()`);
          await adminPage.wait("!!document.querySelector('[role=\"dialog\"]')");
          await adminPage.evaluate(`(() => {
            const tab = [...document.querySelectorAll('[role="tab"]')]
              .find(t => /Визуал|Visual/i.test(t.textContent || ''));
            tab.click();
          })()`);
          await adminPage.wait("!!document.querySelector('[data-block-id=\"about_us\"]')");

          // Move about_us down and toggle it off in draft
          await adminPage.evaluate(`(() => {
            const row = document.querySelector('[data-block-id="about_us"]');
            const downBtn = row?.querySelector('button[aria-label*="ниже"], button[aria-label*="down"]');
            downBtn.click();
          })()`);
          await adminPage.evaluate(`(() => {
            const row = document.querySelector('[data-block-id="about_us"]');
            const toggleBtn = row?.querySelector('button[aria-pressed]');
            toggleBtn.click();
          })()`);

          // Click Cancel
          await adminPage.evaluate(`(() => {
            const dialog = document.querySelector('[role="dialog"]');
            const cancelBtn = [...dialog.querySelectorAll('button')]
              .find(b => /Отмена|Cancel/i.test(b.textContent || ''));
            if (!cancelBtn) throw new Error('Cancel button not found');
            cancelBtn.click();
          })()`);
          await adminPage.wait("!document.querySelector('[role=\"dialog\"]')");
          assert.equal(harness.themeUpdates.length, prevSaves + 1, "Cancel must not submit any update");
        } finally {
          await adminPage.close();
        }

        // 4. Verify Home storefront reflects the SAVED order (about_us first) and ignored the cancelled draft
        const homeAfter = await browser!.page(harness.origin);
        try {
          await homeAfter.navigate("/?view=home&lang=ru");
          await homeAfter.wait("window.fixtureReady && document.querySelectorAll('[data-home-block]').length === 5");
          const renderedOrder = (await homeAfter.evaluate(
            "[...document.querySelectorAll('[data-home-block]')].map(el => el.getAttribute('data-home-block'))"
          )) as string[];
          assert.deepEqual(renderedOrder, [
            "about_us",
            "categories",
            "special_offers",
            "info_blocks",
            "bottom_banners",
          ]);
        } finally {
          await homeAfter.close();
        }
      });

      await t.test("activating a second theme applies its block order and showAboutUs flag while preserving About Us content and photos", async () => {
        const savedAboutUs = {
          aboutTitle: "Семейная пекарня",
          aboutTitleEn: "Family Bakery",
          aboutTitleHe: "מאפייה משפחתית",
          aboutTitleAr: "مخبز عائلي",
          aboutTextRu: "Печём свежий хлеб и пироги по семейным рецептам.",
          aboutTextEn: "Baking fresh bread and pies from family recipes.",
          aboutTextHe: "אופים לחם ועוגות טריות לפי מתכונים משפחתיים.",
          aboutTextAr: "نخبز الخبز والفطائر الطازجة بوصفات عائلية.",
          aboutUsPhotos: [...FIXTURE_PHOTOS],
        };

        harness.reset("ru", savedAboutUs);

        // Verify server activation helper syncs layout/visibility fields and never includes About Us content keys
        const secondTheme = harness.state.themes.find((theme) => theme.id === SECOND_THEME_ID);
        assert.ok(secondTheme, "second fixture theme must exist");
        const activationVisualPatch = buildActivatedThemeVisualSettings(secondTheme);
        assert.equal(activationVisualPatch.showAboutUs, true);
        assert.deepEqual(activationVisualPatch.homeBlockOrder, SECOND_THEME_BLOCK_ORDER);
        for (const key of Object.keys(savedAboutUs)) {
          assert.equal(key in activationVisualPatch, false, `activation visual sync must not overwrite ${key}`);
        }

        const assertSavedAboutUsIntact = (stage: string) => {
          for (const [key, expected] of Object.entries(savedAboutUs)) {
            assert.deepEqual(
              harness.state.settings[key],
              expected,
              `${stage}: store settings ${key} must remain untouched`
            );
          }
        };

        // 1. Before switching themes, Theme 1 is active: showAboutUs is false and legacy bottom order is rendered
        const homeBefore = await browser!.page(harness.origin);
        try {
          await homeBefore.navigate("/?view=home&lang=ru");
          await homeBefore.wait("window.fixtureReady && document.querySelectorAll('[data-home-block]').length === 4");
          const beforeOrder = (await homeBefore.evaluate(
            "[...document.querySelectorAll('[data-home-block]')].map(el => el.getAttribute('data-home-block'))"
          )) as string[];
          assert.deepEqual(beforeOrder, [
            "categories",
            "special_offers",
            "info_blocks",
            "bottom_banners",
          ]);
        } finally {
          await homeBefore.close();
        }

        // 2. Activate Theme 2 in ThemeManager (has showAboutUs: true and SECOND_THEME_BLOCK_ORDER)
        const adminPage = await browser!.page(harness.origin);
        try {
          await adminPage.navigate("/?view=theme-manager&lang=ru");
          await adminPage.wait(
            `window.fixtureReady && !!document.querySelector('[data-testid="theme-activate-${SECOND_THEME_ID}"]')`
          );

          await adminPage.evaluate(`(() => {
            const btn = document.querySelector('[data-testid="theme-activate-${SECOND_THEME_ID}"]');
            if (!btn) throw new Error('Activate button for second theme not found');
            btn.click();
          })()`);

          await adminPage.wait(() => harness.themeActivations.length === 1);
          assert.equal(harness.themeActivations[0], SECOND_THEME_ID);
          // After refetch, Theme 2 is active and Theme 1 now shows the activate button
          await adminPage.wait(
            `!!document.querySelector('[data-testid="theme-activate-${ACTIVE_THEME_ID}"]') && !document.querySelector('[data-testid="theme-activate-${SECOND_THEME_ID}"]')`
          );
        } finally {
          await adminPage.close();
        }

        assertSavedAboutUsIntact("after activating Theme 2");

        // 3. Home storefront now renders Theme 2's block order and displays the preserved About Us text and photos
        const homeAfterSecond = await browser!.page(harness.origin);
        try {
          await homeAfterSecond.navigate("/?view=home&lang=ru");
          await homeAfterSecond.wait("window.fixtureReady && document.querySelectorAll('[data-home-block]').length === 5");
          const secondOrder = (await homeAfterSecond.evaluate(
            "[...document.querySelectorAll('[data-home-block]')].map(el => el.getAttribute('data-home-block'))"
          )) as string[];
          assert.deepEqual(secondOrder, SECOND_THEME_BLOCK_ORDER);

          const renderedHeading = await homeAfterSecond.evaluate(
            "document.querySelector('[data-home-block=\"about_us\"] h2')?.textContent?.trim()"
          );
          const renderedBody = await homeAfterSecond.evaluate(
            "document.querySelector('[data-home-block=\"about_us\"]')?.textContent || ''"
          );
          const renderedPhotos = (await homeAfterSecond.evaluate(
            "[...document.querySelectorAll('[data-home-block=\"about_us\"] img')].map(img => img.getAttribute('src'))"
          )) as string[];

          assert.equal(renderedHeading, savedAboutUs.aboutTitle);
          assert.ok(String(renderedBody).includes(savedAboutUs.aboutTextRu), "About Us body text must remain intact");
          assert.deepEqual(renderedPhotos, savedAboutUs.aboutUsPhotos);
        } finally {
          await homeAfterSecond.close();
        }

        // 4. Switch back to Theme 1 (showAboutUs: false, legacy bottom order) and verify About Us data is still preserved
        const adminPageBack = await browser!.page(harness.origin);
        try {
          await adminPageBack.navigate("/?view=theme-manager&lang=ru");
          await adminPageBack.wait(
            `window.fixtureReady && !!document.querySelector('[data-testid="theme-activate-${ACTIVE_THEME_ID}"]')`
          );

          await adminPageBack.evaluate(`(() => {
            const btn = document.querySelector('[data-testid="theme-activate-${ACTIVE_THEME_ID}"]');
            if (!btn) throw new Error('Activate button for first theme not found');
            btn.click();
          })()`);

          await adminPageBack.wait(() => harness.themeActivations.length === 2);
          assert.equal(harness.themeActivations[1], ACTIVE_THEME_ID);
          await adminPageBack.wait(
            `!!document.querySelector('[data-testid="theme-activate-${SECOND_THEME_ID}"]') && !document.querySelector('[data-testid="theme-activate-${ACTIVE_THEME_ID}"]')`
          );
        } finally {
          await adminPageBack.close();
        }

        assertSavedAboutUsIntact("after switching back to Theme 1");

        const homeAfterFirst = await browser!.page(harness.origin);
        try {
          await homeAfterFirst.navigate("/?view=home&lang=ru");
          await homeAfterFirst.wait("window.fixtureReady && document.querySelectorAll('[data-home-block]').length === 4");
          const restoredOrder = (await homeAfterFirst.evaluate(
            "[...document.querySelectorAll('[data-home-block]')].map(el => el.getAttribute('data-home-block'))"
          )) as string[];
          assert.deepEqual(restoredOrder, [
            "categories",
            "special_offers",
            "info_blocks",
            "bottom_banners",
          ]);
        } finally {
          await homeAfterFirst.close();
        }

        assert.deepEqual(harness.unexpectedRequests, [], "no unexpected requests during theme switching");
      });

      await t.test("About Us renders cleanly with 0, 1, and 3 photos in LTR and RTL (he/ar)", async () => {
        const cases = [
          { lang: "ru", dir: "ltr", expectedTitle: "О нашей кухне", nextLabel: "Следующее фото", prevLabel: "Предыдущее фото" },
          { lang: "en", dir: "ltr", expectedTitle: "About Our Kitchen", nextLabel: "Next photo", prevLabel: "Previous photo" },
          { lang: "he", dir: "rtl", expectedTitle: "אודות המטבח שלנו", nextLabel: "תמונה הבאה", prevLabel: "תמונה קודמת" },
          { lang: "ar", dir: "rtl", expectedTitle: "عن مطبخنا", nextLabel: "الصورة التالية", prevLabel: "الصورة السابقة" },
        ];

        // 0 photos case
        harness.reset("ru", { showAboutUs: true, aboutUsPhotos: [] });
        const pageZero = await browser!.page(harness.origin);
        try {
          await pageZero.navigate("/?view=about&lang=ru");
          await pageZero.wait("window.fixtureReady && !!document.querySelector('[data-home-block=\"about_us\"]')");
          assert.equal(await pageZero.evaluate("document.querySelectorAll('[data-home-block=\"about_us\"] img').length"), 0);
          assert.equal(await pageZero.evaluate("document.querySelectorAll('[data-home-block=\"about_us\"] button').length"), 0);
          assert.equal(await pageZero.evaluate("document.querySelector('[data-home-block=\"about_us\"] h2')?.textContent?.trim()"), "О нашей кухне");
        } finally {
          await pageZero.close();
        }

        // 1 photo case — single image, no carousel arrows
        harness.reset("en", { showAboutUs: true, aboutUsPhotos: [FIXTURE_PHOTOS[0]] });
        const pageOne = await browser!.page(harness.origin);
        try {
          await pageOne.navigate("/?view=about&lang=en");
          await pageOne.wait("window.fixtureReady && !!document.querySelector('[data-home-block=\"about_us\"] img')");
          assert.equal(await pageOne.evaluate("document.querySelectorAll('[data-home-block=\"about_us\"] img').length"), 1);
          assert.equal(await pageOne.evaluate("document.querySelectorAll('[data-home-block=\"about_us\"] button').length"), 0);
          assert.equal(await pageOne.evaluate("document.querySelector('[data-home-block=\"about_us\"] h2')?.textContent?.trim()"), "About Our Kitchen");
        } finally {
          await pageOne.close();
        }

        // 3 photos case across all 4 languages including RTL (he, ar)
        for (const c of cases) {
          harness.reset(c.lang, { showAboutUs: true, aboutUsPhotos: [...FIXTURE_PHOTOS] });
          const pageGallery = await browser!.page(harness.origin);
          try {
            await pageGallery.navigate(`/?view=about&lang=${c.lang}`);
            await pageGallery.wait("window.fixtureReady && document.querySelectorAll('[data-home-block=\"about_us\"] .swiper-slide').length === 3");

            assert.equal(await pageGallery.evaluate("document.documentElement.dir"), c.dir, `${c.lang} document dir`);
            assert.equal(
              await pageGallery.evaluate("document.querySelector('[data-home-block=\"about_us\"]')?.getAttribute('dir')"),
              c.dir,
              `${c.lang} section dir`
            );
            assert.equal(
              await pageGallery.evaluate("document.querySelector('[data-home-block=\"about_us\"] .swiper')?.getAttribute('dir')"),
              c.dir,
              `${c.lang} swiper dir`
            );
            assert.equal(
              await pageGallery.evaluate("document.querySelector('[data-home-block=\"about_us\"] h2')?.textContent?.trim()"),
              c.expectedTitle,
              `${c.lang} localized heading`
            );

            // Initially slide 0 is active
            assert.equal(
              await pageGallery.evaluate("document.querySelector('[data-home-block=\"about_us\"] .swiper-slide-active img')?.getAttribute('src')"),
              FIXTURE_PHOTOS[0],
              `${c.lang} initial active photo`
            );

            // Click Next button -> advances to photo 2
            await pageGallery.evaluate(`(() => {
              const btn = document.querySelector('button[aria-label=${JSON.stringify(c.nextLabel)}]');
              if (!btn) throw new Error('Next button not found for ${c.lang}');
              btn.click();
            })()`);
            await pageGallery.wait(
              `document.querySelector('[data-home-block="about_us"] .swiper-slide-active img')?.getAttribute('src') === ${JSON.stringify(FIXTURE_PHOTOS[1])}`
            );

            // Click Prev button -> returns to photo 1
            await pageGallery.evaluate(`(() => {
              const btn = document.querySelector('button[aria-label=${JSON.stringify(c.prevLabel)}]');
              if (!btn) throw new Error('Prev button not found for ${c.lang}');
              btn.click();
            })()`);
            await pageGallery.wait(
              `document.querySelector('[data-home-block="about_us"] .swiper-slide-active img')?.getAttribute('src') === ${JSON.stringify(FIXTURE_PHOTOS[0])}`
            );
          } finally {
            await pageGallery.close();
          }
        }
      });
    } finally {
      if (browser) await browser.close();
      await harness.close();
    }
  }
);
