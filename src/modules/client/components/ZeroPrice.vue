<template>
  <bdi class="zero-price" :class="{ 'zero-price--stack': stack }">
    <s v-if="listPrice" dir="ltr">
      <span class="zero-price__sr">{{ t('client.home.packages.detailOriginalPrice') }}</span>
      AED {{ listPrice }}
    </s>
    <bdi dir="ltr">AED 0.00</bdi>
  </bdi>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { moneyAmount } from '@/modules/client/utils/zero-price'

// The caller must use the same tax basis and included items for both prices.
const props = defineProps<{ original?: number | string | null; stack?: boolean }>()
const { t } = useI18n({ useScope: 'global' })
const listPrice = computed(() => {
  const original = moneyAmount(props.original)
  return original != null && original >= 0.01 ? original.toFixed(2) : null
})
</script>

<style scoped>
.zero-price {
  display: inline-flex;
  direction: inherit;
  max-width: 100%;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: flex-end;
  gap: 2px 8px;
  color: #087561;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
  white-space: nowrap;
}
.zero-price--stack {
  flex-direction: column;
  align-items: flex-end;
}
.zero-price s {
  color: #657081;
  font-size: max(12px, 0.8em);
  font-weight: 500;
  text-decoration: line-through;
  text-decoration-thickness: 1.25px;
}
.zero-price__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
