<template>
  <div class="h5-detail-page h5-package-detail-page">
    <header class="h5-detail-topbar">
      <button
        class="h5-detail-topbar__back"
        type="button"
        :aria-label="t('client.home.packages.detailBack')"
        @click="emit('back')"
      >
        <van-icon name="arrow-left" aria-hidden="true" />
      </button>
      <p class="h5-detail-topbar__title">{{ t('client.header.nav.packages') }}</p>
      <div class="h5-detail-topbar__actions">
        <button
          class="h5-detail-topbar__cart"
          type="button"
          :aria-label="t('client.header.nav.cart')"
          @click="emit('cart')"
        >
          <van-icon name="cart-o" aria-hidden="true" />
          <span v-if="cartCount">{{ cartCount > 99 ? '99+' : cartCount }}</span>
        </button>
      </div>
    </header>

    <main class="h5-detail-main">
      <section v-if="loading || missing || !view" class="h5-detail-card h5-package-state" :aria-busy="loading">
        <p role="status">
          {{ t(loading ? 'client.productDetail.loading' : 'client.home.packages.unavailable') }}
        </p>
      </section>

      <template v-else>
        <DetailGallery
          :images="view.images"
          :title="view.title"
          :index="selectedImageIndex"
          placeholder-icon="wap-home-o"
          @change="emit('image-change', $event)"
        />

        <div class="h5-package-trust">
          <span><van-icon name="shield-o" />{{ t('client.productDetail.trust.professional') }}</span>
          <span><van-icon name="calendar-o" />{{ t('client.productDetail.trust.flexible') }}</span>
          <span><van-icon name="passed" />{{ t('client.productDetail.trust.clearPricing') }}</span>
        </div>

        <section class="h5-detail-card h5-detail-card--summary">
          <div class="h5-detail-card__title-row">
            <h1>{{ view.title }}</h1>
            <strong v-if="view.saleAmount !== null">{{ formatAed(view.saleAmount) }}</strong>
          </div>
          <p v-if="view.visitCount || view.validityDays" class="h5-package-per-visit">
            <template v-if="view.visitCount">{{ t('client.home.packages.cardVisits', view.visitCount) }}</template>
            <template v-if="view.visitCount && view.validityDays">, </template>
            <template v-if="view.validityDays">{{ t('client.home.packages.validDays', { days: view.validityDays }) }}</template>
          </p>
          <div class="h5-package-price-meta">
            <span>{{ t(view.campaign ? 'client.home.packages.campaignPrice' : 'client.home.packages.dealPrice') }}</span>
            <del v-if="view.original">
              {{ t('client.home.packages.detailOriginalPrice') }} AED {{ view.original }}
            </del>
            <strong v-if="view.save">{{ view.save }}</strong>
          </div>
          <p v-if="view.campaign" class="h5-package-price-meta h5-package-campaign-note">
            <span v-if="view.campaign.name">{{ view.campaign.name }}</span>
            <strong>{{ t('client.home.packages.campaignSavings', { price: formatAed(view.campaign.savings) }) }}</strong>
          </p>
          <p v-if="view.saleAmount !== null && view.visitCount > 1" class="h5-package-per-visit">
            {{ t('h5.productDetail.perVisit', { price: formatAed(view.saleAmount / view.visitCount) }) }}
          </p>
          <div v-if="!priceReady" class="package-price-status" :class="{ 'is-error': !!priceError }" :aria-busy="priceLoading" role="status">
            <span>{{ priceLoading ? t('client.home.packages.priceLoading') : priceError || t('client.home.packages.chooseSkuRequired') }}</span>
            <button v-if="priceError" type="button" @click="emit('retry-price')">{{ t('client.home.packages.retryPrice') }}</button>
          </div>
          <div class="h5-detail-card__heading">
            <h3>{{ t('client.productDetail.includesTitle') }}</h3>
          </div>
          <PackageContentPreview v-if="view.items.length">
            <div class="h5-attach-list h5-package-service-list">
              <div v-for="item in view.items" :key="item.id" class="h5-attach-item">
                <div class="h5-attach-item__meta">
                  <strong>{{ item.name }}</strong>
                  <span v-if="item.selectionSummary">{{ item.selectionSummary }}</span>
                </div>
                <strong class="h5-package-service-times">{{ item.times }}</strong>
              </div>
            </div>
          </PackageContentPreview>
          <p v-else class="h5-detail-card__empty">{{ t('client.productDetail.emptyDesc') }}</p>
          <div class="h5-detail-card__heading">
            <h3>{{ t('h5.productDetail.packageOrderSummary') }}</h3>
          </div>
          <p class="h5-package-booking-note">{{ t('client.home.packages.visitLater') }}</p>
          <dl v-if="priceReady" class="h5-package-price-breakdown">
            <template v-if="view.campaign">
              <div>
                <dt>{{ t('client.home.packages.basePriceBeforeCampaign') }}</dt>
                <dd>{{ formatAed(view.campaign.basePackagePrice) }}</dd>
              </div>
              <div class="h5-package-price-breakdown__discount">
                <dt>{{ t('client.home.packages.campaignDiscount') }}</dt>
                <dd>{{ formatAed(-view.campaign.savings) }}</dd>
              </div>
            </template>
            <div>
              <dt>{{ t('client.home.packages.subtotal') }}</dt>
              <dd>{{ formatAed(view.saleAmount) }}</dd>
            </div>
            <div>
              <dt>{{ t('client.productDetail.booking.vat') }}</dt>
              <dd>{{ formatAed(summaryVat) }}</dd>
            </div>
            <div class="h5-package-price-breakdown__total">
              <dt>{{ t('client.productDetail.booking.total') }}</dt>
              <dd>{{ formatAed(summaryTotal) }}</dd>
            </div>
          </dl>
        </section>

        <DetailContentTabs package-terms>
          <template #description>
            <div v-if="view.descHtml" class="h5-detail-html" v-html="view.descHtml" />
            <p v-else class="h5-detail-card__empty">{{ t('client.productDetail.emptyDesc') }}</p>
          </template>
          <template #includes>
            <PackageContentPreview v-if="view.aboutHtml" key="includes">
              <div class="h5-detail-html" v-html="view.aboutHtml" />
            </PackageContentPreview>
            <p v-else class="h5-detail-card__empty">{{ t('client.productDetail.emptyDesc') }}</p>
          </template>
          <template #notice>
            <PackageContentPreview v-if="view.noticeHtml" key="notice">
              <div class="h5-detail-html" v-html="view.noticeHtml" />
            </PackageContentPreview>
            <p v-else class="h5-detail-card__empty">{{ t('client.productDetail.emptyDesc') }}</p>
          </template>
          <template #reviews>
            <div class="h5-detail-card__review-head">
              <div class="h5-detail-card__heading h5-detail-card__heading--compact">
                <span />
                <h3>{{ t('client.productDetail.reviewsTitle') }}</h3>
              </div>
            </div>
            <p class="h5-detail-card__empty">
              <strong>{{ t('client.productDetail.emptyReviews') }}</strong><br />
              {{ t('client.productDetail.emptyReviewsHint') }}
            </p>
          </template>
        </DetailContentTabs>

      </template>
    </main>

    <footer v-if="view && !loading" class="h5-detail-bottom">
      <div class="h5-detail-bottom__bar">
        <div class="h5-detail-bottom__summary">
          <div>
            <span>{{ t('client.productDetail.booking.total') }}</span>
            <strong>{{ formatAed(summaryTotal) }}</strong>
          </div>
        </div>
        <div class="h5-detail-bottom__actions">
          <button
            class="h5-detail-bottom__cart"
            type="button"
            :disabled="!canOpenOptions"
            aria-haspopup="dialog"
            @click="openOptions('cart')"
          >
            <van-icon name="cart-o" aria-hidden="true" />
            <span>{{ t('client.productDetail.booking.addToCart') }}</span>
          </button>
          <button
            class="h5-detail-bottom__submit"
            type="button"
            :disabled="!canOpenOptions"
            aria-haspopup="dialog"
            @click="openOptions('checkout')"
          >
            {{ t('client.serviceList.card.bookNow') }}
          </button>
        </div>
      </div>
    </footer>

    <BookingOptionsSheet
      v-if="view"
      v-model:show="optionsOpen"
      :title="t('h5.productDetail.bookingOptions')"
      :subtitle="view.title"
      :image="view.images[selectedImageIndex] || view.images[0]"
    >
      <PackageSharedSpecs
        v-if="view.hasSharedSpecs"
        class="h5-package-sheet__shared"
        :groups="view.sharedGroups"
        :separate="view.separateSpecs"
        :disabled="selectionLocked"
        @select="(typeKey, valueKey) => emit('select-shared-spec', typeKey, valueKey)"
        @toggle-separate="emit('toggle-separate-specs')"
      />
      <div v-if="view.items.length" class="h5-package-sheet__services">
        <section v-for="item in view.items" :key="item.id" class="h5-package-sheet__service">
          <header class="h5-package-sheet__service-header">
            <h3>{{ item.name }}</h3>
            <strong class="h5-package-service-times">{{ item.times }}</strong>
          </header>
          <p v-if="item.sharedSummary" class="h5-package-sheet__selection">{{ t('client.home.packages.sharedApplied', { specs: item.sharedSummary }) }}</p>
          <div v-else-if="!item.groups.length" class="h5-booking-fixed-option">
            <van-icon name="checked" aria-hidden="true" />
            <span>{{ item.spec || t('h5.productDetail.includedInPackage') }}</span>
          </div>
          <div v-if="item.groups.length" class="package-sku-groups">
            <div v-for="group in item.groups" :key="group.id">
              <p class="package-sku-group__label">{{ group.label }}</p>
              <div class="package-sku-options" role="group" :aria-label="group.label">
                <button
                  v-for="option in group.options"
                  :key="option.id"
                  type="button"
                  class="package-sku-option"
                  :class="{ 'is-selected': group.selectedId === option.id }"
                  :aria-pressed="group.selectedId === option.id"
                  :disabled="selectionLocked || option.disabled"
                  @click="emit('select-spec', item.id, group.id, option.id)"
                >{{ option.label }}</button>
              </div>
            </div>
          </div>
        </section>
      </div>
      <p class="h5-package-sheet__note">
        <van-icon name="calendar-o" aria-hidden="true" />
        <span>{{ t('h5.productDetail.firstPackageVisit') }}</span>
      </p>

      <template #footer>
        <div class="h5-package-sheet__total" aria-live="polite">
          <span>{{ t('client.productDetail.booking.total') }}</span>
          <strong>{{ formatAed(sheetAction === 'cart' ? view?.total ?? null : summaryTotal) }}</strong>
        </div>
        <div v-if="!priceReady" class="package-price-status h5-package-sheet__status" :class="{ 'is-error': !!priceError }" role="status">
          <span>{{ priceLoading ? t('client.home.packages.priceLoading') : priceError || t('client.home.packages.chooseSkuRequired') }}</span>
          <button v-if="priceError" type="button" @click="emit('retry-price')">{{ t('client.home.packages.retryPrice') }}</button>
        </div>
        <button class="h5-package-sheet__action" type="button" :disabled="!canSubmitOptions" @click="confirmOptions">
          {{ t(sheetAction === 'cart' ? 'client.productDetail.booking.addToCart' : 'h5.productDetail.continueBooking') }}
        </button>
      </template>
    </BookingOptionsSheet>
  </div>
