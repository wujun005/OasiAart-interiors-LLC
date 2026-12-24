import { isFestivalThemeKey, type FestivalThemeKey } from '@/shared/festival-themes';

const STORAGE_KEY = 'hourx.festival-intro-theme';
const playedThemes = new Set<FestivalThemeKey>();
let hydrated = false;

export function hasPlayedFestivalIntro(theme: FestivalThemeKey): boolean {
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
  return playedThemes.has(theme);
}

/** Each holiday gets one greeting in a browser tab, including across page navigation. */
export function claimFestivalIntro(theme: FestivalThemeKey): boolean {
  if (hasPlayedFestivalIntro(theme)) return false;
  playedThemes.add(theme);
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...playedThemes]));
  } catch { /* The in-memory marker above still prevents repeats. */ }
  return true;
}

// A native promotion dialog occupies the browser's top layer. Wait for the
// home page to finish its opening artwork before recording an impression.
let pendingWelcome: Promise<void> | undefined;

export function holdHomePromotion() {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  pendingWelcome = pending;
  return () => {
    if (pendingWelcome === pending) pendingWelcome = undefined;
    release();
  };
}

export const waitForHomeWelcome = () => pendingWelcome;
