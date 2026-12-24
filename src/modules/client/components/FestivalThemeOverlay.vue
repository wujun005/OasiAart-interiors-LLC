<template>
  <div
    class="festival-theme-overlay"
    :class="{
      'festival-theme-overlay--compact': compact,
      'festival-theme-overlay--controls': hasControls,
      'festival-theme-overlay--entering': introVisible,
      'festival-theme-overlay--artwork-ready': artworkReady,
    }"
    :data-theme="theme"
    :style="festivalThemeSkinStyle(theme)"
    :dir="locale.toLowerCase().startsWith('ar') ? 'rtl' : 'ltr'"
  >
    <span class="festival-theme-overlay__reader" :lang="locale">{{ festivalThemeGreeting(theme, locale) }}</span>
    <ChristmasSnow v-if="theme === 'christmas' && !imageOnly" :compact="compact" />
    <div v-else-if="!imageOnly && introVisible" class="festival-theme-overlay__ambient" aria-hidden="true">
      <div class="festival-theme-overlay__light" />
      <i
        v-for="position in sparks"
        :key="position.x"
        class="festival-theme-overlay__spark"
        :style="{ '--spark-x': position.x, '--spark-y': position.y, '--spark-delay': position.delay }"
      />
    </div>
    <div v-if="theme !== 'christmas' && !imageOnly && !artworkFailed" class="festival-theme-overlay__corner" aria-hidden="true">
      <div class="festival-theme-overlay__halo" />
      <img
        ref="artwork"
        :key="theme"
        class="festival-theme-overlay__ornament"
        :src="festivalThemeOrnament(theme)"
        alt=""
        decoding="async"
        fetchpriority="low"
        @load="artworkLoaded"
        @error="artworkUnavailable"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import ChristmasSnow from './ChristmasSnow.vue';
import { festivalThemeGreeting, festivalThemeOrnament, festivalThemeSkinStyle, type FestivalThemeKey } from '@/shared/festival-themes';

const props = defineProps<{
  theme: FestivalThemeKey;
  locale: string;
  playIntro?: boolean;
  compact?: boolean;
  hasControls?: boolean;
  imageOnly?: boolean;
}>();
const emit = defineEmits<{ artworkReady: [theme: FestivalThemeKey] }>();
const introVisible = ref(false);
const artwork = ref<HTMLImageElement | null>(null);
const artworkReady = ref(false);
const artworkFailed = ref(false);
const INTRO_DURATION_MS = 1000;
let introTimer: number | undefined;

const sparks = [
  { x: '10%', y: '25%', delay: '50ms' },
  { x: '22%', y: '82%', delay: '110ms' },
  { x: '36%', y: '8%', delay: '60ms' },
  { x: '45%', y: '57%', delay: '140ms' },
  { x: '54%', y: '92%', delay: '160ms' },
  { x: '61%', y: '44%', delay: '110ms' },
  { x: '70%', y: '13%', delay: '80ms' },
  { x: '78%', y: '68%', delay: '95ms' },
  { x: '87%', y: '35%', delay: '150ms' },
  { x: '95%', y: '72%', delay: '30ms' },
];

const stopIntro = () => {
  window.clearTimeout(introTimer);
  introTimer = undefined;
  introVisible.value = false;
};
const updateIntro = () => {
  stopIntro();
  if (!props.playIntro || !artworkReady.value || props.imageOnly) return;
  introVisible.value = true;
  introTimer = window.setTimeout(stopIntro, INTRO_DURATION_MS);
};

async function artworkLoaded() {
  const image = artwork.value;
  const theme = props.theme;
  if (!image) return;
  try { await image.decode(); } catch { /* A loaded image can still be painted when decode is unsupported. */ }
  if (artwork.value !== image || props.theme !== theme || props.imageOnly || !image.naturalWidth) return;
  artworkReady.value = true;
  emit('artworkReady', theme);
  if (props.playIntro) updateIntro();
}

function artworkUnavailable() {
  artworkFailed.value = true;
  artworkReady.value = false;
  stopIntro();
}

watch(() => props.playIntro, updateIntro);
watch(() => [props.theme, props.imageOnly], () => {
  artworkReady.value = false;
  artworkFailed.value = false;
  stopIntro();
});
onBeforeUnmount(stopIntro);
</script>

<style scoped>
.festival-theme-overlay {
  --ornament-size: clamp(115px, 13vw, 180px);
  --ornament-enter-x: 12px;
  position: absolute;
  inset: 0;
  z-index: 4;
  overflow: hidden;
}
.festival-theme-overlay[dir='rtl'] { --ornament-enter-x: -12px; }
.festival-theme-overlay, .festival-theme-overlay :deep(*) { pointer-events: none; }

