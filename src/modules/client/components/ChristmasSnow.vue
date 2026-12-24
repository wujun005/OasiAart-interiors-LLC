<template>
  <div
    ref="layer"
    class="christmas-snow"
    :class="{ 'is-paused': !visible || !inView, 'is-banner': !fullscreen, 'is-compact': compact }"
    aria-hidden="true"
  >
    <svg
      v-for="([x, seconds, offset], i) in crystals"
      :key="'flake-' + i"
      class="snowflake"
      :style="{ left: x + '%', animationDuration: seconds + 's', animationDelay: '-' + offset + 's' }"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
    >
      <path
        v-for="angle in [0, 60, 120]"
        :key="angle"
        :transform="'rotate(' + angle + ' 12 12)'"
        d="M12 1v22 M8.8 3.4 12 6.5l3.2-3.1 M8.8 20.6 12 17.5l3.2 3.1"
      />
    </svg>
    <i
      v-for="(x, i) in dots"
      :key="x"
      class="snow-dot"
      :style="{ left: x + '%', animationDuration: (7 + i % 6) + 's', animationDelay: -(i * 2.37 + 1) + 's' }"
    />
    <i
      v-for="([x, y], i) in stars"
      :key="'star-' + i"
      class="gold-star"
      :style="{ left: x + '%', top: y + '%', animationDelay: -i * 0.73 + 's' }"
    />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps<{ compact?: boolean; fullscreen?: boolean }>();
const layer = ref<HTMLElement | null>(null);
const visible = ref(true);
const inView = ref(true);
// Each entry is [x %, fall seconds, head start in seconds]. Flakes sharing a
// narrow strip use the same speed and staggered starts so they never bunch up.
const crystals = props.fullscreen
  ? [
      [6, 9, 3], [19, 11, 9], [38, 8, 1], [64, 10, 6], [80, 12, 3], [94, 9, 7],
      [12, 10, 6], [24, 9, 2], [32, 11, 5], [49, 9, 8], [60, 12, 2],
      [76, 10, 7], [89, 8, 3], [96, 11, 1],
    ]
  : props.compact
    ? [
        [60, 9, 5.3], [61.5, 9, 0.8],
        [69, 11, 2.5], [68, 11, 8],
        [95, 10, 8.5], [92.5, 10, 1.8], [96, 10, 5.1],
      ]
    : [
        [1.7, 10, 4.6], [2.8, 10, 9.6],
        [52, 9, 1], [53.5, 9, 5.5], [58, 10, 8.1],
        [61.5, 11, 3.3], [64, 11, 8.8],
        [92, 9, 5.9], [95, 9, 2.8], [97.5, 9, 0.1],
      ];
const dots = props.fullscreen
  ? [2, 6, 11, 20, 28, 37, 44, 49, 52, 54, 57, 66, 72, 78, 81, 87, 92, 97,
     4, 8, 14, 17, 23, 33, 39, 46, 61, 69, 75, 84, 89, 95]
  : props.compact
    ? [1, 59, 63, 69, 92, 97, 2.5, 61, 66, 70, 94, 98, 58, 65, 68, 91]
    : [1, 51, 54, 59, 63, 92, 97, 2.5, 53, 56, 61, 65, 94, 98, 57, 60, 64, 90];
const stars = props.fullscreen
  ? [[11, 32], [84, 39], [8, 67], [54, 12], [91, 19], [73, 61]]
  : [[3, 26], [52, 12], [63, 37], [91, 87], [96, 56]];
let observer: IntersectionObserver | undefined;
const updateVisibility = () => { visible.value = !document.hidden; };

onMounted(() => {
  if (props.fullscreen) return;
  updateVisibility();
  document.addEventListener('visibilitychange', updateVisibility);
  if (layer.value && typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(([entry]) => { inView.value = !!entry?.isIntersecting; });
    observer.observe(layer.value);
  }
});
onBeforeUnmount(() => {
  observer?.disconnect();
  document.removeEventListener('visibilitychange', updateVisibility);
});
</script>

<style scoped>
.christmas-snow {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  container-type: size;
  color: #fffaf0;
}
/* Clear the copy and buttons on the left, and the photo focal point on the right. */
.is-banner {
  mask-image: linear-gradient(to right, black 0%, transparent 5%, transparent 49%, black 51%, black 64%, transparent 68%, transparent 87%, black 92%);
}
.is-banner.is-compact {
  mask-image: linear-gradient(to right, black, transparent 4%, transparent 55%, black 58%, black 71%, transparent 74%, transparent 88%, black 92%);
}
.is-banner:dir(rtl) { transform: scaleX(-1); }
.christmas-snow > * { position: absolute; display: block; top: 0; }
.snowflake, .snow-dot { animation: christmas-fall linear infinite; }
.snowflake {
  width: clamp(22px, 2.3cqw, 35px);
  aspect-ratio: 1;
  opacity: .93;
  filter: drop-shadow(0 1px 2px rgb(4 25 48 / 45%));
}
.snowflake:nth-child(even) { width: clamp(18px, 1.8cqw, 28px); }
.snow-dot {
  width: clamp(3px, .35cqw, 6px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 4px #fff6;
  opacity: .56;
}
.gold-star {
  width: clamp(9px, 1.1cqw, 18px);
  aspect-ratio: 1;
  filter: drop-shadow(0 0 4px #ffc774b0);
  animation: christmas-glint 1.8s ease-in-out infinite alternate;
}
.gold-star::before {
  content: '';
  display: block;
  height: 100%;
  background: linear-gradient(#e7ab47, #fff7c8 52%, #efb048);
  clip-path: polygon(50% 0, 59% 40%, 100% 50%, 59% 60%, 50% 100%, 41% 60%, 0 50%, 41% 40%);
}
.christmas-snow.is-paused > * { animation-play-state: paused; }
@keyframes christmas-fall {
  from { transform: translate(calc(-50% - 2px), -105%); }
  50% { transform: translate(calc(-50% + 4px), 50cqh); }
  to { transform: translate(calc(-50% - 1px), 101cqh); }
}
@keyframes christmas-glint {
  from { opacity: .18; transform: scale(.64); }
  to { opacity: 1; transform: scale(1.1); }
}
@media (prefers-reduced-motion: reduce) {
  .christmas-snow { display: none; }
}
</style>
