<template>
  <div class="order-confirm-page">
    <section class="order-confirm-subheader">
      <div class="order-confirm-container order-confirm-subheader__inner">
        <button class="order-confirm-back" type="button" @click="goBack">
          <span class="order-confirm-back__icon" aria-hidden="true">&lt;</span>
          <span>{{ t("client.orderConfirm.pageTitle") }}</span>
        </button>
        <p class="order-confirm-secure">
          {{ t("client.orderConfirm.securePay") }}
        </p>
      </div>
    </section>

    <section class="order-confirm-body">
      <div class="order-confirm-container order-confirm-layout">
        <div class="order-confirm-main">
          <section
            v-if="isPackageMode"
            class="order-card order-package-card"
          >
            <header class="order-section-title">
              <span class="order-section-title__index" aria-hidden="true">1</span>
              <h2>
                {{
                  locale.startsWith('ar') ? "تأكيد الباقة والحجز الأول" : locale === "zh"
                    ? "确认套餐与首次预约"
                    : "Confirm Package & First Booking"
                }}
              </h2>
            </header>

            <div class="order-package-preview">
              <div class="order-package-preview__media">
                <img
                  v-if="packageImageUrl"
                  :src="packageImageUrl"
                  :alt="summaryTitle"
                />
                <span v-else aria-hidden="true">P</span>
              </div>
              <div class="order-package-preview__content">
                <span>{{ locale.startsWith('ar') ? "باقة الخدمات" : locale === "zh" ? "服务套餐" : "Service package" }}</span>
                <h3>{{ summaryTitle }}</h3>
                <p>{{ summaryMeta }}</p>
              </div>
            </div>

            <div class="order-package-guidance" role="note">
              <span aria-hidden="true">i</span>
              <p>
                {{
                  locale.startsWith('ar') ? "يشمل حجزك الأول زيارة واحدة لكل خدمة في هذه الباقة. أدخل العنوان والوقت؛ يؤكد الدفع هذه الزيارات تلقائياً. احجز الزيارات المتبقية من طلباتك." : locale === "zh"
                    ? "首次预约包含套餐内每个服务各一次。填写统一的上门地址和时间，支付成功后自动预约，剩余次数可在订单中继续预约。"
                    : "Your first booking includes one visit for every service in this package. Enter the address and time; payment automatically confirms these visits. Book remaining visits from your orders."
                }}
              </p>
            </div>

            <div class="order-package-service">
              <p v-if="packageServicesLoading" class="order-package-service__state" role="status">
                {{ locale.startsWith('ar') ? "جارٍ تحميل الخدمات..." : locale === "zh" ? "服务加载中..." : "Loading services..." }}
              </p>
              <div
                v-if="packageServicesError"
                class="order-package-service__state order-package-service__state--error"
                role="alert"
              >
                <span>{{ packageServicesError }}</span>
                <button
                  type="button"
                  :disabled="packageServicesLoading"
                  @click="reloadPackageServices"
                >
                  {{ locale.startsWith('ar') ? "إعادة المحاولة" : locale === "zh" ? "重试" : "Retry" }}
                </button>
              </div>
              <p
                v-else-if="!packageServicesLoading && packageServiceValidationMessage"
                class="order-package-service__state"
              >
                {{ packageServiceValidationMessage }}
              </p>
              <ul v-else-if="!packageServicesLoading" class="order-package-service__list">
                <li v-for="option in packageServiceOptions" :key="`${option.spuId}:${option.value}`">
                  <span><strong>{{ option.label }}</strong><small v-if="option.spec">{{ option.spec }}</small></span>
                  <b>{{ locale.startsWith('ar') ? "زيارة واحدة" : locale === "zh" ? "1 次" : "1 visit" }}</b>
                </li>
              </ul>
            </div>
          </section>

          <section class="order-card">
            <header class="order-section-title">
              <span class="order-section-title__index">
                {{ isPackageMode ? 2 : 1 }}
              </span>
              <h2>
                {{
                  locale.startsWith('ar') ? "الاتصال وعنوان الخدمة" : locale === "zh"
                    ? "联系信息与服务地址"
                    : "Contact & Service Address"
                }}
              </h2>
            </header>
            <div class="order-address-book">
              <div class="order-address-book__bar">
                <strong>{{
                  locale.startsWith('ar') ? "عنوان الخدمة" : locale === "zh" ? "服务地址" : "Service Address"
                }}</strong>
              </div>
              <p v-if="addressListLoading" class="order-address-book__state">
                {{ t("client.orderConfirm.addressBook.loading") }}
              </p>
              <div
                v-else-if="addressListError"
                class="order-address-book__state order-address-book__state--error"
                role="alert"
              >
                <span>{{
                  locale.startsWith('ar') ? "تعذر تحميل العناوين. يرجى المحاولة مرة أخرى." : locale === "zh"
                    ? "地址加载失败，请重试。"
                    : "Unable to load addresses. Please try again."
                }}</span>
                <button
                  type="button"
                  @click="loadAddressBook(selectedAddressId)"
                >
                  {{ locale.startsWith('ar') ? "إعادة المحاولة" : locale === "zh" ? "重试" : "Retry" }}
                </button>
              </div>
              <div
                v-else-if="addressList.length && selectedAddress"
                class="order-address-picker"
                :class="{ 'is-expanded': addressPickerExpanded }"
              >
                <button
                  class="order-address-picker__trigger"
                  type="button"
                  :aria-expanded="addressPickerExpanded"
                  @click="addressPickerExpanded = !addressPickerExpanded"
                >
                  <span
                    class="order-address-picker__category-icon"
                    aria-hidden="true"
                  >
                    {{ addressCategoryIcon(selectedAddress.category) }}
                  </span>
                  <span class="order-address-picker__summary">
                    <strong>{{
                      addressCategoryLabel(selectedAddress.category)
                    }}</strong>
                    <small>{{ formatAddressLine(selectedAddress) }}</small>
                  </span>
                  <span class="order-address-picker__arrow" aria-hidden="true"
                    >⌄</span
                  >
                </button>
                <div
                  v-if="addressPickerExpanded"
                  class="order-address-picker__list"
                  role="radiogroup"
                  :aria-label="t('client.orderConfirm.addressBook.title')"
                >
                  <button
                    v-for="item in addressList"
                    :key="item.id"
                    class="order-address-picker__option"
                    :class="{ 'is-selected': selectedAddressId === item.id }"
                    type="button"
                    role="radio"
                    :aria-checked="selectedAddressId === item.id"
                    @click="selectSavedAddress(item)"
                  >
                    <span
                      class="order-address-picker__category-icon"
                      aria-hidden="true"
                    >
                      {{ addressCategoryIcon(item.category) }}
                    </span>
                    <span class="order-address-picker__summary">
                      <strong>{{ addressCategoryLabel(item.category) }}</strong>
                      <small>{{ formatAddressLine(item) }}</small>
                    </span>
                    <span
                      v-if="selectedAddressId === item.id"
                      class="order-address-picker__check"
                      aria-hidden="true"
                      >✓</span
                    >
                  </button>
                  <button
                    class="order-address-picker__manage"
                    type="button"
                    @click="goManageAddresses"
                  >
                    {{
                      locale.startsWith('ar') ? "+ إضافة عنوان آخر" : locale === "zh" ? "+ 添加新地址" : "+ Add another address"
                    }}
                  </button>
                </div>
              </div>
              <div
                v-else
                class="order-address-book__state order-address-book__state--empty"
              >
                <div>
                  <strong>{{
                    locale.startsWith('ar') ? "لا يوجد عنوان خدمة بعد" : locale === "zh"
                      ? "还没有服务地址"
                      : "No service address yet"
                  }}</strong>
                  <span>{{
                    locale.startsWith('ar') ? "أضف عنواناً لمتابعة الحجز." : locale === "zh"
                      ? "添加地址后即可继续预约。"
                      : "Add an address to continue your booking."
                  }}</span>
                </div>
                <button type="button" @click="goManageAddresses">
                  {{ locale.startsWith('ar') ? "إضافة عنوان" : locale === "zh" ? "添加地址" : "Add address" }}
                </button>
              </div>
            </div>
          </section>

          <section class="order-card">
            <header class="order-section-title">
              <span class="order-section-title__index">
                {{ isPackageMode ? 3 : 2 }}
              </span>
              <h2>{{ t("client.orderConfirm.sections.time") }}</h2>
            </header>
            <div class="order-fields-grid">
              <label class="order-field">
                <span>{{ t("client.orderConfirm.fields.serviceDate") }}</span>
                <div class="order-input-wrap order-input-wrap--date">
                  <i aria-hidden="true" @click="openServiceDatePicker">D</i>
                  <el-config-provider :locale="datePickerLocale">
                    <el-date-picker
                      ref="serviceDatePickerRef"
                      v-model="form.serviceDate"
                      class="order-date-picker"
                      popper-class="order-date-picker-popper"
                      type="date"
                      format="YYYY-MM-DD"
                      value-format="YYYY-MM-DD"
                      :editable="false"
                      :clearable="false"
                      :disabled-date="isServiceDateDisabled"
                      :placeholder="
                        t('client.orderConfirm.placeholders.serviceDate')
                      "
                      :aria-label="t('client.orderConfirm.fields.serviceDate')"
                    />
                  </el-config-provider>
                </div>
                <small class="order-field__hint">
                  {{ localizedServiceDate }}
                </small>
              </label>
              <label class="order-field">
                <span>{{ t("client.orderConfirm.fields.serviceTime") }}</span>
                <div class="order-input-wrap">
                  <i aria-hidden="true">T</i>
                  <select
                    v-model="form.timeRange"
                    required
                    @mousedown="handleServiceTimeOpen"
                  >
                    <option value="" disabled>
                      {{ serviceTimePlaceholder }}
                    </option>
                    <option
                      v-for="item in selectableTimeOptions"
                      :key="item.timeRange"
                      :value="item.timeRange"
                      :disabled="!item.available"
                    >
                      {{ item.time }}
                    </option>
                  </select>
                </div>
              </label>
            </div>
          </section>

          <section class="order-card">
            <header class="order-section-title">
              <span class="order-section-title__index">
                {{ isPackageMode ? 4 : 3 }}
              </span>
              <h2>{{ t("client.orderConfirm.sections.note") }}</h2>
            </header>
            <label class="order-field order-booking-note">
              <span>{{ t("client.orderConfirm.fields.bookingNote") }}</span>
              <textarea
                v-model.trim="form.remark"
                rows="4"
                maxlength="500"
                :placeholder="t('client.orderConfirm.placeholders.bookingNote')"
              />
            </label>
          </section>

        </div>

        <aside class="order-summary-side">
          <section class="order-summary-card">
            <h2>{{ t("client.orderConfirm.summary.title") }}</h2>
            <div
              class="order-summary-card__item"
              :class="{ 'order-summary-card__item--open': summaryAttachLines.length }"
            >
              <div>
                <h3>{{ summaryTitle }}</h3>
                <p>{{ summaryMeta }}</p>
              </div>
              <strong>{{ formatAed(summaryServiceAmount) }}</strong>
            </div>
            <div v-if="summaryAttachLines.length" class="order-summary-card__addons">
              <p>{{ t("client.orderList.addOns") }}</p>
              <div v-for="line in summaryAttachLines" :key="line.id">
                <span>{{ attachLineText(line) }}</span>
                <strong v-if="showAttachPrices">{{ formatAed(line.amount || 0) }}</strong>
              </div>
            </div>

            <div class="order-summary-card__prices">
              <div>
                <span>{{ t("client.orderConfirm.summary.subtotal") }}</span>
                <span>{{ formatAed(subtotal) }}</span>
              </div>
              <CheckoutPromoRow
                v-if="canEditPromo"
                v-model="promoCode"
                class="pay-promo"
                :loading="promoLoading"
                :error="promoError"
                :applied-code="voucherCode"
                :discount="voucherDiscount"
                @update:model-value="promoCode = $event; promoError = ''"
                @apply="applyCheckoutPromo"
                @remove="removeCheckoutPromo"
              />
              <div v-else-if="voucherDiscount > 0" class="order-summary-card__voucher">
                <span>{{ voucherLabel }}</span>
                <span>-{{ formatAed(voucherDiscount) }}</span>
              </div>
              <div>
                <span>{{ t("client.orderConfirm.summary.vat") }}</span>
                <span>{{ formatAed(tax) }}</span>
              </div>
              <div class="order-summary-card__total">
                <span>{{ t("client.orderConfirm.summary.total") }}</span>
                <span>{{ formatAed(total) }}</span>
              </div>
            </div>

            <TabbyPaymentOptions
              v-if="TabbyPaymentOptions"
              v-model="checkoutPaymentMethod"
              :available="tabbyAvailable"
              :active="tabbyActive"
              :checking="tabbyChecking"
              :can-resume="Boolean(tabbyResumeUrl)"
              :disabled="isSubmitting || promoLoading"
              :feedback="tabbyFeedback"
              :orders-route="tabbyReturned || tabbyFeedback === 'amount_changed' ? tabby.ordersRoute : undefined"
              @check="tabby.checkStatus"
              @resume="tabby.resume"
            />
            <button
              class="order-summary-card__submit"
              type="button"
              :disabled="isSubmitting || promoLoading || tabbyBlocked"
              @click="handleConfirm"
            >
              {{
                isPackageCartMode
                  ? t("client.cart.packageSaveVisit")
                  : isCartEditMode
                  ? locale.startsWith('ar') ? "تأكيد الدفع" : locale === "zh"
                    ? "确认结算"
                    : "Confirm Checkout"
                  : isCartMode
                    ? locale.startsWith('ar') ? "إضافة إلى سلة الحجز" : locale === "zh"
                      ? "加入预订购物车"
                      : "Add to Booking Cart"
                    : t("client.orderConfirm.summary.confirmPay")
              }}
            </button>
            <p class="order-summary-card__ssl">
              {{ t("client.orderConfirm.summary.ssl") }}
            </p>
          </section>
        </aside>
      </div>
    </section>

    <BookingPolicyConfirm
      v-model="policyDialogVisible"
      :agreed="agreedPolicy"
      :package-visit="isPackageMode"
      :submitting="isSubmitting"
      show-order-summary
      :order-summary-items="policySummaryItems"
      :subtotal-text="formatAed(subtotal)"
      :tax-text="formatAed(tax)"
      :total-text="formatAed(total)"
      @update:agreed="agreedPolicy = $event"
      @read-policy="openLegal('terms')"
      @continue="confirmPolicyAndContinue"
    />

    <AgreementDialog v-model="legalDialogVisible" :doc-type="legalDocType" />

    <SavedAddressManager
      ref="checkoutAddressEditorRef"
      :editor-only="true"
      @saved="handleCheckoutAddressSaved"
    />

    <el-dialog
      v-model="stripeDialogVisible"
      :title="locale.startsWith('ar') ? 'دفع Stripe' : locale === 'zh' ? 'Stripe 支付' : 'Stripe Payment'"
      width="560px"
      :close-on-click-modal="false"
      :close-on-press-escape="!stripeSubmitting"
      :show-close="!stripeSubmitting"
      @closed="destroyStripeElements"
    >
      <div class="stripe-dialog-body">
        <p class="stripe-dialog-tip">
          {{
            locale.startsWith('ar') ? "تظهر المحافظ المتاحة في الأعلى، ويمكنك أيضاً إدخال بيانات البطاقة في الأسفل" : locale === "zh"
              ? "可用的钱包方式会显示在上方；也可以直接填写银行卡信息完成支付"
              : "Available wallets appear above; you can also enter your card details below"
          }}
        </p>
        <div
          class="stripe-express-wrap"
          :class="{
            'stripe-express-wrap--hidden':
              !stripeExpressVisible && !stripeInitializing,
          }"
        >
          <div
            ref="stripeExpressContainerRef"
            class="stripe-express-container"
          ></div>
        </div>
        <div
          ref="stripeElementContainerRef"
          class="stripe-element-container"
        ></div>
      </div>
      <template #footer>
        <div class="stripe-dialog-actions">
          <button
            class="stripe-dialog-btn stripe-dialog-btn--ghost"
            type="button"
            :disabled="stripeSubmitting"
            @click="stripeDialogVisible = false"
          >
            {{ locale.startsWith('ar') ? "إلغاء" : locale === "zh" ? "取消" : "Cancel" }}
          </button>
          <button
            class="stripe-dialog-btn stripe-dialog-btn--primary"
            type="button"
            :disabled="stripeSubmitting || stripeInitializing"
            @click="handleStripeConfirm"
          >
            {{
              stripeSubmitting
                ? locale.startsWith('ar') ? "جارٍ الدفع..." : locale === "zh"
                  ? "支付中..."
                  : "Paying..."
                : locale.startsWith('ar') ? "ادفع الآن" : locale === "zh"
                  ? "立即支付"
                  : "Pay Now"
            }}
          </button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { pickContentText } from "@/modules/client/locales/supported"
