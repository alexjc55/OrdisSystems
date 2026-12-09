import type { SyntheticEvent } from "react";

const THUMBNAIL_SOURCE_RE = /^(\/uploads\/(?:optimized|images)\/)([^/?#]+)\.(jpe?g|webp)(\?.*)?$/i;

/**
 * Returns the 200x200 thumbnail URL for uploaded JPEG/WebP images.
 * PNG files stay on their optimized URL to preserve alpha transparency,
 * and external URLs are returned unchanged.
 */
export function getThumbnailUrl(imageUrl?: string | null): string | undefined {
  if (!imageUrl) return undefined;
  const match = imageUrl.match(THUMBNAIL_SOURCE_RE);
  if (!match) return imageUrl;
  const [, , baseName, , query = ""] = match;
  return `/uploads/thumbnails/${baseName}.jpg${query}`;
}

/**
 * Safe image error handler: if a thumbnail fails to load (e.g. legacy upload
 * without a generated thumbnail), fall back once to the full optimized URL,
 * and only after that to the optional placeholder URL.
 */
export function handleThumbnailError(
  event: SyntheticEvent<HTMLImageElement>,
  fullImageUrl?: string | null,
  fallbackUrl?: string,
) {
  const img = event.currentTarget;
  const stage = img.dataset.fallbackStage;

  if (!stage && fullImageUrl && img.getAttribute("src") !== fullImageUrl) {
    img.dataset.fallbackStage = "full";
    img.src = fullImageUrl;
    return;
  }

  if (stage !== "placeholder" && fallbackUrl && img.getAttribute("src") !== fallbackUrl) {
    img.dataset.fallbackStage = "placeholder";
    img.src = fallbackUrl;
    return;
  }

  img.dataset.fallbackStage = "done";
}
