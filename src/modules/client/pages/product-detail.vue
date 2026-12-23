<template>
  <div class="product-detail-page">
    <section class="product-detail-subheader">
      <div class="product-detail-container">
        <nav class="product-detail-back" aria-label="breadcrumb">
          <RouterLink class="product-detail-back__link" to="/">{{ t('client.header.nav.home') }}</RouterLink>
          <span class="product-detail-back__separator" aria-hidden="true">&rsaquo;</span>
          <button
            class="product-detail-back__link"
            type="button"
            @click="goServicesHome"
          >
            {{ t("client.header.nav.services") }}
          </button>
          <span class="product-detail-back__separator" aria-hidden="true"
            >&rsaquo;</span
          >
          <template v-if="parentBreadcrumbTitle">
            <button
              class="product-detail-back__link"
              type="button"
              @click="goServiceList"
            >
              {{ parentBreadcrumbTitle }}
            </button>
            <span class="product-detail-back__separator" aria-hidden="true"
              >&rsaquo;</span
            >
          </template>
          <span class="product-detail-back__current">{{ displayTitle }}</span>
        </nav>
      </div>
    </section>

    <section class="product-detail-body">
      <div class="product-detail-container product-detail-layout product-detail-layout--booking">
        <div class="product-main">
          <section class="product-gallery">
            <div class="product-gallery__hero">
              <img :src="heroImage" :alt="displayTitle" />
              <div v-if="galleryImages.length > 1" class="product-gallery__thumbs">
                <button
                  v-for="(image, index) in galleryImages"
                  :key="`thumb-${index}`"
                  type="button"
                  class="product-gallery__thumb"
                  :aria-label="`${displayTitle} image ${index + 1}`"
                  :aria-pressed="index === selectedImageIndex"
                  @click="selectedImageIndex = index"
                >
                  <img :src="image" alt="" />
                </button>
              </div>
              <div v-if="galleryImages.length > 1" class="product-gallery__controls">
                <button
                  class="product-gallery__arrow"
                  type="button"
                  :aria-label="t('client.productDetail.previousImage')"
                  @click="showPreviousImage"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                </button>
                <span role="status">{{ selectedImageIndex + 1 }} / {{ galleryImages.length }}</span>
                <button
                  class="product-gallery__arrow"
                  type="button"
                  :aria-label="t('client.productDetail.nextImage')"
                  @click="showNextImage"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                </button>
              </div>
            </div>
          </section>

          <div class="product-trust-strip" aria-label="service benefits">
            <div class="product-trust-strip__item">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3 5 6v5c0 4.8 2.9 8.2 7 10 4.1-1.8 7-5.2 7-10V6l-7-3Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <span>{{ t("client.productDetail.trust.professional") }}</span>
            </div>
            <div class="product-trust-strip__item">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="5" width="16" height="15" rx="2" />
                <path d="M8 3v4M16 3v4M4 10h16" />
              </svg>
              <span>{{ t("client.productDetail.trust.flexible") }}</span>
            </div>
            <div class="product-trust-strip__item">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 12a8 8 0 1 1-3.1-6.3" />
                <path d="m20 4-8.5 8.5L8 9" />
              </svg>
              <span>{{ t("client.productDetail.trust.clearPricing") }}</span>
            </div>
          </div>

        </div>

        <aside class="booking-side">
          <section class="booking-card">
            <div class="booking-card__hero">
              <span class="booking-card__eyebrow">{{
                parentBreadcrumbTitle || t("client.productDetail.pageTitle")
              }}</span>
              <h1>{{ displayTitle }}</h1>
              <div v-if="productTags.length" class="biz-tags">
                <span v-for="tag in productTags" :key="tag">{{ tag }}</span>
              </div>
              <div class="booking-card__meta">
                <div v-if="reviewCount" class="booking-card__rating">
                  <span aria-hidden="true">★★★★★</span>
                  <strong>{{ averageRating.toFixed(1) }}</strong>
                  <small>{{
                    t("client.productDetail.reviewCount", { count: reviewCount })
                  }}</small>
                </div>
                <span class="booking-card__trust">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 3 5 6v5c0 4.8 2.9 8.2 7 10 4.1-1.8 7-5.2 7-10V6l-7-3Z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                  {{ t("client.productDetail.trust.trusted") }}
                </span>
              </div>
              <div class="booking-card__price">
                <span>{{ t("client.productDetail.booking.selectedService") }}</span>
                <strong v-if="freeQuote && !(skuAvailabilityReady && !skuOffered)">
                  <ZeroPrice :original="catalogServicePrice" />
                </strong>
                <strong v-else-if="!(skuAvailabilityReady && !skuOffered)">
                  <s v-if="showServiceStrike">{{ formatAed(catalogServicePrice || 0) }}</s>
                  {{ canQuoteAmount ? formatAed(selectedServicePrice) : "—" }}
                </strong>
                <strong v-else class="is-unavailable">{{ t("client.productDetail.booking.skuUnavailable") }}</strong>
              </div>
            </div>
            <div class="booking-card__scroll">
              <div class="booking-card__section-heading">
                <div class="booking-card__section-title-row">
                  <h2>{{ t("client.productDetail.booking.chooseTitle") }}</h2>
                  <p>{{ t("client.productDetail.booking.chooseHint") }}</p>
                </div>
              </div>

              <template v-if="visibleSpecGroups.length">
                <div
                  v-for="group in visibleSpecGroups"
                  :key="group.typeId"
                  class="booking-field"
                >
                  <p>{{ group.label }}</p>
                  <div class="booking-options" role="group" :aria-label="group.label">
                    <button
                      v-for="option in group.options"
                      :key="`${group.typeId}-${option.id}`"
                      class="booking-option"
                      :class="{
                        'booking-option--active':
                          selectedSpecValues[group.typeId] === option.id,
                      }"
                      type="button"
                      :aria-pressed="selectedSpecValues[group.typeId] === option.id"
                      :disabled="isCreatingOrder"
                      @click="selectSpecValue(group.typeId, option.id)"
                    >
                      <span class="booking-option__topline">
                        <span class="booking-option__name">{{ option.label }}</span>
                        <svg
                          v-if="selectedSpecValues[group.typeId] === option.id"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <path d="m8 12 2.5 2.5L16 9" />
                        </svg>
                      </span>
                      <small v-if="option.priceText" class="booking-option__price">
                        {{ option.priceText }}
                      </small>
                      <small v-if="option.remark" class="booking-option__remark">
                        {{ option.remark }}
                      </small>
                    </button>
                  </div>
                </div>
              </template>

              <details v-if="bookingAttachGroups.length" class="booking-addons" open>
                <summary>
                  <span>
                    <strong>{{ attachModuleTitle || t("client.productDetail.booking.addOnsTitle") }}</strong>
                    <small>{{ attachModuleDesc || t("client.productDetail.booking.addOnsHint") }}</small>
                  </span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                </summary>
                <div
                  v-for="group in bookingAttachGroups"
                  :key="group.typeId"
                  class="booking-field"
                >
                  <p>{{ group.label }}</p>
                  <div class="booking-attach-list">
                    <div
                      v-for="option in group.options"
                      :key="`${group.typeId}-${option.id}`"
                      class="booking-attach-item"
                    >
                      <div class="booking-attach-item__meta">
                        <span class="booking-attach-item__name">{{
                          option.label
                        }}</span>
                        <span class="booking-attach-item__price">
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
                      <div class="booking-attach-item__stepper">
                        <button
                          class="booking-option booking-option--step"
                          type="button"
                          :disabled="isCreatingOrder || !(attachQuantities[option.id] || 0)"
                          @click="decreaseAttachQty(option.id)"
                        >
                          -
                        </button>
                        <button
                          class="booking-option booking-option--step booking-option--readonly"
                          type="button"
                          disabled
                        >
                          {{ attachQuantities[option.id] || 0 }}
                        </button>
                        <button
                          class="booking-option booking-option--step"
                          type="button"
                          :disabled="isCreatingOrder"
                          @click="increaseAttachQty(option.id)"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </details>

              <p
                v-if="!bookingSpecGroups.length && !bookingAttachGroups.length"
                class="booking-card__empty"
              >
                {{ t("client.productDetail.emptyDesc") }}
              </p>
              <p
                v-else-if="skuAvailabilityReady && !skuOffered"
                class="booking-card__empty"
              >
                {{ t("client.productDetail.booking.skuUnavailable") }}
              </p>

              <div class="booking-summary">
                <div class="booking-summary__caption">
                  {{ t("client.productDetail.booking.summaryTitle") }}
                </div>
                <div class="booking-summary__row">
                  <span>
                    {{ t("client.productDetail.booking.selectedService") }}
                    <small v-if="selectedSpecSummary">{{ selectedSpecSummary }}</small>
                  </span>
                  <strong v-if="freeQuote"><ZeroPrice :original="catalogServicePrice" /></strong>
                  <strong v-else>
                    <s v-if="showServiceStrike">{{ formatAed(catalogServicePrice || 0) }}</s>
                    {{ canQuoteAmount ? formatAed(selectedServicePrice) : "—" }}
                  </strong>
                </div>
                <div
                  v-for="line in selectedAttachLines"
                  :key="line.id"
                  class="booking-summary__row"
                >
                  <span>{{ line.label }} × {{ line.quantity }}</span>
                  <strong v-if="freeQuote"><ZeroPrice :original="line.original" /></strong>
                  <strong v-else>{{ formatAed(line.amount) }}</strong>
                </div>
                <div v-if="selectedAttachLines.length" class="booking-summary__row">
                  <span>{{ t("client.productDetail.booking.attachTotal") }}</span>
                  <strong>{{ formatAed(selectedAttachTotal) }}</strong>
                </div>
                <div
                  v-if="skuPrice"
                  class="booking-summary__row booking-summary__row--tax"
                >
                  <span>{{ t("client.productDetail.booking.vat") }}</span>
                  <strong>{{ formatAed(vatPrice) }}</strong>
                </div>
                <div class="booking-summary__row booking-summary__row--total">
                  <span>{{ t("client.productDetail.booking.total") }}</span>
                  <strong v-if="freeQuote" aria-live="polite"><ZeroPrice :original="skuPrice?.totalOriginalPriceWithTax" /></strong>
                  <strong v-else aria-live="polite">
                    {{ canQuoteAmount ? formatAed(totalPrice) : skuQuoteLoading ? t("client.home.packages.priceLoading") : "—" }}
                  </strong>
                </div>
              </div>
            </div>

            <div class="booking-card__footer">
              <p v-if="quoteFailed" class="booking-card__quote-message" role="status">
                {{ t("h5.productDetail.bookingPriceFailed") }}
                <button type="button" @click="retryQuote">{{ t("client.home.packages.retryPrice") }}</button>
              </p>
              <div class="booking-actions">
                <button
                  class="booking-add-cart"
                  type="button"
                  :disabled="!canStartBooking"
                  @click="handleAddToCart"
                >
                  <svg
                    class="booking-add-cart__icon"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 4h2.2l1.7 9.1a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 1.9-1.4L20 8H7"
                    />
                    <circle cx="9.5" cy="19" r="1.3" />
                    <circle cx="17" cy="19" r="1.3" />
                    <path d="M14.5 3.5v5M12 6h5" />
                  </svg>
                  <span>{{ t("client.productDetail.booking.addToCart") }}</span>
                </button>
                <button
                  class="booking-submit"
                  type="button"
                  :disabled="!canStartBooking"
                  @click="goOrderConfirm"
                >
                  {{ t("client.productDetail.booking.bookNow") }}
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 12h14M14 7l5 5-5 5" />
                  </svg>
                </button>
              </div>
              <p class="booking-card__policy">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="4" y="5" width="16" height="15" rx="2" />
                  <path d="M8 3v4M16 3v4M4 10h16" />
                </svg>
                {{ t("client.productDetail.booking.flexiblePolicy") }}
              </p>
            </div>
          </section>
        </aside>

        <section class="product-detail-tabs">
          <div
            class="product-detail-tabs__nav"
            role="tablist"
            :aria-label="t('client.productDetail.pageTitle')"
          >
            <button
              v-for="tab in detailTabs"
              :id="`product-detail-tab-${tab.key}`"
              :key="tab.key"
              class="product-detail-tabs__tab"
              :class="{
                'product-detail-tabs__tab--active':
                  activeDetailTab === tab.key,
              }"
              type="button"
              role="tab"
              :aria-selected="activeDetailTab === tab.key"
              aria-controls="product-detail-panel"
              :tabindex="activeDetailTab === tab.key ? 0 : -1"
              @click="activeDetailTab = tab.key"
              @keydown="handleDetailTabKeydown($event, tab.key)"
            >
              <span>{{ tab.label }}</span>
              <small v-if="tab.key === 'reviews' && reviewCount">
                {{ reviewCount }}
              </small>
            </button>
          </div>

          <div
            id="product-detail-panel"
            class="product-detail-tabs__panel"
            role="tabpanel"
            :aria-labelledby="`product-detail-tab-${activeDetailTab}`"
            tabindex="0"
          >
            <section
              v-if="activeDetailTab === 'description'"
              class="product-detail-tabs__section"
            >
              <div class="product-section-heading">
                <span class="product-section-heading__icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 19h14M7 16V8l5-4 5 4v8M10 16v-4h4v4" />
                  </svg>
                </span>
                <div>
                  <span>{{ t("client.productDetail.pageTitle") }}</span>
                  <h2>{{ t("client.productDetail.serviceDescription") }}</h2>
                </div>
              </div>
              <div class="product-card__desc">
                <p v-if="isLoading">{{ t("client.productDetail.loading") }}</p>
                <div
                  v-else-if="serviceDescriptionHtml"
                  class="product-rich-text"
                  v-html="serviceDescriptionHtml"
                />
                <p v-else class="product-card__empty">
                  {{ t("client.productDetail.emptyDesc") }}
                </p>
              </div>
            </section>

            <section
              v-else-if="activeDetailTab === 'includes'"
              class="product-detail-tabs__section"
            >
              <div class="product-section-heading">
                <span class="product-section-heading__icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                </span>
                <h2>{{ t("client.productDetail.includesTitle") }}</h2>
              </div>
              <div
                v-if="serviceContentHtml"
                class="product-rich-text"
                v-html="serviceContentHtml"
              />
              <p v-else class="product-card__empty">
                {{ t("client.productDetail.emptyDesc") }}
              </p>
            </section>

            <section
              v-else-if="activeDetailTab === 'notice'"
              class="product-detail-tabs__section"
            >
              <div class="product-section-heading">
                <span class="product-section-heading__icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 11v5M12 8h.01" />
                  </svg>
                </span>
                <h2>{{ t("client.productDetail.noticeTitle") }}</h2>
              </div>
              <div
                v-if="bookingNoticeHtml"
                class="product-rich-text"
                v-html="bookingNoticeHtml"
              />
              <p v-else class="product-card__empty">
                {{ t("client.productDetail.emptyDesc") }}
              </p>
            </section>

            <section v-else class="product-detail-tabs__section">
              <div class="product-reviews-heading">
                <div class="product-section-heading">
                  <span class="product-section-heading__icon">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
                    </svg>
                  </span>
                  <h2>{{ t("client.productDetail.reviewsTitle") }}</h2>
                </div>
                <div
                  v-if="reviewCount"
                  class="product-reviews-heading__score"
                >
                  <strong>{{ averageRating.toFixed(1) }}</strong>
                  <span>{{
                    t("client.productDetail.reviewCount", {
                      count: reviewCount,
                    })
                  }}</span>
                </div>
              </div>
              <div v-if="reviewItems.length" class="product-review-list">
                <article
                  v-for="(item, index) in reviewItems"
                  :key="`${item.commenter}-${item.commentTime}-${index}`"
                  class="product-review"
                >
                  <div class="product-review__avatar">
                    <img
                      v-if="item.avatarUrl"
                      :src="item.avatarUrl"
                      :alt="item.commenter"
                    />
                    <span v-else>{{ item.avatarText }}</span>
                  </div>
                  <div class="product-review__content">
                    <div class="product-review__head">
                      <strong>{{ item.commenter }}</strong>
                      <el-rate
                        class="product-review__rating"
                        :model-value="item.rating"
                        :max="5"
                        disabled
                        show-score
                        score-template="{value}/5"
                      />
                    </div>
                    <p>{{ item.content }}</p>
                    <span
                      v-if="item.commentTime"
                      class="product-review__time"
                      >{{ item.commentTime }}</span
                    >
                  </div>
                </article>
              </div>
              <p v-else class="product-card__empty">
                <strong>{{ t("client.productDetail.emptyReviews") }}</strong><br />
                {{ t("client.productDetail.emptyReviewsHint") }}
              </p>
            </section>
          </div>
        </section>

      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import ZeroPrice from "@/modules/client/components/ZeroPrice.vue"
