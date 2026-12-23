<template>
  <main class="festival-admin" v-loading="loading">
    <header class="page-heading">
      <div>
        <h1>{{ copy.title }}</h1>
        <p>{{ copy.description }}</p>
      </div>
      <el-tag v-if="published" :type="published.enabled ? 'success' : 'info'" effect="plain">
        {{ published.enabled ? copy.live + ' · ' + title(published.theme) : copy.hidden }}
      </el-tag>
    </header>

    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <div v-if="!loading && !published" class="retry-row">
      <el-button @click="load">{{ copy.retry }}</el-button>
    </div>

    <template v-if="published">
      <section class="settings-panel">
        <div class="publish-controls">
          <div>
            <strong>{{ copy.visibility }}</strong>
            <p>{{ copy.visibilityHelp }}</p>
          </div>
          <div class="actions">
            <el-switch v-model="enabled" :disabled="!canEdit || saving" :aria-label="copy.visibility" />
            <el-button type="primary" :loading="saving" :disabled="!canEdit || !changed" @click="save">
              {{ copy.save }}
            </el-button>
          </div>
        </div>
        <div class="preview-heading">
          <h2>{{ copy.preview }}</h2>
          <div class="preview-actions">
            <span>{{ title(selected) }}</span>
            <el-button size="small" @click="previewRun++">{{ copy.replay }}</el-button>
          </div>
        </div>
        <div class="festival-preview-stage" :style="festivalThemeSkinStyle(selected)">
          <div class="festival-preview-header" aria-hidden="true">
            <img src="/assets/images/client/hourx-mark.png" alt="" />
            <span class="festival-preview-search"><span class="search-icon" />{{ copy.exampleSearch }}</span>
            <span class="festival-preview-locale">{{ locale === 'zh' ? '中文' : 'EN' }}</span>
          </div>
          <div class="festival-preview-content">
            <div class="festival-preview-hero">
              <CompactHomeBanner :image="cleaningImage" :eyebrow="copy.exampleService" :title="copy.exampleHeadline" :action="copy.exampleAction" />
              <FestivalThemeOverlay :key="`${selected}-${previewRun}`" :theme="selected" :locale="locale" play-intro compact />
            </div>
          </div>
        </div>
        <p>{{ copy.previewHelp }}</p>
      </section>

      <section class="theme-picker" :aria-label="copy.choose">
        <h2>{{ copy.choose }}</h2>
        <div class="theme-grid">
          <button
            v-for="theme in FESTIVAL_THEME_KEYS"
            :key="theme"
            type="button"
            class="theme-option"
            :class="{ selected: theme === selected }"
            :aria-pressed="theme === selected"
            :disabled="!canEdit || saving"
            @click="selected = theme"
          >
            <span class="theme-option__art" :style="festivalThemeSkinStyle(theme)" aria-hidden="true">
              <img :src="festivalThemeOrnament(theme)" alt="" loading="lazy" />
            </span>
            <span class="theme-option__label">
              <strong>{{ title(theme) }}</strong>
              <span v-if="published.enabled && published.theme === theme" class="live-label">{{ copy.live }}</span>
              <span v-else-if="theme === selected" class="selected-label">{{ copy.selected }}</span>
            </span>
          </button>
        </div>
      </section>
    </template>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import http from '@/modules/admin/utils/request'
import { adminMenuState } from '@/modules/admin/utils/menuPermission'
import CompactHomeBanner from '@/modules/client/components/CompactHomeBanner.vue'
import FestivalThemeOverlay from '@/modules/client/components/FestivalThemeOverlay.vue'
import cleaningImage from '@/assets/images/client/home-hero-cleaning.webp'
import {
  FESTIVAL_THEME_KEYS,
  festivalThemeOrnament,
  festivalThemeSkinStyle,
  festivalThemeTitle,
  isFestivalThemeKey,
  type FestivalThemeKey,
} from '@/shared/festival-themes'

type Config = { enabled: boolean; theme: FestivalThemeKey }

const { locale } = useI18n({ useScope: 'global' })
const copy = computed(() => locale.value === 'zh' ? {
  title: '节日主题', description: '统一控制客户网页、移动网页和 App 首页的节日氛围。',
  visibility: '展示节日主题', visibilityHelp: '保存后，客户打开或刷新首页时生效。',
  save: '保存设置', preview: '首页节日皮肤预览', choose: '选择节日主题', replay: '重播入场动画',
  exampleService: '家庭清洁', exampleHeadline: '让家焕然一新', exampleAction: '立即预约', exampleSearch: '搜索服务项目',
  previewHelp: '入场动效约 1 秒，节日配色与立体装饰融入首页。',
  live: '展示中', hidden: '已隐藏', selected: '已选择',
  retry: '重新加载', loadFailed: '节日设置加载失败，请重试。',
  saveFailed: '设置保存失败，请重试。', saved: '节日主题设置已保存',
} : {
  title: 'Festival themes', description: 'Manage seasonal decoration on the customer web, mobile web and app home pages.',
  visibility: 'Show festival theme', visibilityHelp: 'Saved settings take effect when customers open or refresh Home.',
  save: 'Save settings', preview: 'Home theme preview', choose: 'Choose a festival theme', replay: 'Replay entrance',
  exampleService: 'Home cleaning', exampleHeadline: 'A fresher home', exampleAction: 'Book now', exampleSearch: 'Search services',
  previewHelp: 'A one-second entrance reveals the seasonal colors and ornament on Home.',
  live: 'Live', hidden: 'Hidden', selected: 'Selected',
  retry: 'Reload', loadFailed: 'Could not load festival settings. Try again.',
  saveFailed: 'Could not save your settings. Try again.', saved: 'Festival settings saved',
})

