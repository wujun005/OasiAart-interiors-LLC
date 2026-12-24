<template>
  <div
    class="christmas-welcome"
    :class="{ 'is-playing': visible, 'is-preview': preview }"
    aria-hidden="true"
    @animationend.self="finish"
  >
    <picture>
      <source v-if="!preview" media="(orientation: portrait)" srcset="/images/festivals/christmas/intro.webp" />
      <img
        ref="image"
        src="/images/festivals/christmas/wide.webp"
        alt=""
        decoding="async"
        @load="loaded"
        @error="finish"
      />
    </picture>
    <ChristmasSnow v-if="visible" fullscreen />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import ChristmasSnow from './ChristmasSnow.vue';

const props = defineProps<{ playing: boolean; preview?: boolean }>();
const emit = defineEmits<{ ready: []; finished: [] }>();
const image = ref<HTMLImageElement | null>(null);
const ready = ref(false);
const finished = ref(false);
const visible = computed(() => ready.value && props.playing && !finished.value);

async function loaded() {
  const current = image.value;
  if (!current || ready.value) return;
  try { await current.decode(); } catch { /* Older WebKit may only support the load event. */ }
  if (current !== image.value || !current.naturalWidth || finished.value) return;
  ready.value = true;
  emit('ready');
}

function finish() {
  finished.value = true;
  emit('finished');
}
</script>

<style scoped>
.christmas-welcome {
  position: fixed;
  inset: 0;
  z-index: 2000;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
  user-select: none;
  background: #061627;
}
.christmas-welcome.is-preview { position: absolute; z-index: 5; }
.christmas-welcome.is-playing { animation: christmas-welcome 1.2s ease-in-out both; }
.christmas-welcome img { display: block; width: 100%; height: 100%; object-fit: contain; }
/* Crop only the decorative edges. Keep the lettering intact on tablets and ultrawide displays. */
@media (min-aspect-ratio: 7/5) and (max-aspect-ratio: 2/1),
       (min-aspect-ratio: 2/5) and (max-aspect-ratio: 11/20) {
  .christmas-welcome:not(.is-preview) img { object-fit: cover; }
}
@keyframes christmas-welcome {
  0%, 100% { opacity: 0; }
  12%, 73% { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .christmas-welcome.is-playing { animation: none; }
}
</style>