import { pickContentList, pickContentText } from "@/modules/client/locales/supported"
import { ElMessage } from "element-plus"
import { computed, onMounted, onScopeDispose, ref, watch } from "vue"
import { bizTagLabels } from "@/modules/client/utils/biz-tag"
import { attachShownAt } from "@/modules/client/utils/order-addons"
import { localizeOrderText } from "@/modules/client/utils/order-localization"
import { useI18n } from "vue-i18n"
import { useRoute, useRouter } from "vue-router"
import {
  getProductDetail,
  getProductSku,
  createOrder,
} from "@/modules/client/api"
import { normalizeRichTextHtml } from "@/modules/client/utils/richText"
import { trackViewContent } from "@/modules/client/utils/metaPixel"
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
  [key: string]: string | I18nText | undefined
}

type ProductDetailRecord = {
  id?: number | string
  spuId?: number | string
  imageUrls?: string[]
  nameI18n?: I18nText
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
  specTypePriced?: Record<string, number | string>
  specTypeNameI18n?: Record<string, I18nText>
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
  tags?: Array<{ id?: number | string; name?: string; nameI18n?: Record<string, string> }>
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
  skuCode?: string
  originalPrice?: number | string
  price?: number | string
  totalOriginalPrice?: number | string
  totalPrice?: number | string
  originalPriceWithTax?: number | string
  priceWithTax?: number | string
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

type DetailTabKey = "description" | "includes" | "notice" | "reviews"

const detailTabOrder: DetailTabKey[] = [
  "description",
  "includes",
  "notice",
  "reviews",
]

const fallbackGallery = [
  "https://www.figma.com/api/mcp/asset/5aa6ad0e-a319-4f63-950e-3654b6bab901",
  "https://www.figma.com/api/mcp/asset/30e46728-8330-4576-878d-44f5c5fe610e",
  "https://www.figma.com/api/mcp/asset/30d7a797-41ac-4b26-be69-b05a69801e01",
  "https://www.figma.com/api/mcp/asset/4a23c9cc-b72c-4b17-a507-ac26f8af0f40",
  "https://www.figma.com/api/mcp/asset/a3925844-c8df-4a13-bc77-e9907c4ccc27",
  "https://www.figma.com/api/mcp/asset/7e43c383-3d8d-4734-b4d3-d561d3a178eb",
]

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n({ useScope: "global" })

const isLoading = ref(false)
let productDetailRequest = 0
const productDetail = ref<ProductDetailRecord | null>(null)
const quotedSku = ref<{ signature: string; price: ProductSkuRecord } | null>(null)
const skuQuoteLoading = ref(false)
const selectedImageIndex = ref(0)
const activeDetailTab = ref<DetailTabKey>("description")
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
const isCreatingOrder = ref(false)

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

const getRouteQueryText = (key: string): string => {
  const raw = route.query[key]
  if (Array.isArray(raw)) {
    return typeof raw[0] === "string" ? raw[0].trim() : ""
  }
  return typeof raw === "string" ? raw.trim() : ""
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
        const selection = item as {
          specTypeId?: number | string
          specValueId?: number | string
        }
        const specTypeId = String(selection.specTypeId ?? "").trim()
        const specValueId = String(selection.specValueId ?? "").trim()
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
        const selection = item as {
          attachValueId?: number | string
          quantity?: number | string
        }
        const attachValueId = String(selection.attachValueId ?? "").trim()
        const quantity = Math.max(0, Number(selection.quantity ?? 0) || 0)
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

const spuId = computed(() => parseSpuId())
const level1FromQuery = computed(() => {
  const raw = getRouteQueryText("level1")
  if (!raw) {
    return null
  }
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object"
      ? (parsed as { nameI18n?: I18nText })
      : null
  } catch {
    try {
      const decoded = decodeURIComponent(raw)
      const parsed = JSON.parse(decoded)
      return parsed && typeof parsed === "object"
        ? (parsed as { nameI18n?: I18nText })
        : null
    } catch {
      return null
    }
  }
})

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
  if (Number.isInteger(numeric)) {
    return numeric
  }
  return value
}

