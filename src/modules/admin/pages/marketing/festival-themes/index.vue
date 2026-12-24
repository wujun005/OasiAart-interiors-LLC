<template>
  <main class="festival-admin" v-loading="loading">
    <header class="page-heading">
      <div>
        <h1>{{ copy.title }}</h1>
        <p>{{ copy.description }}</p>
      </div>
      <el-tag v-if="published" :type="published.enabled && syncStatus === 'synced' ? 'success' : 'info'" effect="plain">
        {{ publishedLabel }}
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
            <el-switch v-model="enabled" :disabled="!canEdit || saving || verifying" :aria-label="copy.visibility" />
            <el-button type="primary" :loading="saving" :disabled="!canEdit || !changed || verifying" @click="save">
              {{ copy.save }}
            </el-button>
          </div>
        </div>
        <div class="sync-check" :class="`sync-check--${syncStatus}`" role="status" :aria-busy="verifying">
          <div>
            <strong>{{ copy.verification[syncStatus] }}</strong>
            <p v-if="syncStatus === 'mismatch' && observedConfig">
              {{ copy.customerCurrent }} {{ observedConfig.enabled ? copy.live : copy.hidden }} · {{ title(observedConfig.theme) }}
            </p>
          </div>
          <el-button size="small" :loading="verifying" :disabled="loading || saving || verifying" @click="verifyPublished()">
            {{ syncStatus === 'mismatch' || syncStatus === 'unavailable' ? copy.retrySync : copy.checkSync }}
          </el-button>
        </div>
        <div class="preview-heading">
          <h2>{{ copy.preview }}</h2>
          <div class="preview-actions">
            <span>{{ title(selected) }}</span>
            <el-button size="small" @click="previewRun++">{{ copy.replay }}</el-button>
          </div>
        </div>
        <div class="festival-preview-stage" :class="{ 'is-christmas': selected === 'christmas' }" :style="festivalThemeSkinStyle(selected)">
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
          <ChristmasWelcome v-if="selected === 'christmas'" :key="previewRun" playing preview />
        </div>
        <p>{{ selected === 'christmas' ? copy.christmasHelp : copy.previewHelp }}</p>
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
            :disabled="!canEdit || saving || verifying"
            @click="selected = theme"
          >
            <span class="theme-option__art" :style="festivalThemeSkinStyle(theme)" aria-hidden="true">
              <img v-if="theme === 'christmas'" class="christmas-cover" src="/images/festivals/christmas/wide.webp" alt="" loading="lazy" />
              <img v-else :src="festivalThemeOrnament(theme)" alt="" loading="lazy" />
            </span>
            <span class="theme-option__label">
              <strong>{{ title(theme) }}</strong>
              <span v-if="published.enabled && published.theme === theme" :class="syncStatus === 'synced' ? 'live-label' : 'selected-label'">
                {{ syncStatus === 'synced' ? copy.live : copy.savedEnabled }}
              </span>
              <span v-else-if="theme === selected" class="selected-label">{{ copy.selected }}</span>
            </span>
          </button>
        </div>
      </section>
    </template>
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import http from '@/modules/admin/utils/request'
import { adminMenuState } from '@/modules/admin/utils/menuPermission'
import CompactHomeBanner from '@/modules/client/components/CompactHomeBanner.vue'
import FestivalThemeOverlay from '@/modules/client/components/FestivalThemeOverlay.vue'
import ChristmasWelcome from '@/modules/client/components/ChristmasWelcome.vue'
import { fetchFestivalThemeConfig, parseFestivalThemeConfig, type FestivalThemeConfig } from '@/modules/client/api/festival-theme'
import cleaningImage from '@/assets/images/client/home-hero-cleaning.webp'
import {
  FESTIVAL_THEME_KEYS,
  festivalThemeOrnament,
  festivalThemeSkinStyle,
  festivalThemeTitle,
  type FestivalThemeKey,
} from '@/shared/festival-themes'

type SyncStatus = 'idle' | 'checking' | 'synced' | 'mismatch' | 'unavailable'