</template>

<script lang="ts">
import type { SharedSpecGroup } from '@/modules/client/utils/package-shared-specs'

export type PackageBookingMode = 'cart' | 'checkout'

export interface PackageDetailView {
  title: string
  tags: string[]
  mark: string
  category: string
  visits: string
  visitCount: number
  descHtml: string
  aboutHtml: string
  noticeHtml: string
  saleAmount: number | null
  original: string
  perVisit: string
  save: string
  campaign: { name: string; basePackagePrice: number; savings: number } | null
  validDays: string
  validityDays: number
  vat: number | null
  total: number | null
  images: string[]
  hasSharedSpecs: boolean
  separateSpecs: boolean
  sharedGroups: Array<SharedSpecGroup & { serviceNames: string }>
  items: Array<{
    id: string
    name: string
    spec: string
    times: string
    sharedSummary: string
    selectionSummary: string
    groups: Array<{
      id: string
      label: string
      selectedId: string
      options: Array<{ id: string; label: string; disabled: boolean }>
    }>
    selectedSkuId: string
  }>
}
</script>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Icon as VanIcon } from 'vant'
import PackageContentPreview from '@/modules/client/components/PackageContentPreview.vue'
import PackageSharedSpecs from '@/modules/client/components/PackageSharedSpecs.vue'
import BookingOptionsSheet from './BookingOptionsSheet.vue'
import DetailContentTabs from './DetailContentTabs.vue'
import DetailGallery from './DetailGallery.vue'
const props = defineProps<{
  view: PackageDetailView | null
  loading: boolean
  missing: boolean
  busy: boolean
  priceReady: boolean
  priceLoading: boolean
  priceError: string
  selectionLocked: boolean
  resumeOptions?: PackageBookingMode
  selectedImageIndex: number
  cartCount: number
  summaryVat: number | null
  summaryTotal: number | null
}>()

