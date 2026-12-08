export interface ImageFilterPreset {
  name: string;
  cssFilter: string;
}

export const IMAGE_FILTERS: ImageFilterPreset[] = [
  { name: 'Asl', cssFilter: 'none' },
  { name: 'Clarendon', cssFilter: 'contrast(1.18) saturate(1.25)' },
  { name: 'Gingham', cssFilter: 'brightness(1.06) hue-rotate(-10deg) saturate(0.88)' },
  { name: 'Moon', cssFilter: 'grayscale(1) contrast(1.12) brightness(1.05)' },
  { name: 'Lark', cssFilter: 'contrast(0.92) brightness(1.08) saturate(1.15)' },
  { name: 'Juno', cssFilter: 'sepia(0.15) contrast(1.14) saturate(1.3)' },
  { name: 'Slumber', cssFilter: 'saturate(0.75) brightness(1.04) sepia(0.18)' },
];

export function getFilterCss(filterName?: string): string {
  if (!filterName || filterName === 'Asl' || filterName === 'none') return 'none';
  return IMAGE_FILTERS.find((f) => f.name === filterName)?.cssFilter || 'none';
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Hozirgina';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} daq`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} soat`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} kun`;
  const diffWeek = Math.floor(diffDay / 7);
  if (diffWeek < 5) return `${diffWeek} haf`;
  return new Date(timestamp).toLocaleDateString('uz-UZ', {
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Katta sonlarni ixcham formatlash:
 * 1 200 000 -> "1,2M"
 * 15 400    -> "15,4K"
 * 1 000     -> "1K"
 */
export function formatCount(count: number): string {
  if (count >= 1_000_000_000) {
    return `${(count / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}B`;
  }
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')}K`;
  }
  return String(count);
}

export const EXPLORE_CATEGORIES = [
  'Barchasi',
  'Arxitektura',
  'Sayohat',
  'Taomlar',
  'Portret',
  'Texnologiya',
] as const;

export const QUICK_LOCATIONS = [
  'Toshkent, O‘zbekiston',
  'Samarqand, Registon',
  'Buxoro, Eski shahar',
  'Chimyon tog‘lari',
  'Xiva, Ichan-Qalʼa',
  'Zomin qo‘riqxonasi',
];
