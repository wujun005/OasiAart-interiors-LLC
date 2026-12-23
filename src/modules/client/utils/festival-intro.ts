import { isFestivalThemeKey, type FestivalThemeKey } from '@/shared/festival-themes';

const STORAGE_KEY = 'hourx.festival-intro-theme';
const playedThemes = new Set<FestivalThemeKey>();
let hydrated = false;

/** Each holiday gets one greeting in a browser tab, including across page navigation. */
export function claimFestivalIntro(theme: FestivalThemeKey): boolean {
  if (!hydrated) {
    hydrated = true;
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (isFestivalThemeKey(saved)) {
        playedThemes.add(saved);
      } else if (saved) {
        const stored: unknown = JSON.parse(saved);
        if (Array.isArray(stored)) {
          stored.filter(isFestivalThemeKey).forEach((previous) => playedThemes.add(previous));
        }
      }
    } catch { /* A private or unavailable storage still works for this page lifetime. */ }
  }
  if (playedThemes.has(theme)) return false;
  playedThemes.add(theme);
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...playedThemes]));
  } catch { /* The in-memory marker above still prevents repeats. */ }
  return true;
}
