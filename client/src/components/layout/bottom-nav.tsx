import { Home, User, ShoppingCart, Menu, X, Utensils, Settings, BarChart3, Download, LogOut, ClipboardList, Package, Tag, Users, Layers3, ChevronDown } from "lucide-react";
import { UTMLink } from "@/components/UTMLink";
import { useCommonTranslation, useAdminTranslation, useLanguage } from "@/hooks/use-language";
import { useCartStore } from "@/lib/cart";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useStoreSettings } from "@/hooks/useStoreSettings";
import { useBranch } from "@/hooks/useBranch";
import { usePWA } from "@/hooks/usePWA";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useRef, useCallback } from "react";

export function BottomNav() {
  const { t } = useCommonTranslation();
  const { t: adminT } = useAdminTranslation();
  const { items, toggleCart, setCartOpen } = useCartStore();
  const [location, setLocation] = useLocation();
  const { user, logoutMutation } = useAuth();
  const { currentLanguage, changeLanguage, languages } = useLanguage();
  const { storeSettings } = useStoreSettings();
  const { branchesEnabled } = useBranch();
  const { isInstalled, installApp } = usePWA();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<string>(() => new URLSearchParams(window.location.search).get('tab') || 'products');
  const [adminSettingsSection, setAdminSettingsSection] = useState<string>('store');
  const [isAdminSettingsOpen, setIsAdminSettingsOpen] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const totalItems = items.length;

  const isOnAdmin = location === '/admin' && Boolean(user && (user.role === 'admin' || user.role === 'worker'));
  const isAdmin = user?.role === 'admin';
  const isRTL = currentLanguage === 'he' || currentLanguage === 'ar';

  const { data: workerPermissionsData } = useQuery<any>({
    queryKey: ['/api/admin/worker-permissions'],
    enabled: isOnAdmin && user?.role === 'worker',
    staleTime: 60 * 1000,
  });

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
  if (hiddenPaths.some(p => location.startsWith(p))) return null;

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClick = (e: PointerEvent) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      if (menuBtnRef.current?.contains(e.target as Node)) return;
      setIsMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleClick);
    return () => document.removeEventListener('pointerdown', handleClick);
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

  const languageList = Object.entries(languages).map(([code, info]) => ({ code: code as 'ru' | 'en' | 'he' | 'ar', name: (info as any).name }));

  return (
    <>
      {isMenuOpen && (
        <div className="fixed inset-0 bg-black/30 z-[55] md:hidden" />
      )}

      {isMenuOpen && (
        <div
          ref={menuRef}
          dir={isRTL ? 'rtl' : 'ltr'}
          className="fixed bottom-[60px] left-0 right-0 z-[56] bg-white rounded-t-2xl shadow-[0_-4px_20px_rgba(0,0,0,0.15)] md:hidden animate-in slide-in-from-bottom-5 duration-200 max-h-[78vh] overflow-y-auto"
        >
          <div className="max-w-[1023px] mx-auto p-4 space-y-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-semibold text-gray-800">
                {isOnAdmin ? adminT('dashboard.title') : t("navigation.menu")}
              </span>
              <button onClick={() => setIsMenuOpen(false)} className="p-1 text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            {isOnAdmin ? (() => {
              const adminPrimary = [
                { id: 'products', visible: hasAdminPerm('canManageProducts'), icon: Package, label: adminT('tabs.products') },
                { id: 'categories', visible: hasAdminPerm('canManageCategories'), icon: Layers3, label: adminT('tabs.categories') },
                { id: 'orders', visible: hasAdminPerm('canManageOrders'), icon: ShoppingCart, label: adminT('tabs.orders') },
                { id: 'users', visible: hasAdminPerm('canViewUsers'), icon: Users, label: adminT('tabs.users') },
              ].filter((i) => i.visible);

              const settingsGroupTabs = ['store-settings', 'closed-dates', 'notifications', 'settings', 'themes', 'coupons', 'branches', 'translations'];
              const isSettingsActive = settingsGroupTabs.includes(adminTab);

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

              const navigateAdmin = (tab: string, section?: string) => {
                setAdminTab(tab);
                if (section) setAdminSettingsSection(section);
                const url = new URL(window.location.href);
                url.searchParams.set('tab', tab);
                window.history.replaceState(window.history.state || {}, '', url.toString());
                window.dispatchEvent(new CustomEvent('adminQuickNav', { detail: { tab, section } }));
                setIsMenuOpen(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              };

              return (
                <div className="space-y-1">
                  {adminPrimary.map((item) => {
                    const Icon = item.icon;
                    const active = adminTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateAdmin(item.id)}
                        className={`w-full flex items-center !justify-start gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors ${
                          active
                            ? 'bg-primary/10 text-primary font-semibold'
                            : 'text-gray-700 hover:bg-gray-100/80 font-medium'
                        }`}
                      >
                        <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-primary' : 'text-gray-500'}`} />
                        <span className="truncate flex-1 text-start">{item.label}</span>
                      </button>
                    );
                  })}

                  {adminSettingsSubs.length > 0 && (
                    <div className="pt-1 mt-1 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => setIsAdminSettingsOpen((prev) => !prev)}
                        className={`w-full flex items-center !justify-start gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors ${
                          isSettingsActive
                            ? 'bg-primary/10 text-primary font-semibold'
                            : 'text-gray-700 hover:bg-gray-100/80 font-medium'
                        }`}
                      >
                        <Settings className={`w-[18px] h-[18px] shrink-0 ${isSettingsActive ? 'text-primary' : 'text-gray-500'}`} />
                        <span className="truncate flex-1 text-start">{adminT('tabs.settings')}</span>
                        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-150 ${isAdminSettingsOpen ? 'rotate-180' : ''} ${isSettingsActive ? 'text-primary' : 'text-gray-400'}`} />
                      </button>
                      {isAdminSettingsOpen && (
                        <div className="mt-1 ms-4 ps-3 border-s border-gray-200 grid grid-cols-2 gap-1 py-1">
                          {adminSettingsSubs.map((sub) => {
                            const subActive = sub.section
                              ? adminTab === sub.tab && adminSettingsSection === sub.section
                              : adminTab === sub.tab;
                            return (
                              <button
                                key={sub.key}
                                type="button"
                                onClick={() => navigateAdmin(sub.tab, sub.section)}
                                className={`flex items-center !justify-start gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors ${
                                  subActive
                                    ? 'bg-gray-100 text-gray-900 font-semibold'
                                    : 'text-gray-600 hover:bg-gray-50 font-medium'
                                }`}
                              >
                                <span className={`w-2 h-2 rounded-full shrink-0 ${sub.dotClass} ${subActive ? 'opacity-100' : 'opacity-50'}`} />
                                <span className="truncate text-start">{sub.label}</span>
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
                        <div className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-purple-700 bg-purple-50 hover:bg-purple-100/80 transition-colors cursor-pointer">
                          <BarChart3 className="w-[18px] h-[18px] shrink-0" />
                          <span>{adminT('analytics.title')}</span>
                        </div>
                      </Link>
                    </div>
                  )}
                </div>
              );
            })() : (
              <>
            <div className="flex flex-wrap gap-2">
              <Link href="/" onClick={() => { setIsMenuOpen(false); window.scrollTo({ top: 0, behavior: 'instant' }); }} className="flex-1 min-w-[45%]">
                <div
                  className="flex items-center justify-center px-3 py-2.5 rounded-lg text-white transition-colors cursor-pointer"
                  style={{ backgroundColor: 'var(--color-primary, #ff6600)' }}
                  onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--color-primary-dark, #e55a00)')}
                  onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'var(--color-primary, #ff6600)')}
                >
                  <Utensils className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />
                  <span className="font-medium text-sm">{t('menu')}</span>
                </div>
              </Link>
              {user ? (
                <Link href="/profile" onClick={() => setIsMenuOpen(false)} className="flex-1 min-w-[45%]">
                  <div className="flex items-center justify-center px-3 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white transition-colors cursor-pointer">
                    <User className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />
                    <span className="font-medium text-sm">{t('profile.title')}</span>
                  </div>
                </Link>
              ) : (
                <Link href="/auth" onClick={() => setIsMenuOpen(false)} className="flex-1 min-w-[45%]">
                  <div className="flex items-center justify-center px-3 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white transition-colors cursor-pointer">
                    <User className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />
                    <span className="font-medium text-sm">{t('login')}</span>
                  </div>
                </Link>
              )}
            </div>

            {user && (user.role === 'admin' || user.role === 'worker') && (
              <div className="flex flex-wrap gap-2">
                <Link href="/admin" onClick={() => setIsMenuOpen(false)} className="flex-1 min-w-[45%]">
                  <div
                    className="flex items-center justify-center px-3 py-2.5 rounded-lg text-white transition-colors cursor-pointer"
                    style={{ backgroundColor: 'var(--color-primary, #ff6600)' }}
                    onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--color-primary-dark, #e55a00)')}
                    onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'var(--color-primary, #ff6600)')}
                  >
                    <Settings className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />
                    <span className="font-medium text-sm">{t('admin')}</span>
                  </div>
                </Link>
                {user.role === 'admin' && (
                  <Link href="/admin/analytics" onClick={() => setIsMenuOpen(false)} className="flex-1 min-w-[45%]">
                    <div className="flex items-center justify-center px-3 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white transition-colors cursor-pointer">
                      <BarChart3 className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />
                      <span className="font-medium text-sm">{adminT('analytics.title')}</span>
                    </div>
                  </Link>
                )}
              </div>
            )}

            {/* Quick access buttons configured by admin */}
            {user && (user.role === 'admin' || user.role === 'worker') && (() => {
              const quickButtons: string[] = (storeSettings as any)?.mobileQuickButtons || [];
              if (quickButtons.length === 0) return null;
              const BUTTON_CONFIG: Record<string, { label: () => string; icon: React.ReactNode; url: string; color: string }> = {
                orders:     { label: () => adminT('tabs.orders'),     icon: <ClipboardList className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />, url: '/admin?tab=orders',     color: '#2563eb' },
                products:   { label: () => adminT('tabs.products'),   icon: <Package       className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />, url: '/admin?tab=products',   color: '#16a34a' },
                categories: { label: () => adminT('tabs.categories'), icon: <Tag           className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />, url: '/admin?tab=categories', color: '#9333ea' },
                users:      { label: () => adminT('tabs.users'),      icon: <Users         className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />, url: '/admin?tab=users',      color: '#0891b2' },
              };
              return (
                <div className="border-t border-gray-100 pt-3">
                  <span className="text-xs font-medium text-gray-500 block mb-2">{adminT('storeSettings.quickAccess')}</span>
                  <div className="flex flex-wrap gap-2">
                    {quickButtons.filter(k => BUTTON_CONFIG[k]).map(key => {
                      const cfg = BUTTON_CONFIG[key];
                      return (
                        <button
                          key={key}
                          className="flex-1 min-w-[45%]"
                          onClick={() => {
                            setIsMenuOpen(false);
                            if (location === '/admin') {
                              const url = new URL(window.location.href);
                              url.searchParams.set('tab', key);
                              window.history.pushState({}, '', url.toString());
                              window.dispatchEvent(new CustomEvent('adminQuickNav', { detail: { tab: key } }));
                            } else {
                              setLocation(cfg.url);
                            }
                          }}
                        >
                          <div
                            className="flex items-center justify-center px-3 py-2.5 rounded-lg text-white transition-colors cursor-pointer w-full"
                            style={{ backgroundColor: cfg.color }}
                          >
                            {cfg.icon}
                            <span className="font-medium text-sm">{cfg.label()}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
              </>
            )}

            {languageList.length > 1 && (
              <div className="border-t border-gray-100 pt-3">
                <span className="text-xs font-medium text-gray-500 block mb-2">{t('language')}</span>
                <div className="flex flex-wrap gap-2">
                  {languageList.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => {
                        changeLanguage(lang.code);
                        setIsMenuOpen(false);
                      }}
                      className="flex items-center justify-center px-3 py-2 rounded-lg transition-colors text-xs flex-1 border"
                      style={
                        currentLanguage === lang.code
                          ? {
                              backgroundColor: 'color-mix(in srgb, var(--color-primary, #ff6600) 10%, white)',
                              color: 'var(--color-primary, #ff6600)',
                              borderColor: 'color-mix(in srgb, var(--color-primary, #ff6600) 40%, white)',
                              fontWeight: 500,
                            }
                          : { color: '#374151', borderColor: '#e5e7eb' }
                      }
                    >
                      {lang.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!isOnAdmin && !isInstalled && isMobile && (
              <div className="border-t border-gray-100 pt-3">
                <div
                  className="flex items-center justify-center px-3 py-2.5 rounded-lg text-white transition-colors cursor-pointer"
                  style={{ backgroundColor: 'var(--color-primary, #ff6600)' }}
                  onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--color-primary-dark, #e55a00)')}
                  onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'var(--color-primary, #ff6600)')}
                  onClick={() => {
                    installApp();
                    setIsMenuOpen(false);
                  }}
                >
                  <Download className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />
                  <span className="font-medium text-sm">{t('pwa.installApp')}</span>
                </div>
              </div>
            )}

            {user && (
              <div className="border-t border-gray-100 pt-3">
                <div
                  className="flex items-center justify-center px-3 py-2.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition-colors cursor-pointer"
                  onClick={() => {
                    logoutMutation.mutate();
                    setIsMenuOpen(false);
                  }}
                >
                  <LogOut className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0" />
                  <span className="font-medium text-sm">{t('logout')}</span>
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
              setIsMenuOpen(prev => !prev);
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
