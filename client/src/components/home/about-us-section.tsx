import { memo, useId } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination } from "swiper/modules";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getMultilingualValue } from "@/components/ui/multilingual-store-settings";
import { containsHtmlMarkup, hasRichTextContent, sanitizeRichText } from "@/lib/sanitize-rich-text";
import type { Language } from "@/lib/i18n";

import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";

interface AboutUsSectionProps {
  storeSettings: any;
  currentLanguage: string;
}

function getLocalizedAboutText(storeSettings: any, currentLanguage: Language): string {
  if (!storeSettings) return "";

  const fieldForLang = (lang: Language) => {
    if (lang === "ru") return "aboutTextRu";
    const cap = lang.charAt(0).toUpperCase() + lang.slice(1);
    return `aboutText${cap}`;
  };

  const direct = storeSettings[fieldForLang(currentLanguage)];
  if (typeof direct === "string" && direct.trim() !== "") return direct.trim();

  const languageOrder: Language[] = (
    storeSettings.languageOrder ||
    storeSettings.enabledLanguages || ["ru", "en", "he", "ar"]
  ) as Language[];
  const enabledSet = new Set<string>(storeSettings.enabledLanguages || languageOrder);

  for (const lang of languageOrder) {
    if (lang === currentLanguage || !enabledSet.has(lang)) continue;
    const val = storeSettings[fieldForLang(lang)];
    if (typeof val === "string" && val.trim() !== "") return val.trim();
  }

  return "";
}

