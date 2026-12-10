import { deriveInfoBlocksPosition, sanitizeHomeBlockOrder } from "@shared/home-blocks";

export function buildActivatedThemeVisualSettings(theme: Record<string, any>) {
  const sanitizedOrder = sanitizeHomeBlockOrder(theme.homeBlockOrder);
  return {
    showBannerImage: theme.showBannerImage ?? true,
    showTitleDescription: theme.showTitleDescription ?? true,
    showInfoBlocks: theme.showInfoBlocks ?? true,
    infoBlocksPosition: sanitizedOrder
      ? deriveInfoBlocksPosition(sanitizedOrder)
      : (theme.infoBlocksPosition || 'top'),
    showSpecialOffers: theme.showSpecialOffers ?? true,
    showAboutUs: theme.showAboutUs ?? false,
    homeBlockOrder: sanitizedOrder,
    showCategoryMenu: theme.showCategoryMenu ?? true,
    categoryDisplayStyle: theme.categoryDisplayStyle || 'default',
    productImageAspect: theme.productImageAspect || 'horizontal',
    productImageClickModal: theme.productImageClickModal ?? false,
    showWhatsAppChat: theme.showWhatsAppChat ?? true,
    whatsappPhone: theme.whatsappPhone || '',
    whatsappMessage: theme.whatsappMessage || 'Здравствуйте! У меня есть вопрос по заказу.',
    whatsappMessageEn: theme.whatsappMessageEn || '',
    whatsappMessageHe: theme.whatsappMessageHe || '',
    whatsappMessageAr: theme.whatsappMessageAr || '',
    guestPromoEnabled: ('guestPromoEnabled' in theme ? theme.guestPromoEnabled : undefined) ?? false,
    guestPromoText: ('guestPromoText' in theme && typeof theme.guestPromoText === 'string' ? theme.guestPromoText : '') || '',
    guestPromoText_en: (theme as any).guestPromoText_en || '',
    guestPromoText_he: (theme as any).guestPromoText_he || '',
    guestPromoText_ar: (theme as any).guestPromoText_ar || '',
  };
}
