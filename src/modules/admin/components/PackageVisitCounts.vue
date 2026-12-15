<template>
  <section v-if="summary.length || services.length" class="package-visit-counts">
    <strong>{{ t('admin.orders.detail.packageCounts') }}</strong>
    <div v-if="summary.length" class="package-visit-counts__values">
      <span v-for="entry in summary" :key="entry.key">{{ t(entry.key) }} <b>{{ entry.count }}</b></span>
    </div>
    <div v-for="service in services" :key="service.id" class="package-visit-counts__service">
      <strong>{{ service.name }}</strong>
      <div class="package-visit-counts__values">
        <span v-for="entry in service.counts" :key="entry.key">{{ t(entry.key) }} <b>{{ entry.count }}</b></span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { pickI18nText } from '@/modules/admin/utils/i18n'

const props = defineProps<{ view?: Record<string, unknown> | null }>()
const { t, locale } = useI18n({ useScope: 'global' })
const count = (value: unknown) => {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null
  const n = Number(value)
  return Number.isSafeInteger(n) && n >= 0 ? n : null
}

// Restored cancellations count as history too. Never subtract them from the server's available balance.
const counters = (row?: Record<string, unknown> | null, service = false) => {
  if (!row || count(row.cancelledTimes) == null) return []
  const fields = service
    ? { completedVisits: row.completedTimes, ongoingVisits: row.inProgressTimes, cancelledVisits: row.cancelledTimes }
    : { totalVisits: row.visitNumber ?? row.redeemTimes, cancelledVisits: row.cancelledTimes, remainingVisits: row.remainingTimes }
  return Object.entries(fields).flatMap(([label, value]) => {
    const n = count(value)
    return n == null ? [] : [{ key: `admin.orders.detail.${label}`, count: n }]
  })
}

const summary = computed(() => counters(props.view))
const services = computed(() => {
  const items = props.view?.packageItems
  if (!Array.isArray(items)) return []
  return items.flatMap((item, index) => {
    const counts = counters(item, true)
    if (!counts.length) return []
    const name = pickI18nText(item.spuNameI18n, locale.value, item.spuName || '')
      || t('admin.orders.detail.packageService', { number: index + 1 })
    return [{ id: item.id ?? index, name, counts }]
  })
})
</script>

<style scoped>
.package-visit-counts {
  margin-block: 14px;
  padding: 14px 16px;
  border: 1px solid #e2e8ed;
  border-radius: 12px;
  background: #fff;
  color: #162e43;
  font-size: 14px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.package-visit-counts__service {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid #edf1f4;
  font-size: 13px;
}
.package-visit-counts__values {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-top: 4px;
  color: #53687b;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.package-visit-counts__values b { color: #162e43; }
</style>