export const AboutUsSection = memo(function AboutUsSection({
  storeSettings,
  currentLanguage,
}: AboutUsSectionProps) {
  const uniqueId = useId().replace(/:/g, "");
  if (!storeSettings || storeSettings.showAboutUs !== true) return null;

  const lang = (currentLanguage || "ru") as Language;
  const isRTL = lang === "he" || lang === "ar";

  const title = getMultilingualValue(storeSettings, "aboutTitle", lang).trim();
  const rawText = getLocalizedAboutText(storeSettings, lang);
  const textHasContent = hasRichTextContent(rawText);
  const isRichHtml = textHasContent && containsHtmlMarkup(rawText);
  const safeHtml = isRichHtml ? sanitizeRichText(rawText) : "";
  const photos: string[] = Array.isArray(storeSettings.aboutUsPhotos)
    ? storeSettings.aboutUsPhotos.filter((u: unknown): u is string => typeof u === "string" && u.trim() !== "")
    : [];

  if (!title && !textHasContent && photos.length === 0) {
    return null;
  }

  const prevLabel =
    lang === "en" ? "Previous photo" : lang === "he" ? "תמונה קודמת" : lang === "ar" ? "الصورة السابقة" : "Предыдущее фото";
  const nextLabel =
    lang === "en" ? "Next photo" : lang === "he" ? "תמונה הבאה" : lang === "ar" ? "الصورة التالية" : "Следующее фото";
  const fallbackAlt =
    title || (lang === "en" ? "About us" : lang === "he" ? "אודותינו" : lang === "ar" ? "من نحن" : "О нас");

  const hasText = Boolean(title || textHasContent);
  const useWaveBg = storeSettings.aboutUsWaveBg !== false;
  const isVerticalPhotos = storeSettings.aboutUsPhotoOrientation === "vertical";
  const photoAspectClass = isVerticalPhotos ? "aspect-[3/4]" : "aspect-[4/3]";
  const photoWrapperClass = isVerticalPhotos
    ? hasText
      ? "lg:col-span-5 max-w-[360px] w-full mx-auto min-w-0"
      : "max-w-[380px] w-full mx-auto min-w-0"
    : hasText
      ? "lg:col-span-6 min-w-0"
      : "max-w-3xl mx-auto min-w-0";
  const textColClass = photos.length > 0
    ? isVerticalPhotos
      ? "lg:col-span-7 space-y-4"
      : "lg:col-span-6 space-y-4"
    : "max-w-3xl space-y-4";
  const prevBtnClass = `about-swiper-prev-${uniqueId}`;
  const nextBtnClass = `about-swiper-next-${uniqueId}`;
  const paginationClass = `about-swiper-pag-${uniqueId}`;

  return (
    <section
      id="about-us"
      dir={isRTL ? "rtl" : "ltr"}
      className={
        useWaveBg
          ? "relative my-10 rounded-2xl shadow-sm border overflow-hidden"
          : "relative my-10 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
      }
      style={
        useWaveBg
          ? {
              backgroundColor: "color-mix(in srgb, var(--color-primary, #ff6600) 4%, #ffffff)",
              borderColor: "color-mix(in srgb, var(--color-primary, #ff6600) 14%, #e5e7eb)",
              ["--swiper-pagination-color" as any]: "var(--color-primary, #ff6600)",
            }
          : {
              ["--swiper-pagination-color" as any]: "var(--color-primary, #ff6600)",
            }
      }
      data-home-block="about_us"
    >
      {/* Decorative themed waves background (bottom only) */}
      {useWaveBg && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <svg
            viewBox="0 0 1200 220"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 right-0 w-full h-[150px] sm:h-[210px]"
          >
            <path
              d="M0,115 C290,45 585,175 920,105 C1045,80 1135,90 1200,100 L1200,220 L0,220 Z"
              fill="var(--color-primary, #ff6600)"
              fillOpacity="0.085"
            />
            <path
              d="M0,152 C340,95 675,200 1200,130 L1200,220 L0,220 Z"
              fill="var(--color-primary, #ff6600)"
              fillOpacity="0.12"
            />
          </svg>
        </div>
      )}

      <div
        className={
          photos.length > 0 && hasText
            ? "relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 p-6 sm:p-8 items-center"
            : "relative z-10 p-6 sm:p-8"
        }
      >
        {/* Text column */}
        {hasText && (
          <div className={textColClass}>
            {title && (
              <h2 className={`text-2xl sm:text-3xl font-bold text-gray-900 leading-tight ${isRTL ? "text-right" : "text-left"}`}>
                {title}
              </h2>
            )}
            {textHasContent && (
              isRichHtml ? (
                <div
                  className={`text-gray-600 text-base sm:text-[17px] leading-relaxed
                    [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-gray-900 [&_h2]:mt-4 [&_h2]:mb-2
                    [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-gray-900 [&_h3]:mt-3 [&_h3]:mb-1.5
                    [&_p]:my-2
                    [&_ul]:list-disc [&_ul]:ps-6 [&_ul]:my-2
                    [&_ol]:list-decimal [&_ol]:ps-6 [&_ol]:my-2
                    [&_li]:my-1
                    [&_strong]:font-semibold [&_strong]:text-gray-900
                    [&_b]:font-semibold [&_b]:text-gray-900
                    [&_a]:text-primary [&_a]:underline [&_a]:hover:opacity-80 ${
                      isRTL ? "text-right" : "text-left"
                    }`}
                  dangerouslySetInnerHTML={{ __html: safeHtml }}
                />
              ) : (
                <div
                  className={`text-gray-600 text-base sm:text-[17px] leading-relaxed whitespace-pre-line ${
                    isRTL ? "text-right" : "text-left"
                  }`}
                >
                  {rawText}
                </div>
              )
            )}
          </div>
        )}

        {/* Photo column: only rendered when at least 1 photo exists */}
        {photos.length === 1 && (
          <div className={photoWrapperClass}>
            <div className={`overflow-hidden rounded-xl bg-gray-100 ${photoAspectClass}`}>
              <img
                src={photos[0]}
                alt={fallbackAlt}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}

        {photos.length > 1 && (
          <div className={photoWrapperClass}>
            <div className="relative group">
              <Swiper
                key={`${lang}-${photos.length}-${isVerticalPhotos ? "v" : "h"}`}
                modules={[Navigation, Pagination]}
                slidesPerView={1}
                spaceBetween={12}
                dir={isRTL ? "rtl" : "ltr"}
                navigation={{
                  prevEl: `.${prevBtnClass}`,
                  nextEl: `.${nextBtnClass}`,
                }}
                pagination={{
                  clickable: true,
                  el: `.${paginationClass}`,
                }}
                className="w-full rounded-xl overflow-hidden bg-gray-100"
              >
                {photos.map((photoUrl, idx) => (
                  <SwiperSlide key={`${photoUrl}-${idx}`}>
                    <div className={`${photoAspectClass} w-full bg-gray-100`}>
                      <img
                        src={photoUrl}
                        alt={`${fallbackAlt} ${idx + 1}`}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </SwiperSlide>
                ))}
              </Swiper>

              <button
                type="button"
                aria-label={prevLabel}
                className={`${prevBtnClass} absolute top-1/2 -translate-y-1/2 start-3 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-gray-800 shadow-md flex items-center justify-center transition-opacity disabled:opacity-35`}
              >
                {isRTL ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
              </button>
              <button
                type="button"
                aria-label={nextLabel}
                className={`${nextBtnClass} absolute top-1/2 -translate-y-1/2 end-3 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-gray-800 shadow-md flex items-center justify-center transition-opacity disabled:opacity-35`}
              >
                {isRTL ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
              </button>

              <div
                className={`${paginationClass} flex items-center justify-center gap-1.5 mt-3`}
                style={{ direction: "ltr" }}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
