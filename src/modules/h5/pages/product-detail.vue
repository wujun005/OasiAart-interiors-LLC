<template>
  <div class="h5-detail-page">
    <header class="h5-detail-topbar">
      <button class="h5-detail-topbar__back" type="button" :aria-label="t('h5.common.back')" @click="handleBack">
        <van-icon name="arrow-left" aria-hidden="true" />
      </button>
      <p class="h5-detail-topbar__title">{{ t("client.productDetail.pageTitle") }}</p>
      <div class="h5-detail-topbar__actions">
        <button
          class="h5-detail-topbar__cart"
          type="button"
          :aria-label="t('client.header.nav.cart')"
          @click="router.push({ name: 'h5-cart' })"
        >
          <van-icon name="cart-o" aria-hidden="true" />
          <span v-if="cartCount">{{ cartCount > 99 ? "99+" : cartCount }}</span>
        </button>
      </div>
    </header>

    <main class="h5-detail-main">
      <DetailGallery
        :key="spuId"
        :images="galleryImages"
        :title="displayTitle"
        :index="selectedImageIndex"
        @change="selectedImageIndex = $event"
      />

      <section class="h5-detail-card h5-detail-card--summary">
        <div class="h5-detail-card__title-row">
          <h1>{{ displayTitle }}</h1>
          <div v-if="freeQuote" class="h5-detail-card__price">
            <strong><ZeroPrice :original="skuPrice?.originalPrice" stack /></strong>
          </div>
          <div v-else-if="displayStartingPrice !== null" class="h5-detail-card__price">
            <s v-if="startingPriceStrike !== null">{{ formatAed(startingPriceStrike) }}</s>
            <strong>{{ t('h5.productDetail.fromPrice', { price: formatAed(displayStartingPrice) }) }}</strong>
          </div>
        </div>
        <div v-if="productTags.length" class="biz-tags">
          <span v-for="tag in productTags" :key="tag">{{ tag }}</span>
        </div>
        <div class="h5-detail-card__meta-row">
          <div class="h5-detail-card__rating" v-if="averageRating > 0">
            <van-rate
              :model-value="averageRating"
              allow-half
              readonly
              size="12"
              color="#fbbf24"
            />
            <span>{{
              t("h5.productDetail.reviewCount", { count: reviewCount })
            }}</span>
          </div>
          <span v-else>{{
            t("h5.productDetail.reviewCount", { count: 0 })
          }}</span>
          <template v-if="soldCount > 0">
            <span class="h5-detail-card__meta-separator" />
            <span>{{
              t("h5.productDetail.soldCount", { count: soldCount })
            }}</span>
          </template>
        </div>
      </section>

      <section
        v-if="productDetail && (bookingSpecGroups.length || bookingAttachGroups.length)"
        ref="bookingSection"
        class="h5-detail-card h5-detail-card--booking"
        aria-labelledby="h5-booking-heading"
      >
        <h2 id="h5-booking-heading">{{ t("client.productDetail.booking.chooseTitle") }}</h2>
        <div class="h5-booking-groups">
          <div
            v-for="group in visibleSpecGroups"
            :key="group.typeId"
            class="h5-booking-group"
          >
            <p class="h5-booking-group__label">{{ group.label }}</p>
            <div v-if="group.options.length === 1 && selectedSpecValues[group.typeId] === group.options[0]?.id" class="h5-booking-fixed-option">
              <van-icon name="checked" aria-hidden="true" />
              <div>
                <span v-if="group.options[0]">{{ bookingOptionLabel(group.options[0]) }}</span>
                <small v-if="group.options[0]?.remark" class="h5-booking-option__remark">{{ group.options[0].remark }}</small>
              </div>
            </div>
            <div v-else class="h5-booking-group__options" role="group" :aria-label="group.label">
              <button
                v-for="option in group.options"
                :key="`${group.typeId}-${option.id}`"
                class="h5-booking-option"
                :class="{
                  'h5-booking-option--active':
                    selectedSpecValues[group.typeId] === option.id,
                }"
                type="button"
                :aria-pressed="selectedSpecValues[group.typeId] === option.id"
                :disabled="optionsSubmitting"
                @click="selectSpecValue(group.typeId, option.id)"
              >
                <span class="h5-booking-option__name">{{ bookingOptionLabel(option) }}</span>
                <small v-if="option.remark" class="h5-booking-option__remark">
                  {{ option.remark }}
                </small>
              </button>
            </div>
          </div>

          <details v-if="bookingAttachGroups.length" class="h5-booking-addons" open>
            <summary>
              <span>
                <strong>{{ attachModuleTitle || t("client.productDetail.booking.addOnsTitle") }}</strong>
                <small>{{ attachModuleDesc || t("client.productDetail.booking.addOnsHint") }}</small>
              </span>
              <van-icon name="arrow-down" />
            </summary>
            <div
              v-for="group in bookingAttachGroups"
              :key="group.typeId"
              class="h5-booking-group"
            >
              <p class="h5-booking-group__label">{{ group.label }}</p>
              <div class="h5-attach-list">
                <div
                  v-for="option in group.options"
                  :key="`${group.typeId}-${option.id}`"
                  class="h5-attach-item"
                >
                  <div class="h5-attach-item__meta">
                    <strong>{{ option.label }}</strong>
                    <span>
                      {{
                        t("client.productDetail.booking.attachUnitPrice", {
                          price: option.price.toFixed(2),
                          unit:
                            option.unit ||
                            t("client.productDetail.booking.attachUnitFallback"),
                        })
                      }}
                    </span>
                  </div>
                  <div class="h5-attach-item__stepper">
                    <button
                      type="button"
                      :aria-label="t('h5.productDetail.decreaseAddOn', { name: option.label })"
                      :disabled="optionsSubmitting || !(attachQuantities[option.id] || 0)"
                      @click="decreaseAttachQty(option.id)"
                    >
                      -
                    </button>
                    <span>{{ attachQuantities[option.id] || 0 }}</span>
                    <button
                      type="button"
                      :aria-label="t('h5.productDetail.increaseAddOn', { name: option.label })"
                      :disabled="optionsSubmitting"
                    @click="increaseAttachQty(option.id)"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </details>
        </div>
      </section>

      <DetailContentTabs>
        <template #description>
          <p v-if="isLoading">{{ t("client.productDetail.loading") }}</p>
          <div
            v-else-if="serviceDescriptionHtml"
            class="h5-detail-html"
            v-html="serviceDescriptionHtml"
          />
          <p v-else class="h5-detail-card__empty">
            {{ t("client.productDetail.emptyDesc") }}
          </p>
        </template>
        <template #includes>
          <div
            v-if="serviceContentHtml"
            class="h5-detail-html"
            v-html="serviceContentHtml"
          />
          <p v-else class="h5-detail-card__empty">
            {{ t("client.productDetail.emptyDesc") }}
          </p>
        </template>
        <template #notice>
          <div
            v-if="bookingNoticeHtml"
            class="h5-detail-html"
            v-html="bookingNoticeHtml"
          />
          <p v-else class="h5-detail-card__empty">
            {{ t("client.productDetail.emptyDesc") }}
          </p>
        </template>
        <template #reviews>
          <div class="h5-detail-card__review-head">
            <div class="h5-detail-card__heading h5-detail-card__heading--compact">
              <span />
              <h3>{{ t("client.productDetail.reviewsTitle") }}</h3>
            </div>
            <div class="h5-detail-card__review-summary" v-if="averageRating > 0">
              <van-rate
                :model-value="averageRating"
                allow-half
                readonly
                size="12"
                color="#fbbf24"
              />
              <strong>{{ averageRating.toFixed(1) }}</strong>
              <span>{{
                t("h5.productDetail.reviewCount", { count: reviewCount })
              }}</span>
            </div>
          </div>
          <div v-if="visibleReviewItems.length" class="h5-review-list">
            <article
              v-for="item in visibleReviewItems"
              :key="`${item.commenter}-${item.commentTime}-${item.content}`"
              class="h5-review-card"
            >
              <div class="h5-review-card__head">
                <div class="h5-review-card__user">
                  <span class="h5-review-card__avatar">{{
                    item.avatarText
                  }}</span>
                  <strong>{{ item.commenter }}</strong>
                </div>
                <span class="h5-review-card__time" v-if="item.commentTime">{{
                  item.commentTime
                }}</span>
              </div>
              <van-rate
                :model-value="item.rating"
                readonly
                size="12"
                color="#fbbf24"
              />
              <p>{{ item.content }}</p>
            </article>
          </div>
          <p v-else class="h5-detail-card__empty">
            <strong>{{ t("client.productDetail.emptyReviews") }}</strong><br />
            {{ t("client.productDetail.emptyReviewsHint") }}
          </p>
          <button
            v-if="reviewItems.length > 3"
            class="h5-review-list__toggle"
            type="button"
            :aria-expanded="reviewsExpanded"
            @click="reviewsExpanded = !reviewsExpanded"
          >
            {{
              reviewsExpanded
                ? t("client.productDetail.showFewerReviews")
                : t("client.productDetail.viewAllReviews", { count: reviewItems.length })
            }}
            <van-icon :name="reviewsExpanded ? 'arrow-up' : 'arrow-down'" />
          </button>
        </template>
      </DetailContentTabs>

      <a class="h5-detail-support" :href="supportLink" target="_blank" rel="noopener noreferrer">
        <van-icon name="chat-o" aria-hidden="true" />
        {{ t('h5.productDetail.support') }}
      </a>
    </main>

    <footer class="h5-detail-bottom">
      <div v-if="quoteFailed" class="h5-detail-quote-status" role="status">
        <span>{{ t("h5.productDetail.bookingPriceFailed") }}</span>
        <button type="button" @click="retryQuote">{{ t("client.home.packages.retryPrice") }}</button>
      </div>
      <p v-else-if="productDetail && skuAvailabilityReady && !skuOffered" class="h5-detail-quote-status" role="status">
        {{ t("client.productDetail.booking.skuUnavailable") }}
      </p>
      <p v-if="bookingError" class="h5-booking-error" role="alert">{{ bookingError }}</p>
      <div class="h5-detail-bottom__bar">
        <div class="h5-detail-bottom__summary" aria-live="polite">
          <div>
            <span v-if="selectedSpecSummary" class="h5-detail-selection" :title="selectedSpecSummary">{{ selectedSpecSummary }}</span>
            <span v-else>{{ t(detailPrice.label) }}</span>
            <small v-if="skuQuoteLoading">{{ t("client.home.packages.priceLoading") }}</small>
            <strong v-else-if="quoteFailed || (skuAvailabilityReady && !skuOffered)">
              {{ displayStartingPrice === null ? t("client.serviceList.card.priceConsult") : "—" }}
            </strong>
            <strong v-else-if="freeQuote"><ZeroPrice :original="skuPrice?.totalOriginalPriceWithTax" /></strong>
            <strong v-else :aria-label="detailPrice.amount === null ? undefined : `${t(detailPrice.label)} ${formatAed(detailPrice.amount)}`">
              {{ detailPrice.amount === null ? (productDetail ? t("client.serviceList.card.priceConsult") : "—") : formatAed(detailPrice.amount) }}
            </strong>
            <small v-if="freeQuote">{{ t('client.orderConfirm.summary.noPayment') }}</small>
            <small v-else-if="!skuQuoteLoading && !quoteFailed && (detailPrice.hint || savedAmount !== null)">
              {{ detailPrice.hint }}<b v-if="savedAmount !== null">{{ detailPrice.hint ? " · " : "" }}{{ t("client.home.packages.save", { price: savedAmount.toFixed(2) }) }}</b>
            </small>
          </div>
        </div>
        <div class="h5-detail-bottom__actions">
          <button
            class="h5-detail-bottom__cart"
            type="button"
            :disabled="!canStartBooking"
            @click="startBooking('cart')"
          >
            <van-icon name="cart-o" aria-hidden="true" />
            <span>{{ t("client.productDetail.booking.addToCart") }}</span>
          </button>
          <button
            class="h5-detail-bottom__submit"
            type="button"
            :disabled="!canStartBooking"
            @click="startBooking('book')"
          >
            {{ optionsSubmitting ? t("client.profile.actions.submitting") : t("h5.serviceList.bookNow") }}
          </button>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import ZeroPrice from "@/modules/client/components/ZeroPrice.vue"
