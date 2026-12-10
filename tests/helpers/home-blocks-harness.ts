import { build } from "esbuild";
import { createServer } from "node:http";
import { once } from "node:events";
import { resolve } from "node:path";
import { deriveInfoBlocksPosition, sanitizeHomeBlockOrder, type HomeBlockId } from "../../shared/home-blocks";
import { buildActivatedThemeVisualSettings } from "../../server/utils/theme-activation";

const PHOTO_SVG = (label: string, bg: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="${bg}"/><text x="200" y="155" font-size="36" text-anchor="middle" fill="#ffffff" font-family="sans-serif">${label}</text></svg>`;

export const FIXTURE_PHOTOS = [
  "/fixture-photo/1.svg",
  "/fixture-photo/2.svg",
  "/fixture-photo/3.svg",
];

export const ACTIVE_THEME_ID = "theme_active_fixture";
export const SECOND_THEME_ID = "theme_second_fixture";
export const SECOND_THEME_BLOCK_ORDER: HomeBlockId[] = [
  "about_us",
  "bottom_banners",
  "categories",
  "special_offers",
  "info_blocks",
];

export interface HomeBlocksFixtureState {
  theme: Record<string, any>;
  themes: Record<string, any>[];
  settings: Record<string, any>;
}

export async function createHomeBlocksHarness() {
  const bundle = await build({
    stdin: {
      contents: `
        import React from "react";
        import { createRoot } from "react-dom/client";
        import { QueryClientProvider } from "@tanstack/react-query";
        import { HelmetProvider } from "react-helmet-async";
        import { queryClient } from "./client/src/lib/queryClient";
        import { AuthProvider } from "./client/src/hooks/use-auth";
        import { BranchProvider } from "./client/src/hooks/useBranch";
        import i18n from "./client/src/lib/i18n";
        import ThemeManager from "./client/src/components/admin/theme-manager";
        import Home from "./client/src/pages/home";
        import { AboutUsSection } from "./client/src/components/home/about-us-section";

        const params = new URLSearchParams(location.search);
        const language = params.get("lang") || "ru";
        const view = params.get("view") || "home";
        await i18n.changeLanguage(language);

        function RootApp() {
          const [settings, setSettings] = React.useState(null);
          React.useEffect(() => {
            if (view === "about") {
              fetch("/api/settings").then(r => r.json()).then(data => {
                setSettings(data);
                window.fixtureReady = true;
              });
            } else {
              window.fixtureReady = true;
            }
          }, []);

          if (view === "theme-manager") {
            return <ThemeManager />;
          }
          if (view === "about") {
            return settings ? (
              <div style={{ width: 960, padding: 24 }}>
                <AboutUsSection storeSettings={settings} currentLanguage={language} />
              </div>
            ) : null;
          }
          return <Home />;
        }

        createRoot(document.getElementById("root")).render(
          <HelmetProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <BranchProvider>
                  <RootApp />
                </BranchProvider>
              </AuthProvider>
            </QueryClientProvider>
          </HelmetProvider>
        );
      `,
      resolveDir: process.cwd(),
      loader: "tsx",
    },
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
    jsx: "automatic",
    define: {
      "process.env.NODE_ENV": '"test"',
      "import.meta.env": JSON.stringify({ DEV: false, PROD: false, MODE: "test", BASE_URL: "/" }),
    },
    logOverride: { "duplicate-object-key": "silent" },
    alias: {
      "@": resolve("client/src"),
      "@shared": resolve("shared"),
      "@assets": resolve("attached_assets"),
    },
    loader: { ".css": "empty" },
  });

  const themeUpdates: Record<string, any>[] = [];
  const themeActivations: string[] = [];
  const unexpectedRequests: string[] = [];

  const createDefaultState = (language = "ru"): HomeBlocksFixtureState => {
    const theme = {
      id: ACTIVE_THEME_ID,
      name: "Основная тема",
      nameEn: "Default Theme",
      nameHe: "ערכת נושא ראשית",
      nameAr: "السمة الرئيسية",
      description: "Fixture theme",
      isActive: true,
      primaryColor: "hsl(24, 95%, 53%)",
      primaryDarkColor: "hsl(21, 90%, 48%)",
      primaryLightColor: "hsl(34, 100%, 92%)",
      primaryTextColor: "hsl(0, 0%, 100%)",
      secondaryColor: "hsl(210, 40%, 96%)",
      accentColor: "hsl(24, 95%, 53%)",
      successColor: "hsl(142, 76%, 36%)",
      warningColor: "hsl(38, 92%, 50%)",
      errorColor: "hsl(0, 84%, 60%)",
      infoColor: "hsl(221, 83%, 53%)",
      tomorrowColor: "hsl(262, 83%, 58%)",
      tomorrowDarkColor: "hsl(263, 70%, 50%)",
      tomorrowLightColor: "hsl(269, 100%, 98%)",
      outOfStockColor: "hsl(0, 84%, 60%)",
      workingHoursIconColor: "hsl(221, 83%, 53%)",
      contactsIconColor: "hsl(142, 76%, 36%)",
      paymentDeliveryIconColor: "hsl(24, 95%, 53%)",
      splashBgColor: "hsl(0, 0%, 100%)",
      whiteColor: "hsl(0, 0%, 100%)",
      gray50Color: "hsl(210, 40%, 98%)",
      gray100Color: "hsl(210, 40%, 96%)",
      gray200Color: "hsl(214, 32%, 91%)",
      gray300Color: "hsl(213, 27%, 84%)",
      gray400Color: "hsl(215, 20%, 65%)",
      gray500Color: "hsl(215, 16%, 47%)",
      gray600Color: "hsl(215, 19%, 35%)",
      gray700Color: "hsl(215, 25%, 27%)",
      gray800Color: "hsl(217, 33%, 17%)",
      gray900Color: "hsl(222, 47%, 11%)",
      fontFamilyPrimary: "Poppins, sans-serif",
      fontFamilySecondary: "Inter, sans-serif",
      primaryShadow: "0 4px 14px 0 rgba(255, 102, 0, 0.3)",
      successShadow: "0 4px 14px 0 rgba(34, 197, 94, 0.3)",
      warningShadow: "0 4px 14px 0 rgba(245, 158, 11, 0.3)",
      errorShadow: "0 4px 14px 0 rgba(239, 68, 68, 0.3)",
      infoShadow: "0 4px 14px 0 rgba(59, 130, 246, 0.3)",
      tomorrowShadow: "0 4px 14px 0 rgba(147, 51, 234, 0.3)",
      grayShadow: "0 4px 14px 0 rgba(107, 114, 128, 0.3)",
      headerStyle: "minimal",
      showBannerImage: false,
      showTitleDescription: true,
      showInfoBlocks: true,
      infoBlocksPosition: "bottom",
      showSpecialOffers: true,
      showAboutUs: false,
      homeBlockOrder: null,
      showCategoryMenu: true,
      categoryDisplayStyle: "default",
      productImageAspect: "horizontal",
      productImageClickModal: false,
      showWhatsAppChat: false,
      guestPromoEnabled: false,
      showCartBanner: false,
      showBottomBanners: true,
      bottomBanner1Url: FIXTURE_PHOTOS[0],
      bottomBanner2Url: FIXTURE_PHOTOS[1],
    };

    const secondTheme = {
      ...theme,
      id: SECOND_THEME_ID,
      name: "Вторая тема",
      nameEn: "Second Theme",
      nameHe: "ערכת נושא שנייה",
      nameAr: "السمة الثانية",
      description: "Second fixture theme",
      isActive: false,
      primaryColor: "hsl(160, 84%, 39%)",
      primaryDarkColor: "hsl(161, 94%, 30%)",
      primaryLightColor: "hsl(152, 81%, 96%)",
      accentColor: "hsl(160, 84%, 39%)",
      showAboutUs: true,
      homeBlockOrder: [...SECOND_THEME_BLOCK_ORDER],
      infoBlocksPosition: deriveInfoBlocksPosition(SECOND_THEME_BLOCK_ORDER),
    };

    const settings = {
      id: 1,
      storeName: "Fixture Store",
      storeNameEn: "Fixture Store",
      storeNameHe: "חנות לדוגמה",
      storeNameAr: "متجر تجريبي",
      welcomeTitle: "Добро пожаловать",
      storeDescription: "Свежая еда",
      defaultLanguage: language,
      enabledLanguages: ["ru", "en", "he", "ar"],
      languageOrder: ["ru", "en", "he", "ar"],
      headerStyle: "minimal",
      showBannerImage: false,
      showTitleDescription: true,
      showInfoBlocks: true,
      infoBlocksPosition: "bottom",
      showSpecialOffers: true,
      showAboutUs: false,
      homeBlockOrder: null,
      showCategoryMenu: true,
      categoryDisplayStyle: "default",
      showBottomBanners: true,
      bottomBanner1Url: FIXTURE_PHOTOS[0],
      bottomBanner2Url: FIXTURE_PHOTOS[1],
      contactPhone: "+972501234567",
      address: "Tel Aviv 1",
      workingHours: { monday: "09:00-21:00" },
      deliveryInfo: "Fast delivery",
      paymentInfo: "Cash & card",
      aboutTitle: "О нашей кухне",
      aboutTitleEn: "About Our Kitchen",
      aboutTitleHe: "אודות המטבח שלנו",
      aboutTitleAr: "عن مطبخنا",
      aboutTextRu: "Мы готовим домашние блюда каждый день.",
      aboutTextEn: "We cook homemade dishes every day.",
      aboutTextHe: "אנחנו מבשלים אוכל ביתי מדי יום.",
      aboutTextAr: "نطبخ أطباقًا منزلية كل يوم.",
      aboutUsPhotos: [] as string[],
    };

    return { theme, themes: [theme, secondTheme], settings };
  };

  let state = createDefaultState("ru");

  const categoriesFixture = [
    { id: 1, name: "Салаты", nameEn: "Salads", nameHe: "סלטים", nameAr: "سلطات", description: "Свежие салаты", icon: "🥗", productCount: 2, isActive: true, sortOrder: 1 },
    { id: 2, name: "Супы", nameEn: "Soups", nameHe: "מרקים", nameAr: "شوربات", description: "Горячие супы", icon: "🍲", productCount: 1, isActive: true, sortOrder: 2 },
  ];

  const productsFixture = [
    {
      id: 101,
      name: "Спец-салат",
      nameEn: "Special Salad",
      nameHe: "סלט מיוחד",
      nameAr: "سلطة خاصة",
      description: "Со скидкой",
      price: "25.00",
      originalPrice: "35.00",
      categoryId: 1,
      categories: [{ id: 1, name: "Салаты", nameEn: "Salads", isActive: true }],
      isAvailable: true,
      availabilityStatus: "available",
      isSpecialOffer: true,
      discountType: "percentage",
      discountValue: "20",
      unit: "per_piece",
      imageUrl: FIXTURE_PHOTOS[0],
    },
  ];

  const server = createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url!, "http://fixture.test").pathname;
      if (req.method === "GET" && pathname === "/bundle.js") {
        res.setHeader("content-type", "text/javascript");
        res.end(bundle.outputFiles[0].text);
        return;
      }
      if (req.method === "GET" && pathname === "/") {
        res.setHeader("content-type", "text/html");
        res.end(`<!doctype html><html><head><meta charset="utf-8"><style>
          .swiper { overflow: hidden; width: 100%; }
          .swiper-wrapper { display: flex; }
          .swiper-slide { flex-shrink: 0; width: 100%; }
        </style></head><body><div id="root"></div>
          <script>
            const lang = new URLSearchParams(location.search).get('lang') || 'ru';
            localStorage.setItem('language', lang);
            document.documentElement.lang = lang;
            document.documentElement.dir = (lang === 'he' || lang === 'ar') ? 'rtl' : 'ltr';
          </script>
          <script type="module" src="/bundle.js"></script></body></html>`);
        return;
      }
      if (req.method === "GET" && pathname.startsWith("/fixture-photo/")) {
        res.setHeader("content-type", "image/svg+xml");
        const idx = pathname.includes("1") ? "1" : pathname.includes("2") ? "2" : "3";
        const colors: Record<string, string> = { "1": "#ea580c", "2": "#059669", "3": "#2563eb" };
        res.end(PHOTO_SVG(`Photo ${idx}`, colors[idx]));
        return;
      }
      if (req.method === "GET" && (pathname === "/favicon.ico" || pathname === "/sw.js")) {
        res.writeHead(204);
        res.end();
        return;
      }

      res.setHeader("content-type", "application/json");
      const activateMatch = req.method === "POST" ? pathname.match(/^\/api\/admin\/themes\/([^/]+)\/activate$/) : null;
      if (req.method === "GET" && pathname === "/api/settings") {
        res.end(JSON.stringify(state.settings));
      } else if (req.method === "GET" && (pathname === "/api/themes" || pathname === "/api/admin/themes")) {
        res.end(JSON.stringify(state.themes));
      } else if (req.method === "GET" && pathname === "/api/themes/active") {
        res.end(JSON.stringify(state.theme));
      } else if (activateMatch) {
        const targetId = decodeURIComponent(activateMatch[1]);
        const target = state.themes.find((t) => t.id === targetId);
        if (!target) {
          res.writeHead(404);
          res.end(JSON.stringify({ message: "Theme not found" }));
          return;
        }
        state.themes = state.themes.map((t) => ({ ...t, isActive: t.id === targetId }));
        const activatedTheme = state.themes.find((t) => t.id === targetId)!;
        state.theme = activatedTheme;
        themeActivations.push(targetId);

        const visual = buildActivatedThemeVisualSettings(activatedTheme);
        state.settings = {
          ...state.settings,
          ...(activatedTheme.headerStyle ? { headerStyle: activatedTheme.headerStyle } : {}),
          showBottomBanners: activatedTheme.showBottomBanners ?? false,
          bottomBanner1Url: activatedTheme.bottomBanner1Url || "",
          bottomBanner2Url: activatedTheme.bottomBanner2Url || "",
          ...visual,
        };
        res.end(JSON.stringify(activatedTheme));
      } else if (req.method === "PUT" && pathname.startsWith("/api/admin/themes/")) {
        const targetId = decodeURIComponent(pathname.slice("/api/admin/themes/".length));
        let body = "";
        for await (const chunk of req) body += chunk.toString();
        const payload = JSON.parse(body);
        themeUpdates.push(payload);
        const sanitizedOrder = sanitizeHomeBlockOrder(payload.homeBlockOrder);
        const idx = state.themes.findIndex((t) => t.id === targetId);
        const existing = idx >= 0 ? state.themes[idx] : state.theme;
        const updatedTheme = {
          ...existing,
          ...payload,
          ...(sanitizedOrder
            ? { homeBlockOrder: sanitizedOrder, infoBlocksPosition: deriveInfoBlocksPosition(sanitizedOrder) }
            : {}),
        };
        if (idx >= 0) {
          state.themes[idx] = updatedTheme;
        }
        if (updatedTheme.isActive) {
          state.theme = updatedTheme;
          state.settings = {
            ...state.settings,
            showAboutUs: updatedTheme.showAboutUs ?? false,
            showInfoBlocks: updatedTheme.showInfoBlocks ?? true,
            showSpecialOffers: updatedTheme.showSpecialOffers ?? true,
            showBottomBanners: updatedTheme.showBottomBanners ?? false,
            homeBlockOrder: updatedTheme.homeBlockOrder ?? null,
            infoBlocksPosition: updatedTheme.infoBlocksPosition ?? "top",
          };
        }
        res.end(JSON.stringify(updatedTheme));
      } else if (req.method === "GET" && pathname === "/api/categories") {
        res.end(JSON.stringify(categoriesFixture));
      } else if (req.method === "GET" && pathname === "/api/products") {
        res.end(JSON.stringify(productsFixture));
      } else if (req.method === "GET" && pathname === "/api/products/volume-discounts") {
        res.end(JSON.stringify([]));
      } else if (req.method === "GET" && pathname === "/api/config") {
        res.end(JSON.stringify({ branchesEnabled: false, paymentProviders: {} }));
      } else if (req.method === "GET" && pathname === "/api/branches") {
        res.end(JSON.stringify([]));
      } else if (req.method === "GET" && pathname === "/api/auth/user") {
        res.writeHead(401);
        res.end(JSON.stringify({ message: "Unauthorized" }));
      } else if (req.method === "GET" && pathname === "/api/version") {
        res.end(JSON.stringify({ version: "1.0.0", appHash: "fixture" }));
      } else if (req.method === "GET" && pathname === "/api/notifications") {
        res.end(JSON.stringify([]));
      } else {
        unexpectedRequests.push(`${req.method} ${pathname}`);
        res.writeHead(404);
        res.end(JSON.stringify({ message: "Not found" }));
      }
    } catch (error) {
      unexpectedRequests.push(String(error));
      res.writeHead(500);
      res.end(JSON.stringify({ message: "Fixture error" }));
    }
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  return {
    origin: `http://127.0.0.1:${(server.address() as { port: number }).port}`,
    themeUpdates,
    themeActivations,
    unexpectedRequests,
    get state() {
      return state;
    },
    reset(language = "ru", overrides?: Partial<HomeBlocksFixtureState["settings"]>) {
      themeUpdates.length = 0;
      themeActivations.length = 0;
      unexpectedRequests.length = 0;
      state = createDefaultState(language);
      if (overrides) {
        state.settings = { ...state.settings, ...overrides };
      }
    },
    close: () =>
      new Promise<void>((resolveClose, reject) => {
        server.close((err) => (err ? reject(err) : resolveClose()));
        server.closeAllConnections();
      }),
  };
}