const galleryImages = computed<string[]>(() => {
  const raw = productDetail.value?.imageUrls
  const fromApi = Array.isArray(raw)
    ? raw.filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0,
      )
    : []
  return fromApi.length ? fromApi : fallbackGallery
})

const heroImage = computed(
  () => galleryImages.value[selectedImageIndex.value] || fallbackGallery[0],
)

const showPreviousImage = () => {
  const imageCount = galleryImages.value.length
  if (imageCount <= 1) {
    return
  }
  selectedImageIndex.value =
    (selectedImageIndex.value - 1 + imageCount) % imageCount
}

const showNextImage = () => {
  const imageCount = galleryImages.value.length
  if (imageCount <= 1) {
    return
  }
  selectedImageIndex.value = (selectedImageIndex.value + 1) % imageCount
}

const displayTitle = computed(() =>
  pickI18nValue(
    productDetail.value?.nameI18n,
    t("client.productDetail.fallbackTitle"),
  ),
)
const productTags = computed(() =>
  bizTagLabels(productDetail.value?.tags, locale.value),
)

const parentBreadcrumbTitle = computed(() =>
  pickI18nValue(
    level1FromQuery.value?.nameI18n,
    getRouteQueryText("breadcrumb") || getRouteQueryText("name"),
  ),
)