const published = ref<Config | null>(null)
const enabled = ref(false)
const selected = ref<FestivalThemeKey>('christmas')
const previewRun = ref(0)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const canEdit = computed(() => adminMenuState.superAdmin || adminMenuState.buttonCodes.includes('btn:/admin/marketing/festival-themes:edit'))
const changed = computed(() => published.value != null && (published.value.enabled !== enabled.value || published.value.theme !== selected.value))
const title = (theme: FestivalThemeKey) => festivalThemeTitle(theme, locale.value)

function adoptConfig(payload: unknown) {
  const raw = payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload
  if (!raw || typeof raw !== 'object' || !('enabled' in raw) || !('theme' in raw)
    || typeof raw.enabled !== 'boolean' || !isFestivalThemeKey(raw.theme)) {
    throw new Error('Invalid festival configuration')
  }
  published.value = { enabled: raw.enabled, theme: raw.theme }
  enabled.value = raw.enabled
  selected.value = raw.theme
}

async function load() {
  if (loading.value || saving.value) return
  loading.value = true
  error.value = ''
  try {
    adoptConfig(await http.get('/api/platform/festivalTheme/config'))
  } catch {
    published.value = null
    error.value = copy.value.loadFailed
  } finally {
    loading.value = false
  }
}

async function save() {
  if (!canEdit.value || !changed.value || saving.value) return
  saving.value = true
  error.value = ''
  try {
    adoptConfig(await http.post('/api/platform/festivalTheme/save', { enabled: enabled.value, theme: selected.value }))
    ElMessage.success(copy.value.saved)
  } catch {
    error.value = copy.value.saveFailed
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.festival-admin { max-width: 1200px; min-height: 240px; margin: 0 auto; padding: 8px 4px 32px; color: #12283d; }
.page-heading, .publish-controls, .preview-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
.page-heading { margin-bottom: 20px; }
.page-heading h1 { font-size: 26px; margin: 0 0 6px; }
p { margin: 0; color: #64748b; font-size: 14px; line-height: 1.5; }
.retry-row { margin-top: 12px; }
.settings-panel { display: grid; gap: 14px; padding: 20px; margin-top: 16px; background: #fff; border: 1px solid #e1e5e9; border-radius: 14px; }
.publish-controls { border-bottom: 1px solid #e1e5e9; padding-bottom: 16px; }
.publish-controls strong { display: block; font-size: 16px; margin-bottom: 4px; }
.actions { display: flex; gap: 14px; align-items: center; }
h2 { font-size: 17px; margin: 0; }
.preview-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; color: #64748b; font-size: 13px; }
.festival-preview-stage { position: relative; isolation: isolate; overflow: hidden; border: 1px solid #e1e5e9; border-radius: 1rem; width: 100%; max-width: 620px; background: #f7f6f2; }
.festival-preview-header { display: flex; align-items: center; gap: 12px; padding: 12px 16px; background: var(--festival-header-bg); }
.festival-preview-header > img { width: 62px; height: 42px; object-fit: contain; }
.festival-preview-search { display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0; padding: 11px 14px; border-radius: 24px; color: #526071; background: rgb(255 255 255 / 76%); white-space: nowrap; overflow: hidden; font-size: 13px; }
.search-icon { display: inline-block; width: 13px; height: 13px; flex: 0 0 13px; border: 1.6px solid #173047; border-radius: 50%; position: relative; }
.search-icon::after { content: ''; position: absolute; width: 6px; height: 1.6px; background: #173047; inset-inline-end: -4px; inset-block-end: -2px; transform: rotate(45deg); }
.festival-preview-locale { background: rgb(255 255 255 / 76%); padding: 11px 14px; border-radius: 24px; font-size: 13px; font-weight: 600; }
.festival-preview-content { padding: 12px 16px 20px; background: var(--festival-ambient-bg); }
.festival-preview-hero { position: relative; isolation: isolate; overflow: hidden; border-radius: 1rem; }
.theme-picker { margin-top: 24px; }
.theme-picker h2 { margin-bottom: 12px; }
.theme-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(235px, 100%), 1fr)); gap: 14px; }
.theme-option { display: block; min-width: 0; padding: 0; text-align: start; background: #fff; border: 2px solid transparent; border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 1px #dce3e8; cursor: pointer; color: inherit; }
.theme-option.selected { border-color: #147a70; box-shadow: none; }
.theme-option:focus-visible { outline: 2px solid #147a70; outline-offset: 3px; }
.theme-option:disabled { cursor: default; }
.theme-option__art { display: grid; place-items: center; aspect-ratio: 16/9; width: 100%; overflow: hidden; background: var(--festival-header-bg); }
.theme-option__art img { display: block; width: 70%; height: 90%; max-height: 125px; object-fit: contain; filter: drop-shadow(0 5px 10px rgb(22 35 49 / 13%)); }
.theme-option__label { min-height: 52px; display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 12px; font-size: 14px; }
.live-label, .selected-label { font-size: 12px; color: #08645b; white-space: nowrap; }
.live-label { padding: 4px 7px; background: #e1f3ed; border-radius: 5px; }
@media (max-width: 540px) { .settings-panel { padding: 14px; } .actions { width: 100%; justify-content: space-between; } }
</style>
