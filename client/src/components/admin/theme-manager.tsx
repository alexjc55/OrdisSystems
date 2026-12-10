import { useState, useEffect } from "react";
import { useModalBackButton } from "@/hooks/useModalBackButton";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Palette, Eye, Trash2, Plus, Save, Paintbrush, Settings, RotateCcw, Info, Briefcase, AlertCircle, Layers, Upload, EyeOff } from "lucide-react";
import { applyTheme, defaultTheme, type Theme } from "@/lib/theme-system";
import { ModernStyleSettings } from "./modern-style-settings";
import { SliderSettings } from "./slider-settings";
import { HomeBlocksEditor } from "./home-blocks-editor";
import {
  DEFAULT_HOME_BLOCK_ORDER_TOP,
  deriveInfoBlocksPosition,
  resolveHomeBlockOrder,
  type HomeBlockId,
} from "@shared/home-blocks";
import { createMultilingualUpdate } from "@/components/ui/multilingual-store-settings";
import { type SupportedLanguage } from "@shared/localization";
import { getLocalizedFieldForAdmin } from "@shared/multilingual-helpers";
import { ImageUpload } from "@/components/ui/image-upload";
import { useTranslation } from 'react-i18next';


// Visual Toggle Button Component
function VisualToggleButton({ 
  isEnabled, 
  onToggle, 
  label, 
  description,
  fieldName 
}: { 
  isEnabled: boolean;
  onToggle: () => void;
  label: string;
  description: string;
  fieldName: string;
}) {
  return (
    <div className="flex items-center justify-between p-3 border rounded-lg">
      <div className="space-y-0.5">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-gray-500">{description}</div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onToggle}
        className={`p-2 h-8 w-8 ${isEnabled ? 'text-green-600 hover:text-green-700' : 'text-gray-400 hover:text-gray-500'}`}
      >
        {isEnabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </Button>
      <input type="hidden" name={fieldName} value={isEnabled ? "true" : "false"} />
    </div>
  );
}

// Helper function to convert HEX to HSL
function hexToHsl(hex: string): string {
  // Remove # if present
  hex = hex.replace('#', '');
  
  // Parse RGB values
  const r = parseInt(hex.substr(0, 2), 16) / 255;
  const g = parseInt(hex.substr(2, 2), 16) / 255;
  const b = parseInt(hex.substr(4, 2), 16) / 255;
  
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  
  // Convert to HSL format with proper rounding
  const hDeg = Math.round(h * 360);
  const sPercent = Math.round(s * 100);
  const lPercent = Math.round(l * 100);
  
  return `hsl(${hDeg}, ${sPercent}%, ${lPercent}%)`;
}

// Helper function to convert HSL to HEX
function hslToHex(hslString: string): string {
  // If it's already a hex color, return as is
  if (hslString.startsWith('#')) {
    return hslString;
  }
  
  // Parse HSL string like "hsl(24.6, 95%, 53.1%)"
  const match = hslString.match(/hsl\((\d*\.?\d+),\s*(\d*\.?\d+)%,\s*(\d*\.?\d+)%\)/);
  if (!match) {
    return '#000000'; // fallback
  }
  
  const h = parseFloat(match[1]) / 360;
  const s = parseFloat(match[2]) / 100;
  const l = parseFloat(match[3]) / 100;
  
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  };
  
  let r, g, b;
  if (s === 0) {
    r = g = b = l; // achromatic
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1/3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1/3);
  }
  
  const toHex = (c: number) => {
    const hex = Math.round(c * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// ─── ColorInput ───────────────────────────────────────────────────────────────
// Must be defined OUTSIDE ThemeManager so React keeps a stable component
// identity across re-renders (inner const = new type every render = remount).
function ColorInput({ label, name, defaultValue }: { label: string; name: string; defaultValue: string }) {
  const [color, setColor] = useState(() => hslToHex(defaultValue));

  // Sync when the edited theme changes (different defaultValue incoming)
  useEffect(() => {
    setColor(hslToHex(defaultValue));
  }, [defaultValue]);

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <div className="flex gap-2">
        <input
          type="color"
          value={color}
          className="w-16 h-10 rounded cursor-pointer border border-input"
          onChange={(e) => setColor(e.target.value)}
        />
        <Input
          type="text"
          name={name}
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="flex-1"
          placeholder="#ff6600"
        />
      </div>
    </div>
  );
}

type SlideTranslations = Partial<Record<`slide${1 | 2 | 3 | 4 | 5}${'Title' | 'Subtitle' | 'ButtonText'}${'En' | 'He' | 'Ar'}`, string>>;
interface ThemeData extends SlideTranslations {
  id: string;
  name: string;
  name_en?: string;
  name_he?: string;
  name_ar?: string;
  description: string;
  description_en?: string;
  description_he?: string;
  description_ar?: string;
  isActive: boolean;
  primaryColor: string;
  primaryTextColor: string;
  primaryDarkColor: string;
  primaryLightColor: string;
  secondaryColor: string;
  accentColor: string;
  successColor: string;
  successLightColor: string;
  warningColor: string;
  warningLightColor: string;
  errorColor: string;
  errorLightColor: string;
  infoColor: string;
  infoLightColor: string;
  tomorrowColor: string;
  tomorrowDarkColor: string;
  tomorrowLightColor: string;
  outOfStockColor: string;
  workingHoursIconColor: string;
  contactsIconColor: string;
  paymentDeliveryIconColor: string;
  headerStyle: string;
  bannerButtonText?: string;
  bannerButtonLink?: string;
  logoUrl?: string;
  bannerImageUrl?: string;
  
  // Cart banner settings
  showCartBanner?: boolean;
  cartBannerType?: string;
  cartBannerImage?: string;
  cartBannerText?: string;
  cartBannerBgColor?: string;
  cartBannerTextColor?: string;
  
  // Bottom banners settings
  showBottomBanners?: boolean;
  bottomBanner1Url?: string;
  bottomBanner1Link?: string;
  bottomBanner2Url?: string;
  bottomBanner2Link?: string;
  
  modernBlock1Icon?: string;
  modernBlock1Text?: string;
  modernBlock2Icon?: string;
  modernBlock2Text?: string;
  modernBlock3Icon?: string;
  modernBlock3Text?: string;
  splashBgColor: string;
  whiteColor: string;
  gray50Color: string;
  gray100Color: string;
  gray200Color: string;
  gray300Color: string;
  gray400Color: string;
  gray500Color: string;
  gray600Color: string;
  gray700Color: string;
  gray800Color: string;
  gray900Color: string;
  fontFamilyPrimary: string;
  fontFamilySecondary: string;
  primaryShadow: string;
  successShadow: string;
  warningShadow: string;
  errorShadow: string;
  infoShadow: string;
  tomorrowShadow: string;
  grayShadow: string;
  
  // Visual display settings
  showBannerImage?: boolean;
  showTitleDescription?: boolean;
  showInfoBlocks?: boolean;
  infoBlocksPosition?: string;
  showSpecialOffers?: boolean;
  showAboutUs?: boolean;
  homeBlockOrder?: HomeBlockId[] | null;
  showCategoryMenu?: boolean;
  showWhatsAppChat?: boolean;
  guestPromoEnabled?: boolean;

  // WhatsApp settings
  whatsappPhone?: string;
  whatsappMessage?: string;
  
  // Slider settings
  sliderAutoplay?: boolean;
  sliderSpeed?: number;
  sliderEffect?: string;
  
  // Slide 1 settings
  slide1Image?: string;
  slide1Image_en?: string;
  slide1Image_he?: string;
  slide1Image_ar?: string;
  slide1Title?: string;
  slide1Subtitle?: string;
  slide1ButtonText?: string;
  slide1ButtonLink?: string;
  slide1TextPosition?: string;
  
  // Slide 2 settings
  slide2Image?: string;
  slide2Image_en?: string;
  slide2Image_he?: string;
  slide2Image_ar?: string;
  slide2Title?: string;
  slide2Subtitle?: string;
  slide2ButtonText?: string;
  slide2ButtonLink?: string;
  slide2TextPosition?: string;
  
  // Slide 3 settings
  slide3Image?: string;
  slide3Image_en?: string;
  slide3Image_he?: string;
  slide3Image_ar?: string;
  slide3Title?: string;
  slide3Subtitle?: string;
  slide3ButtonText?: string;
  slide3ButtonLink?: string;
  slide3TextPosition?: string;
  
  // Slide 4 settings
  slide4Image?: string;
  slide4Image_en?: string;
  slide4Image_he?: string;
  slide4Image_ar?: string;
  slide4Title?: string;
  slide4Subtitle?: string;
  slide4ButtonText?: string;
  slide4ButtonLink?: string;
  slide4TextPosition?: string;
  
  // Slide 5 settings
  slide5Image?: string;
  slide5Image_en?: string;
  slide5Image_he?: string;
  slide5Image_ar?: string;
  slide5Title?: string;
  slide5Subtitle?: string;
  slide5ButtonText?: string;
  slide5ButtonLink?: string;
  slide5TextPosition?: string;
}

export default function ThemeManager() {
  const { t: adminT, i18n } = useTranslation('admin');
  const currentLanguage = i18n.language as SupportedLanguage;
  
  // Helper function for multilingual FormData updates
  function createMultilingualFormDataUpdate(formData: FormData, baseField: string) {
    const result: Record<string, any> = {};
    
    // Base field (Russian)
    result[baseField] = formData.get(baseField) as string || "";
    
    // Language-specific fields
    const languages: SupportedLanguage[] = ['en', 'he', 'ar'];
    languages.forEach(lang => {
      const capitalizedLang = lang.charAt(0).toUpperCase() + lang.slice(1);
      const langField = `${baseField}${capitalizedLang}`;
      result[langField] = formData.get(langField) as string || "";
    });
    
    return result;
  }

  // Helper function for language-specific field updates
  function createLanguageSpecificUpdate(formData: FormData, baseField: string, currentLang: SupportedLanguage) {
    const result: Record<string, any> = {};
    const value = formData.get(baseField) as string || "";
    
    console.log(`🔍 Saving ${baseField} for language ${currentLang}:`, value);
    
    if (currentLang === 'ru') {
      // For Russian, save to base field
      result[baseField] = value;
      console.log(`📝 Setting ${baseField} = "${value}"`);
    } else {
      // For other languages, save to language-specific field
      const capitalizedLang = currentLang.charAt(0).toUpperCase() + currentLang.slice(1);
      const langField = `${baseField}${capitalizedLang}`;
      result[langField] = value;
      console.log(`📝 Setting ${langField} = "${value}"`);
    }
    
    return result;
  }
  
  // Helper function to get multilingual theme name with fallback
  const getThemeName = (theme: ThemeData) => {
    const currentLang = i18n.language;
    if (currentLang === 'ru') return theme.name;
    const translatedName = (theme as any)[`name_${currentLang}`];
    return translatedName || theme.name; // fallback to Russian
  };
  
  // Helper function to get multilingual theme description with fallback
  const getThemeDescription = (theme: ThemeData) => {
    const currentLang = i18n.language;
    if (currentLang === 'ru') return theme.description;
    const translatedDesc = (theme as any)[`description_${currentLang}`];
    return translatedDesc || theme.description; // fallback to Russian
  };
  

  
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState<ThemeData | null>(null);
  const [previewTheme, setPreviewTheme] = useState<ThemeData | null>(null);

  useModalBackButton(isCreateDialogOpen, () => setIsCreateDialogOpen(false));
  useModalBackButton(!!editingTheme, () => setEditingTheme(null));

  // State for multilingual fields
  const [themeFields, setThemeFields] = useState({
    name: '',
    name_en: '',
    name_he: '',
    name_ar: '',
    description: '',
    description_en: '',
    description_he: '',
    description_ar: ''
  });
  
  // State for logoTextMode in edit dialog (persists across tab switches)
  const [editLogoTextMode, setEditLogoTextMode] = useState('storeName');

  // State for multilingual images
  const [themeImages, setThemeImages] = useState({
    logoUrl: '',
    logoUrl_en: '',
    logoUrl_he: '',
    logoUrl_ar: '',
    bannerImageUrl: '',
    bannerImageUrl_en: '',
    bannerImageUrl_he: '',
    bannerImageUrl_ar: '',
    cartBannerImage: '',
    cartBannerImage_en: '',
    cartBannerImage_he: '',
    cartBannerImage_ar: '',
    bottomBanner1Url: '',
    bottomBanner1Url_en: '',
    bottomBanner1Url_he: '',
    bottomBanner1Url_ar: '',
    bottomBanner2Url: '',
    bottomBanner2Url_en: '',
    bottomBanner2Url_he: '',
    bottomBanner2Url_ar: ''
  });
  
  // Initialize fields when editing theme or opening create dialog
  useEffect(() => {
    if (editingTheme) {
      setThemeFields({
        name: editingTheme.name || '',
        name_en: (editingTheme as any).name_en || '',
        name_he: (editingTheme as any).name_he || '',
        name_ar: (editingTheme as any).name_ar || '',
        description: editingTheme.description || '',
        description_en: (editingTheme as any).description_en || '',
        description_he: (editingTheme as any).description_he || '',
        description_ar: (editingTheme as any).description_ar || ''
      });
      setEditLogoTextMode((editingTheme as any).logoTextMode || 'storeName');
      setThemeImages({
        logoUrl: editingTheme.logoUrl || '',
        logoUrl_en: (editingTheme as any).logoUrl_en || '',
        logoUrl_he: (editingTheme as any).logoUrl_he || '',
        logoUrl_ar: (editingTheme as any).logoUrl_ar || '',
        bannerImageUrl: editingTheme.bannerImageUrl || '',
        bannerImageUrl_en: (editingTheme as any).bannerImageUrl_en || '',
        bannerImageUrl_he: (editingTheme as any).bannerImageUrl_he || '',
        bannerImageUrl_ar: (editingTheme as any).bannerImageUrl_ar || '',
        cartBannerImage: editingTheme.cartBannerImage || '',
        cartBannerImage_en: (editingTheme as any).cartBannerImage_en || '',
        cartBannerImage_he: (editingTheme as any).cartBannerImage_he || '',
        cartBannerImage_ar: (editingTheme as any).cartBannerImage_ar || '',
        bottomBanner1Url: editingTheme.bottomBanner1Url || '',
        bottomBanner1Url_en: (editingTheme as any).bottomBanner1Url_en || '',
        bottomBanner1Url_he: (editingTheme as any).bottomBanner1Url_he || '',
        bottomBanner1Url_ar: (editingTheme as any).bottomBanner1Url_ar || '',
        bottomBanner2Url: editingTheme.bottomBanner2Url || '',
        bottomBanner2Url_en: (editingTheme as any).bottomBanner2Url_en || '',
        bottomBanner2Url_he: (editingTheme as any).bottomBanner2Url_he || '',
        bottomBanner2Url_ar: (editingTheme as any).bottomBanner2Url_ar || ''
      });
    } else if (isCreateDialogOpen) {
      // Reset fields for new theme
      setThemeFields({
        name: '',
        name_en: '',
        name_he: '',
        name_ar: '',
        description: '',
        description_en: '',
        description_he: '',
        description_ar: ''
      });
      setThemeImages({
        logoUrl: '',
        logoUrl_en: '',
        logoUrl_he: '',
        logoUrl_ar: '',
        bannerImageUrl: '',
        bannerImageUrl_en: '',
        bannerImageUrl_he: '',
        bannerImageUrl_ar: '',
        cartBannerImage: '',
        cartBannerImage_en: '',
        cartBannerImage_he: '',
        cartBannerImage_ar: '',
        bottomBanner1Url: '',
        bottomBanner1Url_en: '',
        bottomBanner1Url_he: '',
        bottomBanner1Url_ar: '',
        bottomBanner2Url: '',
        bottomBanner2Url_en: '',
        bottomBanner2Url_he: '',
        bottomBanner2Url_ar: ''
      });
    }
  }, [editingTheme, isCreateDialogOpen]);
  
  const [visualSettings, setVisualSettings] = useState({
    showBannerImage: true,
    showTitleDescription: true,
    showInfoBlocks: true,
    infoBlocksPosition: 'top',
    showSpecialOffers: true,
    showAboutUs: false,
    homeBlockOrder: [...DEFAULT_HOME_BLOCK_ORDER_TOP] as HomeBlockId[],
    showCategoryMenu: true,
    categoryDisplayStyle: 'default',
    productImageAspect: 'horizontal',
    productImageClickModal: false,
    showWhatsAppChat: true,
    guestPromoEnabled: false,
    showCartBanner: false,
    showBottomBanners: false
  });
  const [editVisualSettings, setEditVisualSettings] = useState({
    showBannerImage: true,
    showTitleDescription: true,
    showInfoBlocks: true,
    infoBlocksPosition: 'top',
    showSpecialOffers: true,
    showAboutUs: false,
    homeBlockOrder: [...DEFAULT_HOME_BLOCK_ORDER_TOP] as HomeBlockId[],
    showCategoryMenu: true,
    categoryDisplayStyle: 'default',
    productImageAspect: 'horizontal',
    productImageClickModal: false,
    showWhatsAppChat: true,
    guestPromoEnabled: false,
    showCartBanner: false,
    showBottomBanners: false
  });
  const [editCartBannerType, setEditCartBannerType] = useState('text');
  const [createCartBannerType, setCreateCartBannerType] = useState('text');
  
  // States for image URLs
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editBannerImageUrl, setEditBannerImageUrl] = useState('');
  const [editCartBannerImage, setEditCartBannerImage] = useState('');
  const [editBottomBanner1Url, setEditBottomBanner1Url] = useState('');
  const [editBottomBanner2Url, setEditBottomBanner2Url] = useState('');
  const [createLogoUrl, setCreateLogoUrl] = useState('');
  const [createBannerImageUrl, setCreateBannerImageUrl] = useState('');
  const [createCartBannerImage, setCreateCartBannerImage] = useState('');
  const [createBottomBanner1Url, setCreateBottomBanner1Url] = useState('');
  const [createBottomBanner2Url, setCreateBottomBanner2Url] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Initialize edit visual settings when editing theme changes
  useEffect(() => {
    if (editingTheme) {
      const resolvedOrder = resolveHomeBlockOrder(
        editingTheme.homeBlockOrder,
        editingTheme.infoBlocksPosition,
      );
      setEditVisualSettings({
        showBannerImage: editingTheme.showBannerImage ?? true,
        showTitleDescription: editingTheme.showTitleDescription ?? true,
        showInfoBlocks: editingTheme.showInfoBlocks ?? true,
        infoBlocksPosition: deriveInfoBlocksPosition(resolvedOrder),
        showSpecialOffers: editingTheme.showSpecialOffers ?? true,
        showAboutUs: editingTheme.showAboutUs ?? false,
        homeBlockOrder: resolvedOrder,
        showCategoryMenu: editingTheme.showCategoryMenu ?? true,
        categoryDisplayStyle: (editingTheme as any).categoryDisplayStyle || 'default',
        productImageAspect: (editingTheme as any).productImageAspect || 'horizontal',
        productImageClickModal: (editingTheme as any).productImageClickModal ?? false,
        showWhatsAppChat: editingTheme.showWhatsAppChat ?? true,
        guestPromoEnabled: (editingTheme as any).guestPromoEnabled ?? false,
        showCartBanner: editingTheme.showCartBanner ?? false,
        showBottomBanners: editingTheme.showBottomBanners ?? false
      });
      setEditCartBannerType(editingTheme.cartBannerType || 'text');
      setEditLogoUrl(editingTheme.logoUrl || '');
      setEditBannerImageUrl(editingTheme.bannerImageUrl || '');
      setEditCartBannerImage(editingTheme.cartBannerImage || '');
      setEditBottomBanner1Url(editingTheme.bottomBanner1Url || '');
      setEditBottomBanner2Url(editingTheme.bottomBanner2Url || '');
    }
  }, [editingTheme]);

  const { data: themes, isLoading } = useQuery<ThemeData[]>({
    queryKey: ["/api/admin/themes"],
  });

  const { data: storeSettings } = useQuery<Partial<ThemeData>>({
    queryKey: ["/api/settings"],
  });

  const themesDefaultLang = (storeSettings as any)?.defaultLanguage || 'ru';

  const createThemeMutation = useMutation({
    mutationFn: async (themeData: Omit<ThemeData, "id" | "isActive">) => {
      return await apiRequest("POST", "/api/admin/themes", themeData);
    },
    onSuccess: (newTheme) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/themes"] });
      
      // Automatically activate the newly created theme
      if (newTheme && newTheme.id) {
        activateThemeMutation.mutate(newTheme.id);
      }
      
      setIsCreateDialogOpen(false);
      toast({
        title: adminT("themes.success"),
        description: adminT("themes.createSuccess"),
      });
    },
    onError: (error: any) => {
      console.error("Theme creation error:", error);
      toast({
        title: adminT("themes.error"),
        description: error?.message || adminT("themes.createError"),
        variant: "destructive",
      });
    },
  });

  const updateThemeMutation = useMutation({
    mutationFn: async ({ id, ...themeData }: Partial<ThemeData> & { id: string }) => {
      const res = await apiRequest("PUT", `/api/admin/themes/${id}`, themeData);
      return res; // apiRequest уже возвращает parsed JSON
    },
    onSuccess: (updatedTheme) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/themes"] });
      // Invalidate store settings to refresh header style for all users
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      setEditingTheme(null);
      
      // Apply theme immediately if it's the active theme
      if (updatedTheme.isActive) {
        // Get the full theme data from cache or fetch it
        const cachedThemes = queryClient.getQueryData<ThemeData[]>(["/api/admin/themes"]);
        const fullTheme = cachedThemes?.find(t => t.id === updatedTheme.id);
        const themeToApply = fullTheme || updatedTheme;
        // Apply colors directly to CSS custom properties
        const root = document.documentElement;
        
        // Update primary colors which are most commonly used
        const convertColorToHsl = (color: string) => {
          return color.startsWith('#') ? hexToHsl(color) : color;
        };
        
        root.style.setProperty('--color-primary', convertColorToHsl(themeToApply.primaryColor));
        root.style.setProperty('--color-primary-dark', convertColorToHsl(themeToApply.primaryDarkColor));
        root.style.setProperty('--color-primary-light', convertColorToHsl(themeToApply.primaryLightColor));
        root.style.setProperty('--color-secondary', convertColorToHsl(themeToApply.secondaryColor));
        root.style.setProperty('--color-accent', convertColorToHsl(themeToApply.accentColor));
        
        // Auto-determine contrasting text color for primary background
        const isLightPrimary = (() => {
          const color = updatedTheme.primaryColor;
          if (color.includes('hsl')) {
            const hslMatch = color.match(/hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/);
            if (hslMatch) {
              const l = parseInt(hslMatch[3]);
              return l > 60;
            }
          }
          if (color.includes('#')) {
            const hex = color.replace('#', '');
            const r = parseInt(hex.substr(0, 2), 16);
            const g = parseInt(hex.substr(2, 2), 16);
            const b = parseInt(hex.substr(4, 2), 16);
            const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            return luminance > 0.6;
          }
          return false;
        })();
        
        // Use the custom primary text color from theme settings
        root.style.setProperty('--color-primary-foreground', convertColorToHsl(themeToApply.primaryTextColor));
        
        // Update status colors
        root.style.setProperty('--color-success', convertColorToHsl(themeToApply.successColor));
        root.style.setProperty('--color-success-light', convertColorToHsl(themeToApply.successLightColor));
        root.style.setProperty('--color-warning', convertColorToHsl(themeToApply.warningColor));
        root.style.setProperty('--color-warning-light', convertColorToHsl(themeToApply.warningLightColor));
        root.style.setProperty('--color-error', convertColorToHsl(themeToApply.errorColor));
        root.style.setProperty('--color-error-light', convertColorToHsl(themeToApply.errorLightColor));
        root.style.setProperty('--color-info', convertColorToHsl(themeToApply.infoColor));
        root.style.setProperty('--color-info-light', convertColorToHsl(themeToApply.infoLightColor));
        
        // Update special colors
        if (themeToApply.tomorrowColor) {
          root.style.setProperty('--color-tomorrow', convertColorToHsl(themeToApply.tomorrowColor));
        }
        if (themeToApply.tomorrowDarkColor) {
          root.style.setProperty('--color-tomorrow-dark', convertColorToHsl(themeToApply.tomorrowDarkColor));
        }
        if (themeToApply.tomorrowLightColor) {
          root.style.setProperty('--color-tomorrow-light', convertColorToHsl(themeToApply.tomorrowLightColor));
        }
        if (themeToApply.outOfStockColor) {
          root.style.setProperty('--color-out-of-stock', convertColorToHsl(themeToApply.outOfStockColor));
        }
        
        // Update shadows for special colors
        const tomorrowRgb = (() => {
          const color = updatedTheme.tomorrowColor;
          if (color.includes('hsl')) {
            const hslMatch = color.match(/hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/);
            if (hslMatch) {
              const h = parseInt(hslMatch[1]) / 360;
              const s = parseInt(hslMatch[2]) / 100;
              const l = parseInt(hslMatch[3]) / 100;
              
              const c = (1 - Math.abs(2 * l - 1)) * s;
              const x = c * (1 - Math.abs((h * 6) % 2 - 1));
              const m = l - c / 2;
              
              let r = 0, g = 0, b = 0;
              if (h >= 0 && h < 1/6) { r = c; g = x; b = 0; }
              else if (h >= 1/6 && h < 2/6) { r = x; g = c; b = 0; }
              else if (h >= 2/6 && h < 3/6) { r = 0; g = c; b = x; }
              else if (h >= 3/6 && h < 4/6) { r = 0; g = x; b = c; }
              else if (h >= 4/6 && h < 5/6) { r = x; g = 0; b = c; }
              else if (h >= 5/6 && h < 1) { r = c; g = 0; b = x; }
              
              return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
            }
          }
          if (color.includes('#')) {
            const hex = color.replace('#', '');
            const r = parseInt(hex.substr(0, 2), 16);
            const g = parseInt(hex.substr(2, 2), 16);
            const b = parseInt(hex.substr(4, 2), 16);
            return [r, g, b];
          }
          return [239, 68, 68]; // fallback red
        })();
        
        root.style.setProperty('--shadow-tomorrow', `0 4px 14px 0 rgba(${tomorrowRgb[0]}, ${tomorrowRgb[1]}, ${tomorrowRgb[2]}, 0.3)`);
        
        // Update neutral colors
        root.style.setProperty('--color-splash-bg', convertColorToHsl(updatedTheme.splashBgColor));
        root.style.setProperty('--color-white', convertColorToHsl(updatedTheme.whiteColor));
        root.style.setProperty('--color-gray-50', convertColorToHsl(updatedTheme.gray50Color));
        root.style.setProperty('--color-gray-100', convertColorToHsl(updatedTheme.gray100Color));
        root.style.setProperty('--color-gray-200', convertColorToHsl(updatedTheme.gray200Color));
        root.style.setProperty('--color-gray-300', convertColorToHsl(updatedTheme.gray300Color));
        root.style.setProperty('--color-gray-400', convertColorToHsl(updatedTheme.gray400Color));
        root.style.setProperty('--color-gray-500', convertColorToHsl(updatedTheme.gray500Color));
        root.style.setProperty('--color-gray-600', convertColorToHsl(updatedTheme.gray600Color));
        root.style.setProperty('--color-gray-700', convertColorToHsl(updatedTheme.gray700Color));
        root.style.setProperty('--color-gray-800', convertColorToHsl(updatedTheme.gray800Color));
        root.style.setProperty('--color-gray-900', convertColorToHsl(updatedTheme.gray900Color));
        
        // Update Tailwind CSS variables for hover:text-primary and other Tailwind classes
        root.style.setProperty('--primary', convertColorToHsl(updatedTheme.primaryColor));
        root.style.setProperty('--primary-foreground', convertColorToHsl(updatedTheme.primaryTextColor));
        
        // Update info block icon colors
        if (updatedTheme.workingHoursIconColor) {
          root.style.setProperty('--color-working-hours-icon', convertColorToHsl(updatedTheme.workingHoursIconColor));
        }
        if (updatedTheme.contactsIconColor) {
          root.style.setProperty('--color-contacts-icon', convertColorToHsl(updatedTheme.contactsIconColor));
        }
        if (updatedTheme.paymentDeliveryIconColor) {
          root.style.setProperty('--color-payment-delivery-icon', convertColorToHsl(updatedTheme.paymentDeliveryIconColor));
        }
        
      }

      // Don't automatically activate theme after save - only apply visual changes if it's already active
      const currentActiveTheme = themes?.find(theme => theme.isActive);
      if (currentActiveTheme && currentActiveTheme.id === updatedTheme.id) {
        // Only sync with store settings without showing activation message
        queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      }
      
      // Force refresh of store settings to show logo and banner changes immediately
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      
      // Notify other components about theme update (especially banner images)
      window.dispatchEvent(new CustomEvent('themeUpdated', { 
        detail: { theme: updatedTheme } 
      }));
      
      toast({
        title: adminT("themes.success"),
        description: adminT("themes.updateSuccess"),
      });
    },
    onError: (error: any) => {
      console.error("Theme update error:", error);
      toast({
        title: adminT("themes.error"),
        description: error?.message || adminT("themes.updateError"),
        variant: "destructive",
      });
    },
  });

  const activateThemeMutation = useMutation({
    mutationFn: async (themeId: string) => {
      return await apiRequest("POST", `/api/admin/themes/${themeId}/activate`);
    },
    onSuccess: (activatedTheme) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/themes"] });
      // Invalidate store settings to refresh header style for all users
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      
      // Apply the theme immediately to the UI
      const theme: Theme = {
        id: activatedTheme.id,
        name: activatedTheme.name,
        description: activatedTheme.description,
        colors: {
          primary: activatedTheme.primaryColor,
          primaryText: activatedTheme.primaryTextColor,
          primaryDark: activatedTheme.primaryDarkColor,
          primaryLight: activatedTheme.primaryLightColor,
          secondary: activatedTheme.secondaryColor,
          accent: activatedTheme.accentColor,
          success: activatedTheme.successColor,
          successLight: activatedTheme.successLightColor,
          warning: activatedTheme.warningColor,
          warningLight: activatedTheme.warningLightColor,
          error: activatedTheme.errorColor,
          errorLight: activatedTheme.errorLightColor,
          info: activatedTheme.infoColor,
          infoLight: activatedTheme.infoLightColor,
          tomorrow: activatedTheme.tomorrowColor,
          tomorrowLight: activatedTheme.tomorrowLightColor,
          outOfStock: activatedTheme.outOfStockColor,
          white: activatedTheme.whiteColor,
          gray50: activatedTheme.gray50Color,
          gray100: activatedTheme.gray100Color,
          gray200: activatedTheme.gray200Color,
          gray300: activatedTheme.gray300Color,
          gray400: activatedTheme.gray400Color,
          gray500: activatedTheme.gray500Color,
          gray600: activatedTheme.gray600Color,
          gray700: activatedTheme.gray700Color,
          gray800: activatedTheme.gray800Color,
          gray900: activatedTheme.gray900Color,
        },
        typography: {
          fontFamilyPrimary: activatedTheme.fontFamilyPrimary,
          fontFamilySecondary: activatedTheme.fontFamilySecondary,
          fontSizeXs: defaultTheme.typography.fontSizeXs,
          fontSizeSm: defaultTheme.typography.fontSizeSm,
          fontSizeBase: defaultTheme.typography.fontSizeBase,
          fontSizeLg: defaultTheme.typography.fontSizeLg,
          fontSizeXl: defaultTheme.typography.fontSizeXl,
          fontSize2xl: defaultTheme.typography.fontSize2xl,
          fontSize3xl: defaultTheme.typography.fontSize3xl,
          fontSize4xl: defaultTheme.typography.fontSize4xl,
          fontSize5xl: defaultTheme.typography.fontSize5xl,
          fontSize6xl: defaultTheme.typography.fontSize6xl,
          fontWeightLight: defaultTheme.typography.fontWeightLight,
          fontWeightNormal: defaultTheme.typography.fontWeightNormal,
          fontWeightMedium: defaultTheme.typography.fontWeightMedium,
          fontWeightSemibold: defaultTheme.typography.fontWeightSemibold,
          fontWeightBold: defaultTheme.typography.fontWeightBold,
        },
        spacing: defaultTheme.spacing,
        borderRadius: defaultTheme.borderRadius,
        shadows: {
          sm: defaultTheme.shadows.sm,
          md: defaultTheme.shadows.md,
          lg: defaultTheme.shadows.lg,
          xl: defaultTheme.shadows.xl,
          primary: activatedTheme.primaryShadow,
          success: activatedTheme.successShadow,
          warning: activatedTheme.warningShadow,
          error: activatedTheme.errorShadow,
          info: activatedTheme.infoShadow,
          tomorrow: activatedTheme.tomorrowShadow,
          gray: activatedTheme.grayShadow,
        },
      };
      
      applyTheme(theme);
      
      toast({
        title: adminT("themes.success"),
        description: adminT("themes.activateSuccess"),
      });
    },
    onError: () => {
      toast({
        title: adminT("themes.error"),
        description: adminT("themes.activateError"),
        variant: "destructive",
      });
    },
  });

  const deleteThemeMutation = useMutation({
    mutationFn: async (themeId: string) => {
      await apiRequest("DELETE", `/api/admin/themes/${themeId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/themes"] });
      toast({
        title: adminT("themes.success"),
        description: adminT("themes.deleteSuccess"),
      });
    },
    onError: () => {
      toast({
        title: adminT("themes.error"),
        description: adminT("themes.deleteError"),
        variant: "destructive",
      });
    },
  });

  const handleCreateTheme = (formData: FormData) => {
    const defaultLang = (storeSettings as any)?.defaultLanguage || 'ru';
    const requiredNameField = defaultLang === 'ru' ? 'name' : `name_${defaultLang}` as keyof typeof themeFields;
    const nameVal = (themeFields[requiredNameField as keyof typeof themeFields] || '').trim();
    if (!nameVal) {
      toast({ title: adminT('themes.nameRequired') || 'Введите название темы', variant: 'destructive' });
      return;
    }
    const convertColorToHsl = (color: string | null) => {
      if (!color) return '';
      return color.startsWith('#') ? hexToHsl(color) : color;
    };

    const themeData = {
      name: themeFields.name,
      name_en: themeFields.name_en,
      name_he: themeFields.name_he,
      name_ar: themeFields.name_ar,
      description: themeFields.description,
      description_en: themeFields.description_en,
      description_he: themeFields.description_he,
      description_ar: themeFields.description_ar,
      primaryColor: convertColorToHsl(formData.get("primaryColor") as string),
      primaryTextColor: convertColorToHsl(formData.get("primaryTextColor") as string),
      primaryDarkColor: convertColorToHsl(formData.get("primaryDarkColor") as string),
      primaryLightColor: formData.get("primaryLightColor") as string,
      secondaryColor: formData.get("secondaryColor") as string,
      accentColor: formData.get("accentColor") as string,
      successColor: formData.get("successColor") as string,
      successLightColor: formData.get("successLightColor") as string,
      warningColor: formData.get("warningColor") as string,
      warningLightColor: formData.get("warningLightColor") as string,
      errorColor: formData.get("errorColor") as string,
      errorLightColor: formData.get("errorLightColor") as string,
      infoColor: formData.get("infoColor") as string,
      infoLightColor: formData.get("infoLightColor") as string,
      tomorrowColor: formData.get("tomorrowColor") as string,
      tomorrowDarkColor: formData.get("tomorrowDarkColor") as string,
      tomorrowLightColor: formData.get("tomorrowLightColor") as string,
      outOfStockColor: formData.get("outOfStockColor") as string,
      workingHoursIconColor: formData.get("workingHoursIconColor") as string,
      contactsIconColor: formData.get("contactsIconColor") as string,
      paymentDeliveryIconColor: formData.get("paymentDeliveryIconColor") as string,
      headerStyle: formData.get("headerStyle") as string,
      logoTextMode: formData.get("logoTextMode") as string || 'storeName',
      bannerButtonText: formData.get("bannerButtonText") as string || adminT('themes.buttonTextDefault'),
      bannerButtonLink: formData.get("bannerButtonLink") as string || "#categories",
      logoUrl: formData.get("logoUrl") as string || themeImages.logoUrl,
      logoUrl_en: formData.get("logoUrl_en") as string || themeImages.logoUrl_en,
      logoUrl_he: formData.get("logoUrl_he") as string || themeImages.logoUrl_he,
      logoUrl_ar: formData.get("logoUrl_ar") as string || themeImages.logoUrl_ar,
      bannerImageUrl: formData.get("bannerImageUrl") as string || themeImages.bannerImageUrl,
      bannerImageUrl_en: formData.get("bannerImageUrl_en") as string || themeImages.bannerImageUrl_en,
      bannerImageUrl_he: formData.get("bannerImageUrl_he") as string || themeImages.bannerImageUrl_he,
      bannerImageUrl_ar: formData.get("bannerImageUrl_ar") as string || themeImages.bannerImageUrl_ar,
      // Cart banner settings
      showCartBanner: formData.get("showCartBanner") === "true",
      cartBannerType: formData.get("cartBannerType") as string || "text",
      cartBannerImage: formData.get("cartBannerImage") as string || themeImages.cartBannerImage,
      cartBannerImage_en: formData.get("cartBannerImage_en") as string || themeImages.cartBannerImage_en,
      cartBannerImage_he: formData.get("cartBannerImage_he") as string || themeImages.cartBannerImage_he,
      cartBannerImage_ar: formData.get("cartBannerImage_ar") as string || themeImages.cartBannerImage_ar,
      ...createLanguageSpecificUpdate(formData, "cartBannerText", currentLanguage),
      cartBannerBgColor: formData.get("cartBannerBgColor") as string || "#f97316",
      cartBannerTextColor: formData.get("cartBannerTextColor") as string || "#ffffff",
      // Bottom banners settings
      showBottomBanners: visualSettings.showBottomBanners,
      bottomBanner1Url: formData.get("bottomBanner1Url") as string || themeImages.bottomBanner1Url,
      bottomBanner1Url_en: formData.get("bottomBanner1Url_en") as string || themeImages.bottomBanner1Url_en,
      bottomBanner1Url_he: formData.get("bottomBanner1Url_he") as string || themeImages.bottomBanner1Url_he,
      bottomBanner1Url_ar: formData.get("bottomBanner1Url_ar") as string || themeImages.bottomBanner1Url_ar,
      bottomBanner1Link: formData.get("bottomBanner1Link") as string || "",
      bottomBanner2Url: formData.get("bottomBanner2Url") as string || themeImages.bottomBanner2Url,
      bottomBanner2Url_en: formData.get("bottomBanner2Url_en") as string || themeImages.bottomBanner2Url_en,
      bottomBanner2Url_he: formData.get("bottomBanner2Url_he") as string || themeImages.bottomBanner2Url_he,
      bottomBanner2Url_ar: formData.get("bottomBanner2Url_ar") as string || themeImages.bottomBanner2Url_ar,
      bottomBanner2Link: formData.get("bottomBanner2Link") as string || "",
      modernBlock1Icon: formData.get("modernBlock1Icon") as string || "",
      modernBlock1Text: formData.get("modernBlock1Text") as string || "",
      modernBlock2Icon: formData.get("modernBlock2Icon") as string || "",
      modernBlock2Text: formData.get("modernBlock2Text") as string || "",
      modernBlock3Icon: formData.get("modernBlock3Icon") as string || "",
      modernBlock3Text: formData.get("modernBlock3Text") as string || "",
      // Visual display settings
      showBannerImage: formData.get("showBannerImage") === "true",
      showTitleDescription: formData.get("showTitleDescription") === "true",
      showInfoBlocks: visualSettings.showInfoBlocks,
      infoBlocksPosition: deriveInfoBlocksPosition(visualSettings.homeBlockOrder),
      showSpecialOffers: visualSettings.showSpecialOffers,
      showAboutUs: visualSettings.showAboutUs,
      homeBlockOrder: visualSettings.homeBlockOrder,
      showCategoryMenu: formData.get("showCategoryMenu") === "true",
      categoryDisplayStyle: formData.get("categoryDisplayStyle") as string || "default",
      productImageAspect: visualSettings.productImageAspect || "horizontal",
      productImageClickModal: visualSettings.productImageClickModal,
      showWhatsAppChat: formData.get("showWhatsAppChat") === "true",
      guestPromoEnabled: formData.get("guestPromoEnabled") === "true",
      guestPromoText: formData.get("guestPromoText") as string || "",
      guestPromoText_en: formData.get("guestPromoText_en") as string || "",
      guestPromoText_he: formData.get("guestPromoText_he") as string || "",
      guestPromoText_ar: formData.get("guestPromoText_ar") as string || "",
      splashBgColor: formData.get("splashBgColor") as string,
      whiteColor: formData.get("whiteColor") as string,
      gray50Color: formData.get("gray50Color") as string,
      gray100Color: formData.get("gray100Color") as string,
      gray200Color: formData.get("gray200Color") as string,
      gray300Color: formData.get("gray300Color") as string,
      gray400Color: formData.get("gray400Color") as string,
      gray500Color: formData.get("gray500Color") as string,
      gray600Color: formData.get("gray600Color") as string,
      gray700Color: formData.get("gray700Color") as string,
      gray800Color: formData.get("gray800Color") as string,
      gray900Color: formData.get("gray900Color") as string,
      fontFamilyPrimary: formData.get("fontFamilyPrimary") as string,
      fontFamilySecondary: formData.get("fontFamilySecondary") as string,
      primaryShadow: formData.get("primaryShadow") as string,
      successShadow: formData.get("successShadow") as string,
      warningShadow: formData.get("warningShadow") as string,
      errorShadow: formData.get("errorShadow") as string,
      infoShadow: formData.get("infoShadow") as string,
      tomorrowShadow: formData.get("tomorrowShadow") as string || "0 4px 14px 0 rgba(147, 51, 234, 0.3)",
      grayShadow: formData.get("grayShadow") as string,
      sliderAutoplay: formData.get("sliderAutoplay") === "true",
      sliderSpeed: parseInt(formData.get("sliderSpeed") as string) || 5000,
      sliderEffect: formData.get("sliderEffect") as string || "fade",
      slide1Image: formData.get("slide1Image") as string || "",
      slide1Image_en: formData.get("slide1Image_en") as string || "",
      slide1Image_he: formData.get("slide1Image_he") as string || "",
      slide1Image_ar: formData.get("slide1Image_ar") as string || "",
      ...createMultilingualFormDataUpdate(formData, "slide1Title"),
      ...createMultilingualFormDataUpdate(formData, "slide1Subtitle"),
      ...createMultilingualFormDataUpdate(formData, "slide1ButtonText"),
      slide1ButtonLink: formData.get("slide1ButtonLink") as string || "",
      slide1TextPosition: formData.get("slide1TextPosition") as string || "left",
      slide2Image: formData.get("slide2Image") as string || "",
      slide2Image_en: formData.get("slide2Image_en") as string || "",
      slide2Image_he: formData.get("slide2Image_he") as string || "",
      slide2Image_ar: formData.get("slide2Image_ar") as string || "",
      ...createMultilingualFormDataUpdate(formData, "slide2Title"),
      ...createMultilingualFormDataUpdate(formData, "slide2Subtitle"),
      ...createMultilingualFormDataUpdate(formData, "slide2ButtonText"),
      slide2ButtonLink: formData.get("slide2ButtonLink") as string || "",
      slide2TextPosition: formData.get("slide2TextPosition") as string || "left",
      slide3Image: formData.get("slide3Image") as string || "",
      slide3Image_en: formData.get("slide3Image_en") as string || "",
      slide3Image_he: formData.get("slide3Image_he") as string || "",
      slide3Image_ar: formData.get("slide3Image_ar") as string || "",
      ...createMultilingualFormDataUpdate(formData, "slide3Title"),
      ...createMultilingualFormDataUpdate(formData, "slide3Subtitle"),
      ...createMultilingualFormDataUpdate(formData, "slide3ButtonText"),
      slide3ButtonLink: formData.get("slide3ButtonLink") as string || "",
      slide3TextPosition: formData.get("slide3TextPosition") as string || "left",
      slide4Image: formData.get("slide4Image") as string || "",
      slide4Image_en: formData.get("slide4Image_en") as string || "",
      slide4Image_he: formData.get("slide4Image_he") as string || "",
      slide4Image_ar: formData.get("slide4Image_ar") as string || "",
      ...createMultilingualFormDataUpdate(formData, "slide4Title"),
      ...createMultilingualFormDataUpdate(formData, "slide4Subtitle"),
      ...createMultilingualFormDataUpdate(formData, "slide4ButtonText"),
      slide4ButtonLink: formData.get("slide4ButtonLink") as string || "",
      slide4TextPosition: formData.get("slide4TextPosition") as string || "left",
      slide5Image: formData.get("slide5Image") as string || "",
      slide5Image_en: formData.get("slide5Image_en") as string || "",
      slide5Image_he: formData.get("slide5Image_he") as string || "",
      slide5Image_ar: formData.get("slide5Image_ar") as string || "",
      ...createMultilingualFormDataUpdate(formData, "slide5Title"),
      ...createMultilingualFormDataUpdate(formData, "slide5Subtitle"),
      ...createMultilingualFormDataUpdate(formData, "slide5ButtonText"),
      slide5ButtonLink: formData.get("slide5ButtonLink") as string || "",
      slide5TextPosition: formData.get("slide5TextPosition") as string || "left",
    };

    createThemeMutation.mutate(themeData);
  };

  const handleUpdateTheme = (formData: FormData, themeId: string) => {
    const defaultLang = (storeSettings as any)?.defaultLanguage || 'ru';
    const requiredNameField = defaultLang === 'ru' ? 'name' : `name_${defaultLang}` as keyof typeof themeFields;

    // Auto-fill the default language name from Russian base name if it's empty.
    // Allows saving without errors when the theme was created before the default language changed.
    const autoFilledNames = {
      name: themeFields.name,
      name_en: themeFields.name_en,
      name_he: themeFields.name_he,
      name_ar: themeFields.name_ar,
    };
    if (defaultLang !== 'ru') {
      const defaultKey = `name_${defaultLang}` as keyof typeof autoFilledNames;
      if (!autoFilledNames[defaultKey] && autoFilledNames.name) {
        autoFilledNames[defaultKey] = autoFilledNames.name;
      }
    }

    const nameVal = (autoFilledNames[requiredNameField as keyof typeof autoFilledNames] || '').trim();
    if (!nameVal) {
      toast({ title: adminT('themes.nameRequired') || 'Введите название темы', variant: 'destructive' });
      return;
    }
    const convertColorToHsl = (color: string | null) => {
      if (!color) return '';
      return color.startsWith('#') ? hexToHsl(color) : color;
    };

    const themeData = {
      name: autoFilledNames.name,
      name_en: autoFilledNames.name_en,
      name_he: autoFilledNames.name_he,
      name_ar: autoFilledNames.name_ar,
      description: themeFields.description,
      description_en: themeFields.description_en,
      description_he: themeFields.description_he,
      description_ar: themeFields.description_ar,
      primaryColor: convertColorToHsl(formData.get("primaryColor") as string),
      primaryTextColor: convertColorToHsl(formData.get("primaryTextColor") as string),
      primaryDarkColor: convertColorToHsl(formData.get("primaryDarkColor") as string),
      primaryLightColor: convertColorToHsl(formData.get("primaryLightColor") as string),
      secondaryColor: convertColorToHsl(formData.get("secondaryColor") as string),
      accentColor: convertColorToHsl(formData.get("accentColor") as string),
      successColor: convertColorToHsl(formData.get("successColor") as string),
      successLightColor: convertColorToHsl(formData.get("successLightColor") as string),
      warningColor: convertColorToHsl(formData.get("warningColor") as string),
      warningLightColor: convertColorToHsl(formData.get("warningLightColor") as string),
      errorColor: convertColorToHsl(formData.get("errorColor") as string),
      errorLightColor: convertColorToHsl(formData.get("errorLightColor") as string),
      infoColor: convertColorToHsl(formData.get("infoColor") as string),
      infoLightColor: convertColorToHsl(formData.get("infoLightColor") as string),
      tomorrowColor: convertColorToHsl(formData.get("tomorrowColor") as string),
      tomorrowDarkColor: convertColorToHsl(formData.get("tomorrowDarkColor") as string),
      tomorrowLightColor: convertColorToHsl(formData.get("tomorrowLightColor") as string),
      outOfStockColor: convertColorToHsl(formData.get("outOfStockColor") as string),
      workingHoursIconColor: convertColorToHsl(formData.get("workingHoursIconColor") as string),
      contactsIconColor: convertColorToHsl(formData.get("contactsIconColor") as string),
      paymentDeliveryIconColor: convertColorToHsl(formData.get("paymentDeliveryIconColor") as string),
      headerStyle: formData.get("headerStyle") as string,
      logoTextMode: editLogoTextMode,
      bannerButtonText: formData.get("bannerButtonText") as string || adminT('themes.buttonTextDefault'),
      bannerButtonLink: formData.get("bannerButtonLink") as string || "#categories",
      logoUrl: formData.get("logoUrl") as string || themeImages.logoUrl,
      logoUrl_en: formData.get("logoUrl_en") as string || themeImages.logoUrl_en,
      logoUrl_he: formData.get("logoUrl_he") as string || themeImages.logoUrl_he,
      logoUrl_ar: formData.get("logoUrl_ar") as string || themeImages.logoUrl_ar,
      bannerImageUrl: formData.get("bannerImageUrl") as string || themeImages.bannerImageUrl,
      bannerImageUrl_en: formData.get("bannerImageUrl_en") as string || themeImages.bannerImageUrl_en,
      bannerImageUrl_he: formData.get("bannerImageUrl_he") as string || themeImages.bannerImageUrl_he,
      bannerImageUrl_ar: formData.get("bannerImageUrl_ar") as string || themeImages.bannerImageUrl_ar,
      // Cart banner settings
      showCartBanner: editVisualSettings.showCartBanner,
      cartBannerType: editCartBannerType,
      cartBannerImage: formData.get("cartBannerImage") as string || themeImages.cartBannerImage,
      cartBannerImage_en: formData.get("cartBannerImage_en") as string || themeImages.cartBannerImage_en,
      cartBannerImage_he: formData.get("cartBannerImage_he") as string || themeImages.cartBannerImage_he,
      cartBannerImage_ar: formData.get("cartBannerImage_ar") as string || themeImages.cartBannerImage_ar,
      ...createLanguageSpecificUpdate(formData, "cartBannerText", currentLanguage),
      cartBannerBgColor: formData.get("cartBannerBgColor") as string || "#f97316",
      cartBannerTextColor: formData.get("cartBannerTextColor") as string || "#ffffff",
      // Bottom banners settings
      showBottomBanners: editVisualSettings.showBottomBanners,
      // Use themeImages as source of truth (initialized from editingTheme, updated on user changes)
      bottomBanner1Url: themeImages.bottomBanner1Url,
      bottomBanner1Url_en: themeImages.bottomBanner1Url_en,
      bottomBanner1Url_he: themeImages.bottomBanner1Url_he,
      bottomBanner1Url_ar: themeImages.bottomBanner1Url_ar,
      bottomBanner1Link: formData.get("bottomBanner1Link") as string || "",
      bottomBanner2Url: themeImages.bottomBanner2Url,
      bottomBanner2Url_en: themeImages.bottomBanner2Url_en,
      bottomBanner2Url_he: themeImages.bottomBanner2Url_he,
      bottomBanner2Url_ar: themeImages.bottomBanner2Url_ar,
      bottomBanner2Link: formData.get("bottomBanner2Link") as string || "",
      modernBlock1Icon: formData.get("modernBlock1Icon") as string || "",
      modernBlock1Text: formData.get("modernBlock1Text") as string || "",
      modernBlock2Icon: formData.get("modernBlock2Icon") as string || "",
      modernBlock2Text: formData.get("modernBlock2Text") as string || "",
      modernBlock3Icon: formData.get("modernBlock3Icon") as string || "",
      modernBlock3Text: formData.get("modernBlock3Text") as string || "",
      // Visual display settings - use current React state instead of form data
      showBannerImage: editVisualSettings.showBannerImage,
      showTitleDescription: editVisualSettings.showTitleDescription,
      showInfoBlocks: editVisualSettings.showInfoBlocks,
      infoBlocksPosition: deriveInfoBlocksPosition(editVisualSettings.homeBlockOrder),
      showSpecialOffers: editVisualSettings.showSpecialOffers,
      showAboutUs: editVisualSettings.showAboutUs,
      homeBlockOrder: editVisualSettings.homeBlockOrder,
      showCategoryMenu: editVisualSettings.showCategoryMenu,
      categoryDisplayStyle: editVisualSettings.categoryDisplayStyle || "default",
      productImageAspect: editVisualSettings.productImageAspect || "horizontal",
      productImageClickModal: editVisualSettings.productImageClickModal,
      showWhatsAppChat: editVisualSettings.showWhatsAppChat,
      guestPromoEnabled: editVisualSettings.guestPromoEnabled,
      guestPromoText: formData.get("guestPromoText") as string || "",
      guestPromoText_en: formData.get("guestPromoText_en") as string || "",
      guestPromoText_he: formData.get("guestPromoText_he") as string || "",
      guestPromoText_ar: formData.get("guestPromoText_ar") as string || "",
      whatsappPhone: formData.get("whatsappPhone") as string || "",
      ...createLanguageSpecificUpdate(formData, "whatsappMessage", currentLanguage),
      splashBgColor: convertColorToHsl(formData.get("splashBgColor") as string),
      whiteColor: convertColorToHsl(formData.get("whiteColor") as string),
      gray50Color: convertColorToHsl(formData.get("gray50Color") as string),
      gray100Color: convertColorToHsl(formData.get("gray100Color") as string),
      gray200Color: convertColorToHsl(formData.get("gray200Color") as string),
      gray300Color: convertColorToHsl(formData.get("gray300Color") as string),
      gray400Color: convertColorToHsl(formData.get("gray400Color") as string),
      gray500Color: convertColorToHsl(formData.get("gray500Color") as string),
      gray600Color: convertColorToHsl(formData.get("gray600Color") as string),
      gray700Color: convertColorToHsl(formData.get("gray700Color") as string),
      gray800Color: convertColorToHsl(formData.get("gray800Color") as string),
      gray900Color: convertColorToHsl(formData.get("gray900Color") as string),
      fontFamilyPrimary: formData.get("fontFamilyPrimary") as string,
      fontFamilySecondary: formData.get("fontFamilySecondary") as string,
      primaryShadow: formData.get("primaryShadow") as string,
      successShadow: formData.get("successShadow") as string,
      warningShadow: formData.get("warningShadow") as string,
      errorShadow: formData.get("errorShadow") as string,
      infoShadow: formData.get("infoShadow") as string,
      tomorrowShadow: formData.get("tomorrowShadow") as string || "0 4px 14px 0 rgba(147, 51, 234, 0.3)",
      grayShadow: formData.get("grayShadow") as string,
      sliderAutoplay: formData.get("sliderAutoplay") === "true",
      sliderSpeed: parseInt(formData.get("sliderSpeed") as string) || 5000,
      sliderEffect: formData.get("sliderEffect") as string || "fade",
      // For slide images: prefer the hidden input value, then fall back to the saved theme value.
      // This prevents re-saving the form without touching an image from wiping it with an empty string.
      slide1Image: (formData.get("slide1Image") as string) || (editingTheme as any)?.slide1Image || "",
      slide1Image_en: (formData.get("slide1Image_en") as string) || (editingTheme as any)?.slide1Image_en || "",
      slide1Image_he: (formData.get("slide1Image_he") as string) || (editingTheme as any)?.slide1Image_he || "",
      slide1Image_ar: (formData.get("slide1Image_ar") as string) || (editingTheme as any)?.slide1Image_ar || "",
      ...createMultilingualFormDataUpdate(formData, "slide1Title"),
      ...createMultilingualFormDataUpdate(formData, "slide1Subtitle"),
      ...createMultilingualFormDataUpdate(formData, "slide1ButtonText"),
      slide1ButtonLink: formData.get("slide1ButtonLink") as string || "",
      slide1TextPosition: formData.get("slide1TextPosition") as string || "left",
      slide2Image: (formData.get("slide2Image") as string) || (editingTheme as any)?.slide2Image || "",
      slide2Image_en: (formData.get("slide2Image_en") as string) || (editingTheme as any)?.slide2Image_en || "",
      slide2Image_he: (formData.get("slide2Image_he") as string) || (editingTheme as any)?.slide2Image_he || "",
      slide2Image_ar: (formData.get("slide2Image_ar") as string) || (editingTheme as any)?.slide2Image_ar || "",
      ...createMultilingualFormDataUpdate(formData, "slide2Title"),
      ...createMultilingualFormDataUpdate(formData, "slide2Subtitle"),
      ...createMultilingualFormDataUpdate(formData, "slide2ButtonText"),
      slide2ButtonLink: formData.get("slide2ButtonLink") as string || "",
      slide2TextPosition: formData.get("slide2TextPosition") as string || "left",
      slide3Image: (formData.get("slide3Image") as string) || (editingTheme as any)?.slide3Image || "",
      slide3Image_en: (formData.get("slide3Image_en") as string) || (editingTheme as any)?.slide3Image_en || "",
      slide3Image_he: (formData.get("slide3Image_he") as string) || (editingTheme as any)?.slide3Image_he || "",
      slide3Image_ar: (formData.get("slide3Image_ar") as string) || (editingTheme as any)?.slide3Image_ar || "",
      ...createMultilingualFormDataUpdate(formData, "slide3Title"),
      ...createMultilingualFormDataUpdate(formData, "slide3Subtitle"),
      ...createMultilingualFormDataUpdate(formData, "slide3ButtonText"),
      slide3ButtonLink: formData.get("slide3ButtonLink") as string || "",
      slide3TextPosition: formData.get("slide3TextPosition") as string || "left",
      slide4Image: (formData.get("slide4Image") as string) || (editingTheme as any)?.slide4Image || "",
      slide4Image_en: (formData.get("slide4Image_en") as string) || (editingTheme as any)?.slide4Image_en || "",
      slide4Image_he: (formData.get("slide4Image_he") as string) || (editingTheme as any)?.slide4Image_he || "",
      slide4Image_ar: (formData.get("slide4Image_ar") as string) || (editingTheme as any)?.slide4Image_ar || "",
      ...createMultilingualFormDataUpdate(formData, "slide4Title"),
      ...createMultilingualFormDataUpdate(formData, "slide4Subtitle"),
      ...createMultilingualFormDataUpdate(formData, "slide4ButtonText"),
      slide4ButtonLink: formData.get("slide4ButtonLink") as string || "",
      slide4TextPosition: formData.get("slide4TextPosition") as string || "left",
      slide5Image: (formData.get("slide5Image") as string) || (editingTheme as any)?.slide5Image || "",
      slide5Image_en: (formData.get("slide5Image_en") as string) || (editingTheme as any)?.slide5Image_en || "",
      slide5Image_he: (formData.get("slide5Image_he") as string) || (editingTheme as any)?.slide5Image_he || "",
      slide5Image_ar: (formData.get("slide5Image_ar") as string) || (editingTheme as any)?.slide5Image_ar || "",
      ...createMultilingualFormDataUpdate(formData, "slide5Title"),
      ...createMultilingualFormDataUpdate(formData, "slide5Subtitle"),
      ...createMultilingualFormDataUpdate(formData, "slide5ButtonText"),
      slide5ButtonLink: formData.get("slide5ButtonLink") as string || "",
      slide5TextPosition: formData.get("slide5TextPosition") as string || "left",
    };

    updateThemeMutation.mutate({ id: themeId, ...themeData });
  };

  const handleResetToDefault = (themeId: string) => {
    const defaultColors = {
      primaryColor: "hsl(24.6, 95%, 53.1%)",
      primaryTextColor: "hsl(0, 0%, 100%)",
      primaryDarkColor: "hsl(20.5, 90%, 48%)",
      primaryLightColor: "hsl(24.6, 95%, 96%)",
      secondaryColor: "hsl(210, 40%, 98%)",
      accentColor: "hsl(210, 40%, 85%)",
      successColor: "hsl(142, 76%, 36%)",
      successLightColor: "hsl(142, 76%, 96%)",
      warningColor: "hsl(38, 92%, 50%)",
      warningLightColor: "hsl(38, 92%, 96%)",
      errorColor: "hsl(0, 84%, 60%)",
      errorLightColor: "hsl(0, 84%, 96%)",
      infoColor: "hsl(221, 83%, 53%)",
      infoLightColor: "hsl(221, 83%, 96%)",
      tomorrowColor: "hsl(262, 83%, 58%)",
      tomorrowDarkColor: "hsl(262, 83%, 48%)",
      tomorrowLightColor: "hsl(262, 83%, 96%)",
      outOfStockColor: "hsl(0, 84%, 60%)",
      workingHoursIconColor: "hsl(220, 91%, 54%)",
      contactsIconColor: "hsl(142, 76%, 36%)",
      paymentDeliveryIconColor: "hsl(262, 83%, 58%)",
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
      gray900Color: "hsl(222, 84%, 5%)",
      fontFamilyPrimary: "system-ui, -apple-system, sans-serif",
      fontFamilySecondary: "Georgia, serif",
      primaryShadow: "0 4px 14px 0 rgba(251, 146, 60, 0.3)",
      successShadow: "0 4px 14px 0 rgba(34, 197, 94, 0.3)",
      warningShadow: "0 4px 14px 0 rgba(251, 191, 36, 0.3)",
      errorShadow: "0 4px 14px 0 rgba(239, 68, 68, 0.3)",
      infoShadow: "0 4px 14px 0 rgba(59, 130, 246, 0.3)",
      tomorrowShadow: "0 4px 14px 0 rgba(147, 51, 234, 0.3)",
      grayShadow: "0 4px 14px 0 rgba(107, 114, 128, 0.3)"
    };

    updateThemeMutation.mutate({ id: themeId, ...defaultColors });
  };


  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">{adminT("themes.title")}</h2>
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="text-center py-8">
              <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
              <p>{adminT("loading")}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const activeTheme = themes?.find(theme => theme.isActive);
  const inactiveThemes = themes?.filter(theme => !theme.isActive) || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex-1">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Palette className="h-6 w-6" />
            {adminT("themes.title")}
          </h2>
          <p className="text-muted-foreground">
            {adminT("themes.description")}
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="btn-primary w-full sm:w-auto" data-testid="theme-create">
              <Plus className="h-4 w-4 mr-2" />
              {adminT("themes.createTheme")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{adminT("themes.createNew")}</DialogTitle>
              <DialogDescription>
                {adminT("themes.createDescription")}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              handleCreateTheme(formData);
            }}>
              <Tabs defaultValue="basic" className="w-full">
                <TabsList className="flex w-full">
                  <TabsTrigger value="basic" className="flex items-center gap-1 flex-1" title={adminT('tabs.basic')}>
                    <Info className="h-4 w-4" />
                    <span className="hidden sm:inline">{adminT('tabs.basic')}</span>
                  </TabsTrigger>
                  <TabsTrigger value="colors" className="flex items-center gap-1 flex-1" title={adminT('tabs.colors')}>
                    <Palette className="h-4 w-4" />
                    <span className="hidden sm:inline">{adminT('tabs.colors')}</span>
                  </TabsTrigger>
                  <TabsTrigger value="visuals" className="flex items-center gap-1 flex-1" title={adminT('tabs.visuals')}>
                    <Upload className="h-4 w-4" />
                    <span className="hidden sm:inline">{adminT('tabs.visuals')}</span>
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="basic" forceMount className="space-y-4 data-[state=inactive]:hidden">
                  <div className="grid grid-cols-1 gap-4">
                    {/* Многоязычное название темы */}
                    <div className="space-y-2">
                      <Label htmlFor="name">
                        {adminT('themes.name')} ({i18n.language.toUpperCase()})
                        {i18n.language === themesDefaultLang && (
                          <span className="text-destructive ml-1">*</span>
                        )}
                        {i18n.language !== themesDefaultLang && (
                          <span className="text-xs text-muted-foreground font-normal ml-1">
                            ({adminT('themes.requiredLanguage') || 'обяз.'}: {themesDefaultLang.toUpperCase()})
                          </span>
                        )}
                      </Label>
                      <Input 
                        id="name" 
                        name={i18n.language === 'ru' ? 'name' : `name_${i18n.language}`}
                        placeholder={adminT('themes.namePlaceholder')} 
                        value={i18n.language === 'ru' ? themeFields.name : 
                          (themeFields as any)[`name_${i18n.language}`] || ''}
                        onChange={(e) => {
                          const fieldName = i18n.language === 'ru' ? 'name' : `name_${i18n.language}`;
                          setThemeFields(prev => ({ ...prev, [fieldName]: e.target.value }));
                        }}
                        required={i18n.language === themesDefaultLang}
                      />
                      {/* Скрытые поля для других языков */}
                      {i18n.language !== 'ru' && <input type="hidden" name="name" value={themeFields.name} />}
                      {i18n.language !== 'en' && <input type="hidden" name="name_en" value={themeFields.name_en} />}
                      {i18n.language !== 'he' && <input type="hidden" name="name_he" value={themeFields.name_he} />}
                      {i18n.language !== 'ar' && <input type="hidden" name="name_ar" value={themeFields.name_ar} />}
                    </div>
                    
                    {/* Многоязычное описание темы */}
                    <div className="space-y-2">
                      <Label htmlFor="description">{adminT('themes.description')} ({i18n.language.toUpperCase()})</Label>
                      <Textarea 
                        id="description" 
                        name={i18n.language === 'ru' ? 'description' : `description_${i18n.language}`}
                        placeholder={adminT('themes.descriptionPlaceholder')} 
                        value={i18n.language === 'ru' ? themeFields.description : 
                          (themeFields as any)[`description_${i18n.language}`] || ''}
                        onChange={(e) => {
                          const fieldName = i18n.language === 'ru' ? 'description' : `description_${i18n.language}`;
                          setThemeFields(prev => ({ ...prev, [fieldName]: e.target.value }));
                        }}
                      />
                      {/* Скрытые поля для других языков */}
                      {i18n.language !== 'ru' && <input type="hidden" name="description" value={themeFields.description} />}
                      {i18n.language !== 'en' && <input type="hidden" name="description_en" value={themeFields.description_en} />}
                      {i18n.language !== 'he' && <input type="hidden" name="description_he" value={themeFields.description_he} />}
                      {i18n.language !== 'ar' && <input type="hidden" name="description_ar" value={themeFields.description_ar} />}
                    </div>
                    
                    {/* Изображения */}
                    <div className="space-y-6">
                      <div>
                        <Label className="flex items-center gap-2 mb-2">
                          <Upload className="h-4 w-4" />
                          {adminT('themes.storeLogo')}
                        </Label>
                        <ImageUpload
                          value={createLogoUrl}
                          onChange={(url) => {
                            setCreateLogoUrl(url);
                          }}
                        />
                        <input type="hidden" name="logoUrl" value={createLogoUrl} />
                        <div className="text-xs text-gray-500 mt-2">
                          {adminT('themes.storeLogoDescription')}
                        </div>
                        <div className="mt-3 space-y-1">
                          <Label htmlFor="logoTextModeCreate">{adminT('themes.logoTextMode')}</Label>
                          <select
                            name="logoTextMode"
                            id="logoTextModeCreate"
                            defaultValue="storeName"
                            className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                          >
                            <option value="storeName">{adminT('themes.logoTextModeStoreName')}</option>
                            <option value="welcomeTitle">{adminT('themes.logoTextModeWelcomeTitle')}</option>
                            <option value="none">{adminT('themes.logoTextModeNone')}</option>
                          </select>
                        </div>
                      </div>
                      
                      <div>
                        <Label className="flex items-center gap-2 mb-2">
                          <Upload className="h-4 w-4" />
                          {adminT('themes.bannerImage')}
                        </Label>
                        <ImageUpload
                          value={createBannerImageUrl}
                          onChange={(url) => {
                            setCreateBannerImageUrl(url);
                          }}
                        />
                        <input type="hidden" name="bannerImageUrl" value={createBannerImageUrl} />
                        <div className="text-xs text-gray-500 mt-2">
                          {adminT('themes.bannerImageDescription')}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="fontFamilyPrimary">{adminT('themes.primaryFont')}</Label>
                        <Input id="fontFamilyPrimary" name="fontFamilyPrimary" defaultValue="Poppins, sans-serif" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="fontFamilySecondary">{adminT('themes.secondaryFont')}</Label>
                        <Input id="fontFamilySecondary" name="fontFamilySecondary" defaultValue="Inter, sans-serif" />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="headerStyleCreate">{adminT('themes.headerStyle')}</Label>
                      <select
                        name="headerStyle"
                        id="headerStyleCreate"
                        defaultValue="classic"
                        className="w-full px-3 py-2 border rounded-md bg-white"
                        onChange={(e) => {
                          const headerControls = document.getElementById('headerControlsCreate');
                          const modernControls = document.getElementById('modernControlsCreate');
                          const sliderControls = document.getElementById('sliderControlsCreate');
                          if (headerControls) {
                            headerControls.style.display = e.target.value === 'minimal' ? 'block' : 'none';
                          }
                          if (modernControls) {
                            modernControls.style.display = e.target.value === 'modern' ? 'block' : 'none';
                          }
                          if (sliderControls) {
                            sliderControls.style.display = e.target.value === 'slider' ? 'block' : 'none';
                          }
                        }}
                      >
                        <option value="classic">{adminT("themes.classic")}</option>
                        <option value="modern">{adminT("themes.modern")}</option>
                        <option value="minimal">{adminT("themes.minimal")}</option>
                        <option value="slider">{adminT("themes.slider")}</option>
                      </select>
                      <div className="text-sm text-gray-500">
                        {adminT("themes.headerStyleDescription")}
                      </div>
                    </div>
                    
                    <div id="headerControlsCreate" className="space-y-4" style={{ display: 'none' }}>
                      <div className="p-4 bg-gray-50 rounded-lg border">
                        <h4 className="text-sm font-medium mb-3">{adminT("themes.minimalButtonSettings")}</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="bannerButtonTextCreate">{adminT("themes.buttonTextLabel")}</Label>
                            <input
                              type="text"
                              name="bannerButtonText"
                              id="bannerButtonTextCreate"
                              defaultValue={adminT('themes.buttonTextDefault')}
                              placeholder={adminT('themes.buttonTextDefault')}
                              className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                            />
                            <div className="text-xs text-gray-500">
                              {adminT("themes.buttonTextDescription")}
                            </div>
                          </div>
                          
                          <div className="space-y-2">
                            <Label htmlFor="bannerButtonLinkCreate">{adminT("themes.buttonLink")}</Label>
                            <input
                              type="text"
                              name="bannerButtonLink"
                              id="bannerButtonLinkCreate"
                              defaultValue="#categories"
                              placeholder="#categories"
                              className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                            />
                            <div className="text-xs text-gray-500">
                              {adminT("themes.buttonLinkDescription")}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <ModernStyleSettings id="modernControlsCreate" />
                    
                    <div id="sliderControlsCreate" className="space-y-4" style={{ display: 'none' }}>
                      <SliderSettings id="Create" />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="colors" forceMount className="space-y-6 data-[state=inactive]:hidden">
                  {/* Brand */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT("themes.brandColors")}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <ColorInput label={adminT("colorLabels.primaryColor")} name="primaryColor" defaultValue="#ff6600" />
                      <ColorInput label={adminT("colorLabels.primaryTextColor")} name="primaryTextColor" defaultValue="#ffffff" />
                      <ColorInput label={adminT("colorLabels.primaryDarkColor")} name="primaryDarkColor" defaultValue="#e55a00" />
                      <ColorInput label={adminT("colorLabels.primaryLightColor")} name="primaryLightColor" defaultValue="#fff3f0" />
                    </div>
                    <div className="text-sm text-gray-500 mt-2">
                      ℹ️ {adminT("themes.brandColorsDescription")}
                    </div>
                    {/* Keep secondary/accent for API compatibility but hide from UI */}
                    <input type="hidden" name="secondaryColor" defaultValue="#f8fafc" />
                    <input type="hidden" name="accentColor" defaultValue="#e2e8f0" />
                  </div>

                  {/* Status */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT("themes.statusColors")}</h4>
                    <div className="space-y-4">
                      <div>
                        <h5 className="text-sm font-medium mb-2">{adminT("statusLabels.mainStatusColors")}</h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <ColorInput label={adminT("colorLabels.successColor")} name="successColor" defaultValue="#22c55e" />
                          <ColorInput label={adminT("colorLabels.warningColor")} name="warningColor" defaultValue="#f59e0b" />
                          <ColorInput label={adminT("colorLabels.errorColor")} name="errorColor" defaultValue="#ef4444" />
                          <ColorInput label={adminT("colorLabels.infoColor")} name="infoColor" defaultValue="#3b82f6" />
                        </div>
                        <div className="text-sm text-gray-500 mt-2">
                          ℹ️ {adminT("themes.statusColorsDescription")}
                        </div>
                      </div>
                      
                      <div>
                        <h5 className="text-sm font-medium mb-2">{adminT("themes.specialButtons")}</h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <ColorInput label={adminT("colorLabels.tomorrowColor")} name="tomorrowColor" defaultValue="#a855f7" />
                          <ColorInput label={adminT("colorLabels.tomorrowDarkColor")} name="tomorrowDarkColor" defaultValue="#9333ea" />
                          <ColorInput label={adminT("colorLabels.outOfStockColor")} name="outOfStockColor" defaultValue="#ef4444" />
                        </div>
                        <div className="text-sm text-gray-500 mt-2">
                          ℹ️ {adminT("statusLabels.specialButtonsDescription")}
                        </div>
                      </div>
                      
                      <div>
                        <h5 className="text-sm font-medium mb-2">{adminT("statusLabels.iconColors")}</h5>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <ColorInput label={adminT("colorLabels.workingHoursIconColor")} name="workingHoursIconColor" defaultValue="#3b82f6" />
                          <ColorInput label={adminT("colorLabels.contactsIconColor")} name="contactsIconColor" defaultValue="#22c55e" />
                          <ColorInput label={adminT("colorLabels.paymentDeliveryIconColor")} name="paymentDeliveryIconColor" defaultValue="#a855f7" />
                        </div>
                        <div className="text-sm text-gray-500 mt-2">
                          ℹ️ {adminT("statusLabels.iconColorsDescription")}
                        </div>
                      </div>
                    </div>
                    
                    {/* Keep light variants for API compatibility but hide from UI */}
                    <input type="hidden" name="successLightColor" defaultValue="#f0fdf4" />
                    <input type="hidden" name="warningLightColor" defaultValue="#fffbeb" />
                    <input type="hidden" name="errorLightColor" defaultValue="#fef2f2" />
                    <input type="hidden" name="infoLightColor" defaultValue="#eff6ff" />
                    <input type="hidden" name="tomorrowLightColor" defaultValue="#faf5ff" />
                  </div>

                  {/* Neutral */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT("themes.neutralColors")}</h4>
                    <div>
                      <h5 className="text-sm font-medium mb-2">{adminT("neutralLabels.mainNeutralColors")}</h5>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <ColorInput label={adminT("neutralLabels.splashBg")} name="splashBgColor" defaultValue="#ffffff" />
                        <ColorInput label={adminT("neutralLabels.white")} name="whiteColor" defaultValue="#ffffff" />
                        <ColorInput label={adminT("neutralLabels.gray100")} name="gray100Color" defaultValue="#f1f5f9" />
                        <ColorInput label={adminT("neutralLabels.gray700")} name="gray700Color" defaultValue="#334155" />
                        <ColorInput label={adminT("neutralLabels.gray900")} name="gray900Color" defaultValue="#0f172a" />
                      </div>
                      <div className="text-sm text-gray-500 mt-2">
                        ℹ️ {adminT("themes.neutralColorsDescription")}
                      </div>
                    </div>
                    
                    {/* Keep all gray variants for API compatibility but hide unused ones from UI */}
                    <input type="hidden" name="gray50Color" defaultValue="#f8fafc" />
                    <input type="hidden" name="gray200Color" defaultValue="#e2e8f0" />
                    <input type="hidden" name="gray300Color" defaultValue="#cbd5e1" />
                    <input type="hidden" name="gray400Color" defaultValue="#94a3b8" />
                    <input type="hidden" name="gray500Color" defaultValue="#64748b" />
                    <input type="hidden" name="gray600Color" defaultValue="#475569" />
                    <input type="hidden" name="gray800Color" defaultValue="#1e293b" />
                  </div>
                </TabsContent>

                <TabsContent value="visuals" forceMount className="space-y-6 data-[state=inactive]:hidden">
                  {/* Main Display Elements */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT("themes.mainInterfaceElements")}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <VisualToggleButton 
                        isEnabled={visualSettings.showBannerImage}
                        onToggle={() => setVisualSettings(prev => ({ ...prev, showBannerImage: !prev.showBannerImage }))}
                        label={adminT("themes.showBanner")}
                        description={adminT("themes.showBannerDescription")}
                        fieldName="showBannerImage"
                      />

                      <VisualToggleButton 
                        isEnabled={visualSettings.showTitleDescription}
                        onToggle={() => setVisualSettings(prev => ({ ...prev, showTitleDescription: !prev.showTitleDescription }))}
                        label={adminT("themes.titleDescription")}
                        description={adminT("themes.titleDescriptionDesc")}
                        fieldName="showTitleDescription"
                      />

                      <VisualToggleButton 
                        isEnabled={visualSettings.showInfoBlocks}
                        onToggle={() => setVisualSettings(prev => ({ ...prev, showInfoBlocks: !prev.showInfoBlocks }))}
                        label={adminT("themes.infoBlocks")}
                        description={adminT("themes.infoBlocksDescription")}
                        fieldName="showInfoBlocks"
                      />

                    </div>

                    {/* Category Display Style */}
                    <div className="mt-4 space-y-2">
                      <Label htmlFor="categoryDisplayStyleCreate" className="text-sm font-medium">{adminT("themes.categoryDisplayStyle")}</Label>
                      <p className="text-xs text-gray-500">{adminT("themes.categoryDisplayStyleDescription")}</p>
                      <select
                        name="categoryDisplayStyle"
                        id="categoryDisplayStyleCreate"
                        value={visualSettings.categoryDisplayStyle}
                        onChange={(e) => setVisualSettings(prev => ({ ...prev, categoryDisplayStyle: e.target.value }))}
                        className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                      >
                        <option value="default">{adminT("themes.categoryDisplayDefault")}</option>
                        <option value="carousel">{adminT("themes.categoryDisplayCarousel")}</option>
                        <option value="photo_grid">{adminT("themes.categoryDisplayPhotoGrid")}</option>
                      </select>
                      {visualSettings.categoryDisplayStyle === 'photo_grid' && (
                        <p className="text-xs text-amber-600 bg-amber-50 px-3 py-2 rounded-md">{adminT("themes.categoryPhotoHint")}</p>
                      )}
                    </div>

                    {/* Product Image Aspect Ratio */}
                    <div className="mt-4 space-y-2">
                      <Label className="text-sm font-medium">{adminT("themes.productImageAspect")}</Label>
                      <p className="text-xs text-gray-500">{adminT("themes.productImageAspectDescription")}</p>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setVisualSettings(prev => ({ ...prev, productImageAspect: 'horizontal' }))}
                          className={`flex-1 flex flex-col items-center gap-1.5 p-3 border-2 rounded-lg transition-colors ${visualSettings.productImageAspect === 'horizontal' ? 'border-primary bg-primary/5' : 'border-gray-200 hover:border-gray-300'}`}
                        >
                          <div className="w-16 h-9 bg-gray-300 rounded" />
                          <span className="text-xs font-medium">{adminT("themes.productImageAspectHorizontal")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setVisualSettings(prev => ({ ...prev, productImageAspect: 'square' }))}
                          className={`flex-1 flex flex-col items-center gap-1.5 p-3 border-2 rounded-lg transition-colors ${visualSettings.productImageAspect === 'square' ? 'border-primary bg-primary/5' : 'border-gray-200 hover:border-gray-300'}`}
                        >
                          <div className="w-10 h-10 bg-gray-300 rounded" />
                          <span className="text-xs font-medium">{adminT("themes.productImageAspectSquare")}</span>
                        </button>
                      </div>
                    </div>

                    {/* Product Image Click Modal */}
                    <div className="mt-3">
                      <VisualToggleButton
                        isEnabled={visualSettings.productImageClickModal}
                        onToggle={() => setVisualSettings(prev => ({ ...prev, productImageClickModal: !prev.productImageClickModal }))}
                        label={adminT("themes.productImageClickModal")}
                        description={adminT("themes.productImageClickModalDescription")}
                        fieldName="productImageClickModal"
                      />
                    </div>

                    {/* Homepage Blocks Order & Visibility Editor */}
                    <div className="mt-6 pt-5 border-t border-gray-200">
                      <HomeBlocksEditor
                        order={visualSettings.homeBlockOrder}
                        visibility={{
                          showSpecialOffers: visualSettings.showSpecialOffers,
                          showAboutUs: visualSettings.showAboutUs,
                          showInfoBlocks: visualSettings.showInfoBlocks,
                          showBottomBanners: visualSettings.showBottomBanners,
                        }}
                        onOrderChange={(nextOrder) =>
                          setVisualSettings((prev) => ({
                            ...prev,
                            homeBlockOrder: nextOrder,
                            infoBlocksPosition: deriveInfoBlocksPosition(nextOrder),
                          }))
                        }
                        onToggleVisibility={(blockId) =>
                          setVisualSettings((prev) => {
                            if (blockId === "special_offers") return { ...prev, showSpecialOffers: !prev.showSpecialOffers };
                            if (blockId === "about_us") return { ...prev, showAboutUs: !prev.showAboutUs };
                            if (blockId === "info_blocks") return { ...prev, showInfoBlocks: !prev.showInfoBlocks };
                            return { ...prev, showBottomBanners: !prev.showBottomBanners };
                          })
                        }
                        adminT={adminT}
                        isRTL={currentLanguage === "he" || currentLanguage === "ar"}
                      />
                    </div>
                  </div>

                  {/* Additional Features */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT("themes.additionalFeatures")}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <VisualToggleButton 
                        isEnabled={visualSettings.showSpecialOffers}
                        onToggle={() => setVisualSettings(prev => ({ ...prev, showSpecialOffers: !prev.showSpecialOffers }))}
                        label={adminT("themes.specialOffers")}
                        description={adminT("themes.specialOffersDescription")}
                        fieldName="showSpecialOffers"
                      />

                      <VisualToggleButton 
                        isEnabled={visualSettings.showWhatsAppChat}
                        onToggle={() => setVisualSettings(prev => ({ ...prev, showWhatsAppChat: !prev.showWhatsAppChat }))}
                        label={adminT("themes.whatsappChat")}
                        description={adminT("themes.whatsappChatDescription")}
                        fieldName="showWhatsAppChat"
                      />

                      <VisualToggleButton 
                        isEnabled={visualSettings.guestPromoEnabled}
                        onToggle={() => setVisualSettings(prev => ({ ...prev, guestPromoEnabled: !prev.guestPromoEnabled }))}
                        label={adminT("themes.guestPromoLabel")}
                        description={adminT("themes.guestPromoDescription")}
                        fieldName="guestPromoEnabled"
                      />
                    </div>

                    {/* Guest Promo Settings */}
                    {visualSettings.guestPromoEnabled && (
                      <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-3">
                        <h5 className="text-sm font-medium text-gray-800">{adminT("themes.guestPromoSettings")}</h5>
                        <div className="space-y-3">
                          <div>
                            <Label className="text-xs text-gray-500 mb-1 block">🇷🇺 Русский</Label>
                            <textarea name="guestPromoText" rows={3} className="w-full px-3 py-2 border rounded-md bg-white text-sm resize-none" placeholder="Оформляя заказ без регистрации, вы упускаете возможность..." />
                          </div>
                          <div>
                            <Label className="text-xs text-gray-500 mb-1 block">🇬🇧 English</Label>
                            <textarea name="guestPromoText_en" rows={3} className="w-full px-3 py-2 border rounded-md bg-white text-sm resize-none" placeholder="By placing an order without registering..." />
                          </div>
                          <div>
                            <Label className="text-xs text-gray-500 mb-1 block">🇮🇱 עברית</Label>
                            <textarea name="guestPromoText_he" rows={3} className="w-full px-3 py-2 border rounded-md bg-white text-sm resize-none" dir="rtl" placeholder="בהזמנה ללא הרשמה..." />
                          </div>
                          <div>
                            <Label className="text-xs text-gray-500 mb-1 block">🇦🇪 العربية</Label>
                            <textarea name="guestPromoText_ar" rows={3} className="w-full px-3 py-2 border rounded-md bg-white text-sm resize-none" dir="rtl" placeholder="بتقديم الطلب دون تسجيل..." />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* WhatsApp Settings */}
                    {visualSettings.showWhatsAppChat && (
                      <div className="mt-4 p-4 bg-gray-50 rounded-lg space-y-3">
                        <h5 className="text-sm font-medium text-gray-800">{adminT("themes.whatsappSettings")}</h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <Label htmlFor="whatsappPhoneCreate" className="text-sm">{adminT("themes.phoneNumber")}</Label>
                            <input
                              type="text"
                              name="whatsappPhone"
                              id="whatsappPhoneCreate"
                              defaultValue=""
                              placeholder={adminT("themes.phoneNumberPlaceholder")}
                              className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                            />
                            <div className="text-xs text-gray-500 mt-1">
                              {adminT("themes.phoneFormat")}
                            </div>
                          </div>
                          <div>
                            <Label htmlFor="whatsappMessageCreate" className="text-sm">{adminT("themes.defaultMessage")}</Label>
                            <textarea
                              name="whatsappMessage"
                              id="whatsappMessageCreate"
                              defaultValue={adminT("themes.defaultMessageValue")}
                              placeholder={adminT("themes.defaultMessagePlaceholder")}
                              rows={2}
                              className="w-full px-3 py-2 border rounded-md bg-white text-sm resize-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Cart Banners */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT("themes.cartBanner")}</h4>
                    <div className="space-y-4">
                      <VisualToggleButton 
                        isEnabled={visualSettings.showCartBanner}
                        onToggle={() => setVisualSettings(prev => ({ ...prev, showCartBanner: !prev.showCartBanner }))}
                        label={adminT("themes.showCartBanner")}
                        description={adminT("themes.showCartBannerDescription")}
                        fieldName="showCartBanner"
                      />

                      {visualSettings.showCartBanner && (
                        <div className="mt-4 p-4 bg-gray-50 rounded-lg space-y-4">
                          <h5 className="text-sm font-medium text-gray-800">{adminT("themes.cartBannerSettings")}</h5>
                          
                          <div>
                            <Label htmlFor="cartBannerTypeCreate" className="text-sm">{adminT("themes.bannerType")}</Label>
                            <select
                              name="cartBannerType"
                              id="cartBannerTypeCreate"
                              value={createCartBannerType}
                              onChange={(e) => setCreateCartBannerType(e.target.value)}
                              className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                            >
                              <option value="text">{adminT("themes.textBanner")}</option>
                              <option value="image">{adminT("themes.imageBanner")}</option>
                            </select>
                          </div>

                          {createCartBannerType === 'text' && (
                            <>
                              <div>
                                <Label htmlFor="cartBannerTextCreate" className="text-sm">{adminT("themes.bannerText")}</Label>
                                <input
                                  type="text"
                                  name="cartBannerText"
                                  id="cartBannerTextCreate"
                                  defaultValue=""
                                  placeholder={adminT('themes.cartBannerTextPlaceholder')}
                                  className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                                />
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <Label htmlFor="cartBannerBgColorCreate" className="text-sm">{adminT("themes.backgroundColor")}</Label>
                                  <Input
                                    type="color"
                                    name="cartBannerBgColor"
                                    id="cartBannerBgColorCreate"
                                    defaultValue="#f97316"
                                    className="w-full h-10"
                                  />
                                </div>
                                <div>
                                  <Label htmlFor="cartBannerTextColorCreate" className="text-sm">{adminT("themes.textColor")}</Label>
                                  <Input
                                    type="color"
                                    name="cartBannerTextColor"
                                    id="cartBannerTextColorCreate"
                                    defaultValue="#ffffff"
                                    className="w-full h-10"
                                  />
                                </div>
                              </div>
                            </>
                          )}

                          {createCartBannerType === 'image' && (
                            <div>
                              <Label className="text-sm font-medium">{adminT("themes.bannerImage")} ({i18n.language.toUpperCase()})</Label>
                              <ImageUpload
                                value={i18n.language === 'ru' ? themeImages.cartBannerImage : (themeImages as any)[`cartBannerImage_${i18n.language}`] || ''}
                                onChange={(url: string) => {
                                  const fieldName = i18n.language === 'ru' ? 'cartBannerImage' : `cartBannerImage_${i18n.language}`;
                                  setThemeImages(prev => ({ ...prev, [fieldName]: url }));
                                }}
                              />
                              {i18n.language !== 'ru' && <input type="hidden" name="cartBannerImage" value={themeImages.cartBannerImage} />}
                              {i18n.language !== 'en' && <input type="hidden" name="cartBannerImage_en" value={themeImages.cartBannerImage_en} />}
                              {i18n.language !== 'he' && <input type="hidden" name="cartBannerImage_he" value={themeImages.cartBannerImage_he} />}
                              {i18n.language !== 'ar' && <input type="hidden" name="cartBannerImage_ar" value={themeImages.cartBannerImage_ar} />}
                              <input type="hidden" name={i18n.language === 'ru' ? 'cartBannerImage' : `cartBannerImage_${i18n.language}`} value={i18n.language === 'ru' ? themeImages.cartBannerImage : (themeImages as any)[`cartBannerImage_${i18n.language}`] || ''} />
                              <div className="text-xs text-gray-500 mt-1">
                                {adminT("themes.bannerImageSize")}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom Banners */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT("themes.bottomBanners")}</h4>
                    <div className="space-y-4">
                      <VisualToggleButton 
                        isEnabled={visualSettings.showBottomBanners}
                        onToggle={() => setVisualSettings(prev => ({ ...prev, showBottomBanners: !prev.showBottomBanners }))}
                        label={adminT("themes.showBottomBanners")}
                        description={adminT("themes.showBottomBannersDescription")}
                        fieldName="showBottomBanners"
                      />

                      {visualSettings.showBottomBanners && (
                        <div className="mt-4 p-4 bg-gray-50 rounded-lg space-y-4">
                          <h5 className="text-sm font-medium text-gray-800">{adminT("themes.bottomBannerSettings")}</h5>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* First Banner */}
                            <div className="space-y-3">
                              <h6 className="text-sm font-medium text-gray-700">{adminT("themes.firstBanner")}</h6>
                              <div>
                                <Label className="text-sm">{adminT("themes.bannerImage")} ({i18n.language.toUpperCase()})</Label>
                                <ImageUpload
                                  value={i18n.language === 'ru' ? themeImages.bottomBanner1Url : (themeImages as any)[`bottomBanner1Url_${i18n.language}`] || ''}
                                  onChange={(url: string) => {
                                    const fieldName = i18n.language === 'ru' ? 'bottomBanner1Url' : `bottomBanner1Url_${i18n.language}`;
                                    setThemeImages(prev => ({ ...prev, [fieldName]: url }));
                                  }}
                                />
                                {i18n.language !== 'ru' && <input type="hidden" name="bottomBanner1Url" value={themeImages.bottomBanner1Url} />}
                                {i18n.language !== 'en' && <input type="hidden" name="bottomBanner1Url_en" value={themeImages.bottomBanner1Url_en} />}
                                {i18n.language !== 'he' && <input type="hidden" name="bottomBanner1Url_he" value={themeImages.bottomBanner1Url_he} />}
                                {i18n.language !== 'ar' && <input type="hidden" name="bottomBanner1Url_ar" value={themeImages.bottomBanner1Url_ar} />}
                                <input type="hidden" name={i18n.language === 'ru' ? 'bottomBanner1Url' : `bottomBanner1Url_${i18n.language}`} value={i18n.language === 'ru' ? themeImages.bottomBanner1Url : (themeImages as any)[`bottomBanner1Url_${i18n.language}`] || ''} />
                              </div>
                              <div>
                                <Label htmlFor="bottomBanner1LinkCreate" className="text-sm">{adminT("themes.link")}</Label>
                                <input
                                  type="url"
                                  name="bottomBanner1Link"
                                  id="bottomBanner1LinkCreate"
                                  defaultValue=""
                                  placeholder={adminT("themes.linkPlaceholder")}
                                  className="w-full px-3 py-2 border rounded-md bg-white text-sm mt-1"
                                />
                              </div>
                            </div>

                            {/* Second Banner */}
                            <div className="space-y-3">
                              <h6 className="text-sm font-medium text-gray-700">{adminT("themes.secondBanner")}</h6>
                              <div>
                                <Label className="text-sm">{adminT("themes.bannerImage")} ({i18n.language.toUpperCase()})</Label>
                                <ImageUpload
                                  value={i18n.language === 'ru' ? themeImages.bottomBanner2Url : (themeImages as any)[`bottomBanner2Url_${i18n.language}`] || ''}
                                  onChange={(url: string) => {
                                    const fieldName = i18n.language === 'ru' ? 'bottomBanner2Url' : `bottomBanner2Url_${i18n.language}`;
                                    setThemeImages(prev => ({ ...prev, [fieldName]: url }));
                                  }}
                                />
                                {i18n.language !== 'ru' && <input type="hidden" name="bottomBanner2Url" value={themeImages.bottomBanner2Url} />}
                                {i18n.language !== 'en' && <input type="hidden" name="bottomBanner2Url_en" value={themeImages.bottomBanner2Url_en} />}
                                {i18n.language !== 'he' && <input type="hidden" name="bottomBanner2Url_he" value={themeImages.bottomBanner2Url_he} />}
                                {i18n.language !== 'ar' && <input type="hidden" name="bottomBanner2Url_ar" value={themeImages.bottomBanner2Url_ar} />}
                                <input type="hidden" name={i18n.language === 'ru' ? 'bottomBanner2Url' : `bottomBanner2Url_${i18n.language}`} value={i18n.language === 'ru' ? themeImages.bottomBanner2Url : (themeImages as any)[`bottomBanner2Url_${i18n.language}`] || ''} />
                              </div>
                              <div>
                                <Label htmlFor="bottomBanner2LinkCreate" className="text-sm">{adminT("themes.link")}</Label>
                                <input
                                  type="url"
                                  name="bottomBanner2Link"
                                  id="bottomBanner2LinkCreate"
                                  defaultValue=""
                                  placeholder={adminT("themes.linkPlaceholder")}
                                  className="w-full px-3 py-2 border rounded-md bg-white text-sm mt-1"
                                />
                              </div>
                            </div>
                          </div>
                          
                          <div className="text-xs text-gray-500">
                            {adminT('themes.bottomBannerImageSize')}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </TabsContent>


              </Tabs>

              {/* Hidden shadow inputs with defaults */}
              <input type="hidden" name="primaryShadow" defaultValue="0 4px 14px 0 rgba(255, 102, 0, 0.3)" />
              <input type="hidden" name="successShadow" defaultValue="0 4px 14px 0 rgba(34, 197, 94, 0.3)" />
              <input type="hidden" name="warningShadow" defaultValue="0 4px 14px 0 rgba(245, 158, 11, 0.3)" />
              <input type="hidden" name="errorShadow" defaultValue="0 4px 14px 0 rgba(239, 68, 68, 0.3)" />
              <input type="hidden" name="infoShadow" defaultValue="0 4px 14px 0 rgba(59, 130, 246, 0.3)" />
              <input type="hidden" name="grayShadow" defaultValue="0 4px 14px 0 rgba(107, 114, 128, 0.3)" />

              <div className="flex justify-end gap-2 mt-6">
                <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  {adminT('actions.cancel')}
                </Button>
                <Button type="submit" className="btn-primary" disabled={createThemeMutation.isPending}>
                  <Save className="h-4 w-4 mr-2" />
                  {createThemeMutation.isPending ? adminT("creating") : adminT("themes.createTheme")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Themes List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {themes?.map((theme) => (
          <Card key={theme.id} className={`relative ${theme.isActive ? 'ring-2 ring-primary' : ''}`}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">{getThemeName(theme)}</CardTitle>
                {theme.isActive && (
                  <Badge variant="default" className="bg-primary text-white">
                    {adminT('themes.active')}
                  </Badge>
                )}
              </div>
              <CardDescription>{getThemeDescription(theme)}</CardDescription>
            </CardHeader>
            <CardContent>
              {/* Color Preview */}
              <div className="space-y-3">
                <div className="text-sm font-medium">{adminT('themes.colorPalette')}:</div>
                <div className="grid grid-cols-6 gap-2">
                  <div
                    className="h-8 w-8 rounded border"
                    style={{ backgroundColor: theme.primaryColor }}
                    title={adminT('themes.brandSection')}
                  />
                  <div
                    className="h-8 w-8 rounded border"
                    style={{ backgroundColor: theme.successColor }}
                    title={adminT('themes.success')}
                  />
                  <div
                    className="h-8 w-8 rounded border"
                    style={{ backgroundColor: theme.warningColor }}
                    title={adminT('themes.warning')}
                  />
                  <div
                    className="h-8 w-8 rounded border"
                    style={{ backgroundColor: theme.errorColor }}
                    title={adminT('themes.error')}
                  />
                  <div
                    className="h-8 w-8 rounded border"
                    style={{ backgroundColor: theme.infoColor }}
                    title={adminT('themes.info')}
                  />
                  <div
                    className="h-8 w-8 rounded border"
                    style={{ backgroundColor: theme.gray500Color }}
                    title={adminT('themes.neutralSection')}
                  />
                </div>
              </div>

              <Separator className="my-4" />

              {/* Actions */}
              <div className="flex gap-2">
                {!theme.isActive && (
                  <Button
                    size="sm"
                    className="btn-primary"
                    onClick={() => activateThemeMutation.mutate(theme.id)}
                    disabled={activateThemeMutation.isPending}
                    title={adminT('themes.activateTheme')}
                  >
                    <Paintbrush className="h-4 w-4" />
                  </Button>
                )}
                
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditingTheme(theme)}
                  data-testid={`theme-edit-${theme.id}`}
                  title={adminT('themes.editTheme')}
                >
                  <Settings className="h-4 w-4" />
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleResetToDefault(theme.id)}
                  disabled={updateThemeMutation.isPending}
                  title={adminT('themes.resetColors')}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>

                {!theme.isActive && !theme.id.includes('default_theme') && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="outline" className="text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{adminT("themes.deleteTheme")}?</AlertDialogTitle>
                        <AlertDialogDescription>
                          {adminT("deleteConfirmation")} "{getThemeName(theme)}" {adminT("deleteForever")}.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{adminT('actions.cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => deleteThemeMutation.mutate(theme.id)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          {adminT("delete")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {themes?.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <Palette className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">{adminT("themes.noThemes")}</h3>
            <p className="text-muted-foreground mb-4">
              {adminT("themes.createFirstTheme")}
            </p>
            <Button onClick={() => setIsCreateDialogOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4 mr-2" />
              {adminT("themes.createTheme")}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Edit Theme Dialog */}
      {editingTheme && (
        <Dialog open={!!editingTheme} onOpenChange={() => setEditingTheme(null)}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{adminT("themes.editTheme")}: {getThemeName(editingTheme)}</DialogTitle>
              <DialogDescription>
                {adminT("themes.createDescription")}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              handleUpdateTheme(formData, editingTheme.id);
            }}>
              <Tabs defaultValue="basic" className="w-full">
                <TabsList className="flex w-full">
                  <TabsTrigger value="basic" className="flex items-center gap-1 flex-1" title={adminT('tabs.basic')}>
                    <Info className="h-4 w-4" />
                    <span className="hidden sm:inline">{adminT('tabs.basic')}</span>
                  </TabsTrigger>
                  <TabsTrigger value="colors" className="flex items-center gap-1 flex-1" title={adminT('tabs.colors')}>
                    <Palette className="h-4 w-4" />
                    <span className="hidden sm:inline">{adminT('tabs.colors')}</span>
                  </TabsTrigger>
                  <TabsTrigger value="visuals" className="flex items-center gap-1 flex-1" title={adminT('tabs.visuals')}>
                    <Upload className="h-4 w-4" />
                    <span className="hidden sm:inline">{adminT('tabs.visuals')}</span>
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="basic" forceMount className="space-y-4 data-[state=inactive]:hidden">
                  <div className="grid grid-cols-1 gap-4">
                    {/* Многоязычное название темы */}
                    <div className="space-y-2">
                      <Label htmlFor="edit-name">
                        {adminT('themes.name')} ({i18n.language.toUpperCase()})
                        {i18n.language === themesDefaultLang && (
                          <span className="text-destructive ml-1">*</span>
                        )}
                        {i18n.language !== themesDefaultLang && (
                          <span className="text-xs text-muted-foreground font-normal ml-1">
                            ({adminT('themes.requiredLanguage') || 'обяз.'}: {themesDefaultLang.toUpperCase()})
                          </span>
                        )}
                      </Label>
                      <Input 
                        id="edit-name" 
                        name={i18n.language === 'ru' ? 'name' : `name_${i18n.language}`}
                        value={i18n.language === 'ru' ? themeFields.name : 
                          (themeFields as any)[`name_${i18n.language}`] || ''}
                        onChange={(e) => {
                          const fieldName = i18n.language === 'ru' ? 'name' : `name_${i18n.language}`;
                          setThemeFields(prev => ({ ...prev, [fieldName]: e.target.value }));
                        }}
                        required={i18n.language === themesDefaultLang}
                      />
                      {/* Скрытые поля для других языков */}
                      {i18n.language !== 'ru' && <input type="hidden" name="name" value={themeFields.name} />}
                      {i18n.language !== 'en' && <input type="hidden" name="name_en" value={themeFields.name_en} />}
                      {i18n.language !== 'he' && <input type="hidden" name="name_he" value={themeFields.name_he} />}
                      {i18n.language !== 'ar' && <input type="hidden" name="name_ar" value={themeFields.name_ar} />}
                    </div>
                    
                    {/* Многоязычное описание темы */}
                    <div className="space-y-2">
                      <Label htmlFor="edit-description">{adminT('themes.description')} ({i18n.language.toUpperCase()})</Label>
                      <Textarea 
                        id="edit-description" 
                        name={i18n.language === 'ru' ? 'description' : `description_${i18n.language}`}
                        value={i18n.language === 'ru' ? themeFields.description : 
                          (themeFields as any)[`description_${i18n.language}`] || ''}
                        onChange={(e) => {
                          const fieldName = i18n.language === 'ru' ? 'description' : `description_${i18n.language}`;
                          setThemeFields(prev => ({ ...prev, [fieldName]: e.target.value }));
                        }}
                      />
                      {/* Скрытые поля для других языков */}
                      {i18n.language !== 'ru' && <input type="hidden" name="description" value={themeFields.description} />}
                      {i18n.language !== 'en' && <input type="hidden" name="description_en" value={themeFields.description_en} />}
                      {i18n.language !== 'he' && <input type="hidden" name="description_he" value={themeFields.description_he} />}
                      {i18n.language !== 'ar' && <input type="hidden" name="description_ar" value={themeFields.description_ar} />}
                    </div>
                    
                    {/* Изображения - многоязычная поддержка */}
                    <div className="space-y-6">
                      <div>
                        <Label className="flex items-center gap-2 mb-2">
                          <Upload className="h-4 w-4" />
                          {adminT('themes.storeLogo')} ({i18n.language.toUpperCase()})
                        </Label>
                        <ImageUpload
                          value={i18n.language === 'ru' ? themeImages.logoUrl : 
                            (themeImages as any)[`logoUrl_${i18n.language}`] || ''}
                          onChange={(url) => {
                            const fieldName = i18n.language === 'ru' ? 'logoUrl' : `logoUrl_${i18n.language}`;
                            setThemeImages(prev => ({ ...prev, [fieldName]: url }));
                          }}
                        />
                        <input type="hidden" 
                          name={i18n.language === 'ru' ? 'logoUrl' : `logoUrl_${i18n.language}`} 
                          value={i18n.language === 'ru' ? themeImages.logoUrl : 
                            (themeImages as any)[`logoUrl_${i18n.language}`] || ''} 
                        />
                        {/* Скрытые поля для других языков */}
                        {i18n.language !== 'ru' && <input type="hidden" name="logoUrl" value={themeImages.logoUrl} />}
                        {i18n.language !== 'en' && <input type="hidden" name="logoUrl_en" value={themeImages.logoUrl_en} />}
                        {i18n.language !== 'he' && <input type="hidden" name="logoUrl_he" value={themeImages.logoUrl_he} />}
                        {i18n.language !== 'ar' && <input type="hidden" name="logoUrl_ar" value={themeImages.logoUrl_ar} />}
                        <div className="text-xs text-gray-500 mt-2">
                          {adminT('themes.storeLogoDescription')}
                        </div>
                        <div className="mt-3 space-y-1">
                          <Label htmlFor="logoTextModeEdit">{adminT('themes.logoTextMode')}</Label>
                          <select
                            name="logoTextMode"
                            id="logoTextModeEdit"
                            value={editLogoTextMode}
                            onChange={(e) => setEditLogoTextMode(e.target.value)}
                            className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                          >
                            <option value="storeName">{adminT('themes.logoTextModeStoreName')}</option>
                            <option value="welcomeTitle">{adminT('themes.logoTextModeWelcomeTitle')}</option>
                            <option value="none">{adminT('themes.logoTextModeNone')}</option>
                          </select>
                        </div>
                      </div>
                      
                      <div>
                        <Label className="flex items-center gap-2 mb-2">
                          <Upload className="h-4 w-4" />
                          {adminT('themes.bannerImage')} ({i18n.language.toUpperCase()})
                        </Label>
                        <ImageUpload
                          value={i18n.language === 'ru' ? themeImages.bannerImageUrl : 
                            (themeImages as any)[`bannerImageUrl_${i18n.language}`] || ''}
                          onChange={(url) => {
                            const fieldName = i18n.language === 'ru' ? 'bannerImageUrl' : `bannerImageUrl_${i18n.language}`;
                            setThemeImages(prev => ({ ...prev, [fieldName]: url }));
                          }}
                        />
                        <input type="hidden" 
                          name={i18n.language === 'ru' ? 'bannerImageUrl' : `bannerImageUrl_${i18n.language}`} 
                          value={i18n.language === 'ru' ? themeImages.bannerImageUrl : 
                            (themeImages as any)[`bannerImageUrl_${i18n.language}`] || ''} 
                        />
                        {/* Скрытые поля для других языков */}
                        {i18n.language !== 'ru' && <input type="hidden" name="bannerImageUrl" value={themeImages.bannerImageUrl} />}
                        {i18n.language !== 'en' && <input type="hidden" name="bannerImageUrl_en" value={themeImages.bannerImageUrl_en} />}
                        {i18n.language !== 'he' && <input type="hidden" name="bannerImageUrl_he" value={themeImages.bannerImageUrl_he} />}
                        {i18n.language !== 'ar' && <input type="hidden" name="bannerImageUrl_ar" value={themeImages.bannerImageUrl_ar} />}
                        <div className="text-xs text-gray-500 mt-2">
                          {adminT('themes.bannerImageDescription')}
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="headerStyleEdit">{adminT('themes.headerStyleLabel')}</Label>
                      <select
                        name="headerStyle"
                        id="headerStyleEdit"
                        defaultValue={editingTheme.headerStyle || "classic"}
                        className="w-full px-3 py-2 border rounded-md bg-white"
                        onChange={(e) => {
                          const headerControls = document.getElementById('headerControlsEdit');
                          const modernControls = document.getElementById('modernControlsEdit');
                          const sliderControls = document.getElementById('sliderControlsEdit');
                          if (headerControls) {
                            headerControls.style.display = e.target.value === 'minimal' ? 'block' : 'none';
                          }
                          if (modernControls) {
                            modernControls.style.display = e.target.value === 'modern' ? 'block' : 'none';
                          }
                          if (sliderControls) {
                            sliderControls.style.display = e.target.value === 'slider' ? 'block' : 'none';
                          }
                        }}
                      >
                        <option value="classic">{adminT("themes.classic")}</option>
                        <option value="modern">{adminT("themes.modern")}</option>
                        <option value="minimal">{adminT("themes.minimal")}</option>
                        <option value="slider">{adminT("themes.slider")}</option>
                      </select>
                      <div className="text-sm text-gray-500">
                        {adminT("themes.headerStyleImpact")}
                      </div>
                    </div>
                    
                    <div id="headerControlsEdit" className="space-y-4" style={{ display: editingTheme.headerStyle === 'minimal' ? 'block' : 'none' }}>
                      <div className="p-4 bg-gray-50 rounded-lg border">
                        <h4 className="text-sm font-medium mb-3">{adminT("themes.minimalButtonSettings")}</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="bannerButtonTextEdit">{adminT("themes.buttonTextLabel")}</Label>
                            <input
                              type="text"
                              name="bannerButtonText"
                              id="bannerButtonTextEdit"
                              defaultValue={editingTheme.bannerButtonText || adminT('themes.buttonTextDefault')}
                              placeholder={adminT('themes.buttonTextDefault')}
                              className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                            />
                            <div className="text-xs text-gray-500">
                              {adminT('themes.buttonTextDescription')}
                            </div>
                          </div>
                          
                          <div className="space-y-2">
                            <Label htmlFor="bannerButtonLinkEdit">{adminT('themes.buttonLink')}</Label>
                            <input
                              type="text"
                              name="bannerButtonLink"
                              id="bannerButtonLinkEdit"
                              defaultValue={editingTheme.bannerButtonLink || "#categories"}
                              placeholder="#categories"
                              className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                            />
                            <div className="text-xs text-gray-500">
                              {adminT('themes.buttonLinkDescription')}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div id="modernControlsEdit" className="space-y-4" style={{ display: editingTheme.headerStyle === 'modern' ? 'block' : 'none' }}>
                      <ModernStyleSettings 
                        id="modernControlsEditInner" 
                        defaultValues={{
                          modernBlock1Icon: editingTheme.modernBlock1Icon,
                          modernBlock1Text: editingTheme.modernBlock1Text,
                          modernBlock2Icon: editingTheme.modernBlock2Icon,
                          modernBlock2Text: editingTheme.modernBlock2Text,
                          modernBlock3Icon: editingTheme.modernBlock3Icon,
                          modernBlock3Text: editingTheme.modernBlock3Text,
                        }}
                      />
                    </div>
                    
                    <div id="sliderControlsEdit" className="space-y-4" style={{ display: editingTheme.headerStyle === 'slider' ? 'block' : 'none' }}>
                      <SliderSettings 
                        id="Edit" 
                        defaultValues={{
                          sliderAutoplay: storeSettings?.sliderAutoplay ?? editingTheme.sliderAutoplay,
                          sliderSpeed: storeSettings?.sliderSpeed ?? editingTheme.sliderSpeed,
                          sliderEffect: storeSettings?.sliderEffect ?? editingTheme.sliderEffect,
                          slide1Image: storeSettings?.slide1Image ?? editingTheme.slide1Image,
                          slide1Image_en: storeSettings?.slide1Image_en ?? editingTheme.slide1Image_en ?? "",
                          slide1Image_he: storeSettings?.slide1Image_he ?? editingTheme.slide1Image_he ?? "",
                          slide1Image_ar: storeSettings?.slide1Image_ar ?? editingTheme.slide1Image_ar ?? "",
                          slide1Title: storeSettings?.slide1Title ?? editingTheme.slide1Title,
                          slide1Subtitle: storeSettings?.slide1Subtitle ?? editingTheme.slide1Subtitle,
                          slide1ButtonText: storeSettings?.slide1ButtonText ?? editingTheme.slide1ButtonText,
                          slide1ButtonLink: storeSettings?.slide1ButtonLink ?? editingTheme.slide1ButtonLink,
                          slide1TextPosition: storeSettings?.slide1TextPosition ?? editingTheme.slide1TextPosition,
                          // Slide 1 translations
                          slide1TitleEn: storeSettings?.slide1TitleEn ?? editingTheme.slide1TitleEn ?? "",
                          slide1SubtitleEn: storeSettings?.slide1SubtitleEn ?? editingTheme.slide1SubtitleEn ?? "",
                          slide1ButtonTextEn: storeSettings?.slide1ButtonTextEn ?? editingTheme.slide1ButtonTextEn ?? "",
                          slide1TitleHe: storeSettings?.slide1TitleHe ?? editingTheme.slide1TitleHe ?? "",
                          slide1SubtitleHe: storeSettings?.slide1SubtitleHe ?? editingTheme.slide1SubtitleHe ?? "",
                          slide1ButtonTextHe: storeSettings?.slide1ButtonTextHe ?? editingTheme.slide1ButtonTextHe ?? "",
                          slide1TitleAr: storeSettings?.slide1TitleAr ?? editingTheme.slide1TitleAr ?? "",
                          slide1SubtitleAr: storeSettings?.slide1SubtitleAr ?? editingTheme.slide1SubtitleAr ?? "",
                          slide1ButtonTextAr: storeSettings?.slide1ButtonTextAr ?? editingTheme.slide1ButtonTextAr ?? "",
                          
                          slide2Image: storeSettings?.slide2Image ?? editingTheme.slide2Image,
                          slide2Image_en: storeSettings?.slide2Image_en ?? editingTheme.slide2Image_en ?? "",
                          slide2Image_he: storeSettings?.slide2Image_he ?? editingTheme.slide2Image_he ?? "",
                          slide2Image_ar: storeSettings?.slide2Image_ar ?? editingTheme.slide2Image_ar ?? "",
                          slide2Title: storeSettings?.slide2Title ?? editingTheme.slide2Title,
                          slide2Subtitle: storeSettings?.slide2Subtitle ?? editingTheme.slide2Subtitle,
                          slide2ButtonText: storeSettings?.slide2ButtonText ?? editingTheme.slide2ButtonText,
                          slide2ButtonLink: storeSettings?.slide2ButtonLink ?? editingTheme.slide2ButtonLink,
                          slide2TextPosition: storeSettings?.slide2TextPosition ?? editingTheme.slide2TextPosition,
                          // Slide 2 translations
                          slide2TitleEn: storeSettings?.slide2TitleEn ?? editingTheme.slide2TitleEn ?? "",
                          slide2SubtitleEn: storeSettings?.slide2SubtitleEn ?? editingTheme.slide2SubtitleEn ?? "",
                          slide2ButtonTextEn: storeSettings?.slide2ButtonTextEn ?? editingTheme.slide2ButtonTextEn ?? "",
                          slide2TitleHe: storeSettings?.slide2TitleHe ?? editingTheme.slide2TitleHe ?? "",
                          slide2SubtitleHe: storeSettings?.slide2SubtitleHe ?? editingTheme.slide2SubtitleHe ?? "",
                          slide2ButtonTextHe: storeSettings?.slide2ButtonTextHe ?? editingTheme.slide2ButtonTextHe ?? "",
                          slide2TitleAr: storeSettings?.slide2TitleAr ?? editingTheme.slide2TitleAr ?? "",
                          slide2SubtitleAr: storeSettings?.slide2SubtitleAr ?? editingTheme.slide2SubtitleAr ?? "",
                          slide2ButtonTextAr: storeSettings?.slide2ButtonTextAr ?? editingTheme.slide2ButtonTextAr ?? "",
                          
                          slide3Image: storeSettings?.slide3Image ?? editingTheme.slide3Image,
                          slide3Image_en: storeSettings?.slide3Image_en ?? editingTheme.slide3Image_en ?? "",
                          slide3Image_he: storeSettings?.slide3Image_he ?? editingTheme.slide3Image_he ?? "",
                          slide3Image_ar: storeSettings?.slide3Image_ar ?? editingTheme.slide3Image_ar ?? "",
                          slide3Title: storeSettings?.slide3Title ?? editingTheme.slide3Title,
                          slide3Subtitle: storeSettings?.slide3Subtitle ?? editingTheme.slide3Subtitle,
                          slide3ButtonText: storeSettings?.slide3ButtonText ?? editingTheme.slide3ButtonText,
                          slide3ButtonLink: storeSettings?.slide3ButtonLink ?? editingTheme.slide3ButtonLink,
                          slide3TextPosition: storeSettings?.slide3TextPosition ?? editingTheme.slide3TextPosition,
                          // Slide 3 translations
                          slide3TitleEn: storeSettings?.slide3TitleEn ?? editingTheme.slide3TitleEn ?? "",
                          slide3SubtitleEn: storeSettings?.slide3SubtitleEn ?? editingTheme.slide3SubtitleEn ?? "",
                          slide3ButtonTextEn: storeSettings?.slide3ButtonTextEn ?? editingTheme.slide3ButtonTextEn ?? "",
                          slide3TitleHe: storeSettings?.slide3TitleHe ?? editingTheme.slide3TitleHe ?? "",
                          slide3SubtitleHe: storeSettings?.slide3SubtitleHe ?? editingTheme.slide3SubtitleHe ?? "",
                          slide3ButtonTextHe: storeSettings?.slide3ButtonTextHe ?? editingTheme.slide3ButtonTextHe ?? "",
                          slide3TitleAr: storeSettings?.slide3TitleAr ?? editingTheme.slide3TitleAr ?? "",
                          slide3SubtitleAr: storeSettings?.slide3SubtitleAr ?? editingTheme.slide3SubtitleAr ?? "",
                          slide3ButtonTextAr: storeSettings?.slide3ButtonTextAr ?? editingTheme.slide3ButtonTextAr ?? "",
                          
                          slide4Image: storeSettings?.slide4Image ?? editingTheme.slide4Image,
                          slide4Image_en: storeSettings?.slide4Image_en ?? editingTheme.slide4Image_en ?? "",
                          slide4Image_he: storeSettings?.slide4Image_he ?? editingTheme.slide4Image_he ?? "",
                          slide4Image_ar: storeSettings?.slide4Image_ar ?? editingTheme.slide4Image_ar ?? "",
                          slide4Title: storeSettings?.slide4Title ?? editingTheme.slide4Title,
                          slide4Subtitle: storeSettings?.slide4Subtitle ?? editingTheme.slide4Subtitle,
                          slide4ButtonText: storeSettings?.slide4ButtonText ?? editingTheme.slide4ButtonText,
                          slide4ButtonLink: storeSettings?.slide4ButtonLink ?? editingTheme.slide4ButtonLink,
                          slide4TextPosition: storeSettings?.slide4TextPosition ?? editingTheme.slide4TextPosition,
                          // Slide 4 translations
                          slide4TitleEn: storeSettings?.slide4TitleEn ?? editingTheme.slide4TitleEn ?? "",
                          slide4SubtitleEn: storeSettings?.slide4SubtitleEn ?? editingTheme.slide4SubtitleEn ?? "",
                          slide4ButtonTextEn: storeSettings?.slide4ButtonTextEn ?? editingTheme.slide4ButtonTextEn ?? "",
                          slide4TitleHe: storeSettings?.slide4TitleHe ?? editingTheme.slide4TitleHe ?? "",
                          slide4SubtitleHe: storeSettings?.slide4SubtitleHe ?? editingTheme.slide4SubtitleHe ?? "",
                          slide4ButtonTextHe: storeSettings?.slide4ButtonTextHe ?? editingTheme.slide4ButtonTextHe ?? "",
                          slide4TitleAr: storeSettings?.slide4TitleAr ?? editingTheme.slide4TitleAr ?? "",
                          slide4SubtitleAr: storeSettings?.slide4SubtitleAr ?? editingTheme.slide4SubtitleAr ?? "",
                          slide4ButtonTextAr: storeSettings?.slide4ButtonTextAr ?? editingTheme.slide4ButtonTextAr ?? "",
                          
                          slide5Image: storeSettings?.slide5Image ?? editingTheme.slide5Image,
                          slide5Image_en: storeSettings?.slide5Image_en ?? editingTheme.slide5Image_en ?? "",
                          slide5Image_he: storeSettings?.slide5Image_he ?? editingTheme.slide5Image_he ?? "",
                          slide5Image_ar: storeSettings?.slide5Image_ar ?? editingTheme.slide5Image_ar ?? "",
                          slide5Title: storeSettings?.slide5Title ?? editingTheme.slide5Title,
                          slide5Subtitle: storeSettings?.slide5Subtitle ?? editingTheme.slide5Subtitle,
                          slide5ButtonText: storeSettings?.slide5ButtonText ?? editingTheme.slide5ButtonText,
                          slide5ButtonLink: storeSettings?.slide5ButtonLink ?? editingTheme.slide5ButtonLink,
                          slide5TextPosition: storeSettings?.slide5TextPosition ?? editingTheme.slide5TextPosition,
                          // Slide 5 translations
                          slide5TitleEn: storeSettings?.slide5TitleEn ?? editingTheme.slide5TitleEn ?? "",
                          slide5SubtitleEn: storeSettings?.slide5SubtitleEn ?? editingTheme.slide5SubtitleEn ?? "",
                          slide5ButtonTextEn: storeSettings?.slide5ButtonTextEn ?? editingTheme.slide5ButtonTextEn ?? "",
                          slide5TitleHe: storeSettings?.slide5TitleHe ?? editingTheme.slide5TitleHe ?? "",
                          slide5SubtitleHe: storeSettings?.slide5SubtitleHe ?? editingTheme.slide5SubtitleHe ?? "",
                          slide5ButtonTextHe: storeSettings?.slide5ButtonTextHe ?? editingTheme.slide5ButtonTextHe ?? "",
                          slide5TitleAr: storeSettings?.slide5TitleAr ?? editingTheme.slide5TitleAr ?? "",
                          slide5SubtitleAr: storeSettings?.slide5SubtitleAr ?? editingTheme.slide5SubtitleAr ?? "",
                          slide5ButtonTextAr: storeSettings?.slide5ButtonTextAr ?? editingTheme.slide5ButtonTextAr ?? "",
                        }}
                      />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="colors" forceMount className="space-y-6 data-[state=inactive]:hidden">
                  {/* Бренд */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT('themes.brandSection')}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <ColorInput label={adminT('themes.primaryColorLabel')} name="primaryColor" defaultValue={editingTheme.primaryColor} />
                      <ColorInput label={adminT('themes.buttonTextColor')} name="primaryTextColor" defaultValue={editingTheme.primaryTextColor} />
                      <ColorInput label={adminT('themes.primaryDark')} name="primaryDarkColor" defaultValue={editingTheme.primaryDarkColor} />
                      <ColorInput label={adminT('themes.primaryLight')} name="primaryLightColor" defaultValue={editingTheme.primaryLightColor} />
                    </div>
                    <div className="text-sm text-gray-500 mt-2">
                      ℹ️ {adminT('themes.brandColorsInfo')}
                    </div>
                    {/* Keep secondary/accent for API compatibility but hide from UI */}
                    <input type="hidden" name="secondaryColor" defaultValue={editingTheme.secondaryColor} />
                    <input type="hidden" name="accentColor" defaultValue={editingTheme.accentColor} />
                  </div>

                  {/* Статусы */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT('themes.statusSection')}</h4>
                    <div className="space-y-4">
                      <div>
                        <h5 className="text-sm font-medium mb-2">{adminT('themes.mainStatusColors')}</h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <ColorInput label={adminT('themes.success')} name="successColor" defaultValue={editingTheme.successColor} />
                          <ColorInput label={adminT('themes.warning')} name="warningColor" defaultValue={editingTheme.warningColor} />
                          <ColorInput label={adminT('themes.error')} name="errorColor" defaultValue={editingTheme.errorColor} />
                          <ColorInput label={adminT('themes.info')} name="infoColor" defaultValue={editingTheme.infoColor} />
                        </div>
                        <div className="text-sm text-gray-500 mt-2">
                          ℹ️ {adminT('themes.statusColorsInfo')}
                        </div>
                      </div>
                      
                      <div>
                        <h5 className="text-sm font-medium mb-2">{adminT('themes.specialButtons')}</h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <ColorInput label={adminT('themes.tomorrowBtn')} name="tomorrowColor" defaultValue={editingTheme.tomorrowColor} />
                          <ColorInput label={adminT('themes.tomorrowBtnHover')} name="tomorrowDarkColor" defaultValue={editingTheme.tomorrowDarkColor} />
                          <ColorInput label={adminT('themes.outOfStockBtn')} name="outOfStockColor" defaultValue={editingTheme.outOfStockColor} />
                        </div>
                        <div className="text-sm text-gray-500 mt-2">
                          ℹ️ {adminT('themes.specialButtonsInfo')}
                        </div>
                      </div>
                      
                      <div>
                        <h5 className="text-sm font-medium mb-2">{adminT('themes.iconBlocks')}</h5>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <ColorInput label={adminT('themes.workingHours')} name="workingHoursIconColor" defaultValue={editingTheme.workingHoursIconColor} />
                          <ColorInput label={adminT('themes.contacts')} name="contactsIconColor" defaultValue={editingTheme.contactsIconColor} />
                          <ColorInput label={adminT('themes.paymentDelivery')} name="paymentDeliveryIconColor" defaultValue={editingTheme.paymentDeliveryIconColor} />
                        </div>
                        <div className="text-sm text-gray-500 mt-2">
                          ℹ️ {adminT('themes.iconsInfo')}
                        </div>
                      </div>
                    </div>
                    
                    {/* Keep light variants for API compatibility but hide from UI */}
                    <input type="hidden" name="successLightColor" defaultValue={editingTheme.successLightColor} />
                    <input type="hidden" name="warningLightColor" defaultValue={editingTheme.warningLightColor} />
                    <input type="hidden" name="errorLightColor" defaultValue={editingTheme.errorLightColor} />
                    <input type="hidden" name="infoLightColor" defaultValue={editingTheme.infoLightColor} />
                    <input type="hidden" name="tomorrowLightColor" defaultValue={editingTheme.tomorrowLightColor} />
                  </div>

                  {/* Нейтральные */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT('themes.neutralSection')}</h4>
                    <div>
                      <h5 className="text-sm font-medium mb-2">{adminT('themes.mainNeutralColors')}</h5>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <ColorInput label={adminT('themes.splashBg')} name="splashBgColor" defaultValue={editingTheme.splashBgColor} />
                        <ColorInput label={adminT('themes.white')} name="whiteColor" defaultValue={editingTheme.whiteColor} />
                        <ColorInput label={adminT('themes.gray100')} name="gray100Color" defaultValue={editingTheme.gray100Color} />
                        <ColorInput label={adminT('themes.gray700')} name="gray700Color" defaultValue={editingTheme.gray700Color} />
                        <ColorInput label={adminT('themes.gray900')} name="gray900Color" defaultValue={editingTheme.gray900Color} />
                      </div>
                      <div className="text-sm text-gray-500 mt-2">
                        ℹ️ {adminT('themes.neutralColorsInfo')}
                      </div>
                    </div>
                    
                    {/* Keep all gray variants for API compatibility but hide unused ones from UI */}
                    <input type="hidden" name="gray50Color" defaultValue={editingTheme.gray50Color} />
                    <input type="hidden" name="gray200Color" defaultValue={editingTheme.gray200Color} />
                    <input type="hidden" name="gray300Color" defaultValue={editingTheme.gray300Color} />
                    <input type="hidden" name="gray400Color" defaultValue={editingTheme.gray400Color} />
                    <input type="hidden" name="gray500Color" defaultValue={editingTheme.gray500Color} />
                    <input type="hidden" name="gray600Color" defaultValue={editingTheme.gray600Color} />
                    <input type="hidden" name="gray800Color" defaultValue={editingTheme.gray800Color} />
                  </div>
                </TabsContent>

                <TabsContent value="visuals" forceMount className="space-y-6 data-[state=inactive]:hidden">
                  {/* Основные элементы отображения */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT("themes.mainInterfaceElements")}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <VisualToggleButton 
                        isEnabled={editVisualSettings.showBannerImage}
                        onToggle={() => setEditVisualSettings(prev => ({ ...prev, showBannerImage: !prev.showBannerImage }))}
                        label={adminT('themes.showBanner')}
                        description={adminT('themes.showBannerDescription')}
                        fieldName="showBannerImage"
                      />

                      <VisualToggleButton 
                        isEnabled={editVisualSettings.showTitleDescription}
                        onToggle={() => setEditVisualSettings(prev => ({ ...prev, showTitleDescription: !prev.showTitleDescription }))}
                        label={adminT('themes.titleDescription')}
                        description={adminT('themes.titleDescriptionDesc')}
                        fieldName="showTitleDescription"
                      />

                      <VisualToggleButton 
                        isEnabled={editVisualSettings.showInfoBlocks}
                        onToggle={() => setEditVisualSettings(prev => ({ ...prev, showInfoBlocks: !prev.showInfoBlocks }))}
                        label={adminT('themes.infoBlocks')}
                        description={adminT('themes.infoBlocksDescription')}
                        fieldName="showInfoBlocks"
                      />
                    </div>

                    {/* Category Display Style */}
                    <div className="mt-4 space-y-2">
                      <Label htmlFor="categoryDisplayStyleEdit" className="text-sm font-medium">{adminT('themes.categoryDisplayStyle')}</Label>
                      <p className="text-xs text-gray-500">{adminT('themes.categoryDisplayStyleDescription')}</p>
                      <select
                        name="categoryDisplayStyle"
                        id="categoryDisplayStyleEdit"
                        value={editVisualSettings.categoryDisplayStyle}
                        onChange={(e) => setEditVisualSettings(prev => ({ ...prev, categoryDisplayStyle: e.target.value }))}
                        className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                      >
                        <option value="default">{adminT('themes.categoryDisplayDefault')}</option>
                        <option value="carousel">{adminT('themes.categoryDisplayCarousel')}</option>
                        <option value="photo_grid">{adminT('themes.categoryDisplayPhotoGrid')}</option>
                      </select>
                      {editVisualSettings.categoryDisplayStyle === 'photo_grid' && (
                        <p className="text-xs text-amber-600 bg-amber-50 px-3 py-2 rounded-md">{adminT('themes.categoryPhotoHint')}</p>
                      )}
                    </div>

                    {/* Product Image Aspect Ratio */}
                    <div className="mt-4 space-y-2">
                      <Label className="text-sm font-medium">{adminT('themes.productImageAspect')}</Label>
                      <p className="text-xs text-gray-500">{adminT('themes.productImageAspectDescription')}</p>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setEditVisualSettings(prev => ({ ...prev, productImageAspect: 'horizontal' }))}
                          className={`flex-1 flex flex-col items-center gap-1.5 p-3 border-2 rounded-lg transition-colors ${editVisualSettings.productImageAspect === 'horizontal' ? 'border-primary bg-primary/5' : 'border-gray-200 hover:border-gray-300'}`}
                        >
                          <div className="w-16 h-9 bg-gray-300 rounded" />
                          <span className="text-xs font-medium">{adminT('themes.productImageAspectHorizontal')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditVisualSettings(prev => ({ ...prev, productImageAspect: 'square' }))}
                          className={`flex-1 flex flex-col items-center gap-1.5 p-3 border-2 rounded-lg transition-colors ${editVisualSettings.productImageAspect === 'square' ? 'border-primary bg-primary/5' : 'border-gray-200 hover:border-gray-300'}`}
                        >
                          <div className="w-10 h-10 bg-gray-300 rounded" />
                          <span className="text-xs font-medium">{adminT('themes.productImageAspectSquare')}</span>
                        </button>
                      </div>
                    </div>

                    {/* Product Image Click Modal */}
                    <div className="mt-3">
                      <VisualToggleButton
                        isEnabled={editVisualSettings.productImageClickModal}
                        onToggle={() => setEditVisualSettings(prev => ({ ...prev, productImageClickModal: !prev.productImageClickModal }))}
                        label={adminT('themes.productImageClickModal')}
                        description={adminT('themes.productImageClickModalDescription')}
                        fieldName="productImageClickModal"
                      />
                    </div>

                    {/* Визуальный порядок и видимость блоков главной страницы */}
                    <div className="mt-6 pt-5 border-t border-gray-200">
                      <HomeBlocksEditor
                        order={editVisualSettings.homeBlockOrder}
                        visibility={{
                          showSpecialOffers: editVisualSettings.showSpecialOffers,
                          showAboutUs: editVisualSettings.showAboutUs,
                          showInfoBlocks: editVisualSettings.showInfoBlocks,
                          showBottomBanners: editVisualSettings.showBottomBanners,
                        }}
                        onOrderChange={(nextOrder) =>
                          setEditVisualSettings((prev) => ({
                            ...prev,
                            homeBlockOrder: nextOrder,
                            infoBlocksPosition: deriveInfoBlocksPosition(nextOrder),
                          }))
                        }
                        onToggleVisibility={(blockId) =>
                          setEditVisualSettings((prev) => {
                            if (blockId === "special_offers") return { ...prev, showSpecialOffers: !prev.showSpecialOffers };
                            if (blockId === "about_us") return { ...prev, showAboutUs: !prev.showAboutUs };
                            if (blockId === "info_blocks") return { ...prev, showInfoBlocks: !prev.showInfoBlocks };
                            return { ...prev, showBottomBanners: !prev.showBottomBanners };
                          })
                        }
                        adminT={adminT}
                        isRTL={currentLanguage === "he" || currentLanguage === "ar"}
                      />
                    </div>
                  </div>

                  {/* Дополнительные функции */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT('themes.additionalFeatures')}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <VisualToggleButton 
                        isEnabled={editVisualSettings.showSpecialOffers}
                        onToggle={() => setEditVisualSettings(prev => ({ ...prev, showSpecialOffers: !prev.showSpecialOffers }))}
                        label={adminT('themes.specialOffers')}
                        description={adminT('themes.specialOffersDescription')}
                        fieldName="showSpecialOffers"
                      />

                      <VisualToggleButton 
                        isEnabled={editVisualSettings.showWhatsAppChat}
                        onToggle={() => setEditVisualSettings(prev => ({ ...prev, showWhatsAppChat: !prev.showWhatsAppChat }))}
                        label={adminT('themes.whatsappChat')}
                        description={adminT('themes.whatsappChatDescription')}
                        fieldName="showWhatsAppChat"
                      />

                      <VisualToggleButton 
                        isEnabled={editVisualSettings.guestPromoEnabled}
                        onToggle={() => setEditVisualSettings(prev => ({ ...prev, guestPromoEnabled: !prev.guestPromoEnabled }))}
                        label={adminT('themes.guestPromoLabel')}
                        description={adminT('themes.guestPromoDescription')}
                        fieldName="guestPromoEnabled"
                      />
                    </div>

                    {/* Настройки гостевого промо-блока */}
                    {editVisualSettings.guestPromoEnabled && (
                      <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-3">
                        <h5 className="text-sm font-medium text-gray-800">{adminT('themes.guestPromoSettings')}</h5>
                        <div className="space-y-3">
                          <div>
                            <Label className="text-xs text-gray-500 mb-1 block">🇷🇺 Русский</Label>
                            <textarea name="guestPromoText" rows={3} className="w-full px-3 py-2 border rounded-md bg-white text-sm resize-none" defaultValue={(editingTheme as any)?.guestPromoText || ""} placeholder="Оформляя заказ без регистрации, вы упускаете возможность..." />
                          </div>
                          <div>
                            <Label className="text-xs text-gray-500 mb-1 block">🇬🇧 English</Label>
                            <textarea name="guestPromoText_en" rows={3} className="w-full px-3 py-2 border rounded-md bg-white text-sm resize-none" defaultValue={(editingTheme as any)?.guestPromoText_en || ""} placeholder="By placing an order without registering..." />
                          </div>
                          <div>
                            <Label className="text-xs text-gray-500 mb-1 block">🇮🇱 עברית</Label>
                            <textarea name="guestPromoText_he" rows={3} className="w-full px-3 py-2 border rounded-md bg-white text-sm resize-none" dir="rtl" defaultValue={(editingTheme as any)?.guestPromoText_he || ""} placeholder="בהזמנה ללא הרשמה..." />
                          </div>
                          <div>
                            <Label className="text-xs text-gray-500 mb-1 block">🇦🇪 العربية</Label>
                            <textarea name="guestPromoText_ar" rows={3} className="w-full px-3 py-2 border rounded-md bg-white text-sm resize-none" dir="rtl" defaultValue={(editingTheme as any)?.guestPromoText_ar || ""} placeholder="بتقديم الطلب دون تسجيل..." />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* WhatsApp настройки */}
                    {editVisualSettings.showWhatsAppChat && (
                      <div className="mt-4 p-4 bg-gray-50 rounded-lg space-y-3">
                        <h5 className="text-sm font-medium text-gray-800">{adminT('themes.whatsappSettings')}</h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <Label htmlFor="whatsappPhone" className="text-sm">{adminT('themes.phoneNumber')}</Label>
                            <input
                              type="text"
                              name="whatsappPhone"
                              id="whatsappPhone"
                              defaultValue={editingTheme?.whatsappPhone || ""}
                              placeholder={adminT("themes.phoneNumberPlaceholder")}
                              className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                            />
                            <div className="text-xs text-gray-500 mt-1">
                              {adminT('themes.phoneFormat')}
                            </div>
                          </div>
                          <div>
                            <Label htmlFor="whatsappMessage" className="text-sm">{adminT('themes.defaultMessage')}</Label>
                            <textarea
                              name="whatsappMessage"
                              id="whatsappMessage"
                              defaultValue={getLocalizedFieldForAdmin(editingTheme, "whatsappMessage", currentLanguage) || adminT('themes.whatsappMessageDefault')}
                              placeholder={adminT('themes.whatsappMessageDefault')}
                              rows={2}
                              className="w-full px-3 py-2 border rounded-md bg-white text-sm resize-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Баннеры корзины */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT('themes.cartBanner')}</h4>
                    <div className="space-y-4">
                      <VisualToggleButton 
                        isEnabled={editVisualSettings.showCartBanner}
                        onToggle={() => setEditVisualSettings(prev => ({ ...prev, showCartBanner: !prev.showCartBanner }))}
                        label={adminT('themes.showCartBanner')}
                        description={adminT('themes.showCartBannerDescription')}
                        fieldName="showCartBanner"
                      />

                      {editVisualSettings.showCartBanner && (
                        <div className="mt-4 p-4 bg-gray-50 rounded-lg space-y-4">
                          <h5 className="text-sm font-medium text-gray-800">{adminT('themes.cartBannerSettings')}</h5>
                          
                          <div>
                            <Label htmlFor="cartBannerType" className="text-sm">{adminT('themes.bannerType')}</Label>
                            <select
                              name="cartBannerType"
                              id="cartBannerType"
                              value={editCartBannerType}
                              onChange={(e) => setEditCartBannerType(e.target.value)}
                              className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                            >
                              <option value="text">{adminT("themes.textBanner")}</option>
                              <option value="image">{adminT("themes.imageBanner")}</option>
                            </select>
                          </div>

                          {editCartBannerType === 'text' && (
                            <>
                              <div>
                                <Label htmlFor="cartBannerText" className="text-sm">{adminT("themes.bannerText")}</Label>
                                <input
                                  type="text"
                                  name="cartBannerText"
                                  id="cartBannerText"
                                  defaultValue={getLocalizedFieldForAdmin(editingTheme, "cartBannerText", currentLanguage) || ""}
                                  placeholder={adminT('themes.cartBannerTextPlaceholder')}
                                  className="w-full px-3 py-2 border rounded-md bg-white text-sm"
                                />
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <Label htmlFor="cartBannerBgColor" className="text-sm">{adminT('themes.backgroundColor')}</Label>
                                  <Input
                                    type="color"
                                    name="cartBannerBgColor"
                                    id="cartBannerBgColor"
                                    defaultValue={editingTheme?.cartBannerBgColor || "#f97316"}
                                    className="w-full h-10"
                                  />
                                </div>
                                <div>
                                  <Label htmlFor="cartBannerTextColor" className="text-sm">{adminT('themes.textColor')}</Label>
                                  <Input
                                    type="color"
                                    name="cartBannerTextColor"
                                    id="cartBannerTextColor"
                                    defaultValue={editingTheme?.cartBannerTextColor || "#ffffff"}
                                    className="w-full h-10"
                                  />
                                </div>
                              </div>
                            </>
                          )}

                          {editCartBannerType === 'image' && (
                            <div>
                              <Label className="text-sm font-medium">{adminT("themes.bannerImageField")} ({i18n.language.toUpperCase()})</Label>
                              <ImageUpload
                                value={i18n.language === 'ru' ? themeImages.cartBannerImage : (themeImages as any)[`cartBannerImage_${i18n.language}`] || ''}
                                onChange={(url: string) => {
                                  const fieldName = i18n.language === 'ru' ? 'cartBannerImage' : `cartBannerImage_${i18n.language}`;
                                  setThemeImages(prev => ({ ...prev, [fieldName]: url }));
                                }}
                              />
                              {i18n.language !== 'ru' && <input type="hidden" name="cartBannerImage" value={themeImages.cartBannerImage} />}
                              {i18n.language !== 'en' && <input type="hidden" name="cartBannerImage_en" value={themeImages.cartBannerImage_en} />}
                              {i18n.language !== 'he' && <input type="hidden" name="cartBannerImage_he" value={themeImages.cartBannerImage_he} />}
                              {i18n.language !== 'ar' && <input type="hidden" name="cartBannerImage_ar" value={themeImages.cartBannerImage_ar} />}
                              <input type="hidden" name={i18n.language === 'ru' ? 'cartBannerImage' : `cartBannerImage_${i18n.language}`} value={i18n.language === 'ru' ? themeImages.cartBannerImage : (themeImages as any)[`cartBannerImage_${i18n.language}`] || ''} />
                              <div className="text-xs text-gray-500 mt-1">
                                {adminT("themes.bannerImageSize")}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Нижние баннеры */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4 pb-2 border-b">{adminT('themes.bottomBanners')}</h4>
                    <div className="space-y-4">
                      <VisualToggleButton 
                        isEnabled={editVisualSettings.showBottomBanners}
                        onToggle={() => setEditVisualSettings(prev => ({ ...prev, showBottomBanners: !prev.showBottomBanners }))}
                        label={adminT('themes.showBottomBanners')}
                        description={adminT('themes.showBottomBannersDescription')}
                        fieldName="showBottomBanners"
                      />

                      {editVisualSettings.showBottomBanners && (
                        <div className="mt-4 p-4 bg-gray-50 rounded-lg space-y-4">
                          <h5 className="text-sm font-medium text-gray-800">{adminT('themes.bottomBannersSettings')}</h5>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Первый баннер */}
                            <div className="space-y-3">
                              <h6 className="text-sm font-medium text-gray-700">{adminT('themes.firstBanner')}</h6>
                              <div>
                                <Label className="text-sm">{adminT('themes.imageField')} ({i18n.language.toUpperCase()})</Label>
                                <ImageUpload
                                  value={i18n.language === 'ru' ? themeImages.bottomBanner1Url : (themeImages as any)[`bottomBanner1Url_${i18n.language}`] || ''}
                                  onChange={(url: string) => {
                                    const fieldName = i18n.language === 'ru' ? 'bottomBanner1Url' : `bottomBanner1Url_${i18n.language}`;
                                    setThemeImages(prev => ({ ...prev, [fieldName]: url }));
                                  }}
                                />
                                {i18n.language !== 'ru' && <input type="hidden" name="bottomBanner1Url" value={themeImages.bottomBanner1Url} />}
                                {i18n.language !== 'en' && <input type="hidden" name="bottomBanner1Url_en" value={themeImages.bottomBanner1Url_en} />}
                                {i18n.language !== 'he' && <input type="hidden" name="bottomBanner1Url_he" value={themeImages.bottomBanner1Url_he} />}
                                {i18n.language !== 'ar' && <input type="hidden" name="bottomBanner1Url_ar" value={themeImages.bottomBanner1Url_ar} />}
                                <input type="hidden" name={i18n.language === 'ru' ? 'bottomBanner1Url' : `bottomBanner1Url_${i18n.language}`} value={i18n.language === 'ru' ? themeImages.bottomBanner1Url : (themeImages as any)[`bottomBanner1Url_${i18n.language}`] || ''} />
                              </div>
                              <div>
                                <Label htmlFor="bottomBanner1Link" className="text-sm">{adminT('themes.linkField')}</Label>
                                <input
                                  type="url"
                                  name="bottomBanner1Link"
                                  id="bottomBanner1Link"
                                  defaultValue={editingTheme?.bottomBanner1Link || ""}
                                  placeholder="https://example.com"
                                  className="w-full px-3 py-2 border rounded-md bg-white text-sm mt-1"
                                />
                              </div>
                            </div>

                            {/* Второй баннер */}
                            <div className="space-y-3">
                              <h6 className="text-sm font-medium text-gray-700">{adminT('themes.secondBanner')}</h6>
                              <div>
                                <Label className="text-sm">{adminT('themes.imageField')} ({i18n.language.toUpperCase()})</Label>
                                <ImageUpload
                                  value={i18n.language === 'ru' ? themeImages.bottomBanner2Url : (themeImages as any)[`bottomBanner2Url_${i18n.language}`] || ''}
                                  onChange={(url: string) => {
                                    const fieldName = i18n.language === 'ru' ? 'bottomBanner2Url' : `bottomBanner2Url_${i18n.language}`;
                                    setThemeImages(prev => ({ ...prev, [fieldName]: url }));
                                  }}
                                />
                                {i18n.language !== 'ru' && <input type="hidden" name="bottomBanner2Url" value={themeImages.bottomBanner2Url} />}
                                {i18n.language !== 'en' && <input type="hidden" name="bottomBanner2Url_en" value={themeImages.bottomBanner2Url_en} />}
                                {i18n.language !== 'he' && <input type="hidden" name="bottomBanner2Url_he" value={themeImages.bottomBanner2Url_he} />}
                                {i18n.language !== 'ar' && <input type="hidden" name="bottomBanner2Url_ar" value={themeImages.bottomBanner2Url_ar} />}
                                <input type="hidden" name={i18n.language === 'ru' ? 'bottomBanner2Url' : `bottomBanner2Url_${i18n.language}`} value={i18n.language === 'ru' ? themeImages.bottomBanner2Url : (themeImages as any)[`bottomBanner2Url_${i18n.language}`] || ''} />
                              </div>
                              <div>
                                <Label htmlFor="bottomBanner2Link" className="text-sm">{adminT('themes.linkField')}</Label>
                                <input
                                  type="url"
                                  name="bottomBanner2Link"
                                  id="bottomBanner2Link"
                                  defaultValue={editingTheme?.bottomBanner2Link || ""}
                                  placeholder="https://example.com"
                                  className="w-full px-3 py-2 border rounded-md bg-white text-sm mt-1"
                                />
                              </div>
                            </div>
                          </div>
                          
                          <div className="text-xs text-gray-500">
                            {adminT('themes.bottomBannerImageSize')}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </TabsContent>


              </Tabs>

              {/* Hidden inputs to ensure all theme data is submitted */}
              <input type="hidden" name="fontFamilyPrimary" defaultValue="Poppins, sans-serif" />
              <input type="hidden" name="fontFamilySecondary" defaultValue="Inter, sans-serif" />
              <input type="hidden" name="primaryShadow" defaultValue="0 4px 14px 0 rgba(255, 102, 0, 0.3)" />
              <input type="hidden" name="successShadow" defaultValue="0 4px 14px 0 rgba(34, 197, 94, 0.3)" />
              <input type="hidden" name="warningShadow" defaultValue="0 4px 14px 0 rgba(245, 158, 11, 0.3)" />
              <input type="hidden" name="errorShadow" defaultValue="0 4px 14px 0 rgba(239, 68, 68, 0.3)" />
              <input type="hidden" name="infoShadow" defaultValue="0 4px 14px 0 rgba(59, 130, 246, 0.3)" />
              <input type="hidden" name="grayShadow" defaultValue="0 4px 14px 0 rgba(107, 114, 128, 0.3)" />
              <input type="hidden" name="tomorrowShadow" defaultValue="0 4px 14px 0 rgba(147, 51, 234, 0.3)" />
              
              <div className="flex justify-end gap-2 mt-6">
                <Button type="button" variant="outline" onClick={() => setEditingTheme(null)}>
                  {adminT('actions.cancel')}
                </Button>
                <Button type="submit" className="btn-primary">
                  {adminT('themes.saveChangesButton')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}