<template>
  <section
    ref="strip"
    class="app-download"
    :aria-label="t('client.home.appDownload.title')"
    tabindex="-1"
  >
    <div class="app-download__inner">
      <img class="app-download__icon" :src="appIcon" alt="" width="52" height="52" />
      <div class="app-download__copy">
        <h2>{{ t('client.home.appDownload.title') }}</h2>
        <p>{{ t('client.home.appDownload.description') }}</p>
      </div>
      <div class="app-download__stores">
        <a
          v-for="store in stores"
          :key="store.name"
          :href="store.url"
          target="_blank"
          rel="noopener noreferrer"
        >
          <img :src="store.badges[language]" :alt="t(store.label)" height="44" />
        </a>
      </div>
      <button
        type="button"
        class="app-download__scan"
        aria-haspopup="dialog"
        @click="openCodes"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path d="M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM11 12h3v3h-2v4m6-8v4m-3 3h4" />
        </svg>
        {{ t('client.home.appDownload.scan') }}
      </button>
    </div>

    <dialog
      ref="dialog"
      class="app-download__dialog"
      aria-labelledby="app-download-title"
      @click.self="dialog?.close()"
      @close="showCodes = false"
    >
      <div class="app-download__panel">
        <button type="button" :aria-label="t('client.home.appDownload.close')" autofocus @click="dialog?.close()">
          <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="m4 4 12 12M4 16 16 4" />
          </svg>
        </button>
        <h2 id="app-download-title">{{ t('client.home.appDownload.scan') }}</h2>
        <div v-if="showCodes" class="app-download__codes">
          <a
            v-for="store in stores"
            :key="store.name"
            :href="store.url"
            :aria-label="t(store.label)"
            target="_blank"
            rel="noopener noreferrer"
          >
            <QRCodeSVG :value="store.url" :size="180" level="M" bg-color="#fff" fg-color="#000" include-margin />
            {{ store.name }}
          </a>
        </div>
      </div>
    </dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { normalizeClientLocale } from '@/modules/client/locales/supported'
import appIcon from '@/assets/images/client/app-download/hourx-home.png'
import appleEn from '@/assets/images/client/app-download/app-store-en.svg?url'
import appleZh from '@/assets/images/client/app-download/app-store-zh.svg?url'
import appleAr from '@/assets/images/client/app-download/app-store-ar.svg?url'
import playEn from '@/assets/images/client/app-download/google-play-en.svg?url'
import playZh from '@/assets/images/client/app-download/google-play-zh.svg?url'
import playAr from '@/assets/images/client/app-download/google-play-ar.svg?url'

const { locale, t } = useI18n({ useScope: 'global' })
const language = computed(() => normalizeClientLocale(locale.value))
const stores = [
  {
    name: 'App Store',
    label: 'client.home.appDownload.ios',
    url: 'https://apps.apple.com/ae/app/hourx-home-services/id6836334860',
    badges: { en: appleEn, zh: appleZh, ar: appleAr },
  },
  {
    name: 'Google Play',
    label: 'client.home.appDownload.android',
    url: 'https://play.google.com/store/apps/details?id=com.hourxportal.home',
    badges: { en: playEn, zh: playZh, ar: playAr },
  },
]

const QRCodeSVG = defineAsyncComponent(() => import('ant-design-vue/es/qrcode/QRCode').then(m => m.QRCodeSVG))
const strip = ref<HTMLElement | null>(null)
const dialog = ref<HTMLDialogElement | null>(null)
const showCodes = ref(false)

function openCodes() {
  if (!dialog.value?.showModal) return showStores()
  showCodes.value = true
  dialog.value.showModal()
}

function showStores() {
  strip.value?.focus({ preventScroll: true })
  strip.value?.scrollIntoView({ block: 'center' })
}

defineExpose({ showStores })
</script>

<style scoped>
.app-download {
  color: var(--hourx-client-text);
  background: white;
  border-bottom: 1px solid var(--hourx-client-border);
}

.app-download__inner,
.app-download__stores,
.app-download__scan,
.app-download__stores a {
  display: flex;
  align-items: center;
  justify-content: center;
}

.app-download__inner {
  width: min(1200px, calc(100% - 48px));
  gap: 1rem;
  margin-inline: auto;
  padding-block: 1.125rem;
}

.app-download__icon { border-radius: 22%; }
.app-download__copy { flex: 1; text-align: start; }
.app-download h2 {
  margin: 0;
  font: 700 1.25rem/1.3 var(--hourx-client-heading-font);
}
.app-download p {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  line-height: 1.45;
  color: var(--hourx-client-muted);
}
.app-download__stores { gap: 0.875rem; }
.app-download__stores a { min-height: 44px; border-radius: 8px; }
.app-download__stores img { display: block; width: auto; height: 44px; }
.app-download__scan {
  min-height: 44px;
  gap: 0.5rem;
  border: 1px solid var(--hourx-client-border);
  border-radius: 9px;
  background: white;
  padding: 0.5rem 0.875rem;
  color: inherit;
  font: 600 0.875rem/1.3 var(--hourx-client-font-family);
  cursor: pointer;
}
.app-download__scan:hover { background: var(--hourx-client-canvas); }
.app-download:focus,
.app-download :is(a, button):focus-visible {
  outline: 2px solid var(--hourx-client-accent-ink);
  outline-offset: 3px;
}
.app-download:focus { outline-offset: -2px; }
.app-download__dialog {
  padding: 0;
  border: none;
  border-radius: 20px;
  margin: auto;
  background: white;
  color: inherit;
  text-align: center;
}
.app-download__dialog::backdrop { background: rgb(6 24 47 / 55%); }
.app-download__panel { padding: 2rem; }
.app-download__panel button {
  position: absolute;
  top: 0.5rem;
  inset-inline-end: 0.5rem;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  color: inherit;
  background: transparent;
  cursor: pointer;
}
.app-download__codes {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1.5rem;
  margin-top: 1.25rem;
}
.app-download__codes a {
  display: grid;
  gap: 0.5rem;
  font-weight: 600;
  color: inherit;
  text-decoration: none;
}
.app-download__codes :deep(svg) {
  border: 1px solid var(--hourx-client-border);
  border-radius: 14px;
}

@media (max-width: 960px) {
  .app-download__copy p { display: none; }
  .app-download h2 { font-size: 1.0625rem; }
}
@media (max-width: 768px) {
  .app-download {
    margin: 0 1rem;
    border: 1px solid var(--hourx-client-border);
    border-radius: 1rem;
  }
  .app-download__inner { width: auto; padding: 0.625rem; gap: 0.75rem; }
  .app-download__icon { width: 40px; height: 40px; }
  .app-download__stores { gap: 0.75rem; }
  .app-download__stores img { height: 40px; }
  .app-download__scan { display: none; }
}
@media (max-width: 580px) {
  .app-download__copy { display: none; }
}
@media (max-width: 374px) {
  .app-download__icon { display: none; }
}
</style>
