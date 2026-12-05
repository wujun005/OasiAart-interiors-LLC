<template>
  <section class="completion-evidence" :aria-busy="uploading">
    <p class="completion-evidence__hint">
      {{ t(requiresVideo ? 'admin.supplierOrders.deepEvidenceRequired' : 'admin.supplierOrders.areaEvidenceRequired') }}
    </p>
    <fieldset
      v-for="(group, index) in groups"
      :key="index"
      :disabled="disabled || uploading"
      class="completion-evidence__group"
    >
      <legend>{{ t('admin.supplierOrders.evidenceAreaNumber', { number: index + 1 }) }}</legend>
      <div class="completion-evidence__title">
        <label>
          {{ t('admin.supplierOrders.evidenceArea') }}
          <input v-model="group.area" :maxlength="limits.maxAreaLength"
            :placeholder="t('admin.supplierOrders.evidenceAreaPlaceholder')" />
        </label>
        <el-button v-if="groups.length > limits.minGroups" link type="danger" @click="removeGroup(index)">
          {{ t('admin.supplierOrders.removeEvidenceArea') }}
        </el-button>
      </div>
      <ul v-if="group.photoUrls.length || group.videoUrls.length" class="completion-evidence__media">
        <li v-for="url in group.photoUrls" :key="url">
          <img :src="previews.get(url)" :alt="t('admin.supplierOrders.evidencePhoto')" />
          <el-button link type="danger" @click="removeFile(group.photoUrls, url)">
            {{ t('admin.supplierOrders.removeEvidencePhoto') }}
          </el-button>
        </li>
        <li v-for="url in group.videoUrls" :key="url">
          <video :src="previews.get(url)" controls playsinline preload="none" />
          <el-button link type="danger" @click="removeFile(group.videoUrls, url)">
            {{ t('admin.supplierOrders.removeEvidenceVideo') }}
          </el-button>
        </li>
      </ul>
      <div class="completion-evidence__actions">
        <label class="completion-evidence__pick">
          {{ t('admin.supplierOrders.addPhoto') }}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple
            :disabled="disabled || uploading || count >= limits.maxFiles" @change="pick($event, index, 'photoUrls')" />
        </label>
        <label class="completion-evidence__pick">
          {{ t('admin.supplierOrders.addEvidenceVideo') }}
          <input type="file" accept="video/mp4,video/quicktime,.mp4,.mov" multiple
            :disabled="disabled || uploading || count >= limits.maxFiles" @change="pick($event, index, 'videoUrls')" />
        </label>
      </div>
    </fieldset>
    <div class="completion-evidence__actions">
      <el-button :disabled="disabled || uploading || groups.length >= limits.maxGroups"
        @click="groups.push(emptyCompletionEvidenceGroup())">
        {{ t('admin.supplierOrders.addEvidenceArea') }}
      </el-button>
      <small>{{ count }}/{{ limits.maxFiles }}</small>
      <span v-if="uploading" role="status">{{ t('admin.supplierOrders.uploadingEvidence') }}</span>
    </div>
    <small>{{ t('admin.supplierOrders.evidenceFileFormats') }}</small>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive } from "vue"
import { useI18n } from "vue-i18n"
import { ElMessage } from "element-plus"
import { uploadCompletionEvidence } from "@/modules/admin/api/supplierWorkbench"
import {
  completionEvidenceLimits as limits,
  emptyCompletionEvidenceGroup,
  type CompletionEvidenceGroup,
} from "@/modules/admin/utils/completion-evidence"

const props = defineProps<{
  orderId: number
  fulfillmentId?: number
  requiresVideo: boolean
  disabled: boolean
}>()
const groups = defineModel<CompletionEvidenceGroup[]>({ required: true })
const uploading = defineModel<boolean>("uploading", { required: true })
const { t } = useI18n({ useScope: "global" })
const previews = reactive(new Map<string, string>())
const count = computed(() => groups.value.reduce(
  (total, group) => total + group.photoUrls.length + group.videoUrls.length, 0,
))
let disposed = false