import { computed, onMounted, onScopeDispose, ref, watch } from "vue"
import { bizTagLabels } from "@/modules/client/utils/biz-tag"
import { attachShownAt } from "@/modules/client/utils/order-addons"
import { trackViewContent } from "@/modules/client/utils/metaPixel"
import { useI18n } from "vue-i18n"
import { useRoute, useRouter } from "vue-router"
import DetailContentTabs from '@/modules/h5/components/DetailContentTabs.vue'
import DetailGallery from '@/modules/h5/components/DetailGallery.vue'
import {
  createOrder,
  getProductDetail,
  getProductSku,
} from "@/modules/client/api"
import { useCart } from "@/modules/client/composables/useCart"
import { pickContentList, pickContentText } from "@/modules/client/locales/supported"
import { localizeOrderText } from "@/modules/client/utils/order-localization"
import { setClientLocale } from "@/modules/client/locales"
import { normalizeRichTextHtml } from "@/modules/client/utils/richText"
import {
  isOfferedSku,
  loadValidSkuKeys,
  reconcileSkuSelection,
  skuOptionShown,
  skuSelectionOffered,
} from "@/modules/client/utils/sku-availability"
import { formatCreatedAt } from "@/modules/client/utils/order-date-time"
import { formatContactName } from "@/modules/client/utils/order-localization"
import { clearStoredAuthState, getStoredAuthSnapshot } from "@/utils/auth-state"
type I18nText = Record<string, string>
type I18nTextArray = Record<string, string[] | string>
type SpecValueI18nEntry = {
  remarkI18n?: I18nText
  [key: string]: string | number | I18nText | undefined
}

