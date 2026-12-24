<template>
  <div
    class="client-layout"
    :class="{
      'client-layout--plain': isPlainLayout,
      'client-layout--home': route.path === '/',
    }"
  >
    <SiteHeader v-if="!isPlainLayout" />
    <main class="client-layout__main">
      <RouterView />
    </main>
    <SiteFooter v-if="!isPlainLayout" :reserve-support-space="route.path === '/'" />
    <PromotionPopup v-if="!isPlainLayout" />
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { applyClientDocumentLocale } from '@/modules/client/locales';
import SiteHeader from '@/modules/client/components/layout/SiteHeader.vue';
import SiteFooter from '@/modules/client/components/layout/SiteFooter.vue';
import PromotionPopup from '@/modules/client/components/PromotionPopup.vue';

const route = useRoute();
const { locale } = useI18n({ useScope: 'global' });
const isPlainLayout = computed(() =>
  route.path === '/login' || route.path === '/register' || route.path === '/dev/mark-paid',
);

watch(
  () => locale.value,
  (value) => {
    applyClientDocumentLocale(value);
  },
  { immediate: true },
);
</script>

<style scoped lang="scss">
.client-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.client-layout__main {
  flex: 1;
}

.client-layout--plain .client-layout__main {
  min-height: 100vh;
}

.client-layout--home[data-festival-theme]:not([data-festival-theme='christmas']) :deep(.site-header) {
  background: var(--festival-header-bg);
}

.client-layout--home[data-festival-theme]:not([data-festival-theme='christmas']) :deep(.home-page) {
  background: var(--festival-ambient-bg), var(--hourx-client-canvas);
}

.client-layout--home[data-festival-theme='christmas'] {
  :deep(.site-header__brand) {
    position: relative;
  }

  :deep(.site-header__brand::after) {
    content: '';
    position: absolute;
    pointer-events: none;
    inset-inline-start: 24px;
    top: -20px;
    width: 45px;
    aspect-ratio: 170 / 156;
    background: url('/images/festivals/christmas/hat.webp') center / contain no-repeat;
  }

  // Crop to the header gutter and paint behind the account controls.
  :deep(.site-header::before) {
    content: '';
    position: absolute;
    pointer-events: none;
    z-index: -1;
    top: 0;
    inset-inline-end: 0;
    width: clamp(96px, 50vw - 586px, 134px);
    height: 100%;
    background: url('/images/festivals/christmas/pine.webp') left top -6px / 122% auto no-repeat;
  }

  &:dir(rtl) :deep(.site-header::before),
  &:dir(rtl) :deep(.site-header__brand::after) {
    transform: scaleX(-1);
  }

  @media (max-width: 900px) {
    :deep(.site-header__brand::after) {
      inset-inline-start: 20px;
      top: -16px;
      width: 36px;
    }
  }
}
</style>
