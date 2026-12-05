export const ADMIN_LANG_ZH = 'zh-CN';
export const ADMIN_LANG_EN = 'en';
export const ADMIN_LANG_AR = 'ar';

export function normalizeAdminContentLang(lang: string, chineseCode = ADMIN_LANG_ZH) {
  const value = String(lang || '').trim().toLowerCase().replace(/_/g, '-');
  if (value === 'zh' || value.startsWith('zh-')) return chineseCode;
  if (value === 'en' || value.startsWith('en-')) return ADMIN_LANG_EN;
  if (value === 'ar' || value.startsWith('ar-')) return ADMIN_LANG_AR;
  return String(lang || '').trim();
}

export function nextAdminContentLang(used: Iterable<string>, chineseCode = ADMIN_LANG_ZH) {
  const taken = new Set(Array.from(used, (lang) => String(lang || '').trim()).filter(Boolean));
  return [ADMIN_LANG_EN, chineseCode, ADMIN_LANG_AR].find((lang) => !taken.has(lang)) || '';
}

export function resolveAdminNameLang(locale?: string) {
  return locale?.startsWith('en') ? ADMIN_LANG_EN : ADMIN_LANG_ZH;
}

export function pickI18nText(
  value: Record<string, unknown> | undefined | null,
  locale?: string,
  fallback = '',
) {
  if (!value || typeof value !== 'object') {
    return fallback;
  }
  const lang = resolveAdminNameLang(locale);
  const preferred =
    lang === ADMIN_LANG_EN
      ? [ADMIN_LANG_EN, 'en-US', ADMIN_LANG_ZH, 'zh']
      : [ADMIN_LANG_ZH, 'zh', ADMIN_LANG_EN, 'en-US'];

  for (const key of preferred) {
    const text = value[key];
    if (typeof text === 'string' && text.trim()) {
      return text.trim();
    }
  }

  const first = Object.values(value).find(
    (item) => typeof item === 'string' && item.trim(),
  );
  return typeof first === 'string' ? first.trim() : fallback;
}