const serviceListQuery = computed(() => {
  const query: Record<string, string> = {}
  const categoryId = getRouteQueryText("categoryId")
  const level1 = getRouteQueryText("level1")
  const keyword = getRouteQueryText("keyword")
  const name = parentBreadcrumbTitle.value || getRouteQueryText("name")
  if (categoryId) {
    query.categoryId = categoryId
  }
  if (level1) {
    query.level1 = level1
  }
  if (name) {
    query.name = name
  }
  if (keyword) {
    query.keyword = keyword
  }
  return query
})

const serviceDescriptionHtml = computed(() =>
  normalizeRichTextHtml(pickI18nValue(productDetail.value?.descI18n, "")),
)

const basePrice = computed(() =>
  resolveNumber(productDetail.value?.minPrice ?? productDetail.value?.price),
)

const selectedSpecValueIds = computed(() =>
  bookingSpecGroups.value
    .map((group) => selectedSpecValues.value[group.typeId])
    .filter((value): value is string => Boolean(value))
    .map((value) => normalizeIdForApi(value)),
)

const attachItemsForSku = computed(() => {
  const payloadMap = new Map<
    string,
    { attachValueId: number | string; quantity: number }
  >()
  bookingAttachGroups.value.forEach((group) => {
    group.options.forEach((option) => {
      const quantity = Math.max(
        0,
        Number(attachQuantities.value[option.id] || 0),
      )
      payloadMap.set(option.id, {
        attachValueId: normalizeIdForApi(option.id),
        quantity,
      })
    })
  })
  return Array.from(payloadMap.values())
})