const emit = defineEmits<{
  back: []
  cart: []
  'image-change': [index: number]
  'add-to-cart': []
  checkout: []
  'select-spec': [itemId: string, typeKey: string, valueKey: string]
  'retry-price': []
  'select-shared-spec': [typeKey: string, valueKey: string]
  'toggle-separate-specs': []
}>()

const { t } = useI18n()
const optionsOpen = ref(false)
const sheetAction = ref<PackageBookingMode>('checkout')
let resumedOptions: PackageBookingMode | undefined
const canOpenOptions = computed(() => !!props.view && !props.loading && !props.missing && !props.selectionLocked)
const canSubmitOptions = computed(() =>
  canOpenOptions.value && props.priceReady && !props.busy,
)
const formatAed = (value: number | null) => value == null ? '—' : `AED ${value.toFixed(2)}`

function openOptions(action: PackageBookingMode) {
  if (!canOpenOptions.value) return
  sheetAction.value = action
  optionsOpen.value = true
}

function confirmOptions() {
  if (!optionsOpen.value || !canSubmitOptions.value) return
  optionsOpen.value = false
  if (sheetAction.value === 'cart') emit('add-to-cart')
  else emit('checkout')
}

watch(() => props.loading, (loading) => {
  if (!loading) return
  resumedOptions = undefined
  optionsOpen.value = false
})
watch([() => props.resumeOptions, canOpenOptions], ([action, available]) => {
  if (!action) resumedOptions = undefined
  if (action && available && resumedOptions !== action) {
    resumedOptions = action
    openOptions(action)
  }
}, { immediate: true })
</script>

