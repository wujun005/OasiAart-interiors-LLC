import { isFestivalThemeKey, type FestivalThemeKey } from '@/shared/festival-themes';

export type FestivalThemeConfig = { enabled: boolean; theme: FestivalThemeKey };

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;

export const parseFestivalThemeConfig = (payload: unknown): FestivalThemeConfig | null => {
  const root = asRecord(payload);
  if (!root || (root.success !== undefined && root.success !== true)) return null;
  const validCode = root.code === undefined || root.code === 0 || root.code === 200
    || (root.success === true && root.code === null);
  if (!validCode) return null;
  const data = 'data' in root ? asRecord(root.data) : root;
  if (typeof data?.enabled !== 'boolean' || !isFestivalThemeKey(data.theme)) return null;
  return { enabled: data.enabled, theme: data.theme };
};

export const parseActiveFestivalTheme = (payload: unknown): FestivalThemeKey | null => {
  const config = parseFestivalThemeConfig(payload);
  return config?.enabled ? config.theme : null;
};

/** Public setting, independent of the customer's login and payment session. */
export async function fetchFestivalThemeConfig(signal?: AbortSignal): Promise<FestivalThemeConfig | null> {
  const base = (import.meta.env.VITE_CLIENT_API_BASE_URL || '/client-api').replace(/\/+$/, '');
  const response = await fetch(`${base}/client/festival-theme`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal,
  });
  if (!response.ok) return null;
  return parseFestivalThemeConfig(await response.json());
}

export async function fetchActiveFestivalTheme(signal?: AbortSignal): Promise<FestivalThemeKey | null> {
  const config = await fetchFestivalThemeConfig(signal);
  return config?.enabled ? config.theme : null;
}
