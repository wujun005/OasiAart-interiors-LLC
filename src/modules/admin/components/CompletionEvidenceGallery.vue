<template>
  <section v-if="evidence.length" class="completion-evidence">
    <h3 class="completion-evidence__heading">
      {{ t('admin.orders.serviceProgress.completionEvidence') }}
      <small v-if="context">{{ context }}</small>
    </h3>
    <article
      v-for="(group, groupIndex) in evidence"
      :key="groupIndex"
      class="completion-evidence__group"
    >
      <strong v-if="group.area">{{ group.area }}</strong>
      <div v-if="group.photoUrls.length" class="completion-evidence__photos">
        <el-image
          v-for="(url, photoIndex) in group.photoUrls"
          :key="url"
          :src="url"
          :alt="t('admin.orders.serviceProgress.completionPhoto', { number: photoIndex + 1 })"
          :preview-src-list="group.photoUrls"
          :initial-index="photoIndex"
          :preview-teleported="true"
          fit="cover"
          loading="lazy"
        />
      </div>
      <div v-if="group.videoUrls.length" class="completion-evidence__videos">
        <div v-for="(url, videoIndex) in group.videoUrls" :key="url">
          <video
            :src="url"
            :aria-label="t('admin.orders.serviceProgress.completionVideo', { number: videoIndex + 1 })"
            controls
            playsinline
            preload="none"
          />
          <a :href="url" target="_blank" rel="noopener noreferrer">
            {{ t('admin.orders.serviceProgress.openCompletionVideo') }}
          </a>
        </div>
      </div>
    </article>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { visibleCompletionEvidence } from '@/modules/admin/utils/completion-evidence'

const props = defineProps<{
  groups?: unknown
  media?: unknown
  legacyPhotos?: unknown
  context?: string
}>()
const { t } = useI18n({ useScope: 'global' })

const evidence = computed(() => visibleCompletionEvidence(props.groups, props.media, props.legacyPhotos))
</script>

<style scoped>
.completion-evidence {
  min-width: 0;
}

.completion-evidence__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  margin: 0 0 10px;
  font-size: 14px;
}

.completion-evidence__heading small {
  color: #64748b;
  font-size: 12px;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.completion-evidence__group {
  display: grid;
  gap: 10px;
  padding: 10px;
  border: 1px solid #dde4ec;
  border-radius: 10px;
  background: #fff;
  overflow-wrap: anywhere;
}

.completion-evidence__group + .completion-evidence__group {
  margin-top: 8px;
}

.completion-evidence__group strong {
  font-size: 13px;
}

.completion-evidence__photos {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.completion-evidence__photos :deep(.el-image) {
  width: 76px;
  height: 76px;
  border-radius: 8px;
}

.completion-evidence__videos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 240px));
  gap: 8px;
}

.completion-evidence__videos video {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 8px;
  background: #0f172a;
}

.completion-evidence__videos a {
  display: inline-block;
  margin-top: 4px;
  color: #315888;
  font-size: 12px;
  text-decoration: underline;
}
</style>
