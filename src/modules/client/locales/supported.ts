export const CLIENT_LOCALES = ['en', 'zh', 'ar'] as const;

export type ClientLocale = (typeof CLIENT_LOCALES)[number];

export function normalizeClientLocale(value?: string): ClientLocale {
  const raw = String(value || '').trim().toLowerCase().replace(/_/g, '-');
  if (raw.startsWith('zh')) return 'zh';
  if (raw.startsWith('ar')) return 'ar';
  return 'en';
}

export function clientHtmlLang(locale: string) {
  const value = normalizeClientLocale(locale);
  if (value === 'zh') return 'zh-CN';
  if (value === 'ar') return 'ar';
  return 'en';
}

export function clientTextDirection(locale: string): 'rtl' | 'ltr' {
  return normalizeClientLocale(locale) === 'ar' ? 'rtl' : 'ltr';
}

export function applyClientDocumentLocale(locale: string) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = clientHtmlLang(locale);
  document.documentElement.dir = clientTextDirection(locale);
}

export function preferredContentLanguages(locale: string) {
  const value = normalizeClientLocale(locale);
  if (value === 'zh') return ['zh-CN', 'zh_CN', 'zh', 'zh-Hans', 'en', 'en-US', 'en_US', 'en-GB'];
  if (value === 'ar') return ['ar-AE', 'ar_AE', 'ar', 'ar-SA', 'ar_SA', 'en', 'en-US', 'en_US', 'en-GB'];
  return ['en', 'en-US', 'en_US', 'en-GB', 'zh-CN', 'zh'];
}

const CHINESE_CONTENT_KEYS = new Set([
  'zh',
  'zh-cn',
  'zh_cn',
  'zh-hans',
  'zh_hans',
  'zh-hant',
  'zh_hant',
]);

const hasChineseText = (value: string) => /[\u4e00-\u9fff]/.test(value);

const readContentText = (map: Record<string, unknown>, key: string) => {
  const value = map[key];
  return typeof value === 'string' ? value.trim() : '';
};

// Older orders store a Chinese default alongside the localized promotion.
// Optional descriptions can be omitted without losing the code or saving.
export function pickPromotionText(
  value: Record<string, unknown> | null | undefined,
  locale: string,
  ...fallbacks: unknown[]
): string {
  const language = normalizeClientLocale(locale);
  const keys = preferredContentLanguages(language);
  const translated = keys
    .filter(key => language === 'zh' || !CHINESE_CONTENT_KEYS.has(key.toLowerCase()))
    .map(key => readContentText(value || {}, key));
  const plain = fallbacks.map(text => typeof text === 'string' ? text.trim() : '');
  const candidates = [...translated, ...plain].filter(Boolean);
  if (language === 'zh') return candidates.find(hasChineseText) || candidates[0] || '';
  return candidates.find(text => !hasChineseText(text)) || '';
}

/**
 * Admin content is stored per language. Arabic pages use an Arabic value when
 * one was configured, then English. A Chinese map entry is only used when no
 * English text exists.
 */
export function pickContentText(
  value: Record<string, unknown> | null | undefined,
  locale: string,
  fallback = '',
): string {
  const map = value || {};
  for (const key of preferredContentLanguages(locale)) {
    const text = readContentText(map, key);
    if (text) return text;
  }
  const spare = String(fallback || '').trim();
  if (normalizeClientLocale(locale) !== 'ar') {
    const first = Object.values(map).find(
      (item) => typeof item === 'string' && item.trim(),
    );
    if (typeof first === 'string' && first.trim()) return first.trim();
    return spare;
  }
  if (spare && !hasChineseText(spare)) return spare;
  for (const [key, raw] of Object.entries(map)) {
    if (CHINESE_CONTENT_KEYS.has(key.toLowerCase())) continue;
    if (typeof raw === 'string' && raw.trim() && !hasChineseText(raw)) return raw.trim();
  }
  if (spare) return spare;
  const chinese = Object.values(map).find(
    (item) => typeof item === 'string' && item.trim(),
  );
  return typeof chinese === 'string' ? chinese.trim() : '';
}

export function pickContentList(
  value: Record<string, unknown> | null | undefined,
  locale: string,
): string[] {
  const map = value || {};
  const read = (key: string) => {
    const raw = map[key];
    if (!Array.isArray(raw)) return [];
    return raw.map((item) => String(item ?? '').trim()).filter(Boolean);
  };
  for (const key of preferredContentLanguages(locale)) {
    const items = read(key);
    if (items.length) return items;
  }
  if (normalizeClientLocale(locale) === 'ar') return [];
  for (const raw of Object.values(map)) {
    if (!Array.isArray(raw)) continue;
    const items = raw.map((item) => String(item ?? '').trim()).filter(Boolean);
    if (items.length) return items;
  }
  return [];
}

export function nextClientLocale(locale: string): ClientLocale {
  const index = CLIENT_LOCALES.indexOf(normalizeClientLocale(locale));
  return CLIENT_LOCALES[(index + 1) % CLIENT_LOCALES.length] ?? 'en';
}

export function localeShortLabel(locale: string) {
  const value = normalizeClientLocale(locale);
  if (value === 'zh') return '中';
  if (value === 'ar') return 'ع';
  return 'EN';
}

export function localeText(
  locale: string,
  text: { en: string; zh: string; ar: string },
) {
  return text[normalizeClientLocale(locale)];
}
