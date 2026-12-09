import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FormattedText } from "@/lib/format-text";
import { useCartStore } from "@/lib/cart";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatWeight, calculateTotal, getUnitLabel, formatQuantity, type ProductUnit } from "@/lib/currency";
import { ShoppingCart, Plus, Minus, Eye, Star, Clock, CheckCircle2, XCircle, AlertCircle, Info, ZoomIn } from "lucide-react";
import type { ProductWithCategories } from "@shared/schema";
import { useStoreSettings } from "@/hooks/useStoreSettings";
import { useShopTranslation, useLanguage } from "@/hooks/use-language";
import { getLocalizedField, type SupportedLanguage } from "@shared/localization";
import { getThumbnailUrl, handleThumbnailError } from "@/lib/image-urls";
import { useQuery } from "@tanstack/react-query";
import { UTMLink } from "@/components/UTMLink";

interface ProductCardProps {
  product: ProductWithCategories;
  onCategoryClick?: (categoryId: number) => void;
}

export default function ProductCard({ product, onCategoryClick }: ProductCardProps) {
  const unit = (product.unit || "100g") as ProductUnit;
  const { storeSettings } = useStoreSettings();
  const { t } = useShopTranslation();
  const { currentLanguage } = useLanguage();
  const [imageModalOpen, setImageModalOpen] = useState(false);
  
  // Load store settings for default language and theme settings
  const { data: storeSettingsData } = useQuery({
    queryKey: ['/api/settings'],
    staleTime: 5 * 60 * 1000,
  });

  // Theme-driven image display settings
  const productImageAspect: string = (storeSettingsData as any)?.productImageAspect || 'horizontal';
  const productImageClickModal: boolean = (storeSettingsData as any)?.productImageClickModal ?? false;

  // Image CSS class based on aspect ratio setting
  const imageClass = productImageAspect === 'square'
    ? "w-full aspect-square object-cover"
    : "w-full h-48 object-cover";
  
  // Get localized product fields
  const localizedName = getLocalizedField(product, 'name', currentLanguage as SupportedLanguage, storeSettingsData as any);
  const localizedDescription = getLocalizedField(product, 'description', currentLanguage as SupportedLanguage, storeSettingsData as any);
  const localizedIngredients = getLocalizedField(product, 'ingredients', currentLanguage as SupportedLanguage, storeSettingsData as any);

  // Compute effective min/max quantity in display units
  // DB stores: for 100g/100ml → hundreds of grams/ml (e.g. 4 = 400 g); otherwise as-is
  const getEffectiveLimits = () => {
    const minRaw = product.minOrderQuantity ? parseFloat(product.minOrderQuantity as string) : null;
    const maxRaw = product.maxOrderQuantity ? parseFloat(product.maxOrderQuantity as string) : null;
    switch (unit) {
      case "piece":
      case "portion":
        return {
          min: minRaw !== null && minRaw > 0 ? Math.ceil(minRaw) : 1,
          max: maxRaw !== null && maxRaw > 0 ? Math.floor(maxRaw) : 99,
        };
      case "kg":
        return {
          min: minRaw !== null && minRaw > 0 ? Number(minRaw.toFixed(1)) : 0.1,
          max: maxRaw !== null && maxRaw > 0 ? Number(maxRaw.toFixed(1)) : 99,
        };
      case "100g":
      case "100ml":
        return {
          min: minRaw !== null && minRaw > 0 ? Math.ceil(minRaw * 100) : 1,
          max: maxRaw !== null && maxRaw > 0 ? Math.floor(maxRaw * 100) : 9999,
        };
      default:
        return { min: 1, max: 99 };
    }
  };

  const limits = getEffectiveLimits();

  // Set default quantity based on unit type, clamped to [min, max]
  const getDefaultQuantity = () => {
    const clamp = (val: number) => Math.min(limits.max, Math.max(limits.min, val));
    switch (unit) {
      case "piece":
      case "portion":
        return clamp(1);
      case "kg":
        return clamp(1.0);
      case "100g":
      case "100ml":
        return clamp(100);
      default:
        return clamp(1);
    }
  };
  
  const [selectedQuantity, setSelectedQuantity] = useState<number | null>(getDefaultQuantity());
  const { addItem, toggleCart } = useCartStore();
  const { toast } = useToast();

  const price = parseFloat(product.price || product.pricePerKg || "0");
  
  // Calculate discount if product is a special offer
  const getDiscountedPrice = (originalPrice: number) => {
    if (!product.isSpecialOffer || !product.discountType || !product.discountValue) {
      return originalPrice;
    }
    
    const discountValue = parseFloat(product.discountValue);
    if (isNaN(discountValue)) {
      return originalPrice;
    }
    
    if (product.discountType === "percentage") {
      return originalPrice * (1 - discountValue / 100);
    } else {
      return Math.max(0, originalPrice - discountValue);
    }
  };
  
  const discountedPrice = getDiscountedPrice(price);
  const totalPrice = calculateTotal(discountedPrice, selectedQuantity || getDefaultQuantity(), unit);

  const { data: productVolumeDiscountsData } = useQuery({
    queryKey: [`/api/products/volume-discounts?productIds=${product.id}`],
    staleTime: 5 * 60 * 1000,
    enabled: !!product.id,
  });
  const activeVolumeDiscounts: any[] = ((productVolumeDiscountsData as any)?.[product.id] || []).filter((d: any) => d.isActive);

  const handleQuantityChange = (newQuantity: number | null) => {
    if (newQuantity === null) {
      setSelectedQuantity(null);
      return;
    }
    
    let processedQuantity;
    switch (unit) {
      case "piece":
      case "portion":
        processedQuantity = Math.round(newQuantity);
        break;
      case "kg":
        processedQuantity = Number(newQuantity.toFixed(1));
        break;
      case "100g":
      case "100ml":
        processedQuantity = Math.round(newQuantity);
        break;
      default:
        processedQuantity = Number(newQuantity.toFixed(1));
    }
    
    if (processedQuantity >= limits.min && processedQuantity <= limits.max) {
      setSelectedQuantity(processedQuantity);
    }
  };

  const handleAddToCart = () => {
    const rawQty = selectedQuantity || getDefaultQuantity();
    const finalQuantity = Math.min(limits.max, Math.max(limits.min, rawQty));
    addItem(product, finalQuantity);
    
    // Format quantity with proper unit display
    const getQuantityDisplay = (qty: number, productUnit: ProductUnit) => {
      const roundedQty = Math.round(qty * 10) / 10;
      const formatQty = (value: number) => value % 1 === 0 ? value.toString() : value.toFixed(1);
      
      switch (productUnit) {
        case 'piece': 
          return `${formatQty(roundedQty)} ${t('units.piece')}`;
        case 'kg': 
          return `${formatQty(roundedQty)} ${t('units.kg')}`;
        case '100g': 
          if (roundedQty >= 1000) {
            return `${formatQty(roundedQty / 1000)} ${t('units.kg')}`;
          }
          return `${formatQty(roundedQty)} ${t('units.g')}`;
        case '100ml': 
          return `${formatQty(roundedQty)} ${t('units.ml')}`;
        default: 
          return formatQty(roundedQty);
      }
    };
    
    toast({
      title: t('addedToCart'),
      description: `${localizedName} (${getQuantityDisplay(finalQuantity, unit)}) - ${formatCurrency(totalPrice)}`,
      action: (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            toggleCart();
          }}
          className="ml-2"
        >
          <Eye className="h-4 w-4 mr-1" />
          {t('viewCart')}
        </Button>
      ),
    });
  };

  const getAvailabilityBadge = () => {
    // Don't show any status badges - unavailable products are filtered out
    return null;
  };

  const isOrderable = () => {
    return product.isAvailable && product.availabilityStatus !== 'completely_unavailable';
  };

  const fallbackProductImage = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=300&fit=crop';
  const productImageUrl = product.imageUrl || fallbackProductImage;
  const productThumbnailUrl = getThumbnailUrl(product.imageUrl) || productImageUrl;

  // Card image uses the lighter 200px thumbnail with automatic fallback to the 800px image
  const productImg = (
    <img
      src={productThumbnailUrl}
      alt={localizedName}
      loading="lazy"
      decoding="async"
      className={imageClass}
      onError={(e) => handleThumbnailError(e, productImageUrl, fallbackProductImage)}
    />
  );

  // Unit suffix for min/max hint display
  const getUnitSuffix = () => {
    switch (unit) {
      case '100g': return t('units.g') || 'г';
      case '100ml': return t('units.ml') || 'мл';
      case 'kg': return t('units.kg') || 'кг';
      case 'piece': return t('units.piece') || 'шт';
      case 'portion': return t('units.portionShort') || 'порц.';
      default: return '';
    }
  };

  const hasMinLimit = product.minOrderQuantity && parseFloat(product.minOrderQuantity as string) > 0;
  const hasMaxLimit = product.maxOrderQuantity && parseFloat(product.maxOrderQuantity as string) > 0;

  // Step size for plus/minus buttons
  const step = unit === "piece" || unit === "portion" ? 1 : unit === "kg" ? 0.1 : 50;

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow h-full flex flex-col">
      <div className="relative">
        {/* Image: clickable if modal enabled, plain otherwise */}
        {productImageClickModal ? (
          <button
            type="button"
            className="block w-full text-left focus:outline-none group relative"
            onClick={() => setImageModalOpen(true)}
            aria-label={localizedName}
          >
            {productImg}
            {/* Zoom hint overlay */}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
              <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 rounded-full p-1.5">
                <ZoomIn className="h-4 w-4 text-white" />
              </div>
            </div>
          </button>
        ) : (
          productImg
        )}
        
        {/* Out of stock overlay bar */}
        {product.availabilityStatus === 'out_of_stock_today' && (
          <div className="absolute bottom-0 left-0 right-0 out-of-stock-status-overlay text-white text-center py-2 font-semibold text-base">
            {t('outOfStockToday')}
          </div>
        )}
        
        {/* Discount badge - only show when special offer has an actual discount */}
        {product.isSpecialOffer && product.discountType && product.discountValue && !isNaN(parseFloat(product.discountValue)) && (
          <div className="absolute top-2 left-2">
            <Badge className="bg-primary text-white text-sm px-3 py-1.5 font-semibold shadow-lg">
              <Star className="w-4 h-4 mr-1.5 rtl:mr-0 rtl:ml-1.5 fill-current" />
              {storeSettings?.discountBadgeText || t('discount')}
            </Badge>
          </div>
        )}
      </div>

      {/* Full-size image modal */}
      {productImageClickModal && (
        <Dialog open={imageModalOpen} onOpenChange={setImageModalOpen}>
          <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-2xl mx-auto p-2 sm:p-4">
            <DialogHeader className="sr-only">
              <DialogTitle>{localizedName}</DialogTitle>
            </DialogHeader>
            <img
              src={productImageUrl}
              alt={localizedName}
              className="w-full h-auto rounded-lg object-contain max-h-[80vh]"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=300&fit=crop';
              }}
            />
            <p className="text-center text-sm font-medium text-gray-700 mt-2">{localizedName}</p>
          </DialogContent>
        </Dialog>
      )}
      
      <CardContent className="p-4 flex-1 flex flex-col">
        <div className="flex-1 min-h-[200px] flex flex-col">
          <div className="mb-2">
            {product.categories && product.categories.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {product.categories.slice(0, 2).map((category) => (
                  <UTMLink 
                    key={category.id}
                    href={`/category/${category.id}`}
                  >
                    <Badge 
                      variant="secondary" 
                      className="cursor-pointer bg-gray-100 text-gray-700 hover:bg-primary hover:text-primary-foreground transition-colors text-xs"
                    >
                      {getLocalizedField(category, 'name', currentLanguage as SupportedLanguage, storeSettingsData as any)}
                    </Badge>
                  </UTMLink>
                ))}
                {product.categories.length > 2 && (
                  <Badge variant="secondary" className="bg-gray-100 text-gray-500 text-xs">
                    +{product.categories.length - 2}
                  </Badge>
                )}
              </div>
            )}
          </div>
          <h3 className="text-lg font-poppins font-semibold text-gray-900 mb-1 min-h-[28px] line-clamp-1">
            {localizedName}
          </h3>
          <div className="mb-2">
            {localizedDescription ? (
              <p className="text-base text-gray-600">
                {localizedDescription}
                {localizedIngredients && (
                  <>
                    {' '}
                    <Dialog>
                      <DialogTrigger asChild>
                        <button 
                          className="text-xs text-blue-600 hover:text-blue-800 underline inline-flex items-center no-focus-outline"
                          onBlur={(e) => e.target.blur()}
                        >
                          <Info className="h-3 w-3 mr-1 rtl:mr-0 rtl:ml-1" />
                          {t('viewComposition')}
                        </button>
                      </DialogTrigger>
                      <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-[500px] mx-auto my-8 max-h-[80vh] overflow-y-auto left-1/2 transform -translate-x-1/2">
                        <DialogHeader>
                          <DialogTitle className="text-lg">
                            {t('composition')}
                          </DialogTitle>
                        </DialogHeader>
                        <div className="mt-4">
                          <div className="text-sm text-gray-700 whitespace-pre-line">
                            <FormattedText>{localizedIngredients}</FormattedText>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </>
                )}
              </p>
            ) : (
              localizedIngredients && (
                <p className="text-base text-gray-400 italic">
                  <Dialog>
                    <DialogTrigger asChild>
                      <button 
                        className="text-xs text-blue-600 hover:text-blue-800 underline inline-flex items-center no-focus-outline"
                        onBlur={(e) => e.target.blur()}
                      >
                        <Info className="h-3 w-3 mr-1 rtl:mr-0 rtl:ml-1" />
                        {t('viewComposition')}
                      </button>
                    </DialogTrigger>
                    <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-[500px] mx-auto my-8 max-h-[80vh] overflow-y-auto left-1/2 transform -translate-x-1/2">
                      <DialogHeader>
                        <DialogTitle className="text-lg">
                          {t('composition')}
                        </DialogTitle>
                      </DialogHeader>
                      <div className="mt-4">
                        <div className="text-sm text-gray-700 whitespace-pre-line">
                          <FormattedText>{localizedIngredients}</FormattedText>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </p>
              )
            )}
          </div>
          <div className="flex items-center justify-between mb-3 mt-auto">
            <div className="flex flex-col">
              {product.isSpecialOffer && discountedPrice < price ? (
                <>
                  <span className="text-lg line-through text-gray-400">
                    {formatCurrency(price)}
                  </span>
                  <span className="text-2xl font-bold text-primary">
                    {formatCurrency(discountedPrice)}
                  </span>

                </>
              ) : (
                <span className="text-2xl font-bold text-primary">
                  {formatCurrency(discountedPrice)}
                </span>
              )}
            </div>
            <span className="text-base text-gray-500">{getUnitLabel(unit, t)}</span>
          </div>
        </div>

        <div className="space-y-2 mt-auto">
          {/* Quantity Selector */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">
              {unit === "piece" ? t('product.quantity') + ':' : 
               unit === "portion" ? t('product.quantity') + ':' :
               unit === "kg" ? t('product.weight') + ':' : 
               unit === "100g" || unit === "100ml" ? t('product.grams') + ':' : t('product.quantity') + ':'}
            </span>
            <div className="flex items-center space-x-1">
              <Button
                size="sm"
                variant="outline"
                className="h-10 w-10 md:h-8 md:w-8 p-0 border-gray-300"
                onClick={() => {
                  const currentQuantity = selectedQuantity || getDefaultQuantity();
                  handleQuantityChange(currentQuantity - step);
                }}
                disabled={(selectedQuantity || getDefaultQuantity()) - step < limits.min}
              >
                <Minus className="h-2 w-2" />
              </Button>
              <Input
                type="text"
                value={selectedQuantity || ''}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '') {
                    // Allow empty input for manual editing
                    handleQuantityChange(null);
                  } else {
                    const numValue = parseFloat(value);
                    if (!isNaN(numValue) && numValue > 0) {
                      handleQuantityChange(numValue);
                    }
                  }
                }}
                className="w-20 md:w-16 text-center text-sm h-10 md:h-8 border-gray-300"
                placeholder={unit === "piece" || unit === "portion" ? "1" : unit === "kg" ? "1" : unit === "100g" || unit === "100ml" ? "100" : "100"}
              />
              <Button
                size="sm"
                variant="outline"
                className="h-10 w-10 md:h-8 md:w-8 p-0 border-gray-300"
                onClick={() => {
                  const currentQuantity = selectedQuantity || getDefaultQuantity();
                  handleQuantityChange(currentQuantity + step);
                }}
                disabled={(selectedQuantity || getDefaultQuantity()) >= limits.max}
              >
                <Plus className="h-2 w-2" />
              </Button>
            </div>
          </div>

          {/* Total Price */}
          <div className="bg-gray-50 rounded p-2">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">{t('total')}:</span>
              <span className="text-base font-bold text-gray-900">
                {formatCurrency(totalPrice)}
              </span>
            </div>
          </div>

          {/* Min/Max order quantity hint */}
          {(hasMinLimit || hasMaxLimit) && (
            <div className="text-xs text-gray-500 font-medium text-center py-1 px-2 bg-gray-50 border border-gray-100 rounded flex items-center justify-center gap-2">
              {hasMinLimit && (
                <span>{t('product.minOrderHint', { amount: `${limits.min}${getUnitSuffix()}` })}</span>
              )}
              {hasMinLimit && hasMaxLimit && <span>·</span>}
              {hasMaxLimit && (
                <span>{t('product.maxOrderHint', { amount: `${limits.max}${getUnitSuffix()}` })}</span>
              )}
            </div>
          )}

          {/* Volume Discount Hint */}
          {activeVolumeDiscounts.length > 0 && (() => {
            const best = activeVolumeDiscounts.reduce((a: any, b: any) =>
              parseFloat(a.minQuantity) <= parseFloat(b.minQuantity) ? a : b
            );
            const pu = unit as string;
            const qty = (pu === '100g' || pu === '100ml')
              ? Math.round(parseFloat(best.minQuantity) * 100)
              : parseFloat(best.minQuantity);
            const sfx = { '100g': t('units.g') || 'г', '100ml': t('units.ml') || 'мл', 'kg': t('units.kg') || 'кг', 'piece': t('units.piece') || 'шт', 'portion': t('units.portionShort') || 'порц.' }[pu] || '';
            const discount = best.discountType === 'percentage'
              ? `${best.discountValue}%`
              : formatCurrency(parseFloat(best.discountValue));
            return (
              <div className="text-xs text-blue-600 font-medium text-center py-1 px-2 bg-blue-50 border border-blue-100 rounded">
                {t('cart.volumeDiscountHint', { discount, amount: `${qty}${sfx}` })}
              </div>
            );
          })()}

          {/* Add to Cart Button */}
          {isOrderable() ? (
            product.availabilityStatus === 'out_of_stock_today' ? (
              <Button
                onClick={handleAddToCart}
                className="w-full btn-tomorrow h-10 text-sm font-medium"
              >
                <ShoppingCart className="mr-1 rtl:mr-0 rtl:ml-1 h-3 w-3" />
                {storeSettings?.preorderButtonStyle === 'preorder' ? t('preOrder') : t('orderForTomorrow')}
              </Button>
            ) : (
              <Button
                onClick={handleAddToCart}
                className="w-full bg-primary text-white hover:bg-primary-hover h-10 text-sm font-medium"
              >
                <ShoppingCart className="mr-1 rtl:mr-0 rtl:ml-1 h-3 w-3" />
                {t('product.addToCart')}
              </Button>
            )
          ) : (
            <Button
              disabled
              className="w-full out-of-stock-overlay cursor-not-allowed h-10 text-sm"
            >
              ❌ {t('product.outOfStock')}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
