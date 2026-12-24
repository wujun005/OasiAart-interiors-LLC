<template>
  <p class="no-payment-notice" role="status">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 5-6" />
    </svg>
    {{ waiver != null && waiver > 0
      ? t('client.orderConfirm.summary.balanceWaived', { amount: waiver.toFixed(2) })
      : t('client.orderConfirm.summary.noPayment') }}
  </p>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { moneyAmount } from '@/modules/client/utils/zero-price'
const props = defineProps<{ waivedAmount?: number | string | null }>()
const waiver = computed(() => moneyAmount(props.waivedAmount))
const { t } = useI18n({ useScope: 'global' })
</script>

<style scoped>
.no-payment-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 14px 0 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #e6f8f1;
  color: #087561;
  font-size: 14px;
  font-weight: 650;
  line-height: 1.4;
}
.no-payment-notice svg {
  flex: none;
}
</style>
