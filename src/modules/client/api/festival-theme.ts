import { isFestivalThemeKey, type FestivalThemeKey } from '@/shared/festival-themes';

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;

export const parseActiveFestivalTheme = (payload: unknown): FestivalThemeKey | null => {
  const root = asRecord(payload);
  if (!root || (root.success !== undefined && root.success !== true)
    || (root.code !== undefined && root.code !== 0 && root.code !== 200)) return null;
  const data = 'data' in root ? asRecord(root.data) : root;
  return data?.enabled === true && isFestivalThemeKey(data.theme) ? data.theme : null;
};

/** Public setting, independent of the customer's login and payment session. */
export async function fetchActiveFestivalTheme(signal?: AbortSignal): Promise<FestivalThemeKey | null> {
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
  return parseActiveFestivalTheme(await response.json());
}