const skuRequestPayload = computed<ProductSkuPayload | null>(() => {
  if (!spuId.value) {
    return null
  }
  if (!productDetail.value) {
    return null
  }
  if (
    bookingSpecGroups.value.length > 0 &&
    selectedSpecValueIds.value.length !== bookingSpecGroups.value.length
  ) {
    return null
  }
  if (skuAvailabilityReady.value && !skuOffered.value) {
    return null
  }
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
const canQuoteAmount = computed(() => taxInclusiveQuote.value !== null)
const freeQuote = computed(() => taxInclusiveQuote.value === 0 && subtotalPrice.value === 0)
const canStartBooking = computed(() =>
  !isLoading.value && !isCreatingOrder.value && !skuQuoteLoading.value && canQuoteAmount.value,
)
const quoteFailed = computed(() =>
  Boolean(skuRequestPayload.value) && !skuQuoteLoading.value && !canQuoteAmount.value && !isLoading.value,
)

const subtotalPrice = computed(() => {
  const skuSubtotal = resolveOptionalNumber(skuPrice.value?.totalPrice)
  return skuSubtotal ?? basePrice.value
})

const selectedServicePrice = computed(() => {
  const sku = resolveOptionalNumber(skuPrice.value?.price)
  return sku ?? basePrice.value
})

const attachTotalPrice = computed(() => {
  const fromSku = resolveOptionalNumber(skuPrice.value?.attachTotalPrice)
  if (fromSku !== null) {
    return fromSku
  }
  const fromSkuWithTax = resolveOptionalNumber(
    skuPrice.value?.attachTotalPriceWithTax,
  )
  if (fromSkuWithTax !== null) {
    return fromSkuWithTax
  }
  return bookingAttachGroups.value.reduce((sum, group) => {
    return (
      sum +
      group.options.reduce((groupSum, option) => {
        const quantity = Math.max(
          0,
          Number(attachQuantities.value[option.id] || 0),
        )
        return groupSum + option.price * quantity
      }, 0)
    )
  }, 0)
})

const vatPrice = computed(() => {
  const explicitTax = resolveOptionalNumber(skuPrice.value?.totalTaxPrice)
  if (explicitTax !== null) {
    return explicitTax
  }
  const withTax = resolveOptionalNumber(skuPrice.value?.totalPriceWithTax)
  const withoutTax = resolveOptionalNumber(skuPrice.value?.totalPrice)
  if (withTax !== null && withoutTax !== null) {
    return Math.max(0, withTax - withoutTax)
  }
  return 0
})

const totalPrice = computed(() => taxInclusiveQuote.value ?? subtotalPrice.value)

const catalogServicePrice = computed(() => resolveOptionalNumber(skuPrice.value?.originalPrice))
const priceIsLower = (catalog: number | null, current: number | null) => (
  catalog !== null && current !== null && catalog > current + 0.009
)
const showServiceStrike = computed(() => priceIsLower(
  catalogServicePrice.value,
  resolveOptionalNumber(skuPrice.value?.price),
))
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

const normalizeRating = (value: unknown): number => {
  const rating = Number(value)
  if (!Number.isFinite(rating)) {
    return 0
  }
  if (rating < 0) {
    return 0
  }
  if (rating > 5) {
    return 5
  }
  return rating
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
    const avatarUrl =
      typeof item.avatarUrl === "string" ? item.avatarUrl.trim() : ""
    const rawCommentTime = String(item.commentTime ?? "").trim()
    const commentTime = rawCommentTime
      ? formatCreatedAt(rawCommentTime, locale.value, rawCommentTime)
      : ""
    const avatarText = commenter.slice(0, 1).toUpperCase()
    return {
      commenter,
      content,
      avatarUrl,
      commentTime,
      avatarText,
      rating: normalizeRating(item.rating),
    }
  })
})

