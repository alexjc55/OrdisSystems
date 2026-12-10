export const HOME_BLOCK_IDS = [
  'categories',
  'special_offers',
  'about_us',
  'info_blocks',
  'bottom_banners',
] as const;

export type HomeBlockId = (typeof HOME_BLOCK_IDS)[number];

export const DEFAULT_HOME_BLOCK_ORDER_TOP: HomeBlockId[] = [
  'info_blocks',
  'categories',
  'special_offers',
  'about_us',
  'bottom_banners',
];

export const DEFAULT_HOME_BLOCK_ORDER_BOTTOM: HomeBlockId[] = [
  'categories',
  'special_offers',
  'about_us',
  'info_blocks',
  'bottom_banners',
];

const VALID_BLOCK_ID_SET = new Set<string>(HOME_BLOCK_IDS);

export function isHomeBlockId(value: unknown): value is HomeBlockId {
  return typeof value === 'string' && VALID_BLOCK_ID_SET.has(value);
}

/**
 * Resolves the effective homepage content block order while preserving
 * backward compatibility with legacy `infoBlocksPosition` ("top" | "bottom")
 * whenever `homeBlockOrder` has not been explicitly saved.
 */
export function resolveHomeBlockOrder(
  homeBlockOrder?: unknown,
  infoBlocksPosition?: string | null,
): HomeBlockId[] {
  const fallbackOrder =
    infoBlocksPosition === 'bottom'
      ? DEFAULT_HOME_BLOCK_ORDER_BOTTOM
      : DEFAULT_HOME_BLOCK_ORDER_TOP;

  if (!Array.isArray(homeBlockOrder) || homeBlockOrder.length === 0) {
    return [...fallbackOrder];
  }

  const seen = new Set<HomeBlockId>();
  const resolved: HomeBlockId[] = [];

  for (const item of homeBlockOrder) {
    if (isHomeBlockId(item) && !seen.has(item)) {
      seen.add(item);
      resolved.push(item);
    }
  }

  if (resolved.length === 0) {
    return [...fallbackOrder];
  }

  for (const id of fallbackOrder) {
    if (!seen.has(id)) {
      seen.add(id);
      resolved.push(id);
    }
  }

  return resolved;
}

/**
 * Derives legacy `infoBlocksPosition` from a resolved block order so older
 * code paths remain consistent with the visual editor.
 */
export function deriveInfoBlocksPosition(order: HomeBlockId[]): 'top' | 'bottom' {
  const infoIdx = order.indexOf('info_blocks');
  const catIdx = order.indexOf('categories');
  if (infoIdx !== -1 && catIdx !== -1 && infoIdx < catIdx) {
    return 'top';
  }
  return 'bottom';
}

/**
 * Sanitizes an incoming `homeBlockOrder` array for storage.
 * Returns null when input is null/undefined/empty so legacy fallback stays intact.
 */
export function sanitizeHomeBlockOrder(input: unknown): HomeBlockId[] | null {
  if (!Array.isArray(input) || input.length === 0) {
    return null;
  }
  const seen = new Set<HomeBlockId>();
  const cleaned: HomeBlockId[] = [];
  for (const item of input) {
    if (isHomeBlockId(item) && !seen.has(item)) {
      seen.add(item);
      cleaned.push(item);
    }
  }
  if (cleaned.length === 0) {
    return null;
  }
  for (const id of DEFAULT_HOME_BLOCK_ORDER_TOP) {
    if (!seen.has(id)) {
      seen.add(id);
      cleaned.push(id);
    }
  }
  return cleaned;
}
