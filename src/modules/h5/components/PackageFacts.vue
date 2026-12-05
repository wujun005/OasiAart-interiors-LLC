<template>
  <dl v-if="facts.length" class="h5-package-facts">
    <div v-for="fact in facts" :key="fact.label">
      <dt>{{ fact.label }}</dt>
      <dd>{{ fact.value }}</dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ visits: number; days: number; services: number }>()
const { t } = useI18n()

const facts = computed(() => [
  { label: t('h5.productDetail.packageVisits'), value: props.visits },
  { label: t('h5.productDetail.packageDays'), value: props.days },
  { label: t('h5.productDetail.packageServices', props.services), value: props.services },
].filter(({ value }) => value > 0))
</script>

<style scoped>
.h5-package-facts {
  display: flex;
  margin: 0.75rem 0 0;
  padding-block: 0.625rem;
  border-radius: 0.75rem;
  background: #f1eee7;
}

.h5-package-facts > div {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column-reverse;
  justify-content: center;
  align-items: center;
  gap: 0.125rem;
  padding: 0.125rem 0.375rem;
  text-align: center;
}

.h5-package-facts > div + div {
  border-inline-start: 1px solid var(--hourx-client-border);
}

.h5-package-facts dt {
  color: var(--hourx-client-muted);
  font-size: 0.75rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.h5-package-facts dd {
  margin: 0;
  color: var(--hourx-client-text);
  font-size: 1.3125rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
</style>
