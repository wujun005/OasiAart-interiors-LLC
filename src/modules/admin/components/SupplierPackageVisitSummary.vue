<template>
  <section v-if="progress" ref="section" class="supplier-visit-summary" :aria-labelledby="titleId" tabindex="-1">
    <div class="supplier-visit-summary__body">
      <header class="supplier-visit-summary__heading">
        <div class="supplier-visit-summary__ordinal">
          <h2 :id="titleId">{{ visitLabel }}</h2>
          <span v-if="progress.total != null">{{ t('admin.supplierOrders.packageVisitServiceTotal', { total: progress.total }, progress.total) }}</span>
        </div>
        <div v-if="service" class="supplier-visit-summary__service">
          <span>{{ t('admin.supplierOrders.servicePlan') }}</span>
          <p>{{ service }}</p>
        </div>
      </header>
      <dl v-if="specs || quantity || scope" class="supplier-visit-summary__facts">
        <div v-if="specs">
          <dt>{{ t('admin.supplierOrders.specs') }}</dt>
          <dd>{{ specs }}</dd>
        </div>
        <div v-if="quantity">
          <dt>{{ t('admin.supplierOrders.quantity') }}</dt>
          <dd>{{ quantity }}</dd>
        </div>
        <div v-if="scope">
          <dt>{{ t('admin.supplierOrders.packageVisitScope') }}</dt>
          <dd>{{ scope }}</dd>
        </div>
      </dl>
    </div>

    <details v-if="notice || contents || includedServices.length" class="supplier-visit-summary__instructions">
      <summary>
        {{ t('admin.supplierOrders.viewPackageInstructions') }}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </summary>
      <dl>
        <div v-if="notice">
          <dt>{{ t('admin.supplierOrders.packageBookingNotice') }}</dt>
          <dd>{{ notice }}</dd>
        </div>
        <div v-if="contents">
          <dt>{{ t('admin.supplierOrders.packageInclusions') }}</dt>
          <dd>{{ contents }}</dd>
        </div>
        <div v-else-if="includedServices.length">
          <dt>{{ t('admin.supplierOrders.packageInclusions') }}</dt>
          <dd>
            <ul>
              <li v-for="name in includedServices" :key="name">{{ name }}</li>
            </ul>
          </dd>
        </div>
      </dl>
    </details>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { pickI18nText } from '@/modules/admin/utils/i18n'
import { activeSupplierPackageVisit, supplierSpecSummary } from '@/modules/admin/utils/supplier-mine'
import { toPlainText } from '@/modules/client/utils/plain-text'

type PackageItem = { spuNameI18n?: unknown }

type Visit = NonNullable<Parameters<typeof activeSupplierPackageVisit>[0]> & {
  spuName?: unknown
  spuNameI18n?: unknown
  specs?: unknown
  specDescription?: unknown
  skuCode?: unknown
  quantity?: number | string
  supplierFulfillRemark?: unknown
  packageDetail?: {
    packageSnapshot?: { bookingNoticeI18n?: unknown; serviceContentI18n?: unknown; items?: PackageItem[] }
    packageItems?: PackageItem[]
  }
}

const props = defineProps<{ visit: Visit }>()
const { t, locale } = useI18n({ useScope: 'global' })
const titleId = useId()
const section = ref<HTMLElement | null>(null)
const reveal = () => {
  section.value?.focus({ preventScroll: true })
  section.value?.scrollIntoView({ block: 'start', inline: 'nearest' })
}
defineExpose({ reveal })
const progress = computed(() => activeSupplierPackageVisit(props.visit))
const visitLabel = computed(() => {
  const seq = progress.value?.seq
  return seq != null
    ? t('admin.supplierOrders.packageVisitHeadline', { seq })
    : t('admin.supplierOrders.currentPackageVisit')
})
const localized = (i18n: unknown, fallback: unknown = '') => {
  const plain = typeof fallback === 'string' ? fallback : ''
  return toPlainText(i18n && typeof i18n === 'object' && !Array.isArray(i18n)
    ? pickI18nText(i18n as Record<string, unknown>, locale.value, plain)
    : typeof i18n === 'string' ? i18n : plain)
}
const service = computed(() => localized(props.visit.spuNameI18n, props.visit.spuName))
const specs = computed(() => supplierSpecSummary(props.visit, localized))
const quantity = computed(() => {
  const count = Number(props.visit.quantity)
  return Number.isSafeInteger(count) && count > 1 ? count : null
})
const scope = computed(() => toPlainText(props.visit.supplierFulfillRemark))
const snapshot = computed(() => props.visit.packageDetail?.packageSnapshot)
const notice = computed(() => localized(snapshot.value?.bookingNoticeI18n))
const contents = computed(() => localized(snapshot.value?.serviceContentI18n))
const includedServices = computed(() => {
  const names = (items?: PackageItem[]) => Array.isArray(items)
    ? items.map((item) => localized(item?.spuNameI18n)).filter(Boolean)
    : []
  const bookedNames = names(snapshot.value?.items)
  return [...new Set(bookedNames.length ? bookedNames : names(props.visit.packageDetail?.packageItems))]
})
</script>

<style scoped>
.supplier-visit-summary {
  min-width: 0;
  border: 1px solid #b8ded7;
  border-radius: 1rem;
  background: #eff9f7;
  color: #142a3b;
  overflow-wrap: anywhere;
}
.supplier-visit-summary__body { padding: 1rem 1.125rem; }
.supplier-visit-summary__ordinal { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.25rem 0.75rem; }
.supplier-visit-summary__ordinal h2 { margin: 0; font-size: 1.5rem; font-weight: 750; line-height: 1.25; }
.supplier-visit-summary__ordinal span, .supplier-visit-summary__service span { color: #3a555c; font-size: .875rem; }
.supplier-visit-summary__service { margin-block-start: .75rem; padding-block-start: .75rem; border-block-start: 1px solid #b8ded7; }
.supplier-visit-summary__service p { margin: .125rem 0 0; font-size: 1.125rem; font-weight: 700; }
.supplier-visit-summary__facts { display: grid; gap: .75rem 1rem; margin: .875rem 0 0; }
.supplier-visit-summary__facts dt, .supplier-visit-summary__instructions dt { color: #3a555c; font-size: .8125rem; font-weight: 650; }
.supplier-visit-summary__facts dd, .supplier-visit-summary__instructions dd { margin: .125rem 0 0; font-size: .875rem; line-height: 1.5; }
.supplier-visit-summary__instructions { margin: 0 1.125rem 1rem; }
.supplier-visit-summary__instructions summary {
  display: flex;
  min-height: 2.75rem;
  align-items: center;
  justify-content: space-between;
  gap: .5rem;
  padding: .625rem .875rem;
  border: 1px solid #287c71;
  border-radius: .625rem;
  background: #f8fdfc;
  color: #075a54;
  font-size: .875rem;
  font-weight: 700;
  cursor: pointer;
  list-style: none;
}
.supplier-visit-summary__instructions summary::-webkit-details-marker { display: none; }
.supplier-visit-summary__instructions summary:focus-visible { outline: 2px solid #075a54; outline-offset: -3px; }
.supplier-visit-summary__instructions summary svg {
  width: 1.125rem;
  height: 1.125rem;
  flex: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  fill: none;
}
.supplier-visit-summary__instructions[open] summary svg { transform: rotate(180deg); }
.supplier-visit-summary__instructions dl { display: grid; gap: .75rem; margin: .75rem 0 0; padding-inline: .25rem; }
.supplier-visit-summary__instructions ul { margin: 0; padding-inline-start: 1.25rem; }
</style>
