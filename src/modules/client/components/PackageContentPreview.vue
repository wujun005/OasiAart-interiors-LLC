<template>
  <div class="package-content-preview">
    <div
      :id="contentId"
      ref="viewport"
      class="package-content-preview__viewport"
      :style="expanded ? undefined : { maxHeight: `${previewHeight}px` }"
      @focusin="revealFocusedContent"
    >
      <div ref="content" class="package-content-preview__content">
        <slot />
      </div>
    </div>
    <button
      v-if="overflows"
      type="button"
      class="package-content-preview__toggle"
      :aria-expanded="expanded"
      :aria-controls="contentId"
      @click="expanded = !expanded"
    >
      {{ t(expanded ? 'client.home.packages.collapseContent' : 'client.home.packages.expandContent') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const previewHeight = 180
const contentId = useId()
const viewport = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
const expanded = ref(false)
const overflows = ref(false)
let observer: ResizeObserver | undefined

function measureContent() {
  const height = content.value?.getBoundingClientRect().height ?? 0
  overflows.value = height > previewHeight + 0.5
  if (!overflows.value) expanded.value = false
}

function revealFocusedContent(event: FocusEvent) {
  if (expanded.value || !viewport.value || !(event.target instanceof HTMLElement)) return
  if (event.target.getBoundingClientRect().bottom > viewport.value.getBoundingClientRect().bottom) {
    expanded.value = true
  }
}

onMounted(() => {
  measureContent()
  if (content.value && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measureContent)
    observer.observe(content.value)
  }
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.package-content-preview__viewport {
  overflow: hidden;
  overflow: clip;
}

.package-content-preview__content {
  display: flow-root;
  min-width: 0;
}

.package-content-preview__toggle {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--hourx-client-text, #0b2035);
  font: inherit;
  font-weight: 650;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
}
</style>