const { locale } = useI18n({ useScope: 'global' })
const copy = computed(() => locale.value === 'zh' ? {
  title: '节日主题', description: '统一控制客户网页、移动网页和 App 首页的节日氛围。',
  visibility: '展示节日主题', visibilityHelp: '保存后，客户打开或刷新首页时生效。',
  save: '保存设置', preview: '首页节日皮肤预览', choose: '选择节日主题', replay: '重播入场动画',
  exampleService: '家庭清洁', exampleHeadline: '让家焕然一新', exampleAction: '立即预约', exampleSearch: '搜索服务项目',
  previewHelp: '入场动效约 1 秒，节日配色与立体装饰融入首页。',
  christmasHelp: '圣诞开场约 1.2 秒，轻触或滑动可跳过。轮播图、分类图标与套餐内容沿用后台配置。',
  live: '展示中', hidden: '已隐藏', savedEnabled: '已保存并开启', savedDisabled: '已保存并关闭', selected: '已选择',
  retry: '重新加载', loadFailed: '节日设置加载失败，请重试。',
  saveFailed: '设置保存失败，请重试。',
  checkSync: '核验客户端配置', retrySync: '重新核验', customerCurrent: '客户端接口当前返回', synced: '节日主题已同步至客户端',
  verification: {
    idle: '可核验当前已保存的客户端配置。',
    checking: '正在核验客户端接口…',
    synced: '已确认客户端接口与保存设置一致。',
    mismatch: '设置已保存，但客户端接口返回的配置不一致。',
    unavailable: '设置已保存，暂时无法核验客户端接口，请重试。',
  },
} : {
  title: 'Festival themes', description: 'Manage seasonal decoration on the customer web, mobile web and app home pages.',
  visibility: 'Show festival theme', visibilityHelp: 'Saved settings take effect when customers open or refresh Home.',
  save: 'Save settings', preview: 'Home theme preview', choose: 'Choose a festival theme', replay: 'Replay entrance',
  exampleService: 'Home cleaning', exampleHeadline: 'A fresher home', exampleAction: 'Book now', exampleSearch: 'Search services',
  previewHelp: 'A one-second entrance reveals the seasonal colors and ornament on Home.',
  christmasHelp: 'Tap or scroll to skip the 1.2-second Christmas greeting. Your banners, category icons and packages stay unchanged.',
  live: 'Live', hidden: 'Hidden', savedEnabled: 'Saved · On', savedDisabled: 'Saved · Off', selected: 'Selected',
  retry: 'Reload', loadFailed: 'Could not load festival settings. Try again.',
  saveFailed: 'Could not save your settings. Try again.',
  checkSync: 'Check customer API', retrySync: 'Retry check', customerCurrent: 'Customer API currently returns', synced: 'Festival settings synchronized to the customer API',
  verification: {
    idle: 'Check the saved configuration currently returned to customers.',
    checking: 'Checking the customer API…',
    synced: 'Customer API matches the saved settings.',
    mismatch: 'Settings are saved, but the customer API returns different values.',
    unavailable: 'Settings are saved, but the customer API could not be verified. Retry the check.',
  },
})

const published = ref<FestivalThemeConfig | null>(null)
const enabled = ref(false)
const selected = ref<FestivalThemeKey>('christmas')
const previewRun = ref(0)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const syncStatus = ref<SyncStatus>('idle')
const observedConfig = ref<FestivalThemeConfig | null>(null)
const verifying = computed(() => syncStatus.value === 'checking')
let activeCheck: AbortController | null = null
let disposed = false
const canEdit = computed(() => adminMenuState.superAdmin || adminMenuState.buttonCodes.includes('btn:/admin/marketing/festival-themes:edit'))
const changed = computed(() => published.value != null && (published.value.enabled !== enabled.value || published.value.theme !== selected.value))
const title = (theme: FestivalThemeKey) => festivalThemeTitle(theme, locale.value)
const publishedLabel = computed(() => {
  if (!published.value) return ''
  const confirmed = syncStatus.value === 'synced'
  if (published.value.enabled) return `${confirmed ? copy.value.live : copy.value.savedEnabled} · ${title(published.value.theme)}`
  return confirmed ? copy.value.hidden : copy.value.savedDisabled
})

function adoptConfig(payload: unknown) {
  const config = parseFestivalThemeConfig(payload)
  if (!config) throw new Error('Invalid festival configuration')
  published.value = config
  enabled.value = config.enabled
  selected.value = config.theme
}