<style scoped lang="scss" src="../styles/product-detail.scss"></style>

<style scoped lang="scss">
.h5-package-trust {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem 0.875rem;
}

.h5-package-trust > span {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--hourx-client-muted);
  font-size: 0.75rem;
  line-height: 1.4;
}

.h5-package-trust :deep(.van-icon) {
  color: var(--hourx-client-accent-ink);
  font-size: 1rem;
}

.h5-package-state {
  min-height: 240px;
  display: grid;
  place-items: center;
  color: var(--hourx-client-muted);
  font-size: 13px;
  text-align: center;
}

.h5-package-detail-page .h5-detail-main {
  max-width: 48rem;
}

.h5-package-per-visit {
  margin: 0.375rem 0 0;
  color: var(--hourx-client-muted);
  font-size: 0.75rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.h5-package-price-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  margin-top: 8px;
  color: var(--hourx-client-muted);
  font-size: 0.75rem;

  del {
    color: var(--hourx-client-muted);
  }

  strong {
    color: var(--hourx-client-accent-ink);
    font-weight: 700;
  }
}

.h5-package-campaign-note {
  margin: 0.375rem 0 0;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.h5-package-booking-note {
  margin: 0.375rem 0 0;
  color: var(--hourx-client-muted);
  font-size: 0.75rem;
  line-height: 1.6;
}

.h5-package-detail-page .h5-detail-card--summary > .h5-detail-card__heading {
  margin-top: 1.125rem;
  padding-top: 0;
  border-top: 0;
}

.h5-package-detail-page .h5-detail-card__heading h3 {
  font-size: 1.1875rem;
  font-weight: 700;
}

.h5-package-service-list {
  gap: 0;
  margin-top: 0.25rem;
}

.h5-package-service-list .h5-attach-item {
  align-items: flex-start;
  flex-wrap: nowrap;
  gap: 0.5rem;
  padding: 0.625rem 0;
  border: 0;
  border-radius: 0;
}

.h5-package-service-list .h5-attach-item + .h5-attach-item {
  border-top: 1px solid var(--hourx-client-border);
}

.h5-attach-item__meta {
  min-width: 0;
  overflow-wrap: anywhere;
}

.h5-package-service-times {
  max-width: 40%;
  color: var(--hourx-client-text);
  font-size: 0.75rem;
  text-align: end;
  overflow-wrap: anywhere;
}

.h5-package-sheet__shared {
  margin-top: 0;
}

.h5-package-sheet__services {
  display: grid;
  gap: 0.625rem;
}

.h5-package-sheet__service {
  min-width: 0;
  padding: 0.75rem;
  border: 1px solid var(--hourx-client-border);
  border-radius: 0.75rem;
}

.h5-package-sheet__service-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.625rem;
}

