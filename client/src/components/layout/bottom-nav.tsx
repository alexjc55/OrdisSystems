import { Home, User, ShoppingCart, Menu, X, Utensils, Settings, BarChart3, Download, LogOut, ClipboardList, Package, Tag, Users, Layers3, ChevronDown, Grid3X3 } from "lucide-react";
import { UTMLink } from "@/components/UTMLink";
import { useCommonTranslation, useAdminTranslation, useShopTranslation, useLanguage } from "@/hooks/use-language";
import { useCartStore } from "@/lib/cart";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useStoreSettings } from "@/hooks/useStoreSettings";
import { useBranch } from "@/hooks/useBranch";
import { usePWA } from "@/hooks/usePWA";
import { useQuery } from "@tanstack/react-query";
import { getLocalizedField, type SupportedLanguage } from "@shared/localization";
import { useState, useEffect, useRef, useCallback } from "react";

interface MenuCategory {
  id: number;
  name: string;
  name_en?: string | null;
  name_he?: string | null;
  name_ar?: string | null;
  isActive?: boolean;
  productCount?: number;
}

export function BottomNav() {
  const { t } = useCommonTranslation();
  const { t: adminT } = useAdminTranslation();
  const { t: shopT } = useShopTranslation();
  const { items, toggleCart, setCartOpen } = useCartStore();
  const [location, setLocation] = useLocation();
  const { user, logoutMutation } = useAuth();
  const { currentLanguage, changeLanguage, languages } = useLanguage();
  const { storeSettings } = useStoreSettings();
  const { branchesEnabled, selectedBranchId } = useBranch();
  const { isInstalled, installApp } = usePWA();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<string>(() => new URLSearchParams(window.location.search).get('tab') || 'products');
  const [adminSettingsSection, setAdminSettingsSection] = useState<string>(() => new URLSearchParams(window.location.search).get('section') || 'store');
  const [isAdminSettingsOpen, setIsAdminSettingsOpen] = useState<boolean>(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const totalItems = items.length;

  const isStaff = Boolean(user && (user.role === 'admin' || user.role === 'worker'));
  const isAdmin = user?.role === 'admin';
  const isOnAdmin = location === '/admin';
  const isOnAnalytics = location.startsWith('/admin/analytics');
  const isOnAdminArea = (isOnAdmin || isOnAnalytics) && isStaff;
  const isRTL = currentLanguage === 'he' || currentLanguage === 'ar';

  const { data: workerPermissionsData } = useQuery<any>({
    queryKey: ['/api/admin/worker-permissions'],
    enabled: isOnAdminArea && user?.role === 'worker',
    staleTime: 60 * 1000,
  });

  const branchQueryParam = branchesEnabled && selectedBranchId ? `?branchId=${selectedBranchId}` : '';
  const { data: categories = [] } = useQuery<MenuCategory[]>({
    queryKey: ['/api/categories', selectedBranchId, branchesEnabled],
    queryFn: () => fetch(`/api/categories${branchQueryParam}`).then((res) => (res.ok ? res.json() : [])),
    enabled: !isOnAdminArea && isMenuOpen,
    staleTime: 60 * 1000,
  });

  const activeCategories = Array.isArray(categories)
    ? categories.filter((c) => c.isActive !== false)
    : [];

  const hasAdminPerm = (perm: string) => {
    if (isAdmin) return true;
    if (user?.role !== 'worker') return false;
    if (perm === 'canManageProducts' || perm === 'canManageCategories' || perm === 'canManageOrders') return true;
    return Boolean(workerPermissionsData?.[perm]);
  };

  useEffect(() => {
    const onState = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (detail.tab) {
        setAdminTab(detail.tab);
        const settingsGroup = ['store-settings', 'closed-dates', 'notifications', 'settings', 'themes', 'coupons', 'branches', 'translations'];
        if (settingsGroup.includes(detail.tab)) {
          setIsAdminSettingsOpen(true);
        }
      }
      if (detail.section) setAdminSettingsSection(detail.section);
    };
    const onOpen = () => setIsMenuOpen(true);
    window.addEventListener('adminStateChanged', onState);
    window.addEventListener('openBottomMenu', onOpen);
    return () => {
      window.removeEventListener('adminStateChanged', onState);
      window.removeEventListener('openBottomMenu', onOpen);
    };
  }, []);

  const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;

  const hiddenPaths = ["/landing"];
  if (hiddenPaths.some((p) => location.startsWith(p))) return null;

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location]);

  // Lock background page scroll while fullscreen mobile menu is open
  useEffect(() => {
    if (!isMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMenuOpen]);

  const handleNavClick = useCallback(() => {
    setCartOpen(false);
    setIsMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [setCartOpen]);

  const isActive = (path: string) => {
    if (path === "/" && location === "/") return true;
    if (path !== "/" && location.startsWith(path)) return true;
    return false;
  };

  const navigateAdmin = (tab: string, section?: string) => {
    setAdminTab(tab);
    if (section) setAdminSettingsSection(section);
    setIsMenuOpen(false);
    if (location === '/admin') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      if (section) {
        url.searchParams.set('section', section);
      } else {
        url.searchParams.delete('section');
      }
      window.history.replaceState(window.history.state || {}, '', url.toString());
      window.dispatchEvent(new CustomEvent('adminQuickNav', { detail: { tab, section } }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const params = new URLSearchParams({ tab });
      if (section) params.set('section', section);
      setLocation(`/admin?${params.toString()}`);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const navigateCategory = (categoryId: number | 'all') => {
    setIsMenuOpen(false);
    const langPrefix = currentLanguage && currentLanguage !== 'ru' ? `/${currentLanguage}` : '';
    const targetPath =
      categoryId === 'all'
        ? `${langPrefix}/all-products`
        : `${langPrefix}/category/${categoryId}`;
    setLocation(targetPath);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const languageList = Object.entries(languages).map(([code, info]) => ({
    code: code as 'ru' | 'en' | 'he' | 'ar',
    name: (info as any).name,
  }));

  const renderQuickButtons = () => {
    if (!isStaff) return null;
    const quickButtons: string[] = (storeSettings as any)?.mobileQuickButtons || [];
    if (quickButtons.length === 0) return null;

    const BUTTON_CONFIG: Record<string, { label: () => string; icon: React.ReactNode; classes: string; perm: string }> = {
      orders:     { label: () => adminT('tabs.orders'),     icon: <ClipboardList className="h-5 w-5 shrink-0" />, classes: 'bg-blue-50/90 text-blue-700 border-blue-200/80 hover:bg-blue-100/70',       perm: 'canManageOrders' },
      products:   { label: () => adminT('tabs.products'),   icon: <Package       className="h-5 w-5 shrink-0" />, classes: 'bg-emerald-50/90 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100/70', perm: 'canManageProducts' },
      categories: { label: () => adminT('tabs.categories'), icon: <Tag           className="h-5 w-5 shrink-0" />, classes: 'bg-violet-50/90 text-violet-700 border-violet-200/80 hover:bg-violet-100/70',   perm: 'canManageCategories' },
      users:      { label: () => adminT('tabs.users'),      icon: <Users         className="h-5 w-5 shrink-0" />, classes: 'bg-cyan-50/90 text-cyan-700 border-cyan-200/80 hover:bg-cyan-100/70',           perm: 'canViewUsers' },
    };

    const visibleQuickButtons = quickButtons.filter((k) => BUTTON_CONFIG[k] && hasAdminPerm(BUTTON_CONFIG[k].perm));
    if (visibleQuickButtons.length === 0) return null;

    return (
      <div className="border-t border-gray-100 pt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 block mb-2.5 px-1">
          {adminT('storeSettings.quickAccess')}
        </span>
        <div className="grid grid-cols-2 gap-2">
          {visibleQuickButtons.map((key) => {
            const cfg = BUTTON_CONFIG[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => navigateAdmin(key)}
                className={`flex items-center justify-center gap-2 min-h-[48px] px-3.5 py-2.5 rounded-xl border font-semibold text-[15px] active:scale-[0.98] transition-colors ${cfg.classes}`}
              >
                {cfg.icon}
                <span className="truncate">{cfg.label()}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <>
      {isMenuOpen && (
        <div
          ref={menuRef}
          dir={isRTL ? 'rtl' : 'ltr'}
          className="fixed inset-x-0 top-0 bottom-[60px] z-[56] bg-white md:hidden flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          {/* Sticky top bar of fullscreen menu */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200/80 bg-white shrink-0">
            <span className="text-lg font-bold text-gray-900 truncate">
              {isOnAdminArea ? adminT('dashboard.title') : t("navigation.menu")}
            </span>
            <button
              type="button"
              onClick={() => setIsMenuOpen(false)}
              className="w-10 h-10 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors shrink-0"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Scrollable fullscreen body */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {isOnAdminArea ? (() => {
              const adminPrimary = [
                { id: 'products', visible: hasAdminPerm('canManageProducts'), icon: Package, label: adminT('tabs.products') },
                { id: 'categories', visible: hasAdminPerm('canManageCategories'), icon: Layers3, label: adminT('tabs.categories') },
                { id: 'orders', visible: hasAdminPerm('canManageOrders'), icon: ShoppingCart, label: adminT('tabs.orders') },
                { id: 'users', visible: hasAdminPerm('canViewUsers'), icon: Users, label: adminT('tabs.users') },
              ].filter((i) => i.visible);

              const settingsGroupTabs = ['store-settings', 'closed-dates', 'notifications', 'settings', 'themes', 'coupons', 'branches', 'translations'];
              const isSettingsActive = isOnAdmin && settingsGroupTabs.includes(adminTab);

              const adminSettingsSubs = [
                { key: 'store', tab: 'store-settings', section: 'store', visible: hasAdminPerm('canManageSettings'), label: adminT('settings.navStore'), dotClass: 'bg-orange-500' },
                { key: 'delivery', tab: 'store-settings', section: 'delivery', visible: hasAdminPerm('canManageSettings'), label: adminT('settings.navDelivery'), dotClass: 'bg-blue-500' },
                { key: 'closed-dates', tab: 'closed-dates', visible: hasAdminPerm('canViewSettings'), label: adminT('tabs.closedDates'), dotClass: 'bg-sky-500' },
                { key: 'payments', tab: 'store-settings', section: 'payments', visible: hasAdminPerm('canManageSettings'), label: adminT('settings.navPayments'), dotClass: 'bg-emerald-500' },
                { key: 'coupons', tab: 'coupons', visible: isAdmin, label: currentLanguage === 'ru' ? 'Купоны' : currentLanguage === 'he' ? 'קופונים' : currentLanguage === 'ar' ? 'كوبونات' : 'Coupons', dotClass: 'bg-teal-500' },
                { key: 'marketing', tab: 'store-settings', section: 'marketing', visible: hasAdminPerm('canManageSettings'), label: adminT('settings.navMarketing'), dotClass: 'bg-violet-500' },
                { key: 'notifications', tab: 'notifications', visible: isAdmin, label: 'Push', dotClass: 'bg-purple-500' },
                { key: 'themes', tab: 'themes', visible: hasAdminPerm('canManageSettings') || hasAdminPerm('canManageThemes'), label: adminT('tabs.themes'), dotClass: 'bg-pink-500' },
                { key: 'permissions', tab: 'settings', visible: hasAdminPerm('canManageSettings'), label: adminT('tabs.permissions'), dotClass: 'bg-amber-500' },
                { key: 'branches', tab: 'branches', visible: isAdmin && branchesEnabled, label: adminT('tabs.branches'), dotClass: 'bg-cyan-500' },
                { key: 'translations', tab: 'translations', visible: hasAdminPerm('canManageTranslations'), label: adminT('tabs.translations'), dotClass: 'bg-indigo-500' },
                { key: 'system', tab: 'store-settings', section: 'system', visible: hasAdminPerm('canManageSettings'), label: adminT('settings.navSystem'), dotClass: 'bg-slate-500' },
              ].filter((s) => s.visible);

              return (
                <div className="space-y-1.5">
                  {adminPrimary.map((item) => {
                    const Icon = item.icon;
                    const active = isOnAdmin && adminTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateAdmin(item.id)}
                        className={`w-full min-h-[50px] flex items-center !justify-start gap-3.5 px-4 py-3 rounded-xl text-base transition-colors ${
                          active
                            ? 'bg-primary/10 text-primary font-semibold'
                            : 'text-gray-800 hover:bg-gray-100/80 font-medium'
                        }`}
                      >
                        <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-primary' : 'text-gray-500'}`} />
                        <span className="truncate flex-1 text-start">{item.label}</span>
                      </button>
                    );
                  })}

                  {adminSettingsSubs.length > 0 && (
                    <div className="pt-1.5 mt-1.5 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => setIsAdminSettingsOpen((prev) => !prev)}
                        className={`w-full min-h-[50px] flex items-center !justify-start gap-3.5 px-4 py-3 rounded-xl text-base transition-colors ${
                          isSettingsActive
                            ? 'bg-primary/10 text-primary font-semibold'
                            : 'text-gray-800 hover:bg-gray-100/80 font-medium'
                        }`}
                      >
                        <Settings className={`w-5 h-5 shrink-0 ${isSettingsActive ? 'text-primary' : 'text-gray-500'}`} />
                        <span className="truncate flex-1 text-start">{adminT('tabs.settings')}</span>
                        <ChevronDown className={`w-5 h-5 shrink-0 transition-transform duration-150 ${isAdminSettingsOpen ? 'rotate-180' : ''} ${isSettingsActive ? 'text-primary' : 'text-gray-400'}`} />
                      </button>
                      {isAdminSettingsOpen && (
                        <div className="mt-1.5 ms-5 ps-3.5 border-s-2 border-gray-200 flex flex-col gap-1 py-1">
                          {adminSettingsSubs.map((sub) => {
                            const subActive = isOnAdmin && (sub.section
                              ? adminTab === sub.tab && adminSettingsSection === sub.section
                              : adminTab === sub.tab);
                            return (
                              <button
                                key={sub.key}
                                type="button"
                                onClick={() => navigateAdmin(sub.tab, sub.section)}
                                className={`w-full min-h-[44px] flex items-center !justify-start gap-3 px-3.5 py-2.5 rounded-xl text-[15px] transition-colors ${
                                  subActive
                                    ? 'bg-gray-100 text-gray-900 font-semibold'
                                    : 'text-gray-700 hover:bg-gray-50 font-medium'
                                }`}
                              >
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${sub.dotClass} ${subActive ? 'opacity-100' : 'opacity-55'}`} />
                                <span className="truncate flex-1 text-start">{sub.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {isAdmin && (
                    <div className="pt-2 mt-2 border-t border-gray-100">
                      <Link href="/admin/analytics" onClick={() => setIsMenuOpen(false)}>
                        <div
                          className={`w-full min-h-[50px] flex items-center gap-3.5 px-4 py-3 rounded-xl text-base transition-colors cursor-pointer ${
                            isOnAnalytics
                              ? 'bg-purple-600 text-white font-semibold'
                              : 'text-purple-700 bg-purple-50 hover:bg-purple-100/80 font-medium'
                          }`}
                        >
                          <BarChart3 className="w-5 h-5 shrink-0" />
                          <span>{adminT('analytics.title')}</span>
                        </div>
                      </Link>
                    </div>
                  )}
                </div>
              );
            })() : (
              <div className="space-y-1.5">
                {/* Storefront / Customer Hybrid Menu */}
                <Link
                  href="/"
                  onClick={() => {
                    setIsMenuOpen(false);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                >
                  <div
                    className={`w-full min-h-[52px] flex items-center gap-3.5 px-4 py-3 rounded-xl text-base transition-colors cursor-pointer ${
                      isActive("/")
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-gray-800 hover:bg-gray-100/80 font-medium'
                    }`}
                  >
                    <Utensils className={`w-5 h-5 shrink-0 ${isActive("/") ? 'text-primary' : 'text-gray-500'}`} />
                    <span>{t('menu')}</span>
                  </div>
                </Link>

                {/* Collapsible Product Categories accordion */}
                <div>
                  <button
                    type="button"
                    onClick={() => setIsCategoriesOpen((prev) => !prev)}
                    className={`w-full min-h-[52px] flex items-center !justify-start gap-3.5 px-4 py-3 rounded-xl text-base transition-colors ${
                      location.includes('/category/') || location.includes('/all-products')
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-gray-800 hover:bg-gray-100/80 font-medium'
                    }`}
                  >
                    <Grid3X3 className={`w-5 h-5 shrink-0 ${location.includes('/category/') || location.includes('/all-products') ? 'text-primary' : 'text-gray-500'}`} />
                    <span className="truncate flex-1 text-start">{shopT('categories')}</span>
                    <ChevronDown className={`w-5 h-5 shrink-0 transition-transform duration-150 ${isCategoriesOpen ? 'rotate-180' : ''} text-gray-400`} />
                  </button>
                  {isCategoriesOpen && (
                    <div className="mt-1.5 ms-5 ps-3.5 border-s-2 border-gray-200 flex flex-col gap-1 py-1">
                      <button
                        type="button"
                        onClick={() => navigateCategory('all')}
                        className={`w-full min-h-[46px] flex items-center !justify-start gap-3 px-3.5 py-2.5 rounded-xl text-[15px] transition-colors ${
                          location.includes('/all-products')
                            ? 'bg-primary/10 text-primary font-semibold'
                            : 'text-gray-700 hover:bg-gray-50 font-medium'
                        }`}
                      >
                        <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-primary/70" />
                        <span className="truncate flex-1 text-start">{shopT('allProducts')}</span>
                      </button>
                      {activeCategories.map((cat) => {
                        const catName = getLocalizedField(cat, 'name', currentLanguage as SupportedLanguage) || cat.name;
                        const catActive = location.endsWith(`/category/${cat.id}`);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => navigateCategory(cat.id)}
                            className={`w-full min-h-[46px] flex items-center !justify-start gap-3 px-3.5 py-2.5 rounded-xl text-[15px] transition-colors ${
                              catActive
                                ? 'bg-primary/10 text-primary font-semibold'
                                : 'text-gray-700 hover:bg-gray-50 font-medium'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full shrink-0 ${catActive ? 'bg-primary' : 'bg-gray-300'}`} />
                            <span className="truncate flex-1 text-start">{catName}</span>
                            {typeof cat.productCount === 'number' && cat.productCount > 0 && (
                              <span className="text-xs font-medium text-gray-400 tabular-nums">{cat.productCount}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {user ? (
                  <Link href="/profile" onClick={() => setIsMenuOpen(false)}>
                    <div
                      className={`w-full min-h-[52px] flex items-center gap-3.5 px-4 py-3 rounded-xl text-base transition-colors cursor-pointer ${
                        isActive("/profile")
                          ? 'bg-primary/10 text-primary font-semibold'
                          : 'text-gray-800 hover:bg-gray-100/80 font-medium'
                      }`}
                    >
                      <User className={`w-5 h-5 shrink-0 ${isActive("/profile") ? 'text-primary' : 'text-gray-500'}`} />
                      <span>{t('profile.title')}</span>
                    </div>
                  </Link>
                ) : (
                  <Link href="/auth" onClick={() => setIsMenuOpen(false)}>
                    <div className="w-full min-h-[52px] flex items-center gap-3.5 px-4 py-3 rounded-xl text-base font-semibold bg-green-600 hover:bg-green-700 text-white transition-colors cursor-pointer">
                      <User className="w-5 h-5 shrink-0" />
                      <span>{t('login')}</span>
                    </div>
                  </Link>
                )}

                {isStaff && (
                  <div className="pt-2.5 mt-2.5 border-t border-gray-100 space-y-1.5">
                    <Link href="/admin" onClick={() => setIsMenuOpen(false)}>
                      <div
                        className="w-full min-h-[52px] flex items-center gap-3.5 px-4 py-3 rounded-xl text-base font-semibold text-white transition-colors cursor-pointer"
                        style={{ backgroundColor: 'var(--color-primary, #ff6600)' }}
                      >
                        <Settings className="w-5 h-5 shrink-0" />
                        <span>{t('admin')}</span>
                      </div>
                    </Link>
                    {isAdmin && (
                      <Link href="/admin/analytics" onClick={() => setIsMenuOpen(false)}>
                        <div className="w-full min-h-[52px] flex items-center gap-3.5 px-4 py-3 rounded-xl text-base font-medium text-purple-700 bg-purple-50 hover:bg-purple-100/80 transition-colors cursor-pointer">
                          <BarChart3 className="w-5 h-5 shrink-0" />
                          <span>{adminT('analytics.title')}</span>
                        </div>
                      </Link>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Hot quick-access buttons right above languages for easy thumb reach */}
            {renderQuickButtons()}

            {/* Language selector */}
            {languageList.length > 1 && (
              <div className="border-t border-gray-100 pt-4">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 block mb-2.5 px-1">
                  {t('language')}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {languageList.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        changeLanguage(lang.code);
                        setIsMenuOpen(false);
                      }}
                      className="flex items-center justify-center min-h-[46px] px-3.5 py-2.5 rounded-xl transition-colors text-[15px] border"
                      style={
                        currentLanguage === lang.code
                          ? {
                              backgroundColor: 'color-mix(in srgb, var(--color-primary, #ff6600) 10%, white)',
                              color: 'var(--color-primary, #ff6600)',
                              borderColor: 'color-mix(in srgb, var(--color-primary, #ff6600) 40%, white)',
                              fontWeight: 600,
                            }
                          : { color: '#374151', borderColor: '#e5e7eb', fontWeight: 500 }
                      }
                    >
                      {lang.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Install PWA button on storefront */}
            {!isOnAdminArea && !isInstalled && isMobile && (
              <div className="border-t border-gray-100 pt-4">
                <div
                  className="flex items-center justify-center min-h-[50px] px-4 py-3 rounded-xl text-white transition-colors cursor-pointer"
                  style={{ backgroundColor: 'var(--color-primary, #ff6600)' }}
                  onClick={() => {
                    installApp();
                    setIsMenuOpen(false);
                  }}
                >
                  <Download className="h-5 w-5 me-2.5" />
                  <span className="font-semibold text-base">{t('pwa.installApp')}</span>
                </div>
              </div>
            )}

            {/* Logout */}
            {user && (
              <div className="border-t border-gray-100 pt-4 pb-2">
                <div
                  className="flex items-center justify-center min-h-[50px] px-4 py-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition-colors cursor-pointer"
                  onClick={() => {
                    logoutMutation.mutate();
                    setIsMenuOpen(false);
                  }}
                >
                  <LogOut className="h-5 w-5 me-2.5" />
                  <span className="font-semibold text-base">{t('logout')}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <nav className="bottom-nav fixed bottom-0 left-0 right-0 z-[57] bg-white border-t border-gray-200 shadow-[0_-2px_10px_rgba(0,0,0,0.08)] md:hidden">
        <div className="max-w-[1023px] mx-auto flex items-center justify-around h-[60px]">
          <UTMLink
            href="/"
            onClick={handleNavClick}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-xs transition-colors outline-none"
            style={{ color: isActive("/") ? 'var(--color-primary, #ff6600)' : '#6b7280' }}
          >
            <Home className="h-5 w-5" />
            <span>{t("navigation.home")}</span>
          </UTMLink>

          <UTMLink
            href="/profile"
            onClick={handleNavClick}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-xs transition-colors outline-none"
            style={{ color: isActive("/profile") || isActive("/auth") ? 'var(--color-primary, #ff6600)' : '#6b7280' }}
          >
            <User className="h-5 w-5" />
            <span>{t("navigation.profile")}</span>
          </UTMLink>

          <button
            onClick={() => {
              setIsMenuOpen(false);
              toggleCart();
            }}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-xs text-gray-500 transition-colors relative outline-none"
          >
            <div className="relative">
              <ShoppingCart className="h-5 w-5" />
              {totalItems > 0 && (
                <span
                  className="absolute -top-2 -right-2 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1"
                  style={{ backgroundColor: 'var(--color-primary, #ff6600)' }}
                >
                  {totalItems}
                </span>
              )}
            </div>
            <span>{t("navigation.cart")}</span>
          </button>

          <button
            ref={menuBtnRef}
            onClick={() => {
              setCartOpen(false);
              setIsMenuOpen((prev) => !prev);
            }}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-xs transition-colors outline-none"
            style={{ color: isMenuOpen ? 'var(--color-primary, #ff6600)' : '#6b7280' }}
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            <span>{t("navigation.menu")}</span>
          </button>
        </div>
      </nav>
    </>
  );
}