async function verifyPublished(announce = true) {
  if (disposed || !published.value || verifying.value) return
  const expected = published.value
  const request = new AbortController()
  activeCheck = request
  syncStatus.value = 'checking'
  observedConfig.value = null
  const timeout = window.setTimeout(() => request.abort(), 5000)
  try {
    const actual = await fetchFestivalThemeConfig(request.signal)
    if (activeCheck !== request) return
    observedConfig.value = actual
    if (!actual) syncStatus.value = 'unavailable'
    else if (actual.enabled === expected.enabled && actual.theme === expected.theme) {
      syncStatus.value = 'synced'
      if (announce) ElMessage.success(copy.value.synced)
    } else syncStatus.value = 'mismatch'
  } catch {
    if (activeCheck === request) syncStatus.value = 'unavailable'
  } finally {
    window.clearTimeout(timeout)
    if (activeCheck === request) activeCheck = null
  }
}

async function load() {
  if (loading.value || saving.value || verifying.value) return
  loading.value = true
  error.value = ''
  syncStatus.value = 'idle'
  observedConfig.value = null
  try {
    adoptConfig(await http.get('/api/platform/festivalTheme/config'))
    void verifyPublished(false)
  } catch {
    published.value = null
    error.value = copy.value.loadFailed
  } finally {
    loading.value = false
  }
}

async function save() {
  if (!canEdit.value || !changed.value || saving.value || verifying.value) return
  saving.value = true
  error.value = ''
  try {
    adoptConfig(await http.post('/api/platform/festivalTheme/save', { enabled: enabled.value, theme: selected.value }))
    await verifyPublished()
  } catch {
    error.value = copy.value.saveFailed
  } finally {
    saving.value = false
  }
}

onMounted(load)
onBeforeUnmount(() => {
  disposed = true
  const request = activeCheck
  activeCheck = null
  request?.abort()
})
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
.sync-check { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding: 12px 14px; border: 1px solid #e1e5e9; border-radius: 9px; background: #f6f8fa; color: #42566b; }
.sync-check strong { font-size: 14px; font-weight: 600; }
.sync-check--synced { background: #edf7f2; border-color: #cbe5d5; color: #20674a; }
.sync-check--mismatch, .sync-check--unavailable { background: #fdf6e8; border-color: #eeddb4; color: #805d21; }
.sync-check--mismatch p { margin-top: 4px; color: inherit; }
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
.is-christmas .festival-preview-header { position: relative; background: white; }
.is-christmas .festival-preview-search { background: #f5f3ef; }
.is-christmas .festival-preview-content { background: #f7f6f2; }
.is-christmas .festival-preview-header::before,
.is-christmas .festival-preview-header::after { content: ''; position: absolute; pointer-events: none; }
.is-christmas .festival-preview-header::before { top: -4px; left: 39px; width: 43px; height: 40px; background: url('/images/festivals/christmas/hat.webp') center / contain no-repeat; }
.is-christmas .festival-preview-header::after { top: -8px; right: -8px; width: 128px; height: 42px; background: url('/images/festivals/christmas/pine.webp') top / contain no-repeat; }
.theme-picker { margin-top: 24px; }
.theme-picker h2 { margin-bottom: 12px; }
.theme-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(235px, 100%), 1fr)); gap: 14px; }
.theme-option { display: block; min-width: 0; padding: 0; text-align: start; background: #fff; border: 2px solid transparent; border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 1px #dce3e8; cursor: pointer; color: inherit; }
.theme-option.selected { border-color: #147a70; box-shadow: none; }
.theme-option:focus-visible { outline: 2px solid #147a70; outline-offset: 3px; }
.theme-option:disabled { cursor: default; }
.theme-option__art { display: grid; place-items: center; aspect-ratio: 16/9; width: 100%; overflow: hidden; background: var(--festival-header-bg); }
.theme-option__art img { display: block; width: 70%; height: 90%; max-height: 125px; object-fit: contain; filter: drop-shadow(0 5px 10px rgb(22 35 49 / 13%)); }
.theme-option__art .christmas-cover { width: 100%; height: 100%; max-height: none; object-fit: cover; filter: none; }
.theme-option__label { min-height: 52px; display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 12px; font-size: 14px; }
.live-label, .selected-label { font-size: 12px; color: #08645b; white-space: nowrap; }
.live-label { padding: 4px 7px; background: #e1f3ed; border-radius: 5px; }
@media (max-width: 540px) { .settings-panel { padding: 14px; } .actions { width: 100%; justify-content: space-between; } }
</style>