const reviewCount = computed(() => reviewItems.value.length)
const averageRating = computed(() => {
  if (!reviewCount.value) return 0
  const total = reviewItems.value.reduce((sum, item) => sum + item.rating, 0)
  return total / reviewCount.value
})

const detailTabs = computed(() => [
  {
    key: "description" as const,
    label: t("client.productDetail.serviceDescription"),
  },
  {
    key: "includes" as const,
    label: t("client.productDetail.includesTitle"),
  },
  {
    key: "notice" as const,
    label: t("client.productDetail.noticeTitle"),
  },
  {
    key: "reviews" as const,
    label: t("client.productDetail.reviewsTitle"),
  },
])

const handleDetailTabKeydown = (
  event: KeyboardEvent,
  currentKey: DetailTabKey,
) => {
  const currentIndex = detailTabOrder.indexOf(currentKey)
  let nextIndex = currentIndex

  if (event.key === "ArrowRight") {
    nextIndex = (currentIndex + 1) % detailTabOrder.length
  } else if (event.key === "ArrowLeft") {
    nextIndex =
      (currentIndex - 1 + detailTabOrder.length) % detailTabOrder.length
  } else if (event.key === "Home") {
    nextIndex = 0
  } else if (event.key === "End") {
    nextIndex = detailTabOrder.length - 1
  } else {
    return
  }

  event.preventDefault()
  const nextKey = detailTabOrder[nextIndex]
  activeDetailTab.value = nextKey
  const tabList = (event.currentTarget as HTMLElement).closest('[role="tablist"]')
  const nextTab = tabList?.querySelector<HTMLButtonElement>(
    `#product-detail-tab-${nextKey}`,
  )
  nextTab?.focus()
}

