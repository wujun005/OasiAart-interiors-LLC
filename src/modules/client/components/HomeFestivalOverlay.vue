<template>
  <FestivalThemeOverlay
    v-if="theme"
    :key="theme"
    :theme="theme"
    :locale="locale"
    :compact="compact"
    :has-controls="hasControls"
    :image-only="imageOnly"
    :play-intro="playIntro"
    @artwork-ready="handleArtworkReady"
  />
  <Teleport v-if="welcomePending && theme === 'christmas' && !imageOnly" to="body">
    <ChristmasWelcome
      :playing="playIntro"
      @ready="handleArtworkReady('christmas')"
      @finished="endWelcome"
    />
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import FestivalThemeOverlay from './FestivalThemeOverlay.vue';
import ChristmasWelcome from './ChristmasWelcome.vue';
import { fetchActiveFestivalTheme } from '@/modules/client/api/festival-theme';
import { claimFestivalIntro, hasPlayedFestivalIntro, holdHomePromotion } from '@/modules/client/utils/festival-intro';
import { festivalThemeSkinStyle, type FestivalThemeKey } from '@/shared/festival-themes';

const props = defineProps<{ compact?: boolean; hasControls?: boolean; imageOnly?: boolean; host?: HTMLElement | null }>();
const { locale } = useI18n({ useScope: 'global' });
const route = useRoute();
const theme = ref<FestivalThemeKey | null>(null);
const playIntro = ref(false);
const welcomePending = ref(false);
const interactionEvents = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const;
let releasePromotion: (() => void) | undefined;
let welcomeTimer: number | undefined;
let reducedMotion: MediaQueryList | undefined;
let consideredTheme: FestivalThemeKey | null = null;
let readyTheme: FestivalThemeKey | null = null;
let visibleConfigConfirmed = false;
let pending: AbortController | null = null;
let skinScope: HTMLElement | null = null;
const skinProperties = Object.keys(festivalThemeSkinStyle('christmas'));

const clearHomeSkin = (scope: HTMLElement) => {
  scope.removeAttribute('data-festival-theme');
  skinProperties.forEach((property) => scope.style.removeProperty(property));
};

const syncHomeSkin = () => {
  const scope = props.host?.closest<HTMLElement>('.client-layout--home, .h5-home-page') ?? null;
  if (skinScope && skinScope !== scope) clearHomeSkin(skinScope);
  skinScope = scope;
  if (!scope) return;
  if (!theme.value) {
    clearHomeSkin(scope);
    return;
  }
  Object.entries(festivalThemeSkinStyle(theme.value)).forEach(([property, value]) => scope.style.setProperty(property, value));
  scope.setAttribute('data-festival-theme', theme.value);
};
watch(() => props.host, syncHomeSkin, { flush: 'post' });

function endWelcome() {
  window.clearTimeout(welcomeTimer);
  welcomePending.value = false;
  if (theme.value === 'christmas') playIntro.value = false;
  interactionEvents.forEach(event => window.removeEventListener(event, endWelcome, true));
  reducedMotion?.removeEventListener('change', endWelcome);
  releasePromotion?.();
  releasePromotion = undefined;
}

function prepareWelcome() {
  reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  if (reducedMotion?.matches || hasPlayedFestivalIntro('christmas')) return;
  welcomePending.value = true;
  releasePromotion = holdHomePromotion();
  // Slow config/artwork must never introduce a late full-screen interruption.
  welcomeTimer = window.setTimeout(endWelcome, 1500);
  interactionEvents.forEach(event => window.addEventListener(event, endWelcome, { capture: true, passive: true }));
  reducedMotion?.addEventListener('change', endWelcome);
}

const startVisibleIntro = () => {
  const current = theme.value;
  if (!current || readyTheme !== current || props.imageOnly || document.hidden || !visibleConfigConfirmed || consideredTheme === current) return;
  consideredTheme = current;
  if (current === 'christmas') {
    if (!welcomePending.value || document.querySelector?.('dialog[open]')) return endWelcome();
    window.clearTimeout(welcomeTimer);
    // Fallback if the browser drops animationend during a viewport change.
    welcomeTimer = window.setTimeout(endWelcome, 1400);
  }
  playIntro.value = claimFestivalIntro(current);
  if (current === 'christmas' && !playIntro.value) endWelcome();
};

const handleArtworkReady = (ready: FestivalThemeKey) => {
  if (theme.value !== ready || props.imageOnly) return;
  readyTheme = ready;
  startVisibleIntro();
};

watch(() => props.imageOnly, () => {
  readyTheme = null;
  playIntro.value = false;
  if (props.imageOnly) endWelcome();
});

const applyTheme = (next: FestivalThemeKey | null) => {
  if (theme.value !== next) {
    theme.value = next;
    playIntro.value = false;
    consideredTheme = null;
    readyTheme = null;
    syncHomeSkin();
  }
  visibleConfigConfirmed = !document.hidden;
  if (next !== 'christmas' || (props.imageOnly && visibleConfigConfirmed)) endWelcome();
  startVisibleIntro();
};

async function refresh() {
  if (pending) return;
  const request = new AbortController();
  pending = request;
  const timeout = window.setTimeout(() => request.abort(), 5000);
  try {
    const next = await fetchActiveFestivalTheme(request.signal);
    if (pending === request) applyTheme(next);
  } catch {
    if (pending === request) applyTheme(null);
  } finally {
    window.clearTimeout(timeout);
    if (pending === request) pending = null;
  }
}

const refreshWhenVisible = () => { if (!document.hidden) void refresh(); };
const handleVisibilityChange = () => {
  if (document.hidden) {
    endWelcome();
    playIntro.value = false;
    visibleConfigConfirmed = false;
  }
  else void refresh();
};
watch(() => route.fullPath, () => { if (route.path === '/') void refreshWhenVisible(); });

onMounted(() => {
  prepareWelcome();
  syncHomeSkin();
  void refresh();
  window.addEventListener('focus', refreshWhenVisible);
  window.addEventListener('pageshow', refreshWhenVisible);
  document.addEventListener('visibilitychange', handleVisibilityChange);
});

onBeforeUnmount(() => {
  endWelcome();
  if (skinScope) clearHomeSkin(skinScope);
  skinScope = null;
  window.removeEventListener('focus', refreshWhenVisible);
  window.removeEventListener('pageshow', refreshWhenVisible);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  const request = pending;
  pending = null;
  request?.abort();
});
</script>
