<template>
  <section class="h5-detail-gallery">
    <van-swipe
      v-if="images.length"
      ref="swipe"
      class="h5-detail-gallery__swipe"
      dir="ltr"
      lazy-render
      :initial-swipe="initialIndex"
      :duration="220"
      :show-indicators="false"
      @change="handleChange"
    >
      <van-swipe-item v-for="(image, index) in images" :key="`${image}-${index}`">
        <img v-if="!failedImages.has(image)" :src="image" :alt="title" @error="failedImages.add(image)" />
        <div v-else class="detail-gallery__placeholder" aria-hidden="true">
          <van-icon :name="placeholderIcon" />
        </div>
      </van-swipe-item>
    </van-swipe>
    <div v-else class="detail-gallery__placeholder" aria-hidden="true">
      <van-icon :name="placeholderIcon" />
    </div>
    <template v-if="images.length > 1">
      <div class="h5-detail-gallery__dots" aria-hidden="true">
        <span
          v-for="(_, index) in images"
          :key="index"
          :class="{ 'h5-detail-gallery__dot--active': index === currentIndex }"
        />
      </div>
      <div class="h5-detail-gallery__controls">
        <button type="button" :aria-label="t('client.productDetail.previousImage')" @click="swipe?.prev()">
          <van-icon name="arrow-left" />
        </button>
        <span dir="ltr">{{ currentIndex + 1 }} / {{ images.length }}</span>
        <button type="button" :aria-label="t('client.productDetail.nextImage')" @click="swipe?.next()">
          <van-icon name="arrow" />
        </button>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Icon as VanIcon, Swipe as VanSwipe, SwipeItem as VanSwipeItem, type SwipeInstance } from 'vant'

const props = withDefaults(defineProps<{ images: string[]; title: string; index: number; placeholderIcon?: string }>(), {
  placeholderIcon: 'photo-o',
})
const emit = defineEmits<{ change: [index: number] }>()
const { t } = useI18n()
const swipe = ref<SwipeInstance>()
const failedImages = ref(new Set<string>())
const currentIndex = computed(() => Math.max(0, Math.min(props.index, props.images.length - 1)))
const initialIndex = currentIndex.value
let displayedIndex = initialIndex

function handleChange(index: number) {
  displayedIndex = index
  emit('change', index)
}

watch(currentIndex, (index) => {
  if (swipe.value && index !== displayedIndex) {
    displayedIndex = index
    swipe.value.swipeTo(index, { immediate: true })
  }
})
</script>

<style scoped>
.h5-detail-gallery {
  position: relative;
  height: 15rem;
  overflow: hidden;
  border-radius: 1.125rem;
  background: #ece8e1;
}

.h5-detail-gallery__swipe,
.h5-detail-gallery__swipe img,
.detail-gallery__placeholder {
  width: 100%;
  height: 100%;
}

.h5-detail-gallery__swipe img {
  display: block;
  object-fit: cover;
}

.detail-gallery__placeholder {
  display: grid;
  place-items: center;
  color: var(--hourx-client-accent-ink);
  font-size: 2.375rem;
}

.h5-detail-gallery__dots {
  position: absolute;
  inset: auto 0 1rem;
  display: flex;
  justify-content: center;
  gap: 0.25rem;
  padding-inline: 0.5rem;
  pointer-events: none;
}

.h5-detail-gallery__dots span {
  width: 0.375rem;
  min-width: 0;
  height: 0.375rem;
  border-radius: 999px;
  background: rgb(255 255 255 / 60%);
}

.h5-detail-gallery__dots .h5-detail-gallery__dot--active {
  width: 0.9375rem;
  background: #fff;
}

.h5-detail-gallery__controls {
  position: absolute;
  inset-inline-end: 0.625rem;
  bottom: 0.5rem;
  display: flex;
  align-items: center;
  border-radius: 1.375rem;
  background: rgb(6 24 47 / 72%);
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.h5-detail-gallery__controls button {
  display: inline-grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font-size: 1.125rem;
  cursor: pointer;
}

.h5-detail-gallery__controls button:focus-visible {
  outline: 2px solid #fff;
  outline-offset: -3px;
}

:global([dir='rtl']) .h5-detail-gallery__controls .van-icon {
  transform: scaleX(-1);
}
</style>