type BookingSpecOption = {
  id: string
  label: string
  remark: string
  priceText: string
}

type BookingSpecGroup = {
  typeId: string
  label: string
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
        if (!cleanId) {
          return
        }
        const price = resolveOptionalNumber(rawPrice)
        if (price === null) {
          return
        }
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
      if (!id) {
        return
      }
      const price = resolveOptionalNumber(
        entry.price ?? entry.amount ?? entry.attachPrice ?? entry.attachAmount,
      )
      if (price === null) {
        return
      }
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
    Object.values(binding).forEach((value) => {
      appendByArray(value)
    })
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
      if (!typeId) {
        return null
      }
      const priced = Number(record?.specTypePriced?.[typeId]) === 1
      const label = localizeOrderText(record?.specTypeNameI18n?.[typeId], typeId, locale.value, "type")
      const valueIds = Array.isArray(binding.specValueIds)
        ? binding.specValueIds
        : []
      const options = valueIds
        .map((valueId) => {
          const id = String(valueId ?? "").trim()
          if (!id) {
            return null
          }
          const optionI18n = record?.specValueNameI18n?.[id]
          const optionLabel = localizeOrderText(optionI18n as I18nText, id, locale.value)
          const remark = localizeOrderText(
            record?.specValueRemarkI18n?.[id] || optionI18n?.remarkI18n,
            "",
            locale.value,
          )
          const rawPrice = optionI18n && typeof optionI18n === "object" ? optionI18n.price : null
          const price = rawPrice == null || rawPrice === "" ? null : Number(rawPrice)
          const priceText = priced && price != null && Number.isFinite(price)
            ? `+AED ${price.toFixed(2)}`
            : ""
          return optionLabel ? { id, label: optionLabel, remark, priceText } : null
        })
        .filter((item): item is BookingSpecOption => Boolean(item))
      if (!options.length) {
        return null
      }
      return {
        typeId,
        label,
        options,
      }
    })
    .filter((item): item is BookingSpecGroup => Boolean(item))
})

const selectedSpecSummary = computed(() => {
  return bookingSpecGroups.value
    .map((group) => {
      const selectedId = selectedSpecValues.value[group.typeId]
      const selected = group.options.find((option) => option.id === selectedId)
      return selected?.label || ""
    })
    .filter(Boolean)
    .join(" / ")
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
      if (!typeId || !attachShownAt(binding.displayMode, "checkout")) {
        return null
      }
      const label = pickI18nValue(record?.attachTypeNameI18n?.[typeId], typeId)
      const valueIds = Array.isArray(binding.attachValueIds)
        ? binding.attachValueIds
        : []
      const options = valueIds
        .map((valueId) => {
          const id = String(valueId ?? "").trim()
          if (!id) {
            return null
          }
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
      if (!options.length) {
        return null
      }
      return {
        typeId,
        label,
        options,
      }
    })
    .filter((item): item is BookingAttachGroup => Boolean(item))
})

const selectedAttachLines = computed(() => {
  const record = productDetail.value
  return bookingAttachGroups.value.flatMap((group) =>
    group.options.flatMap((option) => {
      const quantity = Math.max(0, Number(attachQuantities.value[option.id] || 0))
      if (!quantity) return []
      const original = Math.round((Number(option.price) || 0) * quantity * 100) / 100
      return [{
        id: option.id,
        label: option.label,
        labelI18n: record?.attachValueNameI18n?.[option.id],
        unit: option.unit || undefined,
        unitI18n: record?.attachValueUnitI18n?.[option.id],
        quantity,
        original,
        amount: freeQuote.value ? 0 : original,
      }]
    }),
  )
})

const selectedAttachTotal = computed(() =>
  Math.round(selectedAttachLines.value.reduce((sum, line) => sum + line.amount, 0) * 100) / 100,
)

const loadProductDetail = async () => {
  const id = spuId.value
  const request = ++productDetailRequest
  productDetail.value = null
  quotedSku.value = null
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
  quotedSku.value = null
  skuQuoteLoading.value = true
  try {
    const result = await getProductSku(payload)
    if (requestId !== skuRequestSeq.value) {
      return
    }
    const record = result && typeof result === "object" ? (result as ProductSkuRecord) : null
    if (record && isOfferedSku(record)) quotedSku.value = { signature, price: record }
  } catch (error) {
    if (requestId !== skuRequestSeq.value) {
      return
    }
    console.error("load product sku failed:", error)
  } finally {
    if (requestId === skuRequestSeq.value) skuQuoteLoading.value = false
  }
}