import { ElMessage } from "element-plus"
import elLocaleEn from "element-plus/es/locale/lang/en"
import elLocaleZhCn from "element-plus/es/locale/lang/zh-cn"
import elLocaleAr from "element-plus/es/locale/lang/ar"
import { computed, nextTick, onMounted, onScopeDispose, reactive, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { useRoute, useRouter, type LocationQuery } from "vue-router"
import {
  getClientAddressList,
  saveContactAddress,
  getLatestAddress,
  getCartDetail,
  type AddressCategory,
  type ClientAddressRecord,
  type LatestAddressRecord,
  getAvailableSelectTime,
  getClientOrderDetailById,
  packageDetail,
  createPay,
  applyOrderCoupon,
  type CartSkuDetail,
  type OrderCouponCheckoutResult,
} from "@/modules/client/api"
import CheckoutPromoRow from "@/modules/client/components/CheckoutPromoRow.vue"
import { useCart } from "@/modules/client/composables/useCart"
import { TabbyPaymentOptions, useTabbyCheckout } from "@/modules/client/composables/useTabbyCheckout"
import { TABBY_CHECKOUT_ENABLED, checkoutRedirectUrl } from "@/modules/client/utils/tabby-checkout"
import AgreementDialog from "@/modules/client/components/agreement-dialog.vue"
import BookingPolicyConfirm from "@/modules/client/components/booking-policy-confirm.vue"
import SavedAddressManager from "@/modules/client/components/SavedAddressManager.vue"
import type { LegalDocType } from "@/modules/client/constants/legal"
import {
  formatContactName,
  readOrderSummaryAttachLines,
  splitContactName,
} from "@/modules/client/utils/order-localization"
import { toPlainText } from "@/modules/client/utils/plain-text"
import { trackAddToCart, trackInitiateCheckout } from "@/modules/client/utils/metaPixel"
import { usePackageFirstBooking } from "@/modules/client/composables/usePackageFirstBooking"
import { dubaiCalendarDate, loadPackageBookingTimes, packageDeadlineDate, packageValidityLastDate } from "@/modules/client/utils/package-booking-times"

type I18nText = Record<string, string>

type AvailableTimeRecord = {
  time?: string
  avaiable?: boolean
  available?: boolean
  timeRange?: number | string
}

type CheckoutAddressEditorHandle = {
  openCreate: (prefill?: {
    fullName?: string
    phoneCountryCode?: string
    phone?: string
    category?: AddressCategory
  }) => void
}

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n({ useScope: "global" })
const tabbyContext = ref<LocationQuery | null>(null)
const getQueryText = (key: string) => {
  const raw = route.query[key] ?? tabbyContext.value?.[key]
  if (Array.isArray(raw)) {
    return typeof raw[0] === "string" ? raw[0].trim() : ""
  }
  return typeof raw === "string" ? raw.trim() : ""
}
const isPackageCartMode = computed(() => getQueryText("mode") === "cart-package-visit")
const isNewPackageCart = computed(() => getQueryText("mode") === "cart-package")
const isPackageMode = computed(() => isPackageCartMode.value || isNewPackageCart.value || getQueryText("mode") === "package")
const packageBookingIdentity = () => isPackageCartMode.value
  ? getQueryText("cartItemId")
  : isNewPackageCart.value
    ? `new:${getQueryText("packageId")}`
    : getQueryText("orderId")
const packageCartSelections = () => {
  if (!isNewPackageCart.value) return null
  try {
    const parsed = JSON.parse(getQueryText("packageSelections"))
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}
const {
  options: packageServiceOptions,
  loading: packageServicesLoading,
  error: packageServicesError,
  reload: reloadPackageServices,
  validationMessage: packageServiceValidationMessage,
} = usePackageFirstBooking(
  isPackageMode,
  () => getQueryText("orderId"),
  locale,
  () => getQueryText("packageId"),
  () => isPackageCartMode.value ? getQueryText("cartItemId") : null,
  () => packageCartSelections(),
)
const packageServiceSpuIds = computed(() => [...new Set(packageServiceOptions.value.map((item) => item.spuId))].sort())
const DEFAULT_COUNTRY_CODE = "+971"
const DEFAULT_BOOKING_LEAD_MINUTES = 60
const configuredBookingLeadMinutes = Number(import.meta.env.VITE_BOOKING_LEAD_MINUTES)
const bookingLeadMinutes =
  Number.isFinite(configuredBookingLeadMinutes) && configuredBookingLeadMinutes >= 0
    ? configuredBookingLeadMinutes
    : DEFAULT_BOOKING_LEAD_MINUTES
const DUBAI_UTC_OFFSET = "+04:00"
const bookingThreshold = () => Date.now() + bookingLeadMinutes * 60 * 1000
const COUNTRY_CODE_ENTRIES = [
  { value: "+971", labelEn: "UAE +971", labelZh: "阿联酋 +971" },
  { value: "+966", labelEn: "Saudi Arabia +966", labelZh: "沙特阿拉伯 +966" },
  { value: "+1", labelEn: "United States +1", labelZh: "美国 +1" },
  { value: "+44", labelEn: "United Kingdom +44", labelZh: "英国 +44" },
  { value: "+91", labelEn: "India +91", labelZh: "印度 +91" },
  { value: "+86", labelEn: "China +86", labelZh: "中国 +86" },
]

const form = reactive({
  firstName: "",
  lastName: "",
  countryCode: DEFAULT_COUNTRY_CODE,
  phone: "",
  district: "",
  address: "",
  building: "",
  roomNo: "",
  community: "",
  latitude: null as number | null,
  longitude: null as number | null,
  remark: "",
  category: "others" as AddressCategory,
  serviceDate: "",
  timeRange: "",
})

const availableTimeRecords = ref<AvailableTimeRecord[]>([])
const isTimeOptionsLoading = ref(false)
const lastLoadedServiceDate = ref("")
const pendingTimeText = ref("")
const pendingTimeRange = ref("")
let availableTimesRequestSeq = 0
onScopeDispose(() => { availableTimesRequestSeq += 1 })

const agreedPolicy = ref(false)
const policyDialogVisible = ref(false)
const legalDialogVisible = ref(false)
const legalDocType = ref<LegalDocType>("terms")
const isSubmitting = ref(false)
const promoCode = ref("")
const promoLoading = ref(false)
const promoError = ref("")
const addressList = ref<ClientAddressRecord[]>([])
const addressListLoading = ref(false)
const addressListError = ref(false)
const selectedAddressId = ref<number | null>(null)
const addressPickerExpanded = ref(false)
const checkoutAddressEditorRef = ref<CheckoutAddressEditorHandle | null>(null)
let isApplyingSavedAddress = false
const serviceDatePickerRef = ref<{
  focus?: () => void
  handleOpen?: () => void
} | null>(null)
const ORDER_PAYMENT_METHOD = "stripe"
const CREATE_PAY_METHOD = "stripe"
const PAYMENT_STATUS_SYNC_DELAY_MS = 2000
const STRIPE_SCRIPT_ID = "hourx-stripe-js"
const stripePublishableKey =
  typeof import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY === "string"
    ? import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY.trim()
    : ""

const openLegal = (docType: LegalDocType) => {
  legalDocType.value = docType
  legalDialogVisible.value = true
}

type StripeElementInstance = {
  mount: (domElement: HTMLElement | string) => void
  destroy: () => void
  on?: (
    eventName: string,
    handler: (event?: any) => void | Promise<void>,
  ) => void
}

type StripeElementsInstance = {
  create: (
    type: string,
    options?: Record<string, unknown>,
  ) => StripeElementInstance
}

type StripeConfirmResult = {
  error?: { message?: string }
  paymentIntent?: { status?: string }
}

type StripeInstance = {
  elements: (options: Record<string, unknown>) => StripeElementsInstance
  confirmPayment: (
    options: Record<string, unknown>,
  ) => Promise<StripeConfirmResult>
}

type StripeFactory = (
  publishableKey: string,
  options?: { locale?: string },
) => StripeInstance | null

const stripeDialogVisible = ref(false)
const stripeInitializing = ref(false)
const stripeSubmitting = ref(false)
const stripeClientSecret = ref("")
const stripeCustomerSessionClientSecret = ref("")
const stripeExpressVisible = ref(true)
const stripeExpressContainerRef = ref<HTMLElement | null>(null)
const stripeElementContainerRef = ref<HTMLElement | null>(null)
const stripeInstance = ref<StripeInstance | null>(null)
const stripeElements = ref<StripeElementsInstance | null>(null)
const stripeExpressElement = ref<StripeElementInstance | null>(null)
const stripePaymentElement = ref<StripeElementInstance | null>(null)

const getStripeLocale = () => (locale.value.startsWith("ar") ? "ar" : locale.value.startsWith("zh") ? "zh" : "en")

const getDateText = (date: Date): string => {
  const yyyy = date.getFullYear()
  const mm = `${date.getMonth() + 1}`.padStart(2, "0")
  const dd = `${date.getDate()}`.padStart(2, "0")
  return `${yyyy}-${mm}-${dd}`
}

const getDubaiDateText = (timestamp: number): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(timestamp))
  const partMap = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${partMap.year}-${partMap.month}-${partMap.day}`
}

const normalizeText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : ""

const normalizeCoordinate = (value: unknown): number | null => {
  if (value === null || value === undefined || String(value).trim() === "") return null
  const coordinate = Number(value)
  return Number.isFinite(coordinate) ? coordinate : null
}

const normalizePhoneNumber = (value: unknown): string =>
  typeof value === "string" ? value.replace(/[^\d]/g, "") : ""

const normalizeAddressCategory = (value: unknown): AddressCategory => {
  if (value === "home" || value === "office" || value === "others") {
    return value
  }
  return "others"
}

const addressCategoryLabel = (category: unknown) => {
  const normalized = normalizeAddressCategory(category)
  return t(`client.orderConfirm.addressBook.categories.${normalized}`)
}

const addressCategoryIcon = (category: unknown) => {
  const normalized = normalizeAddressCategory(category)
  if (normalized === "home") return "⌂"
  if (normalized === "office") return "▣"
  return "●"
}

const selectedAddress = computed(
  () =>
    addressList.value.find((item) => item.id === selectedAddressId.value) ||
    null,
)

const formatAddressLine = (item: ClientAddressRecord) =>
  [
    normalizeText(item.community) || normalizeText(item.district),
    normalizeText(item.address),
    normalizeText(item.building),
    normalizeText(item.roomNo),
  ]
    .filter(Boolean)
    .join(", ")

const getAddressFullName = (item: ClientAddressRecord) =>
  normalizeText(item.fullName)

const normalizeAddressRecord = (
  item: ClientAddressRecord,
): ClientAddressRecord | null => {
  const id = Number(item?.id)
  if (!Number.isFinite(id) || id <= 0) return null
  return {
    ...item,
    id,
    fullName: normalizeText(item.fullName),
    phoneCountryCode:
      normalizeText(item.phoneCountryCode) || DEFAULT_COUNTRY_CODE,
    phone: normalizeText(item.phone),
    district: normalizeText(item.district),
    address: normalizeText(item.address),
    building: normalizeText(item.building),
    roomNo: normalizeText(item.roomNo),
    community: normalizeText(item.community),
    latitude: normalizeCoordinate(item.latitude) ?? undefined,
    longitude: normalizeCoordinate(item.longitude) ?? undefined,
    additionalNotes: normalizeText(item.additionalNotes),
    category: normalizeAddressCategory(item.category),
    isDefault: item.isDefault === true,
  }
}

const selectSavedAddress = (item: ClientAddressRecord) => {
  const fallbackName = splitContactName(getAddressFullName(item))
  isApplyingSavedAddress = true
  selectedAddressId.value = item.id
  form.firstName = fallbackName.firstName
  form.lastName = fallbackName.lastName
  form.countryCode =
    normalizeText(item.phoneCountryCode) || DEFAULT_COUNTRY_CODE
  form.phone = normalizeText(item.phone)
  form.district = normalizeText(item.district)
  form.address = normalizeText(item.address)
  form.building = normalizeText(item.building)
  form.roomNo = normalizeText(item.roomNo)
  form.community = normalizeText(item.community)
  form.latitude = normalizeCoordinate(item.latitude)
  form.longitude = normalizeCoordinate(item.longitude)
  form.category = normalizeAddressCategory(item.category)
  addressPickerExpanded.value = false
  isApplyingSavedAddress = false
}

const loadAddressBook = async (preferredId?: number | null) => {
  addressListLoading.value = true
  addressListError.value = false
  try {
    const records = await getClientAddressList()
    addressList.value = records
      .map(normalizeAddressRecord)
      .filter((item): item is ClientAddressRecord => item !== null)
    const preferred =
      addressList.value.find(
        (item) => preferredId && item.id === preferredId,
      ) ||
      addressList.value.find((item) => item.isDefault) ||
      addressList.value[0]
    if (preferred) {
      selectSavedAddress(preferred)
    } else {
      selectedAddressId.value = null
    }
  } catch (error) {
    console.error("load address list failed:", error)
    addressList.value = []
    selectedAddressId.value = null
    addressListError.value = true
    ElMessage.warning(t("client.orderConfirm.addressBook.listFailed"))
  } finally {
    addressListLoading.value = false
  }
}

const openAddAddressDialog = () => {
  checkoutAddressEditorRef.value?.openCreate({
    fullName: formatContactName(form.firstName, form.lastName),
    phoneCountryCode: form.countryCode || DEFAULT_COUNTRY_CODE,
    phone: form.phone,
    category: "home" as AddressCategory,
  })
}

const handleCheckoutAddressSaved = async (saved: {
  id: number | null
  record: ClientAddressRecord | null
}) => {
  await loadAddressBook(saved.id)
  if (saved.record) {
    const matched = addressList.value.find((item) => item.id === saved.record?.id)
    if (matched) {
      Object.assign(matched, {
        latitude: normalizeCoordinate(saved.record.latitude) ?? matched.latitude,
        longitude: normalizeCoordinate(saved.record.longitude) ?? matched.longitude,
      })
      selectSavedAddress(matched)
    }
  }
  addressPickerExpanded.value = false
}

const splitPhoneNumber = (
  value: unknown,
): { countryCode: string; phone: string } => {
  const text = normalizeText(value)
  if (!text) {
    return {
      countryCode: DEFAULT_COUNTRY_CODE,
      phone: "",
    }
  }

  const normalized = text.startsWith("+")
    ? `+${text.slice(1).replace(/[^\d]/g, "")}`
    : normalizePhoneNumber(text)
  const matchedCode = COUNTRY_CODE_ENTRIES.map((item) => item.value)
    .sort((left, right) => right.length - left.length)
    .find((code) => {
      const codeDigits = normalizePhoneNumber(code)
      return (
        normalized.startsWith(code) ||
        (!normalized.startsWith("+") && normalized.startsWith(codeDigits))
      )
    })

  if (!matchedCode) {
    return {
      countryCode: DEFAULT_COUNTRY_CODE,
      phone: normalized.startsWith("+")
        ? normalizePhoneNumber(normalized)
        : normalized,
    }
  }

  const matchedDigits = normalizePhoneNumber(matchedCode)
  return {
    countryCode: matchedCode,
    phone: normalized.startsWith(matchedCode)
      ? normalizePhoneNumber(normalized.slice(matchedCode.length))
      : normalizePhoneNumber(normalized.slice(matchedDigits.length)),
  }
}

const normalizeTimeRangeValue = (value: unknown): string => {
  if (value === null || value === undefined) {
    return ""
  }
  const text = String(value).trim()
  return text
}

const minServiceDate = computed(() => getDubaiDateText(bookingThreshold()))

const datePickerLocale = computed(() =>
  locale.value.startsWith("ar") ? elLocaleAr : locale.value.startsWith("zh") ? elLocaleZhCn : elLocaleEn,
)

const packageLastDate = ref("")
let packageWindowRequest = 0
const refreshPackageWindow = async () => {
  const request = ++packageWindowRequest
  if (!isPackageMode.value) {
    packageLastDate.value = ""
    return
  }
  const apply = (value: string) => {
    if (request === packageWindowRequest) packageLastDate.value = value
  }
  try {
    const orderId = getQueryText("orderId")
    if (orderId) {
      const detail = await getClientOrderDetailById(orderId)
      if (request !== packageWindowRequest) return
      const until = packageDeadlineDate(detail?.validUntil)
      if (until) {
        apply(until)
        return
      }
      const snapshot = detail?.packageSnapshot as { validDays?: number } | undefined
      const days = Number(snapshot?.validDays)
      apply(days > 0 ? packageValidityLastDate(dubaiCalendarDate(), days) : "")
      return
    }
    const packageId = getQueryText("packageId")
    if (!packageId) {
      apply("")
      return
    }
    const card = await packageDetail(packageId)
    if (request !== packageWindowRequest) return
    const days = Number(card?.validDays)
    apply(days > 0 ? packageValidityLastDate(dubaiCalendarDate(), days) : "")
  } catch {
    apply("")
  }
}
watch(isPackageMode, () => { void refreshPackageWindow() }, { immediate: true })
watch(() => [getQueryText("orderId"), getQueryText("packageId")] as const, () => { void refreshPackageWindow() })

const isServiceDateDisabled = (date: Date) => {
  const day = getDateText(date)
  if (day < minServiceDate.value) return true
  return Boolean(isPackageMode.value && packageLastDate.value && day > packageLastDate.value)
}

const localizedServiceDate = computed(() => {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(form.serviceDate)
  if (!matched) {
    return t("client.orderConfirm.fields.serviceDateHint")
  }

  const [, year, month, day] = matched
  if (locale.value.startsWith("zh")) {
    return `${year}年${Number(month)}月${Number(day)}日`
  }
  if (locale.value.startsWith("ar")) {
    return new Intl.DateTimeFormat("ar-AE-u-nu-latn", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))))
  }

  return new Intl.DateTimeFormat("en-AE", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))))
})

const extractServiceStartTime = (value: string): string => {
  const text = normalizeText(value)
  if (!text) {
    return ""
  }
  const [rangeStart = ""] = text.split("-")
  const normalized = normalizeText(rangeStart)
  const matched = /^(\d{1,2}):(\d{2})$/.exec(normalized)
  if (!matched) {
    return normalized
  }
  return `${matched[1].padStart(2, "0")}:${matched[2]}`
}

const isFutureServiceSlot = (dateText: string, timeText: string): boolean => {
  const startTime = extractServiceStartTime(timeText)
  if (!dateText || !startTime) {
    return false
  }
  const slotTimestamp = Date.parse(`${dateText}T${startTime}:00${DUBAI_UTC_OFFSET}`)
  if (Number.isNaN(slotTimestamp)) {
    return false
  }
  return slotTimestamp >= bookingThreshold()
}

const selectableTimeOptions = computed(() => {
  const selectedDate = normalizeText(form.serviceDate)
  if (!selectedDate) {
    return [] as Array<{ time: string; available: boolean; timeRange: string }>
  }

  if (selectedDate < minServiceDate.value) {
    return []
  }

  return availableTimeRecords.value
    .map((item) => {
      const timeRange = normalizeTimeRangeValue(item.timeRange)
      const time = normalizeText(item.time)
      if (!time || !timeRange) {
        return null
      }
      const apiAvailable = item.avaiable ?? item.available ?? false
      return {
        time,
        timeRange,
        available:
          Boolean(apiAvailable) && isFutureServiceSlot(selectedDate, time),
      }
    })
    .filter(
      (item): item is { time: string; available: boolean; timeRange: string } =>
        Boolean(item),
    )
})

const selectedTimeOption = computed(
  () =>
    selectableTimeOptions.value.find(
      (item) => item.timeRange === normalizeTimeRangeValue(form.timeRange),
    ) || null,
)

const applyPendingTimeText = () => {
  if (pendingTimeRange.value) {
    const matched = selectableTimeOptions.value.find(
      (item) => item.timeRange === pendingTimeRange.value,
    )
    if (matched) {
      form.timeRange = matched.timeRange
    }
    pendingTimeRange.value = ""
  }

  if (!pendingTimeText.value) {
    return
  }
  const matched = selectableTimeOptions.value.find((item) => {
    const time = normalizeText(item.time)
    return (
      time === pendingTimeText.value ||
      extractServiceStartTime(time) === pendingTimeText.value
    )
  })
  if (matched) {
    form.timeRange = matched.timeRange
  }
  pendingTimeText.value = ""
}

const openServiceDatePicker = () => {
  const picker = serviceDatePickerRef.value
  if (!picker) return

  if (typeof picker.handleOpen === "function") {
    picker.handleOpen()
    return
  }

  picker.focus?.()
}

const serviceTimePlaceholder = computed(() => {
  if (isPackageMode.value && packageServiceValidationMessage.value) {
    return packageServiceValidationMessage.value
  }
  if (!normalizeText(form.serviceDate)) {
    return locale.value.startsWith('ar') ? "يرجى اختيار التاريخ أولاً" : locale.value === "zh" ? "请先选择日期" : "Please select a date first"
  }
  if (isTimeOptionsLoading.value) {
    return locale.value.startsWith('ar') ? "جارٍ تحميل الأوقات..." : locale.value === "zh" ? "时间加载中..." : "Loading times..."
  }
  if (!selectableTimeOptions.value.length) {
    return locale.value.startsWith('ar') ? "لا توجد أوقات متاحة" : locale.value === "zh" ? "暂无可选时间" : "No available times"
  }
  return locale.value.startsWith('ar') ? "يرجى اختيار الوقت" : locale.value === "zh" ? "请选择时间" : "Please select time"
})

const clearAvailableTimes = (clearPendingRange = true) => {
  availableTimesRequestSeq += 1
  availableTimeRecords.value = []
  lastLoadedServiceDate.value = ""
  pendingTimeText.value = ""
  if (clearPendingRange) {
    pendingTimeRange.value = ""
  }
  form.timeRange = ""
  isTimeOptionsLoading.value = false
}

const fetchAvailableTimes = async (force = false) => {
  const serviceDate = normalizeText(form.serviceDate)
  const spuIds = isPackageMode.value ? packageServiceSpuIds.value : [getQueryText("spuId")].filter(Boolean)
  if (!serviceDate) {
    return
  }
  if (!spuIds.length || (isPackageMode.value && packageServiceValidationMessage.value)) {
    return
  }
  const requestKey = `${isPackageMode.value ? packageBookingIdentity() : "service"}:${spuIds.join(",")}:${serviceDate}`
  if (
    !force &&
    lastLoadedServiceDate.value === requestKey &&
    availableTimeRecords.value.length
  ) {
    return
  }

  const requestSeq = ++availableTimesRequestSeq
  if (isPackageMode.value) {
    availableTimeRecords.value = []
    form.timeRange = ""
  }
  isTimeOptionsLoading.value = true
  try {
    const payload = isPackageMode.value
      ? await loadPackageBookingTimes(
          spuIds,
          serviceDate,
          getQueryText("orderNo"),
          getQueryText("packageId"),
        )
      : await getAvailableSelectTime({
          spuId: Number.isFinite(Number(spuIds[0])) ? Number(spuIds[0]) : spuIds[0],
          serviceTime: serviceDate,
        })
    if (requestSeq !== availableTimesRequestSeq) {
      return
    }
    availableTimeRecords.value = Array.isArray(payload) ? payload : []
    lastLoadedServiceDate.value = requestKey
    applyPendingTimeText()
  } catch (error) {
    if (requestSeq !== availableTimesRequestSeq) {
      return
    }
    console.error("load available select time failed:", error)
    availableTimeRecords.value = []
    lastLoadedServiceDate.value = ""
  } finally {
    if (requestSeq === availableTimesRequestSeq) {
      isTimeOptionsLoading.value = false
    }
  }
}

const handleServiceTimeOpen = async () => {
  if (isPackageMode.value && packageServiceValidationMessage.value) {
    ElMessage.warning(packageServiceValidationMessage.value)
    return
  }
  if (!normalizeText(form.serviceDate)) {
    ElMessage.warning(
      t("client.orderConfirm.validation.requiredField", {
        field: t("client.orderConfirm.fields.serviceDate"),
      }),
    )
    return
  }
  await fetchAvailableTimes()
}

watch(
  () => form.serviceDate,
  (value, oldValue) => {
    if (value !== oldValue) {
      clearAvailableTimes(false)
      if (normalizeText(value)) {
        void fetchAvailableTimes(true)
      }
    }
  },
)

watch(
  () => [isPackageMode.value, packageBookingIdentity(), packageServiceSpuIds.value.join(","), packageServicesLoading.value, packageServicesError.value] as const,
  ([packageMode], [previousPackageMode]) => {
    if (!packageMode && !previousPackageMode) {
      return
    }
    clearAvailableTimes(!isPackageCartMode.value)
    if (
      packageMode &&
      !packageServiceValidationMessage.value &&
      packageServiceSpuIds.value.length &&
      normalizeText(form.serviceDate)
    ) {
      void fetchAvailableTimes(true)
    }
  },
)

watch(
  () => [
    form.firstName,
    form.lastName,
    form.countryCode,
    form.phone,
    form.district,
    form.address,
    form.building,
    form.roomNo,
    form.community,
    form.category,
  ],
  () => {
    if (!isApplyingSavedAddress && selectedAddressId.value !== null) {
      selectedAddressId.value = null
    }
  },
  { flush: "sync" },
)

watch(
  () =>
    selectableTimeOptions.value
      .map((item) => `${item.timeRange}:${item.available}`)
      .join("|"),
  () => {
    if (isTimeOptionsLoading.value) {
      return
    }
    applyPendingTimeText()
    const currentValue = normalizeTimeRangeValue(form.timeRange)
    const currentExists = selectableTimeOptions.value.some(
      (item) => item.timeRange === currentValue && item.available,
    )
    if (!currentExists) {
      const firstAvailable = selectableTimeOptions.value.find(
        (item) => item.available,
      )
      form.timeRange = firstAvailable?.timeRange || ""
    }
  },
  { immediate: true },
)

watch(
  () => stripeDialogVisible.value,
  (visible) => {
    if (visible) {
      return
    }
    stripeClientSecret.value = ""
    stripeCustomerSessionClientSecret.value = ""
    destroyStripeElements()
  },
)

watch(
  () => locale.value,
  async () => {
    if (!stripeDialogVisible.value || !stripeClientSecret.value) {
      return
    }
    await initStripeElements()
  },
)

const parseQueryJson = <T,>(key: string, fallback: T): T => {
  const raw = getQueryText(key)
  if (!raw) {
    return fallback
  }
  try {
    return JSON.parse(raw) as T
  } catch {
    try {
      const decoded = decodeURIComponent(raw)
      return JSON.parse(decoded) as T
    } catch {
      return fallback
    }
  }
}

const pickI18nValue = (i18n?: I18nText, fallback = ""): string =>
  pickContentText(i18n, locale.value, fallback)

const getQueryNumber = (key: string, fallback = 0) => {
  const numeric = Number(getQueryText(key))
  return Number.isFinite(numeric) ? numeric : fallback
}

const getPositiveQueryId = (key: string): number | null => {
  const text = getQueryText(key)
  if (!text) {
    return null
  }
  const numeric = Number(text)
  return Number.isSafeInteger(numeric) && numeric > 0 ? numeric : null
}

const orderId = computed(() => getPositiveQueryId("orderId"))
const packageId = computed(() => getPositiveQueryId("packageId"))
const isCartEditMode = computed(() => isPackageCartMode.value || getQueryText("mode") === "cart-edit")
const editingCartItemId = computed(() => getQueryText("cartItemId"))
const isCartMode = computed(() =>
  isNewPackageCart.value || isPackageCartMode.value || ["cart", "cart-edit"].includes(getQueryText("mode")),
)
const tabby = useTabbyCheckout(computed(() => isCartMode.value ? null : orderId.value), "web", tabbyContext, computed(() => total.value))
const {
  selected: checkoutPaymentMethod, available: tabbyAvailable, active: tabbyActive,
  checking: tabbyChecking, feedback: tabbyFeedback, resumeUrl: tabbyResumeUrl,
  returned: tabbyReturned, blocked: tabbyBlocked,
} = tabby
const canEditPromo = computed(() => !isCartMode.value && orderId.value !== null && !tabbyBlocked.value)
const cartSkuDetail = computed(() =>
  parseQueryJson<CartSkuDetail | null>("cartSkuDetail", null),
)
const { addItem, addPackageVisit, refreshCart, removeItems, replacePackageVisit } = useCart({
  initialize: !isPackageMode.value,
})

const summaryTitle = computed(() => {
  const fallbackTitle =
    toPlainText(getQueryText("title")) ||
    toPlainText(t("client.orderConfirm.summary.itemDefault"))
  return (
    toPlainText(
      pickI18nValue(parseQueryJson<I18nText>("titleI18n", {}), ""),
    ) || fallbackTitle
  )
})

const summaryMeta = computed(() => {
  if (isPackageMode.value) {
    return getQueryText("specSummary") || (locale.value.startsWith('ar') ? "زيارة واحدة لكل خدمة مشمولة" : locale.value === "zh" ? "每个服务各预约 1 次" : "One visit for every included service")
  }
  const selectedSpecValueIds = parseQueryJson<string[]>(
    "selectedSpecValueIds",
    [],
  )
  const specValueNameI18n = parseQueryJson<Record<string, I18nText>>(
    "specValueNameI18n",
    {},
  )
  if (Array.isArray(selectedSpecValueIds) && selectedSpecValueIds.length) {
    const labels = selectedSpecValueIds
      .map((id) => pickI18nValue(specValueNameI18n[String(id)], ""))
      .filter(Boolean)
    if (labels.length === selectedSpecValueIds.length) {
      return labels.join(" / ")
    }
  }
  return (
    getQueryText("specSummary") || t("client.orderConfirm.summary.metaDefault")
  )
})

const packageImageUrl = computed(() => {
  const parsed = parseQueryJson<unknown>("imageUrls", [])
  const candidates = Array.isArray(parsed)
    ? parsed
    : typeof parsed === "string"
      ? [parsed]
      : []
  const firstImage = candidates
    .map((value) => normalizeText(value))
    .find(Boolean)
  if (firstImage) {
    return firstImage
  }
  const raw = getQueryText("imageUrls")
  return /^https?:\/\//i.test(raw) || raw.startsWith("/") ? raw : ""
})

const explicitSubtotal = computed(() => getQueryNumber("subtotal", 0))
const explicitTax = computed(() => getQueryNumber("tax", 0))
const total = computed(() =>
  getQueryText("total")
    ? getQueryNumber("total", 0)
    : explicitSubtotal.value + explicitTax.value,
)
const subtotal = computed(() =>
  getQueryText("subtotal") ? explicitSubtotal.value : total.value / 1.05,
)
const tax = computed(() =>
  getQueryText("tax") ? explicitTax.value : Math.max(0, total.value - subtotal.value),
)
const voucherCode = computed(() => getQueryText("couponCode"))
const voucherDiscount = computed(() => Math.max(0, getQueryNumber("couponDiscount", 0)))
const voucherLabel = computed(() => (
  voucherCode.value
    ? `${t("client.orderConfirm.summary.voucher")} (${voucherCode.value})`
    : t("client.orderConfirm.summary.voucher")
))

const formatAed = (value: number) => `AED ${value.toFixed(2)}`
const roundMoney = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100

const summaryAttachLines = computed(() => {
  const localeName = String(locale.value || "")
  const pricedLines = readOrderSummaryAttachLines(
    parseQueryJson("attachLines", []),
    localeName,
  )
  if (pricedLines.length) return pricedLines
  return readOrderSummaryAttachLines(
    parseQueryJson("attachSelections", []),
    localeName,
  )
})
const summaryAttachAmount = computed(() =>
  roundMoney(
    summaryAttachLines.value.reduce(
      (sum, line) => sum + (Number(line.amount) || 0),
      0,
    ),
  ),
)
const explicitServiceAmount = computed(() => {
  if (!getQueryText("serviceAmount")) return null
  const numeric = getQueryNumber("serviceAmount", Number.NaN)
  return Number.isFinite(numeric) ? numeric : null
})
const showAttachPrices = computed(() => {
  const lines = summaryAttachLines.value
  if (!lines.length || lines.some((line) => line.amount === undefined)) return false
  const service =
    explicitServiceAmount.value ??
    roundMoney(Math.max(0, subtotal.value - summaryAttachAmount.value))
  return (
    Math.abs(roundMoney(service + summaryAttachAmount.value) - roundMoney(subtotal.value)) <=
    0.05
  )
})
const summaryServiceAmount = computed(() => {
  if (!showAttachPrices.value) return subtotal.value
  if (explicitServiceAmount.value !== null) return explicitServiceAmount.value
  return roundMoney(Math.max(0, subtotal.value - summaryAttachAmount.value))
})
const attachLineText = (line: { label: string; quantity: number }) =>
  `${line.label} × ${line.quantity}`
const policySummaryItems = computed(() => [
  {
    title: summaryTitle.value,
    meta: summaryMeta.value,
    amountText: formatAed(summaryServiceAmount.value),
  },
  ...summaryAttachLines.value.map((line) => ({
    title: attachLineText(line),
    amountText: showAttachPrices.value ? formatAed(line.amount || 0) : "",
  })),
])

const extractEnvelopeData = <T,>(payload: unknown): T | null => {
  if (payload === null || payload === undefined) {
    return null
  }
  if (payload && typeof payload === "object") {
    const maybe = payload as Record<string, unknown>
    if ("data" in maybe) {
      return (maybe.data ?? null) as T | null
    }
  }
  return payload as T
}

const buildValidationUrl = (): string => {
  if (typeof window === "undefined") {
    return ""
  }
  return `${window.location.origin}${window.location.pathname}`
}

const loadStripeJs = async () => {
  if (typeof window === "undefined") {
    throw new Error("Stripe is only available in browser")
  }

  if (typeof (window as any).Stripe === "function") {
    return
  }

  await new Promise<void>((resolve, reject) => {
    const existed = document.getElementById(
      STRIPE_SCRIPT_ID,
    ) as HTMLScriptElement | null
    if (existed) {
      existed.addEventListener("load", () => resolve(), { once: true })
      existed.addEventListener(
        "error",
        () => reject(new Error("Failed to load Stripe.js")),
        {
          once: true,
        },
      )
      return
    }

    const script = document.createElement("script")
    script.id = STRIPE_SCRIPT_ID
    script.src = "https://js.stripe.com/v3/"
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("Failed to load Stripe.js"))
    document.head.appendChild(script)
  })
}

const destroyStripeElements = () => {
  try {
    stripeExpressElement.value?.destroy?.()
  } catch {
    // Ignore express checkout destroy errors during dialog close.
  }
  try {
    stripePaymentElement.value?.destroy?.()
  } catch {
    // Ignore stripe element destroy errors during dialog close.
  }
  stripeExpressElement.value = null
  stripePaymentElement.value = null
  stripeElements.value = null
  stripeExpressVisible.value = true
}

const initStripeElements = async () => {
  if (!stripeClientSecret.value) {
    return
  }
  if (!stripePublishableKey) {
    throw new Error(
      locale.value.startsWith('ar') ? "مفتاح Stripe العام مفقود، يرجى ضبط VITE_STRIPE_PUBLISHABLE_KEY." : locale.value === "zh"
        ? "缺少 Stripe 公钥，请配置 VITE_STRIPE_PUBLISHABLE_KEY"
        : "Missing Stripe publishable key, please set VITE_STRIPE_PUBLISHABLE_KEY.",
    )
  }

  stripeInitializing.value = true
  try {
    await loadStripeJs()
    const stripeFactory = (window as any).Stripe as StripeFactory | undefined
    if (typeof stripeFactory !== "function") {
      throw new Error("Stripe SDK is unavailable")
    }

    stripeInstance.value = stripeFactory(stripePublishableKey, {
      locale: getStripeLocale(),
    }) as StripeInstance
    if (!stripeInstance.value) {
      throw new Error("Stripe initialization failed")
    }

    await nextTick()
    const expressContainer = stripeExpressContainerRef.value
    const container = stripeElementContainerRef.value
    if (!container) {
      throw new Error("Stripe container is missing")
    }

    destroyStripeElements()
    const elements = stripeInstance.value.elements({
      clientSecret: stripeClientSecret.value,
      ...(stripeCustomerSessionClientSecret.value
        ? { customerSessionClientSecret: stripeCustomerSessionClientSecret.value }
        : {}),
      appearance: { theme: "stripe" },
    })
    if (expressContainer) {
      const expressElement = elements.create("expressCheckout", {
        paymentMethods: {
          applePay: "always",
          googlePay: "always",
        },
      })
      expressElement.on?.(
        "ready",
        (event?: {
          availablePaymentMethods?: Record<string, unknown> | null
        }) => {
          stripeExpressVisible.value = Boolean(event?.availablePaymentMethods)
        },
      )
      expressElement.on?.("confirm", async () => {
        await handleStripeExpressConfirm()
      })
      expressElement.mount(expressContainer)
      stripeExpressElement.value = expressElement
    }
    const paymentElement = elements.create("payment")
    paymentElement.mount(container)
    stripeElements.value = elements
    stripePaymentElement.value = paymentElement
  } finally {
    stripeInitializing.value = false
  }
}

const openStripeDialog = async (
  clientSecret: string,
  customerSessionClientSecret = "",
) => {
  stripeClientSecret.value = clientSecret
  stripeCustomerSessionClientSecret.value = customerSessionClientSecret
  stripeDialogVisible.value = true
  await initStripeElements()
}

const handleStripeSuccess = async () => {
  stripeDialogVisible.value = false
  ElMessage.success(t("client.orderConfirm.validation.orderSuccess"))
  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, PAYMENT_STATUS_SYNC_DELAY_MS)
  })
  if (!isPackageMode.value) {
    try {
      await refreshCart()
    } catch (error) {
      console.warn("Payment succeeded but refreshing the cart failed:", error)
    }
  }
  await router.push({
    name: "booking-success",
    query: {
      orderId: String(orderId.value || ""),
      kind: isPackageMode.value ? "package" : "booking",
      service: summaryTitle.value,
      scheduled: `${form.serviceDate} ${selectedTimeOption.value?.time || ""}`.trim(),
      amount: String(total.value),
    },
  })
}

const handleStripeConfirmResult = async (
  confirmResult: StripeConfirmResult,
) => {
  const errorMessage = normalizeText(confirmResult.error?.message)
  if (errorMessage) {
    throw new Error(errorMessage)
  }

  const status = normalizeText(
    confirmResult.paymentIntent?.status,
  ).toLowerCase()
  if (
    status === "succeeded" ||
    status === "processing" ||
    status === "requires_capture"
  ) {
    await handleStripeSuccess()
    return
  }

  if (!status) {
    return
  }

  throw new Error(
    locale.value.startsWith('ar') ? `حالة دفع غير متوقعة: ${status}` : locale.value === "zh"
      ? `支付状态异常: ${status}`
      : `Unexpected payment status: ${status}`,
  )
}

const handleStripeExpressConfirm = async () => {
  if (stripeSubmitting.value || stripeInitializing.value) {
    return
  }
  if (!stripeInstance.value || !stripeElements.value) {
    ElMessage.error(
      locale.value.startsWith('ar') ? "دفع محفظة Stripe غير جاهز." : locale.value === "zh"
        ? "Stripe 钱包支付组件尚未初始化"
        : "Stripe wallet checkout is not ready.",
    )
    return
  }

  stripeSubmitting.value = true
  try {
    const confirmResult = await stripeInstance.value.confirmPayment({
      elements: stripeElements.value,
      confirmParams: {
        return_url: `${window.location.origin}/orders`,
      },
    })
    await handleStripeConfirmResult(confirmResult)
  } catch (error: any) {
    ElMessage.error(error?.message || "Stripe wallet payment failed")
  } finally {
    stripeSubmitting.value = false
  }
}

const handleStripeConfirm = async () => {
  if (stripeSubmitting.value || stripeInitializing.value) {
    return
  }
  if (!stripeInstance.value || !stripeElements.value) {
    ElMessage.error(
      locale.value.startsWith('ar') ? "مكوّن دفع Stripe غير جاهز." : locale.value === "zh"
        ? "Stripe 支付组件尚未初始化"
        : "Stripe payment component is not ready.",
    )
    return
  }

  stripeSubmitting.value = true
  try {
    const confirmResult = await stripeInstance.value.confirmPayment({
      elements: stripeElements.value,
      redirect: "if_required",
      confirmParams: {
        return_url: `${window.location.origin}/orders`,
      },
    })
    await handleStripeConfirmResult(confirmResult)
  } catch (error: any) {
    ElMessage.error(error?.message || "Stripe payment failed")
  } finally {
    stripeSubmitting.value = false
  }
}

const normalizeTimestamp = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.abs(value) < 1e12 ? value * 1000 : value
  }
  if (typeof value === "string") {
    const text = value.trim()
    if (!text) return null
    const numeric = Number(text)
    if (Number.isFinite(numeric)) {
      return Math.abs(numeric) < 1e12 ? numeric * 1000 : numeric
    }
  }
  return null
}

const parseServiceDateTime = (
  value: unknown,
): { date: string; time: string } => {
  const timestamp = normalizeTimestamp(value)
  if (timestamp !== null) {
    const parsedByTs = new Date(timestamp)
    if (!Number.isNaN(parsedByTs.getTime())) {
      const yyyy = parsedByTs.getFullYear()
      const mm = `${parsedByTs.getMonth() + 1}`.padStart(2, "0")
      const dd = `${parsedByTs.getDate()}`.padStart(2, "0")
      const hh = `${parsedByTs.getHours()}`.padStart(2, "0")
      const mi = `${parsedByTs.getMinutes()}`.padStart(2, "0")
      return {
        date: `${yyyy}-${mm}-${dd}`,
        time: `${hh}:${mi}`,
      }
    }
  }

  const text = normalizeText(value)
  if (!text) return { date: "", time: "" }

  const matched = text.match(/(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/)
  if (matched) {
    return { date: matched[1] || "", time: matched[2] || "" }
  }

  const parsed = new Date(text)
  if (!Number.isNaN(parsed.getTime())) {
    const yyyy = parsed.getFullYear()
    const mm = `${parsed.getMonth() + 1}`.padStart(2, "0")
    const dd = `${parsed.getDate()}`.padStart(2, "0")
    const hh = `${parsed.getHours()}`.padStart(2, "0")
    const mi = `${parsed.getMinutes()}`.padStart(2, "0")
    return {
      date: `${yyyy}-${mm}-${dd}`,
      time: `${hh}:${mi}`,
    }
  }

  const dateOnly = text.match(/(\d{4}-\d{2}-\d{2})/)
  return { date: dateOnly?.[1] || "", time: "" }
}

const fillFormByLatestAddress = (payload: LatestAddressRecord | null) => {
  if (!payload || typeof payload !== "object") {
    return
  }

  const dateTime = parseServiceDateTime(payload.serviceDateTime)
  const serviceDate = normalizeText(
    (payload as LatestAddressRecord & { serviceTime?: string }).serviceTime,
  )
  const timeRange = normalizeTimeRangeValue(
    (payload as LatestAddressRecord & { timeRange?: number | string })
      .timeRange,
  )

  if (serviceDate) {
    form.serviceDate = serviceDate
  } else if (dateTime.date) {
    form.serviceDate = dateTime.date
  }

  if (timeRange) {
    pendingTimeRange.value = timeRange
    form.timeRange = timeRange
  } else if (dateTime.time) {
    pendingTimeText.value = dateTime.time
  }
}

const loadLatestAddress = async () => {
  try {
    const payload = await getLatestAddress()
    fillFormByLatestAddress(payload)
  } catch (error) {
    console.error("load latest address failed:", error)
  }
}

const buildServiceDateTime = (): string | undefined => {
  const date = normalizeText(form.serviceDate)
  const time = extractServiceStartTime(selectedTimeOption.value?.time || "")
  if (!date) {
    return undefined
  }
  const timeValue = time || "00:00"
  const slotTimestamp = Date.parse(`${date}T${timeValue}:00${DUBAI_UTC_OFFSET}`)
  if (Number.isNaN(slotTimestamp) || slotTimestamp < bookingThreshold()) {
    return undefined
  }
  return `${date} ${timeValue}`
}

const startStripePayment = async (targetOrderId: number) => {
  const validationUrl = buildValidationUrl()
  const createPayload = {
    orderId: targetOrderId,
    paymentMethod: CREATE_PAY_METHOD,
    validationUrl,
  }
  const paymentResponse = await createPay(createPayload)
  const paymentData =
    extractEnvelopeData<Record<string, unknown>>(paymentResponse)
  if (!paymentData || typeof paymentData !== "object") {
    throw new Error("Create payment response is empty")
  }

  const clientSecret = normalizeText(paymentData.clientSecret)
  if (clientSecret) {
    await openStripeDialog(
      clientSecret,
      normalizeText(paymentData.customerSessionClientSecret),
    )
    return
  }

  const approvalUrl = checkoutRedirectUrl(
    paymentData.approvalUrl ||
      paymentData.redirectUrl ||
      paymentData.checkoutUrl,
  )
  if (approvalUrl && typeof window !== "undefined") {
    window.location.href = approvalUrl
    return
  }

  throw new Error(
    locale.value.startsWith('ar') ? "معلمات دفع Stripe غير مكتملة (clientSecret أو رابط التحويل). يرجى المحاولة مرة أخرى." : locale.value === "zh"
      ? "未获取到支付参数（clientSecret/跳转链接），请稍后重试"
      : "Missing Stripe payment params (clientSecret/redirect URL), please try again.",
  )
}

const getValidationMessage = (): string => {
  if (isPackageMode.value) {
    if ((!isPackageCartMode.value && !isNewPackageCart.value && orderId.value === null) || packageId.value === null) {
      return locale.value.startsWith('ar') ? "طلب الباقة غير صالح. ارجع إلى تفاصيل الباقة ثم أعد المحاولة." : locale.value === "zh"
        ? "套餐订单信息无效，请返回套餐详情后重试"
        : "The package order is invalid. Please return to the package details and try again."
    }
    if (packageServicesLoading.value) {
      return locale.value.startsWith('ar') ? "خدمات الباقة قيد التحميل. يرجى الانتظار." : locale.value === "zh"
        ? "套餐服务正在加载，请稍候"
        : "Package services are loading. Please wait."
    }
    if (packageServicesError.value) {
      return packageServicesError.value
    }
    if (packageServiceValidationMessage.value) {
      return packageServiceValidationMessage.value
    }
  }
  if (!isCartMode.value && orderId.value === null) {
    return t("client.orderConfirm.validation.orderIdMissing")
  }
  if (selectedAddressId.value === null) {
    return locale.value.startsWith('ar') ? "يرجى اختيار جهة اتصال محفوظة وعنوان الخدمة" : locale.value === "zh"
      ? "请先选择个人中心中保存的联系信息与服务地址"
      : "Please select a saved contact and service address"
  }
  if (!selectedAddress.value || !getAddressFullName(selectedAddress.value)) {
    return t("client.orderConfirm.validation.requiredField", {
      field: t("client.orderConfirm.fields.fullName"),
    })
  }
  if (!normalizePhoneNumber(form.phone)) {
    return t("client.orderConfirm.validation.requiredField", {
      field: t("client.orderConfirm.fields.phone"),
    })
  }
  if (!normalizeText(form.address)) {
    return t("client.orderConfirm.validation.requiredField", {
      field: t("client.orderConfirm.fields.address"),
    })
  }
  if (!normalizeText(form.building)) {
    return t("client.orderConfirm.validation.requiredField", {
      field: t("client.orderConfirm.fields.building"),
    })
  }
  if (!normalizeText(form.serviceDate)) {
    return t("client.orderConfirm.validation.requiredField", {
      field: t("client.orderConfirm.fields.serviceDate"),
    })
  }
  if (!normalizeTimeRangeValue(form.timeRange)) {
    return t("client.orderConfirm.validation.requiredField", {
      field: t("client.orderConfirm.fields.serviceTime"),
    })
  }
  if (isPackageMode.value && (
    isTimeOptionsLoading.value || !selectedTimeOption.value?.available ||
    lastLoadedServiceDate.value !== `${packageBookingIdentity()}:${packageServiceSpuIds.value.join(",")}:${normalizeText(form.serviceDate)}`
  )) {
    return locale.value.startsWith('ar') ? "اختر وقتاً متاحاً لكل خدمة مشمولة." : locale.value === "zh"
      ? "请选择所有套餐服务均可预约的时段"
      : "Select a time available for every included service."
  }
  if (!buildServiceDateTime()) {
    return t("client.orderConfirm.validation.futureTime")
  }
  return ""
}

const goBack = () => {
  if (typeof window !== "undefined" && window.history.length > 1) {
    router.back()
    return
  }
  if (isPackageMode.value && packageId.value !== null) {
    router.push({
      name: "package-detail",
      params: { id: String(packageId.value) },
    })
    return
  }
  const spuId = getQueryText("spuId")
  if (spuId) {
    router.push({
      name: "product-detail",
      params: { spuId },
    })
    return
  }
  router.push("/services/daily-cleaning")
}

const goManageAddresses = () => {
  openAddAddressDialog()
}

const submitBooking = async () => {
  if (isSubmitting.value || tabbyBlocked.value) {
    return
  }

  if (isPackageMode.value) {
    const validationMessage = getValidationMessage()
    if (validationMessage) {
      ElMessage.warning(validationMessage)
      return
    }
    if (!isCartMode.value && !agreedPolicy.value) {
      ElMessage.warning(t("client.orderConfirm.validation.policy"))
      return
    }
  }

  const serviceDateTime = buildServiceDateTime()
  if (!serviceDateTime) {
    ElMessage.warning(t("client.orderConfirm.validation.futureTime"))
    return
  }
  if (!isCartMode.value && orderId.value === null) {
    ElMessage.warning(t("client.orderConfirm.validation.orderIdMissing"))
    return
  }

  const useTabby = TABBY_CHECKOUT_ENABLED && !isCartMode.value && tabbyAvailable.value && checkoutPaymentMethod.value === "tabby"
  const addressPayload = {
    addressId: selectedAddressId.value as number,
    phoneCountryCode: normalizeText(form.countryCode) || DEFAULT_COUNTRY_CODE,
    phone: normalizeText(form.phone),
    district: normalizeText(form.district),
    serviceAddress: normalizeText(form.address),
    building: normalizeText(form.building),
    roomNo: normalizeText(form.roomNo),
    community: normalizeText(form.community),
    latitude: normalizeCoordinate(form.latitude) ?? undefined,
    longitude: normalizeCoordinate(form.longitude) ?? undefined,
    remark: normalizeText(form.remark),
    category: normalizeAddressCategory(form.category),
    serviceTime: normalizeText(form.serviceDate),
    timeRange: Number(form.timeRange),
    paymentMethod: useTabby ? "tabby" : ORDER_PAYMENT_METHOD,
  }

  const checkoutOrderId = orderId.value
  isSubmitting.value = true
  try {
    if (isNewPackageCart.value) {
      const selections = packageCartSelections()
      if (!selections?.length) {
        throw new Error(t("client.home.packages.chooseSkuRequired"))
      }
      await addPackageVisit({
        ...addressPayload,
        firstName: normalizeText(form.firstName),
        lastName: normalizeText(form.lastName),
        packageId: getQueryText("packageId"),
        packageSelections: selections,
      })
      trackAddToCart({
        contentId: getQueryText("packageId"),
        contentName: summaryTitle.value,
        contentType: "product_group",
        value: getQueryNumber("total"),
      })
      ElMessage.success(t("client.home.packages.added"))
      await router.replace({ name: "cart" })
      return
    }
    if (isPackageCartMode.value) {
      const originalRoute = route.fullPath
      const cartItemId = editingCartItemId.value
      const current = () => route.fullPath === originalRoute
      const replacement = await replacePackageVisit(cartItemId, getQueryText("packageId"), {
        ...addressPayload,
        firstName: normalizeText(form.firstName),
        lastName: normalizeText(form.lastName),
      }, current)
      if (!current()) return
      if (!replacement) {
        await fetchAvailableTimes(true)
        throw new Error(t("client.cart.packageScheduleInvalid"))
      }
      ElMessage.success(t("client.cart.packageVisitSaved"))
      await router.replace({
        name: "cart",
        query: getQueryText("resumeCart") === "1" ? { checkout: "1" } : undefined,
      })
      return
    }
    if (isCartMode.value) {
      if (!cartSkuDetail.value)
        throw new Error(
          locale.value.startsWith('ar') ? "إعداد خدمة السلة غير صالح" : locale.value === "zh"
            ? "购物车商品规格无效"
            : "Invalid cart service configuration",
        )
      await addItem({
        ...addressPayload,
        firstName: normalizeText(form.firstName),
        lastName: normalizeText(form.lastName),
        skuDetail: cartSkuDetail.value,
      })
      if (!isCartEditMode.value) {
        trackAddToCart({
          contentId: getQueryText("spuId") || getQueryText("skuId"),
          contentName: summaryTitle.value,
          value: getQueryNumber("total"),
        })
      }
      if (isCartEditMode.value && editingCartItemId.value) {
        await removeItems([editingCartItemId.value])
      }
      policyDialogVisible.value = false
      ElMessage.success(
        isCartEditMode.value
          ? locale.value.startsWith('ar') ? "تم تحديث حجز السلة" : locale.value === "zh"
            ? "购物车预约已更新"
            : "Cart booking updated"
          : locale.value.startsWith('ar') ? "تمت الإضافة إلى سلة الحجز" : locale.value === "zh"
            ? "已加入预订购物车"
            : "Added to booking cart",
      )
      await router.replace({
        name: "cart",
        query: isCartEditMode.value ? { checkout: "1" } : undefined,
      })
    } else {
      const result = await saveContactAddress({
        ...addressPayload,
        fullName: selectedAddress.value
          ? getAddressFullName(selectedAddress.value)
          : formatContactName(form.firstName, form.lastName),
        orderId: checkoutOrderId,
      })
      if (orderId.value !== checkoutOrderId) return
      console.info("save contact address success:", result)
      policyDialogVisible.value = false
      if (useTabby) await tabby.start(checkoutOrderId as number)
      else if (!tabbyBlocked.value) await startStripePayment(checkoutOrderId as number)
    }
  } catch (error: any) {
    console.error("save contact address failed:", error)
    ElMessage.error(error?.message || "Payment request failed")
  } finally {
    isSubmitting.value = false
  }
}

const moneyText = (value: unknown) => {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric.toFixed(2) : "0.00"
}

const syncPromoTotals = async (result: OrderCouponCheckoutResult | null) => {
  if (!result) {
    throw new Error(t("client.productDetail.booking.createOrderFailed"))
  }
  const nextQuery: Record<string, string> = {}
  Object.entries({ ...tabbyContext.value, ...route.query }).forEach(([key, value]) => {
    if (key === "couponCode" || key === "couponDiscount") return
    const text = Array.isArray(value) ? value[0] : value
    if (typeof text === "string") nextQuery[key] = text
  })
  nextQuery.subtotal = moneyText(result.amountWithoutTax)
  nextQuery.tax = moneyText(result.taxAmount)
  nextQuery.total = moneyText(result.amountWithTax)
  const code = String(result.couponCode || "").trim()
  const discount = Number(result.discountAmount || 0)
  if (code && discount > 0) {
    nextQuery.couponCode = code
    nextQuery.couponDiscount = moneyText(discount)
  }
  promoCode.value = ""
  if (tabbyReturned.value) tabbyContext.value = nextQuery
  else await router.replace({ query: nextQuery })
}

const applyCheckoutPromo = async () => {
  if (promoLoading.value || isSubmitting.value || tabbyBlocked.value || orderId.value === null) return
  const code = promoCode.value.trim()
  if (!code) {
    promoError.value = t("client.orderConfirm.summary.promoPlaceholder")
    return
  }
  promoLoading.value = true
  promoError.value = ""
  try {
    await syncPromoTotals(await applyOrderCoupon(orderId.value, code))
    void tabby.refreshAvailability()
  } catch (error: unknown) {
    promoError.value = promoFailure(error)
  } finally {
    promoLoading.value = false
  }
}

const removeCheckoutPromo = async () => {
  if (promoLoading.value || isSubmitting.value || tabbyBlocked.value || orderId.value === null) return
  promoLoading.value = true
  promoError.value = ""
  try {
    await syncPromoTotals(await applyOrderCoupon(orderId.value, ""))
    void tabby.refreshAvailability()
  } catch (error: unknown) {
    promoError.value = promoFailure(error)
  } finally {
    promoLoading.value = false
  }
}

const promoFailure = (error: unknown) => {
  const message = error instanceof Error ? error.message.trim() : ""
  if (!message || /request failed|network error|timeout/i.test(message)) {
    return t("client.orderConfirm.summary.promoUnavailable")
  }
  return message
}

const handleConfirm = () => {
  if (promoLoading.value || tabbyBlocked.value) return
  const validationMessage = getValidationMessage()
  if (validationMessage) {
    ElMessage.warning(validationMessage)
    return
  }
  if (isCartMode.value) {
    void submitBooking()
    return
  }
  agreedPolicy.value = false
  policyDialogVisible.value = true
}

const confirmPolicyAndContinue = async () => {
  if (!agreedPolicy.value) {
    ElMessage.warning(t("client.orderConfirm.validation.policy"))
    return
  }
  await submitBooking()
}

onMounted(async () => {
  void tabby.initialize()
  if (!isCartMode.value && !tabbyReturned.value) {
    trackInitiateCheckout({
      contentId: packageId.value || getQueryText("spuId") || orderId.value,
      contentName: summaryTitle.value,
      contentType: isPackageMode.value ? "product_group" : "product",
      value: getQueryNumber("total"),
      numItems: 1,
    })
  }
  let preferredAddressId: number | null = null
  if (isCartEditMode.value && editingCartItemId.value) {
    try {
      const cartItem = await getCartDetail(editingCartItemId.value)
      fillFormByLatestAddress(cartItem)
      form.remark = normalizeText(cartItem?.remark)
      const addressId = Number(cartItem?.addressId)
      preferredAddressId = Number.isFinite(addressId) ? addressId : null
    } catch (error: any) {
      ElMessage.warning(
        error?.message ||
          (locale.value.startsWith('ar') ? "تعذر تحميل حجز السلة" : locale.value === "zh"
            ? "购物车预约信息加载失败"
            : "Unable to load the cart booking"),
      )
    }
  } else {
    await loadLatestAddress()
  }
  await loadAddressBook(preferredAddressId)
})
</script>

<style scoped lang="scss">
.order-confirm-page {
  min-height: 100%;
  background: #f8fafc;
}

.order-confirm-container {
  width: min(1280px, calc(100% - 48px));
  margin: 0 auto;
}

.order-confirm-subheader {
  height: 64px;
  background: #fff;
  border-top: 1px solid #f3f4f6;
  border-bottom: 1px solid #e5e7eb;
}

.order-confirm-subheader__inner {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.order-confirm-back {
  height: 64px;
  border: 0;
  background: transparent;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--hourx-brand);
  font-size: 20px;
  font-weight: 800;
  line-height: 1;
  cursor: pointer;
  padding: 0;
}

.order-confirm-back__icon {
  color: rgba(15, 23, 42, 0.9);
  font-size: 24px;
}

.order-confirm-secure {
  margin: 0;
  color: rgba(15, 23, 42, 0.5);
  font-size: 13px;
  font-weight: 700;
}

.order-confirm-body {
  padding: 16px 0 44px;
}

.order-confirm-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 24px;
  align-items: start;
}

.order-confirm-main {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.order-card {
  border: 1px solid #f3f4f6;
  border-radius: 16px;
  background: #fff;
  padding: 24px;
}

.order-package-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.order-package-preview {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: 18px;
  align-items: center;
  padding: 16px;
  border: 1px solid #e8edf3;
  border-radius: 14px;
  background: #f8fafc;
}

.order-package-preview__media {
  width: 112px;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: var(--hourx-brand-soft);
  color: var(--hourx-brand);
  font-size: 28px;
  font-weight: 900;
}

.order-package-preview__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.order-package-preview__content {
  min-width: 0;
}

.order-package-preview__content > span {
  color: var(--hourx-brand);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.order-package-preview__content h3 {
  margin: 6px 0 0;
  color: rgba(15, 23, 42, 0.92);
  font-size: 20px;
  line-height: 1.35;
  font-weight: 900;
}

.order-package-preview__content p {
  margin: 6px 0 0;
  color: rgba(15, 23, 42, 0.56);
  font-size: 14px;
  line-height: 1.55;
}

.order-package-guidance {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 14px 16px;
  border-radius: 13px;
  background: var(--hourx-brand-soft);
  color: rgba(15, 23, 42, 0.72);
}

.order-package-guidance > span {
  width: 20px;
  height: 20px;
  flex: 0 0 auto;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--hourx-brand);
  color: #fff;
  font-size: 12px;
  font-weight: 900;
}

.order-package-guidance p {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
}

.order-package-service {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 2px;
}

.order-package-service__list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.order-package-service__list li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid #e2e8f0; border-radius: 10px; }
.order-package-service__list li > span { min-width: 0; }
.order-package-service__list strong { font-size: 14px; }
.order-package-service__list small { display: block; margin-top: 3px; color: #64748b; font-size: 12px; }
.order-package-service__list b { flex: 0 0 auto; font-size: 13px; }

.order-package-service__state {
  margin: 0;
  color: rgba(15, 23, 42, 0.56);
  font-size: 12px;
  line-height: 1.5;
}

.order-package-service__state--error {
  max-width: 560px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: #b42318;
}

.order-package-service__state--error button {
  flex: 0 0 auto;
  border: 0;
  background: transparent;
  color: var(--hourx-brand);
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.order-package-service__state--error button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.order-section-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.order-section-title__index {
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: var(--hourx-brand-soft);
  color: var(--hourx-brand);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 800;
}

.order-section-title h2 {
  margin: 0;
  color: rgba(15, 23, 42, 0.9);
  font-size: 22px;
  line-height: 1.2;
  font-weight: 900;
}

.order-location-status {
  margin-inline-start: auto;
  color: var(--hourx-brand);
  font-size: 12px;
  font-weight: 700;
}

.order-fields-grid {
  margin-top: 18px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 14px;
}

.order-fields-stack {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.order-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.order-field > span {
  color: rgba(15, 23, 42, 0.9);
  font-size: 14px;
  font-weight: 700;
}

.order-field__hint {
  color: rgba(15, 23, 42, 0.55);
  font-size: 12px;
  line-height: 1.4;
}

.order-booking-note {
  margin-top: 18px;
}

.order-booking-note textarea {
  width: 100%;
  min-height: 104px;
  box-sizing: border-box;
  padding: 12px 14px;
  border: 1px solid #d1d5dc;
  border-radius: 10px;
  outline: 0;
  resize: vertical;
  color: rgba(15, 23, 42, 0.82);
  background: #fff;
  font: inherit;
  font-size: 15px;
  line-height: 1.5;
}

.order-booking-note textarea:focus {
  border-color: var(--hourx-brand);
  box-shadow: 0 0 0 3px rgb(23 105 194 / 12%);
}

.order-location-attribution {
  margin: -6px 0 0;
  color: rgba(15, 23, 42, 0.5);
  font-size: 11px;
  line-height: 1.4;
}

.order-location-attribution a {
  color: inherit;
}

.order-input-wrap {
  height: 50px;
  border: 1px solid #d1d5dc;
  border-radius: 10px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  gap: 8px;
}

.order-input-wrap i {
  width: 16px;
  color: rgba(15, 23, 42, 0.35);
  font-style: normal;
  font-size: 12px;
  line-height: 1;
  text-align: center;
  flex-shrink: 0;
}

.order-input-wrap input,
.order-input-wrap select {
  width: 100%;
  border: 0;
  outline: 0;
  background: transparent;
  color: rgba(15, 23, 42, 0.82);
  font-size: 16px;
}

.order-input-wrap input::placeholder {
  color: rgba(15, 23, 42, 0.45);
}

.order-input-wrap--date .order-date-picker {
  flex: 1;
  width: 100%;
  height: 100%;
}

.order-input-wrap--date i {
  cursor: pointer;
}

.order-date-picker :deep(.el-input__wrapper) {
  padding: 0;
  height: 100%;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  cursor: pointer;
}

.order-date-picker :deep(.el-input__prefix) {
  display: none;
}

.order-date-picker :deep(.el-input__inner) {
  height: 100%;
  color: rgba(15, 23, 42, 0.82);
  font-size: 16px;
  cursor: pointer;
}

.order-date-picker :deep(.el-input__inner::placeholder) {
  color: rgba(15, 23, 42, 0.45);
}

.order-phone-row {
  display: flex;
  gap: 12px;
}

.order-input-wrap--dial {
  width: 162px;
}

.order-input-wrap--dial select {
  cursor: pointer;
}

.order-input-wrap--phone {
  flex: 1;
}

.order-address-book {
  margin-top: 18px;
  padding: 16px;
  border: 1px solid #e4e9f0;
  border-radius: 14px;
  background: #f8fafc;
}

.order-address-book__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.order-address-book__bar strong {
  color: #05152b;
  font-size: 15px;
  font-weight: 800;
}

.order-address-book__bar button {
  min-height: 36px;
  border: 1px solid #05152b;
  border-radius: 9px;
  background: #fff;
  color: #05152b;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.order-address-book__bar button span {
  font-size: 20px;
  line-height: 1;
}

.order-address-book__state {
  margin: 16px 0 0;
  color: rgba(5, 21, 43, 0.56);
  font-size: 14px;
}

.order-address-book__state--error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid #fecaca;
  border-radius: 10px;
  background: #fff7f7;
  color: #b91c1c;
}

.order-address-book__state--error button {
  min-height: 32px;
  padding: 0 13px;
  border: 0;
  border-radius: 8px;
  background: #1769c2;
  color: #fff;
  font-weight: 800;
  cursor: pointer;
}

.order-address-book__state--empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px;
  border: 1px dashed #cbd5e1;
  border-radius: 10px;
  background: #fff;
}

.order-address-book__state--empty div {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
}

.order-address-book__state--empty strong {
  color: #05152b;
  font-size: 14px;
}

.order-address-book__state--empty span {
  line-height: 1.5;
}

.order-address-book__state--empty button {
  min-height: 36px;
  flex: 0 0 auto;
  padding: 0 16px;
  border: 0;
  border-radius: 9px;
  background: #1769c2;
  color: #fff;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.order-address-book__state--empty button:hover {
  background: #12569f;
}

.order-address-picker {
  position: relative;
  margin-top: 14px;
}

.order-address-picker__trigger,
.order-address-picker__option {
  width: 100%;
  min-width: 0;
  border: 0;
  background: #fff;
  color: #05152b;
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) 24px;
  align-items: center;
  gap: 12px;
  padding: 13px 14px;
  text-align: start;
  font: inherit;
  cursor: pointer;
}

.order-address-picker__trigger {
  min-height: 70px;
  border: 1px solid #d9e1eb;
  border-radius: 12px;
}

.order-address-picker.is-expanded .order-address-picker__trigger {
  border-color: #1769c2;
  border-radius: 12px 12px 0 0;
  box-shadow: 0 0 0 2px rgba(23, 105, 194, 0.08);
}

.order-address-picker__category-icon {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  background: #edf5ff;
  color: #1769c2;
  font-size: 18px;
  font-weight: 900;
}

.order-address-picker__summary {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.order-address-picker__summary strong {
  font-size: 14px;
  line-height: 1.3;
}

.order-address-picker__summary small {
  color: #64748b;
  font-size: 12px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.order-address-picker__arrow {
  justify-self: center;
  color: #64748b;
  font-size: 22px;
  line-height: 1;
  transition: transform 0.18s ease;
}

.order-address-picker.is-expanded .order-address-picker__arrow {
  transform: rotate(180deg);
}

.order-address-picker__list {
  position: absolute;
  top: calc(100% - 1px);
  left: 0;
  right: 0;
  z-index: 30;
  max-height: min(48vh, 360px);
  overflow-y: auto;
  border: 1px solid #1769c2;
  border-radius: 0 0 12px 12px;
  display: flex;
  flex-direction: column;
  background: #fff;
  box-shadow: 0 18px 40px rgba(5, 21, 43, 0.16);
}

.order-address-picker__option {
  border-bottom: 1px solid #edf1f5;
}

.order-address-picker__option:hover,
.order-address-picker__option.is-selected {
  background: #edf5ff;
}

.order-address-picker__check {
  justify-self: center;
  width: 20px;
  height: 20px;
  border: 1px solid #1769c2;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #1769c2;
  font-size: 12px;
  font-weight: 900;
}

.order-address-picker__manage {
  min-height: 44px;
  border: 0;
  background: #fff;
  color: #1769c2;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.order-address-card {
  position: relative;
  min-width: 0;
  overflow: hidden;
  border: 1px solid #d9e1eb;
  border-radius: 12px;
  background: #fff;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background-color 0.2s ease;
}

.order-address-card:hover {
  border-color: rgba(5, 21, 43, 0.55);
}

.order-address-card.is-selected {
  border-color: #05152b;
  background: #fbfdff;
  box-shadow: 0 0 0 2px rgba(5, 21, 43, 0.09);
}

.order-address-card__select {
  width: 100%;
  min-height: 164px;
  border: 0;
  background: transparent;
  color: rgba(5, 21, 43, 0.64);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 14px 14px 45px;
  text-align: start;
  font: inherit;
  cursor: pointer;
}

.order-address-card__select:focus-visible {
  outline: 2px solid #05152b;
  outline-offset: -3px;
}

.order-address-card__topline {
  width: 100%;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.order-address-card__select > strong {
  color: #05152b;
  font-size: 15px;
  line-height: 1.35;
}

.order-address-card__select > span:not(.order-address-card__topline),
.order-address-card__select > small {
  max-width: 100%;
  font-size: 12px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.order-address-card__select > small {
  color: rgba(5, 21, 43, 0.45);
}

.order-address-card__address {
  color: rgba(5, 21, 43, 0.8);
}

.order-address-card__radio {
  position: relative;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  border: 2px solid #aeb9c8;
  border-radius: 50%;
  box-sizing: border-box;
}

.order-address-card.is-selected .order-address-card__radio {
  border-color: #05152b;
}

.order-address-card.is-selected .order-address-card__radio::after {
  position: absolute;
  inset: 3px;
  border-radius: 50%;
  background: #05152b;
  content: "";
}

.order-address-card__actions {
  position: absolute;
  right: 14px;
  bottom: 11px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.order-address-card__edit,
.order-address-card__delete {
  min-height: 30px;
  border: 0;
  background: transparent;
  padding: 3px 0;
  font-size: 12px;
  font-weight: 800;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.order-address-card__edit {
  color: #05152b;
}

.order-address-card__delete {
  color: #b42318;
}

.order-address-card__delete:disabled {
  cursor: wait;
  opacity: 0.55;
}

.order-address-picker__tags {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.order-address-picker__tags em {
  border-radius: 999px;
  background: rgba(5, 21, 43, 0.08);
  color: #05152b;
  padding: 3px 8px;
  font-size: 11px;
  line-height: 1.2;
  font-style: normal;
  font-weight: 800;
}

.order-address-picker__tags .order-address-picker__default {
  background: rgba(5, 21, 43, 0.14);
}

.order-address-picker__tags .order-address-picker__selected {
  background: #05152b;
  color: #fff;
}

.order-address-picker__manual {
  width: 100%;
  min-height: 44px;
  margin-top: 12px;
  border: 1px dashed #aeb9c8;
  border-radius: 10px;
  background: #fff;
  color: #05152b;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.order-address-picker__manual:hover,
.order-address-picker__manual:focus-visible {
  border-color: #05152b;
  outline: none;
}

.order-address-picker__manual span {
  font-size: 20px;
  line-height: 1;
}

.order-address-picker__hint {
  margin: 9px 2px 0;
  color: rgba(5, 21, 43, 0.5);
  font-size: 12px;
  line-height: 1.45;
}

.order-address-category {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.order-address-category > span {
  color: #05152b;
  font-size: 14px;
  font-weight: 700;
}

.order-address-category > div {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.order-address-category button {
  min-width: 92px;
  height: 38px;
  border: 1px solid #d1d9e4;
  border-radius: 999px;
  background: #fff;
  color: rgba(5, 21, 43, 0.64);
  padding: 0 18px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.order-address-category button.is-active {
  border-color: #05152b;
  background: #05152b;
  color: #fff;
}

.order-summary-side {
  position: sticky;
  top: 70px;
}

.order-summary-card {
  border: 1px solid #f3f4f6;
  border-radius: 16px;
  background: #fff;
  padding: 24px;
}

.order-summary-card h2 {
  margin: 0;
  color: rgba(15, 23, 42, 0.9);
  font-size: 22px;
  line-height: 1.2;
  font-weight: 900;
}

.order-summary-card__item {
  margin-top: 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid #f3f4f6;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.order-summary-card__item h3 {
  margin: 0;
  color: rgba(15, 23, 42, 0.9);
  font-size: 16px;
  font-weight: 700;
}

.order-summary-card__item p {
  margin: 6px 0 0;
  color: rgba(15, 23, 42, 0.5);
  font-size: 14px;
}

.order-summary-card__item strong {
  color: rgba(15, 23, 42, 0.9);
  font-size: 20px;
  font-weight: 800;
}

.order-summary-card__item--open {
  padding-bottom: 10px;
  border-bottom: 0;
}

.order-summary-card__addons {
  padding-bottom: 14px;
  border-bottom: 1px solid #f3f4f6;
}

.order-summary-card__addons p {
  margin: 0 0 8px;
  color: rgba(15, 23, 42, 0.45);
  font-size: 12px;
  font-weight: 700;
}

.order-summary-card__addons div {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.order-summary-card__addons div + div {
  margin-top: 8px;
}

.order-summary-card__addons span {
  color: rgba(15, 23, 42, 0.78);
  font-size: 14px;
  line-height: 1.45;
}

.order-summary-card__addons strong {
  color: rgba(15, 23, 42, 0.9);
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
}

.order-summary-card__prices {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.order-summary-card__prices > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: rgba(15, 23, 42, 0.5);
  font-size: 16px;
  font-weight: 600;
}

.order-summary-card__prices > .pay-promo {
  display: block;
  color: rgba(15, 23, 42, 0.62);
  font-size: 16px;
  font-weight: 600;
}

.order-summary-card__voucher span:last-child {
  color: #0f7a4a;
}

.order-summary-card__total {
  margin-top: 2px;
  padding-top: 12px;
  border-top: 1px solid #f3f4f6;
}

.order-summary-card__total span {
  color: var(--hourx-brand);
  font-size: 22px;
  font-weight: 900;
}

.order-summary-card__submit {
  margin-top: 16px;
  width: 100%;
  height: 54px;
  border-radius: 12px;
  border: 2px solid var(--hourx-brand);
  background: var(--hourx-brand);
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
}

.order-summary-card__submit:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.order-summary-card__ssl {
  margin: 10px 0 0;
  text-align: center;
  color: rgba(15, 23, 42, 0.35);
  font-size: 12px;
  font-weight: 500;
}

.stripe-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stripe-dialog-tip {
  margin: 0;
  color: rgba(15, 23, 42, 0.7);
  font-size: 14px;
}

.stripe-express-wrap {
  min-height: 56px;
}

.stripe-express-wrap--hidden {
  display: none;
}

.stripe-express-container {
  min-height: 56px;
}

.stripe-element-container {
  min-height: 62px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 12px;
  background: #fff;
}

.stripe-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.stripe-dialog-btn {
  height: 38px;
  padding: 0 16px;
  border-radius: 10px;
  border: 1px solid #d1d5db;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.stripe-dialog-btn--ghost {
  background: #fff;
  color: rgba(15, 23, 42, 0.75);
}

.stripe-dialog-btn--primary {
  border-color: var(--hourx-brand);
  background: var(--hourx-brand);
  color: #fff;
}

.stripe-dialog-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

@media (max-width: 1160px) {
  .order-confirm-layout {
    grid-template-columns: 1fr;
  }

  .order-summary-side {
    position: static;
  }
}

@media (max-width: 860px) {
  .order-confirm-container {
    width: calc(100% - 32px);
  }

  .order-fields-grid {
    grid-template-columns: 1fr;
  }

  .order-address-picker__list {
    grid-template-columns: 1fr;
  }

}

@media (max-width: 640px) {
  .order-confirm-subheader,
  .order-confirm-back {
    height: 56px;
  }

  .order-confirm-back {
    font-size: 24px;
  }

  .order-card,
  .order-summary-card {
    padding: 18px;
  }

  .order-section-title h2,
  .order-summary-card h2 {
    font-size: 22px;
  }

  .order-section-title {
    flex-wrap: wrap;
  }

  .order-location-status {
    width: 100%;
    margin: 2px 0 0 36px;
  }

  .order-phone-row {
    gap: 8px;
  }

  .order-input-wrap--dial {
    width: 138px;
  }

  .order-address-book {
    padding: 14px;
  }

  .order-address-book__bar {
    align-items: flex-start;
  }

  .order-address-book__state--empty {
    align-items: flex-start;
    flex-direction: column;
  }

  .order-package-preview {
    grid-template-columns: 88px minmax(0, 1fr);
  }

  .order-package-preview__media {
    width: 88px;
  }
}

@media (max-width: 480px) {
  .order-phone-row {
    flex-direction: column;
  }

  .order-input-wrap--dial {
    width: 100%;
  }
}
</style>