.h5-package-sheet__service-header h3 {
  flex: 1;
  min-width: 0;
  margin: 0;
  color: var(--hourx-client-text);
  font-size: 0.875rem;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.h5-package-sheet__selection {
  margin: 0 0 0.5rem;
  color: var(--hourx-client-muted);
  font-size: 0.75rem;
  overflow-wrap: anywhere;
}

.h5-package-sheet__note {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  margin: 0.875rem 0 0;
  padding: 0.8125rem;
  border-radius: 0.625rem;
  background: #f1eee7;
  color: var(--hourx-client-muted);
  font-size: 0.75rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.h5-package-sheet__note :deep(.van-icon) {
  flex: none;
  color: var(--hourx-client-accent-ink);
  font-size: 1.125rem;
}

.h5-package-sheet__voucher {
  margin-top: 0.875rem;
}

.h5-package-sheet__total {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
  color: var(--hourx-client-muted);
  font-size: 0.8125rem;
}

.h5-package-sheet__total strong {
  color: var(--hourx-client-text);
  font-size: 1.375rem;
  font-weight: 750;
  white-space: nowrap;
}

.h5-package-sheet__status {
  margin: 0 0 0.5rem;
}

.h5-package-sheet__action {
  width: 100%;
  min-height: 3rem;
  padding: 0.5rem 0.75rem;
  border: 0;
  border-radius: 0.75rem;
  background: var(--hourx-client-text);
  color: #fff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.h5-package-sheet__action:disabled {
  opacity: 0.55;
  cursor: default;
}

.h5-package-sheet__action:focus-visible,
.package-sku-option:focus-visible {
  outline: 2px solid #086946;
  outline-offset: 2px;
}

.package-sku-groups {
  display: grid;
  gap: 10px;
  margin-top: 8px;
}

.package-sku-group__label {
  margin: 0 0 6px;
  color: var(--hourx-client-muted);
  font-size: 12px;
  line-height: 1.4;
}

.package-sku-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.package-sku-option {
  max-width: 100%;
  min-height: 2.75rem;
  border: 1px solid var(--hourx-client-border);
  background: #fff;
  border-radius: 999px;
  padding: 0.5rem 0.75rem;
  color: var(--hourx-client-text);
  font: inherit;
  font-size: 0.8125rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.package-sku-option.is-selected {
  border-color: var(--hourx-client-text);
  background: #f1eee7;
  font-weight: 650;
}

.package-sku-option:disabled { opacity: .6; }
.package-price-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  color: var(--hourx-client-muted);
  font-size: 12px;
  line-height: 1.5;
}
.package-price-status.is-error { color: #a23928; }
.package-price-status button {
  padding: 5px 10px;
  color: var(--hourx-brand);
  background: #fff;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  font: inherit;
}

.h5-package-price-breakdown {
  display: grid;
  gap: 12px;
  margin: 16px 0 0;
  color: var(--hourx-client-muted);
  font-size: 12px;

  > div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }

  dt {
    min-width: 0;
  }

  dd {
    margin: 0;
    color: var(--hourx-client-text);
    font-weight: 700;
    white-space: nowrap;
  }

  .h5-package-price-breakdown__discount dd {
    color: var(--hourx-client-accent-ink);
  }
}

.h5-package-price-breakdown__total {
  padding-top: 12px;
  border-top: 1px solid var(--hourx-client-border);
  color: var(--hourx-client-text);
  font-weight: 700;
}

.h5-detail-bottom__cart:disabled {
  opacity: 0.7;
}
</style>