const retryQuote = () => {
  const payload = skuRequestPayload.value
  if (payload && quoteFailed.value) void loadSkuPrice(payload)
}

const CONTEXT_QUERY_KEYS = ["level1", "breadcrumb", "name", "categoryId", "keyword"]

const compactDetailAddress = () => {
  if (!CONTEXT_QUERY_KEYS.some((key) => getRouteQueryText(key))) return
  const query = { ...route.query }
  CONTEXT_QUERY_KEYS.forEach((key) => {
    delete query[key]
  })
  void router.replace({
    name: "product-detail",
    params: { spuId: spuId.value },
    query,
  })
}

watch(
  () => spuId.value,
  () => {
    activeDetailTab.value = "description"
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
  () => galleryImages.value.length,
  (length) => {
    if (!length) {
      selectedImageIndex.value = 0
      return
    }
    if (selectedImageIndex.value >= length) {
      selectedImageIndex.value = 0
    }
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
    const payload = skuRequestPayload.value
    if (!payload) {
      skuRequestSeq.value += 1
      quotedSku.value = null
      skuQuoteLoading.value = false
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

const formatAed = (value: number) => `AED ${value.toFixed(2)}`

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

const attachCheckoutQuery = () => {
  const lines = selectedAttachLines.value
  if (!lines.length) return {}
  return {
    attachLines: JSON.stringify(lines.map(({ original, ...line }) => line)),
    serviceAmount: selectedServicePrice.value.toFixed(2),
  }
}

const checkoutDetails = () => ({
  spuId: spuId.value,
  skuId: skuPrice.value?.skuId ? String(skuPrice.value.skuId) : "",
  title: displayTitle.value,
  titleI18n: JSON.stringify(productDetail.value?.nameI18n || {}),
  specSummary: selectedSpecSummary.value,
  selectedSpecValueIds: JSON.stringify(selectedSpecValueIds.value.map((id) => String(id))),
  specValueNameI18n: JSON.stringify(productDetail.value?.specValueNameI18n || {}),
  ...attachCheckoutQuery(),
  subtotal: subtotalPrice.value.toFixed(2),
  ...(freeQuote.value && skuPrice.value?.totalOriginalPrice
    ? { originalSubtotal: String(skuPrice.value.totalOriginalPrice) } : {}),
  ...(freeQuote.value && skuPrice.value?.totalOriginalPriceWithTax
    ? { originalTotal: String(skuPrice.value.totalOriginalPriceWithTax) } : {}),
  tax: vatPrice.value.toFixed(2),
  total: totalPrice.value.toFixed(2),
})

const requestBookingLogin = async () => {
  const redirect = router.resolve({
    path: route.path,
    hash: route.hash,
    query: {
      ...route.query,
      specSelections: JSON.stringify(
        Object.entries(selectedSpecValues.value).map(([specTypeId, specValueId]) => ({ specTypeId, specValueId })),
      ),
      attachSelections: JSON.stringify(
        attachItemsForSku.value.filter((item) => item.quantity > 0),
      ),
    },
  }).fullPath
  await router.push({ name: "login", query: { redirect } })
}

const handleAddToCart = () => startBooking("cart")

const goServicesHome = () => {
  router.push({ path: "/", hash: "#services" })
}

const goServiceList = () => {
  const path = getRouteQueryText("keyword")
    ? "/services/search"
    : "/services/daily-cleaning"
  router.push({
    path,
    query: Object.keys(serviceListQuery.value).length
      ? serviceListQuery.value
      : undefined,
  })
}

const goOrderConfirm = () => startBooking("book")

const startBooking = async (mode: "book" | "cart") => {
  const payload = skuRequestPayload.value
  if (!canStartBooking.value || !payload) return
  const detailPath = route.fullPath
  isCreatingOrder.value = true
  try {
    const authSnapshot = getStoredAuthSnapshot()
    if (authSnapshot.isExpired) clearStoredAuthState()
    if (!authSnapshot.isLoggedIn) {
      await requestBookingLogin()
      return
    }

    const detail = checkoutDetails()
    if (mode === "cart") {
      await router.push({
        name: "order-confirm",
        query: { ...detail, mode, cartSkuDetail: JSON.stringify(payload) },
      })
      return
    }

    const orderId = await createOrder(payload)
    if (route.fullPath !== detailPath) return
    const orderIdText = String(orderId ?? "").trim()
    if (!orderIdText) {
      ElMessage.error(t("client.productDetail.booking.createOrderFailed"))
      return
    }
    await router.push({ name: "order-confirm", query: { ...detail, orderId: orderIdText } })
  } catch (error: unknown) {
    if (route.fullPath === detailPath) {
      ElMessage.error(
        error instanceof Error && error.message
          ? error.message
          : t("client.productDetail.booking.createOrderFailed"),
      )
    }
  } finally {
    isCreatingOrder.value = false
  }
}
</script>

<style scoped lang="scss" src="../styles/product-detail.scss"></style>