function releasePreview(url: string) {
  const preview = previews.get(url)
  if (preview) URL.revokeObjectURL(preview)
  previews.delete(url)
}

function removeFile(urls: string[], url: string) {
  if (props.disabled || uploading.value) return
  const index = urls.indexOf(url)
  if (index < 0) return
  urls.splice(index, 1)
  releasePreview(url)
}

function removeGroup(index: number) {
  if (props.disabled || uploading.value || groups.value.length <= limits.minGroups) return
  const [group] = groups.value.splice(index, 1)
  for (const url of [...group.photoUrls, ...group.videoUrls]) releasePreview(url)
}

async function pick(event: Event, index: number, field: "photoUrls" | "videoUrls") {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ""
  const group = groups.value[index]
  if (!group || props.disabled || uploading.value || !files.length) return
  const isVideo = field === "videoUrls"
  const extension = isVideo ? /\.(mp4|mov)$/i : /\.(jpe?g|png|webp|gif)$/i
  const maxBytes = (isVideo ? 20 : 10) * 1024 * 1024
  const valid = files.filter((file) => extension.test(file.name) && file.size > 0 && file.size <= maxBytes)
  if (valid.length !== files.length) ElMessage.warning(t("admin.supplierOrders.evidenceFileFormats"))
  const available = limits.maxFiles - count.value
  if (valid.length > available) ElMessage.warning(t("admin.supplierOrders.evidenceFileLimit"))
  if (!valid.length || available <= 0) return
  uploading.value = true
  try {
    for (const file of valid.slice(0, available)) {
      if (disposed) return
      const response = await uploadCompletionEvidence(
        { orderId: props.orderId, fulfillmentId: props.fulfillmentId }, file,
      ) as { url?: string } | { data?: { url?: string } }
      if (disposed) return
      const result = "data" in response ? response.data : response as { url?: string }
      const url = result?.url
      if (!url || !url.startsWith("https://")) throw new Error(t("admin.supplierProfile.uploadFailed"))
      previews.set(url, URL.createObjectURL(file))
      group[field].push(url)
    }
  } catch (error) {
    if (!disposed) ElMessage.error(error instanceof Error ? error.message : t("admin.supplierProfile.uploadFailed"))
  } finally {
    if (!disposed) uploading.value = false
  }
}

onBeforeUnmount(() => {
  disposed = true
  for (const preview of previews.values()) URL.revokeObjectURL(preview)
})
</script>

<style scoped>
.completion-evidence { display: grid; gap: 12px; margin-block-start: 14px; }
.completion-evidence__hint { margin: 0; color: #465b70; }
.completion-evidence__group { min-inline-size: 0; margin: 0; padding: 12px; border: 1px solid #dce3eb; border-radius: 12px; }
.completion-evidence__group legend { padding-inline: 6px; font-weight: 650; }
.completion-evidence__title { display: flex; align-items: end; flex-wrap: wrap; gap: 8px; }
.completion-evidence__title label { display: grid; flex: 1; gap: 4px; min-inline-size: min(100%, 180px); }
.completion-evidence__title input { min-height: 40px; width: 100%; box-sizing: border-box; border: 1px solid #c7d2dd; border-radius: 8px; padding-inline: 8px; font: inherit; }
.completion-evidence__media { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 12px 0; padding: 0; list-style: none; }
.completion-evidence__media li { min-width: 0; }
.completion-evidence__media img, .completion-evidence__media video { display: block; width: 100%; height: 110px; object-fit: contain; border-radius: 8px; background: #edf1f5; }
.completion-evidence__actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.completion-evidence__group .completion-evidence__actions { margin-top: 10px; }
.completion-evidence__pick { position: relative; display: inline-flex; align-items: center; min-height: 44px; padding-inline: 10px; border: 1px dashed #9aaabd; border-radius: 8px; cursor: pointer; }
.completion-evidence__pick:focus-within { outline: 2px solid #386181; outline-offset: 2px; }
.completion-evidence__pick:has(:disabled) { opacity: .6; cursor: default; }
.completion-evidence__pick input { position: absolute; inset: 0; opacity: 0; width: 100%; cursor: inherit; }
</style>