.festival-theme-overlay__corner {
  position: absolute;
  inset-inline-end: clamp(8px, 1.5vw, 24px);
  inset-block-end: .75rem;
  width: var(--ornament-size);
  aspect-ratio: 1;
  isolation: isolate;
}
.festival-theme-overlay__halo {
  position: absolute;
  inset: -34% -24% -17%;
  background: radial-gradient(ellipse at 60% 70%, var(--festival-glow), transparent 64%);
  filter: blur(4px);
  opacity: 0;
}
.festival-theme-overlay__ornament {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center bottom;
  filter: drop-shadow(0 7px 12px rgb(10 23 32 / 24%));
  transform-origin: 50% 85%;
  opacity: 0;
}
.festival-theme-overlay--artwork-ready .festival-theme-overlay__ornament,
.festival-theme-overlay--artwork-ready .festival-theme-overlay__halo { opacity: 1; }
.festival-theme-overlay--entering .festival-theme-overlay__ornament {
  animation: festival-ornament-enter 1s cubic-bezier(.22, .8, .24, 1) both;
}

.festival-theme-overlay__ambient {
  position: absolute;
  inset-block: 0;
  inset-inline-end: 0;
  width: min(56%, 64rem);
  overflow: hidden;
  mask-image: linear-gradient(to right, transparent, black 22%);
}
.festival-theme-overlay[dir='rtl'] .festival-theme-overlay__ambient { mask-image: linear-gradient(to left, transparent, black 22%); }
.festival-theme-overlay__light {
  position: absolute;
  inset: -12%;
  background: linear-gradient(118deg, transparent 24%, rgb(255 235 187 / 40%) 48%, transparent 66%);
  mask-image: radial-gradient(ellipse, black 10%, transparent 70%);
  animation: festival-light 1s ease both;
}
.festival-theme-overlay__spark {
  position: absolute;
  inset-inline-start: var(--spark-x);
  top: var(--spark-y);
  width: 6px;
  height: 6px;
  border-radius: 1px;
  background: var(--festival-particle);
  box-shadow: 0 0 9px var(--festival-particle);
  animation: festival-spark 750ms var(--spark-delay) ease both;
}
.festival-theme-overlay__spark:nth-of-type(even) {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--festival-accent);
}
.festival-theme-overlay--compact[data-theme='christmas'] { border-radius: 1rem; }
.festival-theme-overlay--compact.festival-theme-overlay--controls[data-theme='christmas'] { inset-block-end: 2rem; }
.festival-theme-overlay[data-theme='ramadan'] .festival-theme-overlay__spark,
.festival-theme-overlay[data-theme='eid-al-fitr'] .festival-theme-overlay__spark,
.festival-theme-overlay[data-theme='eid-al-adha'] .festival-theme-overlay__spark {
  border-radius: 50%;
  background: transparent;
  box-shadow: 2px 1px 0 var(--festival-particle);
}
.festival-theme-overlay[data-theme='uae-national-day'] .festival-theme-overlay__spark:nth-of-type(3n) { background: #d91e2d; }

.festival-theme-overlay--compact { --ornament-size: clamp(63px, 19vw, 84px); }
.festival-theme-overlay--compact .festival-theme-overlay__corner {
  inset-inline-end: .35rem;
  inset-block-end: .35rem;
}
.festival-theme-overlay--compact.festival-theme-overlay--controls .festival-theme-overlay__corner { inset-block-end: 2.35rem; }
.festival-theme-overlay--compact .festival-theme-overlay__ambient { width: 44%; }
.festival-theme-overlay--compact.festival-theme-overlay--controls .festival-theme-overlay__ambient { inset-block-end: 2rem; }

.festival-theme-overlay__reader {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@keyframes festival-ornament-enter {
  0% { opacity: .3; transform: translate(var(--ornament-enter-x), 8px) scale(.86); }
  42% { opacity: 1; transform: translate(0, -3px) scale(1.035); }
  100% { opacity: 1; transform: none; }
}
@keyframes festival-light {
  0% { opacity: 0; transform: translateX(calc(var(--ornament-enter-x) * 3)); }
  34% { opacity: .48; }
  100% { opacity: 0; transform: translateX(calc(var(--ornament-enter-x) * -5)); }
}
@keyframes festival-spark {
  0% { opacity: 0; transform: translateY(-12px) rotate(15deg) scale(.4); }
  34% { opacity: .88; transform: translateY(0) rotate(30deg) scale(1); }
  100% { opacity: 0; transform: translateY(16px) rotate(45deg) scale(.4); }
}

@media (max-width: 768px) {
  .festival-theme-overlay:not(.festival-theme-overlay--compact)[data-theme='christmas'] {
    height: clamp(12.5rem, 58vw, 20rem);
    inset-block-end: auto;
  }
  .festival-theme-overlay:not(.festival-theme-overlay--compact) { --ornament-size: clamp(82px, 18vw, 122px); }
  .festival-theme-overlay:not(.festival-theme-overlay--compact) .festival-theme-overlay__corner {
    inset-block-start: clamp(12.5rem, 58vw, 20rem);
    inset-block-end: auto;
    transform: translateY(calc(-100% - .5rem));
  }
  .festival-theme-overlay:not(.festival-theme-overlay--compact) .festival-theme-overlay__ambient {
    width: 100%;
    height: clamp(12.5rem, 58vw, 20rem);
    inset-block-end: auto;
  }
}
@media (prefers-reduced-motion: reduce) {
  .festival-theme-overlay--entering .festival-theme-overlay__ornament { animation: none; }
  .festival-theme-overlay__light, .festival-theme-overlay__spark { display: none; }
}
</style>