type ProductDetailRecord = {
  id?: number | string
  spuId?: number | string
  imageUrls?: string[]
  nameI18n?: I18nText
  tags?: Array<{ id?: number | string; name?: string; nameI18n?: Record<string, string> }>
  descI18n?: I18nText
  serviceContentI18n?: I18nTextArray
  serviceContentTextI18n?: I18nText
  bookingNoticeI18n?: I18nText
  attachModuleTitle?: string
  attachModuleDesc?: string
  specBindings?: Array<{
    specTypeId?: number | string
    specValueIds?: Array<number | string>
  }>
  specTypeNameI18n?: Record<string, I18nText>
  specTypePriced?: Record<string, number | string>
  specValueNameI18n?: Record<string, SpecValueI18nEntry>
  specValueRemarkI18n?: Record<string, I18nText>
  attachBindings?: Array<{
    attachTypeId?: number | string
    attachValueIds?: Array<number | string>
    displayMode?: number | string
  }>
  attachTypeNameI18n?: Record<string, I18nText>
  attachValueNameI18n?: Record<string, I18nText>
  attachValueUnitI18n?: Record<string, I18nText>
  reviewList?: Array<{
    rating?: number | string
    content?: string
    firstName?: string
    lastName?: string
    customerName?: string
    reviewerName?: string
    fullName?: string
    customerFullName?: string
    nickname?: string
    displayName?: string
    userName?: string
    name?: string
    commenter?: string
    avatarUrl?: string | null
    commentTime?: string
    user?: {
      firstName?: string
      lastName?: string
      name?: string
      nickname?: string
    }
  }>
  minPrice?: number | string
  price?: number | string
  soldCount?: number | string
  saleCount?: number | string
  salesCount?: number | string
  orderCount?: number | string
  reviewCount?: number | string
  commentCount?: number | string
  rating?: number | string
  ratingAvg?: number | string
  ratingAverage?: number | string
  [key: string]: unknown
}

type ProductSkuPayload = {
  spuId: number | string
  specValueIds: Array<number | string>
  attachItems: Array<{
    attachValueId: number | string
    quantity: number
  }>
}

type ProductSkuRecord = {
  valid?: unknown
  skuId?: number | string
  originalPrice?: number | string
  price?: number | string
  totalOriginalPrice?: number | string
  totalPrice?: number | string
  totalOriginalPriceWithTax?: number | string
  totalPriceWithTax?: number | string
  payableWithTax?: number | string
  attachTotalPrice?: number | string
  attachTotalPriceWithTax?: number | string
  totalTaxPrice?: number | string
}

type RebookSpecSelection = {
  specTypeId: string
  specValueId: string
}

type RebookAttachSelection = {
  attachValueId: string
  quantity: number
}

type BookingSpecOption = { id: string; label: string; remark: string; price: number | null }
type BookingSpecGroup = {
  typeId: string
  label: string
  priced: boolean
  options: BookingSpecOption[]
}
type BookingAttachOption = {
  id: string
  label: string
  price: number
  unit: string
}
type BookingAttachGroup = {
  typeId: string
  label: string
  options: BookingAttachOption[]
}

const supportLink = 'https://wa.me/971502100284/?text=Hi%2C+I%E2%80%99m+interested+in+HourX+services.+Could+you+please+help+me%3F'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n({ useScope: "global" })

const isLoading = ref(false)
let productDetailRequest = 0
const reviewsExpanded = ref(false)
type BookingMode = "book" | "cart"
const optionsSubmitting = ref(false)
const bookingError = ref("")
const bookingSection = ref<HTMLElement | null>(null)
const skuQuoteLoading = ref(false)
const productDetail = ref<ProductDetailRecord | null>(null)
const quotedSku = ref<{ signature: string; price: ProductSkuRecord } | null>(null)
const selectedImageIndex = ref(0)
const selectedSpecValues = ref<Record<string, string>>({})
const validSkuKeys = ref<Set<string> | null>(null)
const availabilitySeq = ref(0)
const skuAvailabilityReady = computed(() => validSkuKeys.value != null)
const visibleSpecGroups = computed(() =>
  bookingSpecGroups.value
    .map((group, index) => ({
      ...group,
      options: group.options.filter((option) =>
        skuOptionShown(
          bookingSpecGroups.value,
          index,
          option.id,
          validSkuKeys.value,
        ),
      ),
    }))
    .filter((group) => group.options.length),
)
const skuOffered = computed(() =>
  skuSelectionOffered(
    bookingSpecGroups.value,
    selectedSpecValues.value,
    validSkuKeys.value,
  ),
)
const attachQuantities = ref<Record<string, number>>({})
const skuRequestSeq = ref(0)
const { cartCount } = useCart()

