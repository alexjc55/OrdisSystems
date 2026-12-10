import { Home, User, ShoppingCart, Menu, X, Settings, BarChart3, Download, LogOut, ClipboardList, Package, Tag, Users, Layers3, ChevronDown, ChevronRight, Grid3X3 } from "lucide-react";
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
    name: (info as any).nativeName || (info as any).name,
  }));

  const renderQuickButtons = () => {
    if (!isStaff) return null;
    const quickButtons: string[] = (storeSettings as any)?.mobileQuickButtons || [];

    const BUTTON_CONFIG: Record<string, { label: () => string; icon: React.ReactNode; badgeClass: string; perm: string }> = {
      orders:     { label: () => adminT('tabs.orders'),     icon: <ClipboardList className="h-[18px] w-[18px]" />, badgeClass: 'bg-blue-100 text-blue-600',       perm: 'canManageOrders' },
      products:   { label: () => adminT('tabs.products'),   icon: <Package       className="h-[18px] w-[18px]" />, badgeClass: 'bg-emerald-100 text-emerald-600', perm: 'canManageProducts' },
      categories: { label: () => adminT('tabs.categories'), icon: <Tag           className="h-[18px] w-[18px]" />, badgeClass: 'bg-violet-100 text-violet-600',   perm: 'canManageCategories' },
      users:      { label: () => adminT('tabs.users'),      icon: <Users         className="h-[18px] w-[18px]" />, badgeClass: 'bg-cyan-100 text-cyan-600',       perm: 'canViewUsers' },
    };

    type QuickItem = {
      key: string;
      label: string;
      icon: React.ReactNode;
      badgeClass?: string;
      badgeStyle?: React.CSSProperties;
      onClick: () => void;
    };

    const itemsList: QuickItem[] = [];

    if (!isOnAdmin) {
      itemsList.push({
        key: 'admin-panel',
        label: t('admin'),
        icon: <Settings className="h-[18px] w-[18px]" />,
        badgeStyle: {
          backgroundColor: 'color-mix(in srgb, var(--color-primary, #ff6600) 15%, white)',
          color: 'var(--color-primary, #ff6600)',
        },
        onClick: () => {
          setIsMenuOpen(false);
          setLocation('/admin');
          window.scrollTo({ top: 0, behavior: 'instant' });
        },
      });
    }

    if (isAdmin && !isOnAnalytics) {
      itemsList.push({
        key: 'analytics',
        label: adminT('analytics.title'),
        icon: <BarChart3 className="h-[18px] w-[18px]" />,
        badgeClass: 'bg-purple-100 text-purple-600',
        onClick: () => {
          setIsMenuOpen(false);
          setLocation('/admin/analytics');
          window.scrollTo({ top: 0, behavior: 'instant' });
        },
      });
    }

    quickButtons
      .filter((k) => BUTTON_CONFIG[k] && hasAdminPerm(BUTTON_CONFIG[k].perm))
      .forEach((key) => {
        const cfg = BUTTON_CONFIG[key];
        itemsList.push({
          key,
          label: cfg.label(),
          icon: cfg.icon,
          badgeClass: cfg.badgeClass,
          onClick: () => navigateAdmin(key),
        });
      });

    if (itemsList.length === 0) return null;

    const isOddCount = itemsList.length % 2 === 1;

    return (
      <div>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 block mb-2 px-1">
          {adminT('storeSettings.quickAccess')}
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          {itemsList.map((item, idx) => {
            const spanFull = isOddCount && idx === itemsList.length - 1;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`flex items-center !justify-start gap-3 min-h-[56px] px-3 py-2.5 rounded-2xl bg-white border border-gray-200/75 shadow-[0_1px_2px_rgba(0,0,0,0.04)] active:scale-[0.98] transition-all ${spanFull ? 'col-span-2' : ''}`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.badgeClass || ''}`}
                  style={item.badgeStyle}
                >
                  {item.icon}
                </span>
                <span className="font-semibold text-[15px] text-gray-900 truncate text-start flex-1">{item.label}</span>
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
          className="fixed inset-x-0 top-16 bottom-[60px] z-[49] bg-[#f4f5f7] md:hidden flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          {/* Decorative themed waves background */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <svg
              viewBox="0 0 390 220"
              preserveAspectRatio="none"
              className="absolute bottom-0 left-0 right-0 w-full h-[210px]"
            >
              <path
                d="M0,110 C95,45 190,175 300,105 C340,80 370,90 390,100 L390,220 L0,220 Z"
                fill="var(--color-primary, #ff6600)"
                fillOpacity="0.08"
              />
              <path
                d="M0,150 C110,95 220,200 390,130 L390,220 L0,220 Z"
                fill="var(--color-primary, #ff6600)"
                fillOpacity="0.11"
              />
            </svg>
            <svg
              viewBox="0 0 390 120"
              preserveAspectRatio="none"
              className="absolute top-0 left-0 right-0 w-full h-[110px]"
            >
              <path
                d="M0,0 L390,0 L390,48 C290,95 150,15 0,72 Z"
                fill="var(--color-primary, #ff6600)"
                fillOpacity="0.055"
              />
            </svg>
          </div>

          {/* Scrollable fullscreen body below fixed header */}
          <div className="relative z-10 flex-1 overflow-y-auto px-4 pt-4 pb-5 space-y-4">
            {isOnAdminArea ? (() => {
              const adminPrimary = [
                { id: 'products', visible: hasAdminPerm('canManageProducts'), icon: Package, label: adminT('tabs.products'), badgeClass: 'bg-emerald-100 text-emerald-600' },
                { id: 'categories', visible: hasAdminPerm('canManageCategories'), icon: Layers3, label: adminT('tabs.categories'), badgeClass: 'bg-violet-100 text-violet-600' },
                { id: 'orders', visible: hasAdminPerm('canManageOrders'), icon: ShoppingCart, label: adminT('tabs.orders'), badgeClass: 'bg-blue-100 text-blue-600' },
                { id: 'users', visible: hasAdminPerm('canViewUsers'), icon: Users, label: adminT('tabs.users'), badgeClass: 'bg-cyan-100 text-cyan-600' },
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
                <div className="bg-white rounded-2xl border border-gray-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden divide-y divide-gray-200/75">
                  {adminPrimary.map((item) => {
                    const Icon = item.icon;
                    const active = isOnAdmin && adminTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateAdmin(item.id)}
                        className={`w-full min-h-[56px] flex items-center !justify-start gap-3.5 px-3.5 py-2.5 text-[15.5px] border-0 transition-colors ${
                          active
                            ? 'bg-orange-50/70 text-gray-900 font-semibold'
                            : 'bg-white text-gray-900 hover:bg-gray-50 font-medium'
                        }`}
                      >
                        <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.badgeClass}`}>
                          <Icon className="w-[18px] h-[18px]" />
                        </span>
                        <span className="truncate flex-1 text-start">{item.label}</span>
                        {active ? (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: 'var(--color-primary, #ff6600)' }}
                          />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-gray-300 shrink-0 rtl:rotate-180" />
                        )}
                      </button>
                    );
                  })}

                  {adminSettingsSubs.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setIsAdminSettingsOpen((prev) => !prev)}
                        className={`w-full min-h-[56px] flex items-center !justify-start gap-3.5 px-3.5 py-2.5 text-[15.5px] border-0 transition-colors ${
                          isSettingsActive
                            ? 'bg-orange-50/70 text-gray-900 font-semibold'
                            : 'bg-white text-gray-900 hover:bg-gray-50 font-medium'
                        }`}
                      >
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'color-mix(in srgb, var(--color-primary, #ff6600) 15%, white)',
                            color: 'var(--color-primary, #ff6600)',
                          }}
                        >
                          <Settings className="w-[18px] h-[18px]" />
                        </span>
                        <span className="truncate flex-1 text-start">{adminT('tabs.settings')}</span>
                        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-150 ${isAdminSettingsOpen ? 'rotate-180' : ''} text-gray-400`} />
                      </button>
                      {isAdminSettingsOpen && (
                        <div className="bg-gray-50/70 border-t border-gray-100 px-3 py-2 flex flex-col gap-1">
                          {adminSettingsSubs.map((sub) => {
                            const subActive = isOnAdmin && (sub.section
                              ? adminTab === sub.tab && adminSettingsSection === sub.section
                              : adminTab === sub.tab);
                            return (
                              <button
                                key={sub.key}
                                type="button"
                                onClick={() => navigateAdmin(sub.tab, sub.section)}
                                className={`w-full min-h-[44px] flex items-center !justify-start gap-3 px-3 py-2 rounded-xl text-[15px] border-0 transition-colors ${
                                  subActive
                                    ? 'bg-white text-gray-900 font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                                    : 'text-gray-700 hover:bg-white/70 font-medium'
                                }`}
                              >
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${sub.dotClass} ${subActive ? 'opacity-100' : 'opacity-65'}`} />
                                <span className="truncate flex-1 text-start">{sub.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })() : (
              <div className="bg-white rounded-2xl border border-gray-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden divide-y divide-gray-200/75">
                {/* Collapsible Product Categories accordion */}
                <div>
                  <button
                    type="button"
                    onClick={() => setIsCategoriesOpen((prev) => !prev)}
                    className={`w-full min-h-[58px] flex items-center !justify-start gap-3.5 px-3.5 py-3 text-[16px] border-0 transition-colors ${
                      location.includes('/category/') || location.includes('/all-products')
                        ? 'bg-orange-50/60 text-gray-900 font-semibold'
                        : 'bg-white text-gray-900 hover:bg-gray-50 font-medium'
                    }`}
                  >
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--color-primary, #ff6600) 15%, white)',
                        color: 'var(--color-primary, #ff6600)',
                      }}
                    >
                      <Grid3X3 className="w-[18px] h-[18px]" />
                    </span>
                    <span className="truncate flex-1 text-start">{shopT('categories')}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-150 ${isCategoriesOpen ? 'rotate-180' : ''} text-gray-400`} />
                  </button>
                  {isCategoriesOpen && (
                    <div className="bg-gray-50/70 border-t border-gray-100 px-3 py-2 flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => navigateCategory('all')}
                        className={`w-full min-h-[46px] flex items-center !justify-start gap-3 px-3 py-2 rounded-xl text-[15px] border-0 transition-colors ${
                          location.includes('/all-products')
                            ? 'bg-white text-gray-900 font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                            : 'text-gray-800 hover:bg-white/70 font-medium'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--color-primary, #ff6600)' }}
                        />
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
                            className={`w-full min-h-[46px] flex items-center !justify-start gap-3 px-3 py-2 rounded-xl text-[15px] border-0 transition-colors ${
                              catActive
                                ? 'bg-white text-gray-900 font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                                : 'text-gray-700 hover:bg-white/70 font-medium'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: catActive ? 'var(--color-primary, #ff6600)' : '#cbd5e1' }}
                            />
                            <span className="truncate flex-1 text-start">{catName}</span>
                            {typeof cat.productCount === 'number' && cat.productCount > 0 && (
                              <span className="text-xs font-semibold text-gray-500 bg-gray-200/70 px-2 py-0.5 rounded-full tabular-nums">
                                {cat.productCount}
                              </span>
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
                      className={`w-full min-h-[58px] flex items-center gap-3.5 px-3.5 py-3 text-[16px] transition-colors cursor-pointer ${
                        isActive("/profile")
                          ? 'bg-orange-50/60 text-gray-900 font-semibold'
                          : 'bg-white text-gray-900 hover:bg-gray-50 font-medium'
                      }`}
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                        <User className="w-[18px] h-[18px]" />
                      </span>
                      <span className="flex-1 truncate">{t('profile.title')}</span>
                      <ChevronRight className="w-4 h-4 text-gray-300 shrink-0 rtl:rotate-180" />
                    </div>
                  </Link>
                ) : (
                  <Link href="/auth" onClick={() => setIsMenuOpen(false)}>
                    <div className="w-full min-h-[58px] flex items-center gap-3.5 px-3.5 py-3 text-[16px] font-semibold bg-white hover:bg-gray-50 text-gray-900 transition-colors cursor-pointer">
                      <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                        <User className="w-[18px] h-[18px]" />
                      </span>
                      <span className="flex-1 truncate">{t('login')}</span>
                      <ChevronRight className="w-4 h-4 text-gray-300 shrink-0 rtl:rotate-180" />
                    </div>
                  </Link>
                )}
              </div>
            )}

            {/* Hot quick-access buttons right above languages for easy thumb reach */}
            {renderQuickButtons()}

            {/* Language selector */}
            {languageList.length > 1 && (
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 block mb-2 px-1">
                  {t('language')}
                </span>
                <div className="bg-white rounded-2xl border border-gray-200/75 shadow-[0_1px_2px_rgba(0,0,0,0.04)] p-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    {languageList.map((lang) => {
                      const active = currentLanguage === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => {
                            changeLanguage(lang.code);
                            setIsMenuOpen(false);
                          }}
                          className={`flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-xl transition-all text-[15px] text-gray-900 border ${
                            active ? 'font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.05)]' : 'bg-gray-50/75 hover:bg-gray-100 border-gray-200/90 font-medium'
                          }`}
                          style={
                            active
                              ? {
                                  backgroundColor: 'color-mix(in srgb, var(--color-primary, #ff6600) 10%, white)',
                                  borderColor: 'color-mix(in srgb, var(--color-primary, #ff6600) 45%, white)',
                                }
                              : undefined
                          }
                        >
                          {active && (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--color-primary, #ff6600)' }}
                            />
                          )}
                          <span>{lang.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Install PWA card on storefront */}
            {!isOnAdminArea && !isInstalled && isMobile && (
              <div
                className="flex items-center gap-3.5 min-h-[60px] px-3.5 py-3 rounded-2xl border-[1.5px] text-gray-900 shadow-[0_2px_6px_rgba(0,0,0,0.05)] active:scale-[0.99] transition-all cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, color-mix(in srgb, var(--color-primary, #ff6600) 11%, white) 0%, #ffffff 70%)',
                  borderColor: 'color-mix(in srgb, var(--color-primary, #ff6600) 40%, white)',
                }}
                onClick={() => {
                  installApp();
                  setIsMenuOpen(false);
                }}
              >
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm"
                  style={{ backgroundColor: 'var(--color-primary, #ff6600)' }}
                >
                  <Download className="h-[18px] w-[18px]" />
                </span>
                <span className="font-semibold text-[15.5px] flex-1 truncate">{t('pwa.installApp')}</span>
                <ChevronRight
                  className="w-4 h-4 shrink-0 rtl:rotate-180"
                  style={{ color: 'var(--color-primary, #ff6600)' }}
                />
              </div>
            )}

            {/* Logout */}
            {user && (
              <div
                className="flex items-center justify-center gap-3 min-h-[54px] px-4 py-3 rounded-2xl bg-white hover:bg-red-50/40 text-gray-900 border border-gray-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] active:scale-[0.99] transition-all cursor-pointer"
                onClick={() => {
                  logoutMutation.mutate();
                  setIsMenuOpen(false);
                }}
              >
                <span className="w-8 h-8 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <LogOut className="h-4 w-4" />
                </span>
                <span className="font-semibold text-[15.5px]">{t('logout')}</span>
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