const pickI18nValue = (i18n?: I18nText, fallback = ""): string =>
  pickContentText(i18n, locale.value, fallback)

const pickI18nList = (i18n?: I18nTextArray): string[] =>
  pickContentList(i18n, locale.value)

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")

const legacyListToHtml = (items: string[]) =>
  items.length
    ? `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
    : ""

const getRouteQueryText = (key: string): string => {
  const raw = route.query[key]
  if (Array.isArray(raw)) {
    return typeof raw[0] === "string" ? raw[0].trim() : ""
  }
  return typeof raw === "string" ? raw.trim() : ""
}

const parseSpuId = (): string => {
  const fromParams = route.params.spuId
  if (typeof fromParams === "string" && fromParams.trim()) {
    return fromParams.trim()
  }
  if (
    Array.isArray(fromParams) &&
    typeof fromParams[0] === "string" &&
    fromParams[0].trim()
  ) {
    return fromParams[0].trim()
  }
  const fromQuery = route.query.spuId
  if (typeof fromQuery === "string" && fromQuery.trim()) {
    return fromQuery.trim()
  }
  if (
    Array.isArray(fromQuery) &&
    typeof fromQuery[0] === "string" &&
    fromQuery[0].trim()
  ) {
    return fromQuery[0].trim()
  }
  return ""
}

const parseRebookSpecSelections = (): RebookSpecSelection[] => {
  const raw = getRouteQueryText("specSelections")
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed
      .map((item) => {
        if (!item || typeof item !== "object") {
          return null
        }
        const specTypeId = String((item as any).specTypeId ?? "").trim()
        const specValueId = String((item as any).specValueId ?? "").trim()
        if (!specTypeId || !specValueId) {
          return null
        }
        return { specTypeId, specValueId }
      })
      .filter((item): item is RebookSpecSelection => Boolean(item))
  } catch {
    return []
  }
}

const parseRebookAttachSelections = (): RebookAttachSelection[] => {
  const raw = getRouteQueryText("attachSelections")
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed
      .map((item) => {
        if (!item || typeof item !== "object") {
          return null
        }
        const attachValueId = String((item as any).attachValueId ?? "").trim()
        const quantity = Math.max(0, Number((item as any).quantity ?? 0) || 0)
        if (!attachValueId || quantity <= 0) {
          return null
        }
        return { attachValueId, quantity }
      })
      .filter((item): item is RebookAttachSelection => Boolean(item))
  } catch {
    return []
  }
}

const resolveNumber = (value: unknown): number => {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    return 0
  }
  return numeric >= 0 ? numeric : 0
}

const resolveOptionalNumber = (value: unknown): number | null => {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    return null
  }
  return numeric >= 0 ? numeric : null
}

const normalizeIdForApi = (value: string): number | string => {
  const numeric = Number(value)
  return Number.isInteger(numeric) ? numeric : value
}

const spuId = computed(() => parseSpuId())
const rebookSpecSelections = computed(() => parseRebookSpecSelections())
const rebookAttachSelections = computed(() => parseRebookAttachSelections())

const rebookSpecSelectionMap = computed(() => {
  const map: Record<string, string> = {}
  rebookSpecSelections.value.forEach((item) => {
    map[item.specTypeId] = item.specValueId
  })
  return map
})

const rebookAttachSelectionMap = computed(() => {
  const map: Record<string, number> = {}
  rebookAttachSelections.value.forEach((item) => {
    map[item.attachValueId] = item.quantity
  })
  return map
})

const galleryImages = computed(() => {
  const raw = productDetail.value?.imageUrls
  const fromApi = Array.isArray(raw)
    ? Array.from(
        new Set(
          raw
            .filter(
              (item): item is string =>
                typeof item === "string" && item.trim().length > 0,
            )
            .map((item) => item.trim()),
        ),
      )
    : []
  return fromApi
})

const productTags = computed(() =>
  bizTagLabels(productDetail.value?.tags, locale.value),
)
const displayTitle = computed(() =>
  pickI18nValue(
    productDetail.value?.nameI18n,
    t("client.productDetail.fallbackTitle"),
  ),
)
const serviceDescriptionHtml = computed(() =>
  normalizeRichTextHtml(pickI18nValue(productDetail.value?.descI18n, "")),
)
const serviceContentHtml = computed(() => {
  const detail = productDetail.value
  const richText = pickI18nValue(detail?.serviceContentTextI18n, "")
  if (richText) return normalizeRichTextHtml(richText)
  const mixedText = pickI18nValue(
    detail?.serviceContentI18n as unknown as I18nText | undefined,
    "",
  )
  if (mixedText) return normalizeRichTextHtml(mixedText)
  return legacyListToHtml(pickI18nList(detail?.serviceContentI18n))
})
const bookingNoticeHtml = computed(() =>
  normalizeRichTextHtml(
    pickI18nValue(productDetail.value?.bookingNoticeI18n, ""),
  ),
)

const CONTEXT_QUERY_KEYS = ["level1", "breadcrumb", "name", "categoryId", "keyword"]

const compactDetailAddress = () => {
  if (!CONTEXT_QUERY_KEYS.some((key) => getRouteQueryText(key))) return
  const query = { ...route.query }
  CONTEXT_QUERY_KEYS.forEach((key) => {
    delete query[key]
  })
  void router.replace({
    name: "h5-product-detail",
    params: { spuId: spuId.value },
    query,
  })
}

const basePrice = computed(() =>
  resolveNumber(productDetail.value?.minPrice ?? productDetail.value?.price),
)

const buildAttachOptionPriceMap = (record: ProductDetailRecord | null) => {
  const map: Record<string, number> = {}
  if (!record || typeof record !== "object") {
    return map
  }

  const appendByMap = (source: unknown) => {
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      return
    }
    Object.entries(source as Record<string, unknown>).forEach(
      ([id, rawPrice]) => {
        const cleanId = String(id || "").trim()
        if (!cleanId) return
        const price = resolveOptionalNumber(rawPrice)
        if (price === null) return
        if (map[cleanId] === undefined || map[cleanId] <= 0) {
          map[cleanId] = price
        }
      },
    )
  }

  const appendByArray = (source: unknown) => {
    if (!Array.isArray(source)) {
      return
    }
    source.forEach((item) => {
      if (!item || typeof item !== "object") {
        return
      }
      const entry = item as Record<string, unknown>
      const id = String(
        entry.id ?? entry.attachValueId ?? entry.valueId ?? "",
      ).trim()
      if (!id) return
      const price = resolveOptionalNumber(
        entry.price ?? entry.amount ?? entry.attachPrice ?? entry.attachAmount,
      )
      if (price === null) return
      if (map[id] === undefined || map[id] <= 0) {
        map[id] = price
      }
    })
  }

  appendByMap((record as any).attachValuePriceMap)
  appendByMap((record as any).attachValueAmountMap)
  appendByMap((record as any).attachPriceMap)
  appendByMap((record as any).attachAmountMap)
  appendByMap((record as any).attachValuePrices)
  appendByMap((record as any).attachValueAmounts)

  appendByArray((record as any).attachValues)
  appendByArray((record as any).attachValueList)
  appendByArray((record as any).attachValueItems)
  appendByArray((record as any).attachOptions)
  appendByArray((record as any).addons)
  appendByArray((record as any).addonOptions)

  const bindings = Array.isArray((record as any).attachBindings)
    ? ((record as any).attachBindings as Array<Record<string, unknown>>)
    : []
  bindings.forEach((binding) => {
    Object.values(binding).forEach((value) => appendByArray(value))
  })

  return map
}

const attachOptionPriceMap = computed(() =>
  buildAttachOptionPriceMap(productDetail.value),
)

const bookingSpecGroups = computed<BookingSpecGroup[]>(() => {
  const record = productDetail.value
  const bindings = Array.isArray(record?.specBindings)
    ? record.specBindings
    : []
  return bindings
    .map((binding) => {
      const typeId = String(binding.specTypeId ?? "").trim()
      if (!typeId) return null
      const priced = Number(record?.specTypePriced?.[typeId]) === 1
      const label = localizeOrderText(record?.specTypeNameI18n?.[typeId], typeId, locale.value, "type")
      const valueIds = Array.isArray(binding.specValueIds)
        ? binding.specValueIds
        : []
      const options = valueIds
        .map((valueId) => {
          const id = String(valueId ?? "").trim()
          if (!id) return null
          const optionI18n = record?.specValueNameI18n?.[id]
          const optionLabel = localizeOrderText(optionI18n as I18nText, id, locale.value)
          const remark = localizeOrderText(
            record?.specValueRemarkI18n?.[id] || optionI18n?.remarkI18n,
            "",
            locale.value,
          )
          const price = priced ? resolveOptionalNumber(optionI18n?.price) : null
          return optionLabel ? { id, label: optionLabel, remark, price } : null
        })
        .filter((item): item is BookingSpecOption => Boolean(item))
      return options.length ? { typeId, label, priced, options } : null
    })
    .filter((item): item is BookingSpecGroup => Boolean(item))
})

const attachModuleTitle = computed(() =>
  String(productDetail.value?.attachModuleTitle || "").trim(),
)
const attachModuleDesc = computed(() =>
  String(productDetail.value?.attachModuleDesc || "").trim(),
)

const bookingAttachGroups = computed<BookingAttachGroup[]>(() => {
  const record = productDetail.value
  const bindings = Array.isArray(record?.attachBindings)
    ? record.attachBindings
    : []
  return bindings
    .map((binding) => {
      const typeId = String(binding.attachTypeId ?? "").trim()
      if (!typeId || !attachShownAt(binding.displayMode, "checkout")) return null
      const label = pickI18nValue(record?.attachTypeNameI18n?.[typeId], typeId)
      const valueIds = Array.isArray(binding.attachValueIds)
        ? binding.attachValueIds
        : []
      const options = valueIds
        .map((valueId) => {
          const id = String(valueId ?? "").trim()
          if (!id) return null
          const optionLabel = pickI18nValue(
            record?.attachValueNameI18n?.[id],
            id,
          )
          return optionLabel
            ? {
                id,
                label: optionLabel,
                price: attachOptionPriceMap.value[id] ?? 0,
                unit: pickI18nValue(record?.attachValueUnitI18n?.[id], ""),
              }
            : null
        })
        .filter((item): item is BookingAttachOption => Boolean(item))
      return options.length ? { typeId, label, options } : null
    })
    .filter((item): item is BookingAttachGroup => Boolean(item))
})

const bookingOptionLabel = (option: BookingSpecOption) => (
  option.price === null ? option.label : `${option.label} · +${formatAed(option.price)}`
)

const selectedSpecValueIds = computed(() =>
  bookingSpecGroups.value
    .map((group) => selectedSpecValues.value[group.typeId])
    .filter((value): value is string => Boolean(value))
    .map((value) => normalizeIdForApi(value)),
)

const selectedSpecSummary = computed(() =>
  bookingSpecGroups.value
    .map((group) => {
      const selectedId = selectedSpecValues.value[group.typeId]
      return (
        group.options.find((option) => option.id === selectedId)?.label || ""
      )
    })
    .filter(Boolean)
    .join(" / "),
)

const attachItemsForSku = computed(() => {
  const payloadMap = new Map<
    string,
    { attachValueId: number | string; quantity: number }
  >()
  bookingAttachGroups.value.forEach((group) => {
    group.options.forEach((option) => {
      payloadMap.set(option.id, {
        attachValueId: normalizeIdForApi(option.id),
        quantity: Math.max(0, Number(attachQuantities.value[option.id] || 0)),
      })
    })
  })
  return Array.from(payloadMap.values())
})

const skuRequestPayload = computed<ProductSkuPayload | null>(() => {
  if (!spuId.value || !productDetail.value) return null
  if (
    bookingSpecGroups.value.length > 0 &&
    selectedSpecValueIds.value.length !== bookingSpecGroups.value.length
  ) {
    return null
  }
  if (skuAvailabilityReady.value && !skuOffered.value) return null
  return {
    spuId: normalizeIdForApi(spuId.value),
    specValueIds: selectedSpecValueIds.value,
    attachItems: attachItemsForSku.value,
  }
})

const skuRequestSignature = computed(() => {
  const payload = skuRequestPayload.value
  return payload ? JSON.stringify(payload) : ""
})
const skuPrice = computed(() =>
  quotedSku.value?.signature === skuRequestSignature.value ? quotedSku.value.price : null,
)
const taxInclusiveQuote = computed(() => {
  const payable = resolveOptionalNumber(skuPrice.value?.payableWithTax)
  if (payable !== null) return payable
  const total = resolveOptionalNumber(skuPrice.value?.totalPriceWithTax)
  if (total !== null) return total
  const subtotal = resolveOptionalNumber(skuPrice.value?.totalPrice)
  const tax = resolveOptionalNumber(skuPrice.value?.totalTaxPrice)
  return subtotal !== null && tax !== null ? Math.round((subtotal + tax) * 100) / 100 : null
})
const canStartBooking = computed(() =>
  !isLoading.value && !optionsSubmitting.value && !skuQuoteLoading.value &&
  taxInclusiveQuote.value !== null,
)
const quoteFailed = computed(() =>
  Boolean(skuRequestPayload.value) && !skuQuoteLoading.value && taxInclusiveQuote.value === null && !isLoading.value,
)

const subtotalPrice = computed(
  () => resolveOptionalNumber(skuPrice.value?.totalPrice) ?? basePrice.value,
)
const selectedServicePrice = computed(
  () => resolveOptionalNumber(skuPrice.value?.price) ?? basePrice.value,
)
const selectedAttachLines = computed(() => {
  const record = productDetail.value
  return bookingAttachGroups.value.flatMap((group) =>
    group.options.flatMap((option) => {
      const quantity = Math.max(0, Number(attachQuantities.value[option.id] || 0))
      if (!quantity) return []
      const unitPrice = taxInclusiveQuote.value === 0 ? 0 : Number(option.price) || 0
      return [{
        id: option.id,
        label: option.label,
        labelI18n: record?.attachValueNameI18n?.[option.id],
        unit: option.unit || undefined,
        unitI18n: record?.attachValueUnitI18n?.[option.id],
        quantity,
        amount: Math.round(unitPrice * quantity * 100) / 100,
      }]
    }),
  )
})
const attachCheckoutQuery = () => {
  const lines = selectedAttachLines.value
  if (!lines.length) return {}
  return {
    attachLines: JSON.stringify(lines),
    serviceAmount: selectedServicePrice.value.toFixed(2),
  }
}
const attachTotalPrice = computed(() => {
  const fromSku = resolveOptionalNumber(skuPrice.value?.attachTotalPrice)
  if (fromSku !== null) return fromSku
  const fromSkuWithTax = resolveOptionalNumber(
    skuPrice.value?.attachTotalPriceWithTax,
  )
  if (fromSkuWithTax !== null) return fromSkuWithTax
  return bookingAttachGroups.value.reduce(
    (sum, group) =>
      sum +
      group.options.reduce((groupSum, option) => {
        const quantity = Math.max(
          0,
          Number(attachQuantities.value[option.id] || 0),
        )
        return groupSum + option.price * quantity
      }, 0),
    0,
  )
})

const vatPrice = computed(() => {
  const explicitTax = resolveOptionalNumber(skuPrice.value?.totalTaxPrice)
  if (explicitTax !== null) return explicitTax
  const withTax = resolveOptionalNumber(skuPrice.value?.totalPriceWithTax)
  const withoutTax = resolveOptionalNumber(skuPrice.value?.totalPrice)
  if (withTax !== null && withoutTax !== null) {
    return Math.max(0, withTax - withoutTax)
  }
  return 0
})

const totalPrice = computed(() => taxInclusiveQuote.value ?? subtotalPrice.value)
const freeQuote = computed(() => taxInclusiveQuote.value === 0 && subtotalPrice.value === 0)

const displayStartingPrice = computed(() =>
  resolveOptionalNumber(productDetail.value?.minPrice ?? productDetail.value?.price)
    ?? resolveOptionalNumber(skuPrice.value?.price),
)
const startingPriceStrike = computed(() => {
  const current = resolveOptionalNumber(skuPrice.value?.price)
  const original = resolveOptionalNumber(skuPrice.value?.originalPrice)
  return current !== null && current === displayStartingPrice.value &&
    original !== null && original > current + 0.009 ? original : null
})
const detailPrice = computed(() => {
  const quote = skuQuoteLoading.value ? null : skuPrice.value
  const total = skuQuoteLoading.value ? null : taxInclusiveQuote.value
  const subtotal = resolveOptionalNumber(quote?.totalPrice)
  if (total !== null) {
    return {
      label: 'client.productDetail.booking.total',
      amount: total,
      hint: resolveOptionalNumber(quote?.totalTaxPrice) !== null || subtotal !== null
        ? t('h5.productDetail.vatAmount', { price: formatAed(vatPrice.value) })
        : '',
    }
  }
  if (subtotal !== null) {
    return { label: 'h5.productDetail.beforeTax', amount: subtotal, hint: '' }
  }
  const amount = displayStartingPrice.value
  return { label: 'h5.productDetail.priceFrom', amount, hint: amount === null ? '' : t('h5.productDetail.exclVat') }
})

const savedAmount = computed(() => {
  const original = resolveOptionalNumber(skuPrice.value?.totalOriginalPriceWithTax)
  const total = taxInclusiveQuote.value
  return original !== null && total !== null && original > total + 0.009 ? original - total : null
})
const normalizeRating = (value: unknown): number => {
  const rating = Number(value)
  if (!Number.isFinite(rating)) return 0
  return Math.max(0, Math.min(5, rating))
}

const reviewItems = computed(() => {
  const source = Array.isArray(productDetail.value?.reviewList)
    ? productDetail.value?.reviewList || []
    : []
  return source.map((item) => {
    const commenter =
      formatContactName(item.firstName, item.lastName) ||
      formatContactName(item.user?.firstName, item.user?.lastName) ||
      String(item.customerName ?? "").trim() ||
      String(item.customerFullName ?? "").trim() ||
      String(item.fullName ?? "").trim() ||
      String(item.reviewerName ?? "").trim() ||
      String(item.nickname ?? "").trim() ||
      String(item.displayName ?? "").trim() ||
      String(item.user?.name ?? "").trim() ||
      String(item.user?.nickname ?? "").trim() ||
      String(item.name ?? "").trim() ||
      t("client.productDetail.reviewUser")
    const content =
      String(item.content ?? "").trim() || t("client.productDetail.reviewText")
    const rawCommentTime = String(item.commentTime ?? "").trim()
    const commentTime = rawCommentTime
      ? formatCreatedAt(rawCommentTime, locale.value, rawCommentTime)
      : ""
    return {
      commenter,
      content,
      commentTime,
      avatarText: commenter.slice(0, 1).toUpperCase(),
      rating: normalizeRating(item.rating),
    }
  })
})

const reviewCount = computed(() => {
  const explicit = resolveOptionalNumber(
    productDetail.value?.reviewCount ?? productDetail.value?.commentCount,
  )
  if (explicit !== null && explicit > 0) return explicit
  return reviewItems.value.length
})

const averageRating = computed(() => {
  const explicit = resolveOptionalNumber(
    productDetail.value?.ratingAverage ??
      productDetail.value?.ratingAvg ??
      productDetail.value?.rating,
  )
  if (explicit !== null && explicit > 0) {
    return Number(explicit.toFixed(1))
  }
  if (!reviewItems.value.length) return 0
  const total = reviewItems.value.reduce((sum, item) => sum + item.rating, 0)
  return Number((total / reviewItems.value.length).toFixed(1))
})

const soldCount = computed(() => {
  const count = resolveOptionalNumber(
    productDetail.value?.soldCount ??
      productDetail.value?.saleCount ??
      productDetail.value?.salesCount ??
      productDetail.value?.orderCount,
  )
  return count ?? 0
})

const visibleReviewItems = computed(() =>
  reviewsExpanded.value ? reviewItems.value : reviewItems.value.slice(0, 3),
)

const loadProductDetail = async () => {
  const id = spuId.value
  const request = ++productDetailRequest
  productDetail.value = null
  selectedImageIndex.value = 0
  quotedSku.value = null
  bookingError.value = ""
  isLoading.value = Boolean(id)
  if (!id) return
  try {
    const payload = await getProductDetail(id)
    if (request !== productDetailRequest || spuId.value !== id) return
    productDetail.value =
      payload && typeof payload === "object"
        ? (payload as ProductDetailRecord)
        : null
    if (productDetail.value) {
      trackViewContent({
        contentId: spuId.value,
        contentName: displayTitle.value,
      })
    }
  } catch (error) {
    if (request !== productDetailRequest || spuId.value !== id) return
    console.error("load product detail failed:", error)
    productDetail.value = null
  } finally {
    if (request === productDetailRequest) isLoading.value = false
  }
}

const loadSkuPrice = async (payload: ProductSkuPayload) => {
  const signature = JSON.stringify(payload)
  const requestId = skuRequestSeq.value + 1
  skuRequestSeq.value = requestId
  skuQuoteLoading.value = true
  quotedSku.value = null
  try {
    const result = await getProductSku(payload)
    if (requestId !== skuRequestSeq.value) return
    const record = result && typeof result === "object" ? (result as ProductSkuRecord) : null
    if (record && isOfferedSku(record)) quotedSku.value = { signature, price: record }
  } catch (error) {
    if (requestId !== skuRequestSeq.value) return
    console.error("load product sku failed:", error)
  } finally {
    if (requestId === skuRequestSeq.value) skuQuoteLoading.value = false
  }
}

const retryQuote = () => {
  const payload = skuRequestPayload.value
  if (payload && quoteFailed.value) void loadSkuPrice(payload)
}

watch(
  [bookingSection, () => getRouteQueryText("bookingOptions")],
  ([section, mode]) => {
    if (section && (mode === "book" || mode === "cart")) section.scrollIntoView({ block: "start" })
  },
  { flush: "post" },
)

watch(
  () => spuId.value,
  () => {
    void loadProductDetail()
  },
  { immediate: true },
)

watch(
  () => CONTEXT_QUERY_KEYS.map((key) => getRouteQueryText(key)).join("\n"),
  () => {
    compactDetailAddress()
  },
  { immediate: true },
)

watch(
  () => [
    spuId.value,
    getRouteQueryText("specSelections"),
    getRouteQueryText("attachSelections"),
  ],
  () => {
    selectedSpecValues.value = {}
    attachQuantities.value = {}
  },
  { immediate: true },
)

watch(
  () => bookingSpecGroups.value,
  (groups) => {
    const rebookMap = rebookSpecSelectionMap.value
    const next: Record<string, string> = {}
    groups.forEach((group) => {
      const current = selectedSpecValues.value[group.typeId]
      const isValid = group.options.some((option) => option.id === current)
      const rebookSelected = rebookMap[group.typeId]
      const isRebookValid = group.options.some(
        (option) => option.id === rebookSelected,
      )
      next[group.typeId] = isValid
        ? current
        : isRebookValid
          ? rebookSelected
          : group.options[0].id
    })
    selectedSpecValues.value = next
  },
  { immediate: true },
)

watch(
  () => bookingAttachGroups.value,
  (groups) => {
    const rebookMap = rebookAttachSelectionMap.value
    const next: Record<string, number> = {}
    groups.forEach((group) => {
      group.options.forEach((option) => {
        const current = attachQuantities.value[option.id]
        const rebookQuantity = rebookMap[option.id]
        next[option.id] =
          Number.isFinite(current) && current > 0
            ? current
            : Number.isFinite(rebookQuantity) && rebookQuantity > 0
              ? rebookQuantity
              : 0
      })
    })
    attachQuantities.value = next
  },
  { immediate: true },
)

watch(
  () => skuRequestSignature.value,
  () => {
    bookingError.value = ""
    const payload = skuRequestPayload.value
    if (!payload) {
      skuRequestSeq.value += 1
      skuQuoteLoading.value = false
      quotedSku.value = null
      return
    }
    void loadSkuPrice(payload)
  },
  { immediate: true },
)

const skuQuoteSession = () => {
  const auth = getStoredAuthSnapshot()
  return auth.isLoggedIn ? String(auth.token || auth.userInfo?.userId || "") : ""
}
let activeSkuSession = skuQuoteSession()
const refreshSkuForSession = () => {
  const next = skuQuoteSession()
  if (next === activeSkuSession) return
  activeSkuSession = next
  const payload = skuRequestPayload.value
  if (payload) void loadSkuPrice(payload)
}
onMounted(() => {
  if (typeof window === "undefined") return
  window.addEventListener("storage", refreshSkuForSession)
  window.addEventListener("focus", refreshSkuForSession)
})
onScopeDispose(() => {
  if (typeof window === "undefined") return
  window.removeEventListener("storage", refreshSkuForSession)
  window.removeEventListener("focus", refreshSkuForSession)
})

watch(
  () => locale.value,
  () => {
    setClientLocale(locale.value)
  },
  { immediate: true },
)

const selectSpecValue = (typeId: string, valueId: string) => {
  const groups = bookingSpecGroups.value
  const visible = visibleSpecGroups.value.find((group) => group.typeId === typeId)
  if (!visible?.options.some((option) => option.id === valueId)) return
  if (!validSkuKeys.value) {
    selectedSpecValues.value = {
      ...selectedSpecValues.value,
      [typeId]: valueId,
    }
    return
  }
  selectedSpecValues.value = reconcileSkuSelection(
    groups,
    { ...selectedSpecValues.value, [typeId]: valueId },
    validSkuKeys.value,
    typeId,
  )
}

watch(
  () => [
    spuId.value,
    bookingSpecGroups.value
      .map((group) => `${group.typeId}:${group.options.map((option) => option.id).join(".")}`)
      .join("|"),
  ].join("#"),
  async () => {
    const seq = availabilitySeq.value + 1
    availabilitySeq.value = seq
    const id = spuId.value
    const groups = bookingSpecGroups.value.map((group) => ({
      typeId: group.typeId,
      options: group.options.map((option) => ({ id: option.id })),
    }))
    validSkuKeys.value = null
    if (!id || !groups.length) return
    const keys = await loadValidSkuKeys(id, groups, getProductSku)
    if (seq !== availabilitySeq.value) return
    validSkuKeys.value = keys
    selectedSpecValues.value = reconcileSkuSelection(
      groups,
      selectedSpecValues.value,
      keys,
    )
  },
)

const increaseAttachQty = (valueId: string) => {
  const current = attachQuantities.value[valueId] || 0
  attachQuantities.value = {
    ...attachQuantities.value,
    [valueId]: current + 1,
  }
}

const decreaseAttachQty = (valueId: string) => {
  const current = attachQuantities.value[valueId] || 0
  attachQuantities.value = {
    ...attachQuantities.value,
    [valueId]: Math.max(0, current - 1),
  }
}

const formatAed = (value: number) => `AED ${value.toFixed(2)}`

const handleBack = () => {
  const back = (window.history.state as { back?: unknown } | null)?.back
  if (typeof back === "string" && back) {
    router.back()
    return
  }
  router.push({ name: "h5-home" })
}

async function requestBookingLogin(mode: BookingMode) {
  const redirect = router.resolve({
    path: route.path,
    hash: route.hash,
    query: {
      ...route.query,
      bookingOptions: mode,
      specSelections: JSON.stringify(
        Object.entries(selectedSpecValues.value).map(([specTypeId, specValueId]) => ({ specTypeId, specValueId })),
      ),
      attachSelections: JSON.stringify(
        attachItemsForSku.value.filter((item) => item.quantity > 0),
      ),
    },
  }).fullPath
  await router.push({ name: "h5-login", query: { redirect } })
}

const bookingDetailsForCheckout = () => ({
  spuId: spuId.value,
  skuId: skuPrice.value?.skuId ? String(skuPrice.value.skuId) : "",
  title: displayTitle.value,
  titleI18n: JSON.stringify(productDetail.value?.nameI18n || {}),
  imageUrls: JSON.stringify(productDetail.value?.imageUrls?.slice(0, 1) || []),
  specSummary: selectedSpecSummary.value,
  selectedSpecValueIds: JSON.stringify(selectedSpecValueIds.value.map((id) => String(id))),
  specValueNameI18n: JSON.stringify(productDetail.value?.specValueNameI18n || {}),
  ...attachCheckoutQuery(),
  subtotal: subtotalPrice.value.toFixed(2),
  ...(freeQuote.value && skuPrice.value?.totalOriginalPrice
    ? { originalSubtotal: String(skuPrice.value.totalOriginalPrice) } : {}),
  ...(freeQuote.value && skuPrice.value?.totalOriginalPriceWithTax
    ? { originalTotal: String(skuPrice.value.totalOriginalPriceWithTax) } : {}),
})

const startBooking = async (mode: BookingMode) => {
  const payload = skuRequestPayload.value
  if (!canStartBooking.value || !payload) return
  bookingError.value = ""
  const detailPath = route.fullPath
  optionsSubmitting.value = true
  try {
    const authSnapshot = getStoredAuthSnapshot()
    if (authSnapshot.isExpired) clearStoredAuthState()
    if (!authSnapshot.isLoggedIn) {
      await requestBookingLogin(mode)
      return
    }

    const detail = bookingDetailsForCheckout()
    if (mode === "cart") {
      await router.push({
        name: "h5-order-confirm",
        query: {
          ...detail,
          mode: "cart",
          cartSkuDetail: JSON.stringify(payload),
          tax: vatPrice.value.toFixed(2),
          total: totalPrice.value.toFixed(2),
        },
      })
      return
    }

    const tax = vatPrice.value.toFixed(2)
    const total = totalPrice.value.toFixed(2)
    const orderId = await createOrder(payload)
    if (route.fullPath !== detailPath) return
    const orderIdText = String(orderId ?? "").trim()
    if (!orderIdText) {
      bookingError.value = t("client.productDetail.booking.createOrderFailed")
      return
    }
    await router.push({
      name: "h5-order-confirm",
      query: {
        ...detail,
        orderId: orderIdText,
        tax,
        total,
      },
    })
  } catch (error: unknown) {
    if (route.fullPath === detailPath) {
      bookingError.value = error instanceof Error && error.message
        ? error.message
        : t("client.productDetail.booking.createOrderFailed")
    }
  } finally {
    optionsSubmitting.value = false
  }
}
</script>

<style scoped lang="scss" src="../styles/product-detail.scss"></style>
