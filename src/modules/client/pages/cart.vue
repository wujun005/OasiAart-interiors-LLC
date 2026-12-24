<template>
  <div class="cart-page">
    <div class="cart-container">
      <header class="cart-page__header">
        <div>
          <h1>{{ t('client.cart.title') }}</h1>
          <p v-if="items.length">{{ t('client.cart.subtitle') }}</p>
        </div>
        <RouterLink v-if="items.length" class="cart-page__browse" :to="{ path: '/', hash: '#services' }">
          {{ t('client.cart.browseServices') }}
          <el-icon><ArrowRight /></el-icon>
        </RouterLink>
      </header>

      <template v-if="items.length">
        <section class="cart-card">
          <div class="cart-card__topbar">
            <div class="cart-card__tabs">
              <button class="cart-tab cart-tab--active" type="button">
                {{ t('client.cart.allItems') }}
                <span>{{ items.length }}</span>
              </button>
            </div>
            <p>{{ isLoading ? (locale.startsWith('ar') ? 'جارٍ مزامنة السلة…' : locale === 'zh' ? '正在同步购物车…' : 'Syncing cart…') : (locale.startsWith('ar') ? 'تُحجز عناصر السلة لمدة 20 دقيقة' : locale === 'zh' ? '购物车项目保留 20 分钟' : 'Cart items are reserved for 20 minutes') }}</p>
          </div>

          <div class="cart-group">
            <div class="cart-group__heading">
              <el-checkbox
                :model-value="allSelected"
                :indeterminate="partiallySelected"
                @change="handleSelectAll"
              />
              <span class="cart-group__mark">H</span>
              <strong>{{ t('client.cart.storeName') }}</strong>
              <span>{{ t('client.cart.storeDesc') }}</span>
            </div>

            <div class="cart-table-head" aria-hidden="true">
              <span>{{ t('client.cart.columns.service') }}</span>
              <span>{{ t('client.cart.columns.unitPrice') }}</span>
              <span>{{ t('client.cart.columns.actions') }}</span>
            </div>

            <article
              v-for="item in items"
              :key="item.id"
              class="cart-item"
              :class="{ 'is-selected': item.selected }"
              role="link"
              tabindex="0"
              :aria-label="itemTitle(item)"
              @click="handleCartItemClick(item, $event)"
              @keydown.enter.self.prevent="goDetails(item)"
              @keydown.space.self.prevent="goDetails(item)"
            >
              <div class="cart-item__select">
                <el-checkbox
                  :model-value="item.selected"
                  :aria-label="t('client.cart.selectItem', { name: itemTitle(item) })"
                  @change="(value) => setSelected(item.id, Boolean(value))"
                />
              </div>

              <div class="cart-item__service">
                <RouterLink class="cart-item__image" :to="cartBookingRoute(item)">
                  <img :src="item.image || fallbackImage" :alt="itemTitle(item)" />
                </RouterLink>
                <div class="cart-item__content">
                  <span class="cart-item__category">{{ itemCategory(item) }}</span>
                  <RouterLink class="cart-item__title" :to="cartBookingRoute(item)">
                    {{ itemTitle(item) }}
                  </RouterLink>
                  <p v-if="itemSpec(item)" class="cart-item__spec">{{ itemSpec(item) }}</p>
                  <div v-if="itemAddOns(item).length" class="cart-item__addons">
                    <span v-for="addon in itemAddOns(item)" :key="addon">{{ addon }}</span>
                  </div>
                  <p class="cart-item__schedule">
                    {{ itemSchedule(item) || t('client.cart.scheduleAtCheckout') }}
                  </p>
                </div>
              </div>

              <div class="cart-item__price" :data-label="t('client.cart.columns.unitPrice')">
                <ZeroPrice v-if="item.free" :original="item.originalPrice" stack />
                <template v-else>
                  <s v-if="item.originalPrice">{{ formatAed(item.originalPrice) }}</s>
                  {{ formatAed(item.unitPrice) }}
                </template>
              </div>

              <div class="cart-item__actions">
                <RouterLink :to="cartBookingRoute(item)">
                  {{ t('client.cart.edit') }}
                </RouterLink>
                <button type="button" @click="confirmRemove([item.id])">
                  {{ t('client.cart.remove') }}
                </button>
              </div>
            </article>
          </div>
        </section>

        <section class="cart-summary">
          <div class="cart-summary__bulk">
            <el-checkbox
              :model-value="allSelected"
              :indeterminate="partiallySelected"
              @change="handleSelectAll"
            >
              {{ t('client.cart.selectAll') }}
            </el-checkbox>
            <button type="button" :disabled="!selectedLineCount" @click="confirmRemove(selectedIds)">
              {{ t('client.cart.removeSelected') }}
            </button>
          </div>

          <div class="cart-summary__prices">
            <div class="cart-summary__breakdown">
              <span>{{ t('client.cart.selectedCount', { count: selectedCount }) }}</span>
              <dl>
                <div>
                  <dt>{{ t('client.cart.subtotal') }}</dt>
                  <dd>{{ formatAed(subtotal) }}</dd>
                </div>
                <div>
                  <dt>{{ t('client.cart.vat') }}</dt>
                  <dd>{{ formatAed(tax) }}</dd>
                </div>
                <div class="is-total">
                  <dt>{{ t('client.cart.estimatedTotal') }}</dt>
                  <dd v-if="selectionIsFree"><ZeroPrice /></dd>
                  <dd v-else>{{ formatAed(total) }}</dd>
                </div>
              </dl>
            </div>
            <button type="button" :disabled="!selectedLineCount" @click="openCheckout">
              {{ t('client.cart.checkout') }}
              <span>{{ formatAed(total) }}</span>
            </button>
          </div>
        </section>
      </template>

      <section v-else class="cart-empty">
        <span class="cart-empty__icon"><el-icon><ShoppingCart /></el-icon></span>
        <h2>{{ t('client.cart.empty.title') }}</h2>
        <p>{{ t('client.cart.empty.desc') }}</p>
        <div><RouterLink :to="{ path: '/', hash: '#services' }">{{ t('client.cart.browseServices') }}</RouterLink></div>
      </section>
    </div>

    <el-dialog
      v-model="checkoutVisible"
      class="cart-checkout-dialog"
      :title="t('client.cart.checkoutDialog.title')"
      width="min(560px, calc(100vw - 28px))"
    >
      <div class="checkout-dialog__scroll">
      <div class="checkout-dialog__items">
        <div v-for="item in checkoutItems" :key="item.id">
          <span>{{ itemTitle(item) }}</span>
          <strong v-if="item.free"><ZeroPrice :original="checkoutOriginalTotal ? null : item.originalPrice" stack /></strong>
          <strong v-else>{{ formatAed(item.unitPrice) }}</strong>
        </div>
      </div>
      <dl class="checkout-dialog__total">
        <div>
          <dt>{{ t('client.cart.subtotal') }}</dt>
          <dd>{{ formatAed(checkoutSubtotal) }}</dd>
        </div>
        <CheckoutPromoRow
          v-if="promoSignature"
          v-model="promoCode"
          class="pay-promo"
          :loading="promoLoading || isCheckingOut"
          :error="promoError"
          :notice="promoNotice"
          :applied-code="activeCoupon?.couponCode || ''"
          :discount="activeCoupon?.discountAmount || 0"
          @apply="applyPromo"
          @remove="resetPromo"
        />
        <p v-else-if="checkoutItems.length > 1 && !cartIsFree" class="checkout-promo-note">
          {{ t('client.productDetail.booking.promoSingleOnly') }}
        </p>
        <div>
          <dt>{{ t('client.cart.vat') }}</dt>
          <dd>{{ formatAed(payableTax) }}</dd>
        </div>
        <div>
          <dt>{{ t('client.cart.estimatedTotal') }}</dt>
          <dd v-if="cartIsFree"><ZeroPrice :original="checkoutOriginalTotal" /></dd>
          <dd v-else>{{ formatAed(payableTotal) }}</dd>
        </div>
      </dl>
      <NoPaymentNotice v-if="cartIsFree" :waived-amount="activeCoupon?.waivedAmountWithTax" />
      <BookingPolicyDetails
        :free-booking="cartIsFree"
        class="checkout-dialog__policy"
        compact
        show-intro
        :package-visit="checkoutItems.length > 0 && checkoutItems.every((item) => item.isPackage)"
        :includes-package="checkoutItems.some((item) => item.isPackage) && checkoutItems.some((item) => !item.isPackage)"
        :agreed="checkoutPolicyAgreed"
        @update:agreed="checkoutPolicyAgreed = $event"
        @read-policy="openLegal('terms')"
      />
      </div>
      <template #footer>
        <button class="dialog-secondary" type="button" @click="checkoutVisible = false">
          {{ t('client.cart.checkoutDialog.cancel') }}
        </button>
        <button class="dialog-primary" type="button" :disabled="!checkoutPolicyAgreed || isCheckingOut || promoLoading" @click="confirmCheckout">
          {{ cartIsFree ? t('client.cart.checkoutDialog.confirmBooking') : t('client.cart.checkoutDialog.confirm') }}
        </button>
      </template>
    </el-dialog>
    <StripePaymentModal
      v-if="checkoutDestination"
      :destination="checkoutDestination"
      :visible="stripeVisible"
      :client-secret="stripeClientSecret"
      :customer-session-client-secret="stripeCustomerSessionClientSecret"
      :locale="locale"
      :subtotal="checkoutSubtotal"
      :voucher-discount="activeCoupon?.discountAmount || 0"
      :tax="payableTax"
      :total="payableTotal"
      @close="dismissStripe"
      @error="handleStripeError"
      @submitted="openPaymentResult"
    />
    <AgreementDialog v-model="legalDialogVisible" :doc-type="legalDocType" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { pickContentText } from '@/modules/client/locales/supported';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ArrowRight, ShoppingCart } from '@element-plus/icons-vue';
import fallbackImage from '@/assets/images/client/kv.png';
import { useCart, type CartItem, type CartLocalizedText } from '@/modules/client/composables/useCart';
import { checkoutCart } from '@/modules/client/api';
import { cartCheckoutResult, type CheckoutResultRoute } from '@/modules/client/utils/checkout-result';
import { checkoutRedirectUrl } from '@/modules/client/utils/tabby-checkout';
import CheckoutPromoRow from '@/modules/client/components/CheckoutPromoRow.vue';
import NoPaymentNotice from '@/modules/client/components/NoPaymentNotice.vue';
import ZeroPrice from '@/modules/client/components/ZeroPrice.vue';
import { usePromoCode } from '@/modules/client/composables/usePromoCode';
import { cartItemCouponBody } from '@/modules/client/utils/promo-code';
import { trackInitiateCheckout } from '@/modules/client/utils/metaPixel';
import { freeCartOriginalTotal, isZeroAmount, moneyAmount, ZERO_PRICE_PAYMENT_METHOD } from '@/modules/client/utils/zero-price';
import StripePaymentModal from '@/modules/client/components/StripePaymentModal.vue';
import AgreementDialog from '@/modules/client/components/agreement-dialog.vue';
import BookingPolicyDetails from '@/modules/client/components/booking-policy-details.vue';
import type { LegalDocType } from '@/modules/client/constants/legal';
import { clearStoredAuthState, getStoredAuthSnapshot } from '@/utils/auth-state';
import { formatServiceSchedule } from '@/modules/client/utils/order-date-time';
import { cartPackageBookingRoute, hasCartPackageAppointment } from '@/modules/client/utils/package-cart-appointment';

const { t, locale } = useI18n({ useScope: 'global' });
const checkoutVisible = ref(false);
const checkoutPolicyAgreed = ref(false);
const isCheckingOut = ref(false);
const stripeVisible = ref(false);
const stripeClientSecret = ref('');
const stripeCustomerSessionClientSecret = ref('');
const legalDialogVisible = ref(false);
const legalDocType = ref<LegalDocType>('terms');
const checkoutDestination = ref<CheckoutResultRoute | null>(null);
const checkoutItemIds = ref<string[]>([]);
const router = useRouter();
const route = useRoute();
const {
  items,
  selectedItems,
  selectedCount,
  selectedLineCount,
  allSelected,
  partiallySelected,
  subtotal,
  tax,
  total,
  isLoading,
  refreshCart,
  setSelected,
  setAllSelected,
  removeItems,
} = useCart();

const selectedIds = computed(() => selectedItems.value.map((item) => item.id));
const checkoutItems = computed(() => {
  const ids = new Set(checkoutItemIds.value);
  return items.value.filter((item) => ids.has(item.id));
});
const checkoutSubtotal = computed(() =>
  checkoutItems.value.reduce((sum, item) => sum + item.unitPrice, 0),
);
const checkoutTotal = computed(() =>
  checkoutItems.value.reduce((sum, item) => sum + item.priceWithTax, 0),
);
const checkoutTax = computed(() => checkoutTotal.value - checkoutSubtotal.value);
const promoSignature = computed(() => {
  const item = checkoutItems.value[0];
  return checkoutItems.value.length === 1 && !item?.free ? item?.id || '' : '';
});
const {
  code: promoCode,
  loading: promoLoading,
  error: promoError,
  dropped: promoDropped,
  active: activeCoupon,
  apply: submitPromo,
  rejectCheckout: rejectPromo,
  reset: resetPromo,
  startCheckout: startPromoCheckout,
} = usePromoCode(() => promoSignature.value);
const payableTax = computed(() => activeCoupon.value?.payableTax ?? checkoutTax.value);
const payableTotal = computed(() => activeCoupon.value?.payableWithTax ?? checkoutTotal.value);
const selectionIsFree = computed(() => selectedItems.value.length > 0 && selectedItems.value.every(item => item.free));
const checkoutOriginalTotal = computed(() => activeCoupon.value
  ? activeCoupon.value.amountBeforeDiscount ?? checkoutTotal.value
  : freeCartOriginalTotal(checkoutItems.value),
);
const cartIsFree = computed(() =>
  checkoutItems.value.length > 0 && isZeroAmount(payableTotal.value)
    && (Boolean(activeCoupon.value?.couponCode) || checkoutItems.value.every(item => item.free)),
);
const promoNotice = computed(() => (
  promoDropped.value ? t('client.productDetail.booking.promoRemoved') : ''
));

const pickLocalizedText = (value?: CartLocalizedText, fallback = '') =>
  pickContentText(value, locale.value, fallback);

const itemTitle = (item: CartItem) => pickLocalizedText(
  item.titleI18n,
  t('client.cart.unnamedService'),
);

const itemCategory = (item: CartItem) => item.isPackage
  ? t('client.cart.packageLabel')
  : pickLocalizedText(item.categoryI18n, t('client.cart.storeName'));

const itemSpec = (item: CartItem) => pickLocalizedText(item.specSummaryI18n, item.specSummary || '');
const itemSchedule = (item: CartItem) => item.isPackage && !hasCartPackageAppointment(item)
  ? t('client.cart.packageSchedule')
  : formatServiceSchedule(
    item.serviceDateTime,
    locale.value,
    item.serviceTimeDisplay || '',
  );

const itemAddOns = (item: CartItem) => {
  if (item.addOnsI18n?.length) {
    return item.addOnsI18n.map((entry) => pickLocalizedText(entry)).filter(Boolean);
  }
  return item.addOns || [];
};

const formatAed = (value: number) => `AED ${Number(value || 0).toFixed(2)}`;

const cartBookingRoute = (item: CartItem, resumeCart = false) => {
  if (item.isPackage) {
    return cartPackageBookingRoute(item, itemTitle(item), itemSpec(item), false, resumeCart);
  }
  const subtotal = item.unitPrice;
  const total = item.priceWithTax;
  return {
    name: 'order-confirm',
    query: {
      mode: 'cart-edit',
      cartItemId: item.id,
      cartSkuDetail: JSON.stringify(item.skuDetail || {
        spuId: item.spuId,
        specValueIds: item.selectedSpecValueIds || [],
      }),
      spuId: item.spuId,
      skuId: item.skuId || '',
      title: itemTitle(item),
      titleI18n: JSON.stringify(item.titleI18n || {}),
      specSummary: itemSpec(item),
      selectedSpecValueIds: JSON.stringify(item.selectedSpecValueIds || []),
      specValueNameI18n: JSON.stringify(item.specValueNameI18n || {}),
      ...(item.attachSelections?.length
        ? { attachSelections: JSON.stringify(item.attachSelections) }
        : {}),
      subtotal: subtotal.toFixed(2),
      ...(item.free && item.originalPrice ? { originalSubtotal: item.originalPrice.toFixed(2) } : {}),
      ...(item.free && item.originalPriceWithTax ? { originalTotal: item.originalPriceWithTax.toFixed(2) } : {}),
      tax: (total - subtotal).toFixed(2),
      total: total.toFixed(2),
    },
  };
};

const goDetails = (item: CartItem) => router.push(cartBookingRoute(item));

const handleCartItemClick = (item: CartItem, event: MouseEvent) => {
  const target = event.target;
  if (
    target instanceof Element
    && target.closest('a, button, input, label, [role="checkbox"]')
  ) return;
  void goDetails(item);
};

const handleSelectAll = (value: string | number | boolean) => {
  setAllSelected(Boolean(value));
};

const confirmRemove = async (ids: string[]) => {
  if (!ids.length) return;
  try {
    await ElMessageBox.confirm(
      t('client.cart.removeConfirm.message', { count: ids.length }),
      t('client.cart.removeConfirm.title'),
      {
        confirmButtonText: t('client.cart.removeConfirm.confirm'),
        cancelButtonText: t('client.cart.removeConfirm.cancel'),
        type: 'warning',
      },
    );
    await removeItems(ids);
    ElMessage.success(t('client.cart.removeSuccess'));
  } catch {
    // The user cancelled the removal.
  }
};

const ensureLogin = async () => {
  const snapshot = getStoredAuthSnapshot();
  if (snapshot.isExpired) clearStoredAuthState();
  if (snapshot.isLoggedIn) return true;
  await router.push({ name: 'login', query: { redirect: route.fullPath } });
  return false;
};

const requirePackageAppointment = async (items: CartItem[]) => {
  const unscheduled = items.find((item) => item.isPackage && !hasCartPackageAppointment(item));
  if (!unscheduled) return false;
  if (items.length > 1 && (unscheduled.orderId || unscheduled.orderNo)) {
    ElMessage.warning(t('client.cart.pendingPackageVisit'));
  } else {
    await router.push(cartBookingRoute(unscheduled, true));
  }
  return true;
};

const openCheckout = async () => {
  if (!(await ensureLogin())) return;
  if (await requirePackageAppointment(selectedItems.value)) return;
  checkoutItemIds.value = [...selectedIds.value];
  if (!checkoutItemIds.value.length) return;
  checkoutPolicyAgreed.value = false;
  startPromoCheckout();
  checkoutVisible.value = true;
};

const applyPromo = async () => {
  if (isCheckingOut.value) return;
  const item = checkoutItems.value.length === 1 ? checkoutItems.value[0] : null;
  if (!item) return;
  await submitPromo(
    cartItemCouponBody(item),
    locale.value,
    t('client.productDetail.booking.promoEnter'),
    t('client.productDetail.booking.promoSingleOnly'),
  );
};

const openLegal = (docType: LegalDocType) => {
  legalDocType.value = docType;
  legalDialogVisible.value = true;
};

const confirmCheckout = async () => {
  if (!checkoutPolicyAgreed.value || isCheckingOut.value || promoLoading.value) return;
  const checkoutIds = [...checkoutItemIds.value];
  if (!checkoutIds.length || checkoutItems.value.length !== checkoutIds.length) return;
  isCheckingOut.value = true;
  try {
    if (await requirePackageAppointment(checkoutItems.value)) {
      checkoutVisible.value = false;
      return;
    }
    const singlePackage = checkoutIds.length === 1 && checkoutItems.value[0]?.isPackage === true;
    const freeCheckout = cartIsFree.value;
    const result = await checkoutCart(
      checkoutIds,
      freeCheckout ? ZERO_PRICE_PAYMENT_METHOD : 'STRIPE',
      freeCheckout ? undefined : window.location.origin + window.location.pathname,
      activeCoupon.value?.couponCode,
    );
    const payment = result?.payment;
    const settledAmount = moneyAmount(result?.totalAmount) ?? moneyAmount(payableTotal.value);
    if (!result) throw new Error(t('client.orderConfirm.summary.confirmFailed'));
    const destination = cartCheckoutResult(false, result, singlePackage);
    if (payment?.paid === true) {
      checkoutVisible.value = false;
      await router.replace(destination);
      return;
    }
    if (freeCheckout || isZeroAmount(settledAmount)) {
      await refreshCart();
      throw new Error(t('client.orderConfirm.summary.confirmFailed'));
    }
    const approvalUrl = checkoutRedirectUrl(payment?.approvalUrl);
    const clientSecret = String(payment?.clientSecret || '').trim();
    if (approvalUrl || clientSecret) {
      trackInitiateCheckout({
        contentIds: result?.orderIds,
        contentName: checkoutItems.value.length === 1 && checkoutItems.value[0]
          ? itemTitle(checkoutItems.value[0])
          : (locale.value.startsWith('ar') ? `${checkoutItems.value.length} خدمات منزلية` : locale.value === 'zh' ? `${checkoutItems.value.length} 项家居服务` : `${checkoutItems.value.length} home services`),
        value: settledAmount ?? payableTotal.value,
        numItems: checkoutItems.value.length,
      });
    }
    if (approvalUrl) {
      window.location.href = approvalUrl;
      return;
    }
    if (!clientSecret) throw new Error(locale.value.startsWith('ar') ? 'معلمات الدفع غير مكتملة' : locale.value === 'zh' ? '未获取到支付参数' : 'Missing payment parameters');
    checkoutVisible.value = false;
    checkoutDestination.value = destination;
    stripeClientSecret.value = clientSecret;
    stripeCustomerSessionClientSecret.value = String(payment?.customerSessionClientSecret || '').trim();
    stripeVisible.value = true;
  } catch (error: any) {
    if (rejectPromo(error, locale.value)) return;
    ElMessage.error(error?.message || (locale.value.startsWith('ar') ? 'فشل إتمام السلة' : locale.value === 'zh' ? '购物车结算失败' : 'Cart checkout failed'));
  } finally {
    isCheckingOut.value = false;
  }
};

const handleStripeError = (message: string) => ElMessage.error(message);
const dismissStripe = () => {
  stripeVisible.value = false;
  checkoutDestination.value = null;
  void refreshCart();
};
const openPaymentResult = async () => {
  if (!stripeVisible.value || !checkoutDestination.value) return;
  stripeVisible.value = false;
  await router.replace(checkoutDestination.value);
};

onMounted(async () => {
  await refreshCart();
  if (route.query.checkout !== '1' || !selectedLineCount.value) return;

  await openCheckout();
  if (route.query.checkout === '1') {
    await router.replace({ name: 'cart' });
  }
});
</script>

<style scoped lang="scss">
.cart-page {
  min-height: calc(100vh - 72px);
  padding: 48px 24px 80px;
  background: var(--hourx-client-canvas);
  color: var(--hourx-client-text);
}

.cart-container {
  width: min(1152px, 100%);
  margin: 0 auto;
}

.cart-page__header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 24px;
}

.cart-page__header h1 {
  margin: 0;
  font: 700 var(--hourx-client-size-page)/1.2 var(--hourx-client-heading-font);
  letter-spacing: -0.02em;
}

.cart-page__header p {
  margin: 0;
  color: var(--hourx-client-muted);
  font-size: 15px;
}

.cart-page__browse {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 10px 0;
  color: var(--hourx-client-text);
  font-size: 14px;
  font-weight: 800;
  text-decoration: none;
}

.cart-card {
  overflow: hidden;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 14px 38px rgb(5 21 43 / 7%);
}

.cart-card__topbar {
  display: flex;
  min-height: 64px;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 0 24px;
  border-bottom: 1px solid #e8edf3;
}

.cart-card__topbar p {
  margin: 0;
  color: #8a96a7;
  font-size: 12px;
}

.cart-tab {
  position: relative;
  height: 64px;
  padding: 0 2px;
  border: 0;
  background: transparent;
  color: var(--hourx-client-text);
  font: inherit;
  font-size: 16px;
  font-weight: 900;
}

.cart-tab::after {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 3px;
  border-radius: 99px 99px 0 0;
  background: var(--hourx-client-text);
  content: '';
}

.cart-tab span {
  margin-left: 5px;
  color: var(--hourx-client-text);
}

.cart-group {
  padding: 0 24px 20px;
}

.cart-group__heading {
  display: flex;
  min-height: 60px;
  align-items: center;
  gap: 10px;
}

.cart-group__heading strong {
  font-size: 15px;
}

.cart-group__heading > span:last-child {
  color: #8b96a7;
  font-size: 12px;
}

.cart-group__mark {
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: var(--hourx-client-text);
  color: #fff;
  font-size: 13px;
  font-weight: 900;
}

.cart-table-head,
.cart-item {
  display: grid;
  grid-template-columns: minmax(420px, 1fr) 150px 90px;
  gap: 18px;
  align-items: center;
}

.cart-table-head {
  min-height: 42px;
  margin-left: 42px;
  padding: 0 18px;
  border-radius: 10px;
  background: #f7f9fc;
  color: #7d899a;
  font-size: 12px;
  font-weight: 700;
}

.cart-table-head span:not(:first-child) {
  text-align: center;
}

.cart-item {
  position: relative;
  margin-top: 12px;
  padding: 18px 18px 18px 60px;
  border: 1px solid #e6ebf2;
  border-radius: 16px;
  background: #fff;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
}

.cart-item:focus-visible {
  outline: 3px solid rgb(23 105 194 / 22%);
  outline-offset: 3px;
}

.cart-item.is-selected {
  border-color: #c9dcf3;
  background: #fafdff;
  box-shadow: 0 8px 22px rgb(23 105 194 / 6%);
}

.cart-item__select {
  position: absolute;
  top: 50%;
  left: 18px;
  transform: translateY(-50%);
}

.cart-item__service {
  display: flex;
  min-width: 0;
  align-items: flex-start;
  gap: 16px;
}

.cart-item__image {
  display: block;
  width: 118px;
  height: 104px;
  flex: 0 0 118px;
  overflow: hidden;
  border-radius: 13px;
  background: #eaf0f7;
}

.cart-item__image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.25s ease;
}

.cart-item__image:hover img {
  transform: scale(1.04);
}

.cart-item__content {
  min-width: 0;
}

.cart-item__category {
  display: inline-block;
  margin-bottom: 5px;
  color: var(--hourx-client-text);
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.cart-item__title {
  display: block;
  color: var(--hourx-client-text);
  font-size: 15px;
  font-weight: 900;
  line-height: 1.45;
  text-decoration: none;
}

.cart-item__title:hover {
  color: var(--hourx-client-text);
}

.cart-item__spec,
.cart-item__schedule {
  margin: 6px 0 0;
  color: #69778b;
  font-size: 12px;
  line-height: 1.45;
}

.cart-item__schedule {
  color: #9a7a31;
}

.cart-item__addons {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
}

.cart-item__addons span {
  padding: 4px 7px;
  border-radius: 6px;
  background: #eef3f8;
  color: #536277;
  font-size: 11px;
}

.cart-item__price {
  text-align: center;
  color: var(--hourx-client-text);
  font-size: 15px;
  font-weight: 800;
}

.cart-item__actions {
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 8px;
}

.cart-item__actions a,
.cart-item__actions button {
  padding: 0;
  border: 0;
  background: transparent;
  color: #69778a;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}

.cart-item__actions a:hover {
  color: var(--hourx-client-text);
}

.cart-item__actions button:hover {
  color: #bd3d43;
}

.cart-summary {
  position: sticky;
  z-index: 10;
  bottom: 18px;
  display: flex;
  min-height: 86px;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-top: 18px;
  padding: 14px 16px 14px 24px;
  border: 1px solid #dfe6ef;
  border-radius: 18px;
  background: rgb(255 255 255 / 96%);
  box-shadow: 0 18px 42px rgb(5 21 43 / 14%);
  backdrop-filter: blur(12px);
}

.cart-summary__bulk {
  display: flex;
  align-items: center;
  gap: 20px;
}

.cart-summary__bulk > button {
  border: 0;
  background: transparent;
  color: #6d7a8d;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.cart-summary__bulk > button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.cart-summary__prices {
  display: flex;
  align-items: center;
  gap: 20px;
}

.cart-summary__breakdown {
  text-align: end;
}

.cart-summary__breakdown > span {
  color: #7a8798;
  font-size: 11px;
}

.cart-summary__breakdown dl {
  min-width: 210px;
  margin: 5px 0 0;
}

.cart-summary__breakdown dl > div {
  display: grid;
  grid-template-columns: auto minmax(82px, auto);
  gap: 14px;
  color: #526176;
  font-size: 12px;
  line-height: 1.55;
}

.cart-summary__breakdown dt,
.cart-summary__breakdown dd {
  margin: 0;
}

.cart-summary__breakdown dd {
  color: #34445a;
  font-weight: 700;
}

.cart-summary__breakdown .is-total {
  margin-top: 2px;
  padding-top: 2px;
  border-top: 1px solid #e5eaf0;
  font-size: 14px;
  font-weight: 800;
}

.cart-summary__breakdown .is-total dd {
  color: var(--hourx-client-text);
  font-size: 18px;
}

.cart-summary__prices > button {
  display: flex;
  min-width: 210px;
  min-height: 56px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 2px;
  border: 0;
  border-radius: 14px;
  background: var(--hourx-client-text);
  color: #fff;
  font: inherit;
  font-size: 15px;
  font-weight: 900;
  cursor: pointer;
}

.cart-summary__prices > button span {
  color: rgb(255 255 255 / 70%);
  font-size: 11px;
}

.cart-summary__prices > button:disabled {
  background: #b8c1ce;
  cursor: not-allowed;
}

.cart-empty {
  padding: 72px 24px;
  border: 1px solid var(--hourx-client-border);
  border-radius: 16px;
  background: #fff;
  text-align: center;
}

.cart-empty__icon {
  display: inline-flex;
  width: 88px;
  height: 88px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #f1eee8;
  color: var(--hourx-client-text);
  font-size: 36px;
}

.cart-empty h2 {
  margin: 20px 0 14px;
  font: 700 1.5rem/1.2 var(--hourx-client-heading-font);
}

.cart-empty p {
  margin: 0;
  color: var(--hourx-client-muted);
}

.cart-empty > div {
  display: flex;
  justify-content: center;
  gap: 10px;
  margin-top: 24px;
}

.cart-empty a,
.cart-empty button {
  min-width: 150px;
  padding: 12px 18px;
  border: 1px solid #05152b;
  border-radius: 11px;
  font: 600 var(--hourx-client-size-action)/1.6 var(--hourx-client-font-family);
  text-decoration: none;
  cursor: pointer;
}

.cart-empty a {
  background: var(--hourx-client-text);
  color: #fff;
}

.cart-empty button {
  background: #fff;
  color: var(--hourx-client-text);
}

.checkout-dialog__intro {
  margin: 0 0 18px;
  color: #6e7c90;
  line-height: 1.6;
}

.checkout-dialog__scroll {
  max-height: min(68vh, 720px);
  overflow-y: auto;
  padding-right: 6px;
}

.checkout-dialog__items {
  display: grid;
  gap: 8px;
  padding: 14px;
  border-radius: 12px;
  background: #f6f8fb;
}

.checkout-dialog__items > div,
.checkout-dialog__total > div {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  color: #48576c;
  font-size: 13px;
}

.checkout-dialog__total > .pay-promo {
  display: block;
  color: #48576c;
  font-size: 14px;
  font-weight: 600;
}

.checkout-dialog__total {
  display: grid;
  gap: 9px;
  margin: 18px 0 0;
}

.checkout-dialog__total dt,
.checkout-dialog__total dd {
  margin: 0;
}

.checkout-dialog__total > div:last-child {
  padding-top: 10px;
  border-top: 1px solid #e4e9f0;
  color: var(--hourx-client-text);
  font-size: 16px;
  font-weight: 900;
}

.dialog-primary,
.dialog-secondary {
  min-width: 120px;
  height: 42px;
  border-radius: 10px;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.dialog-primary {
  border: 1px solid #05152b;
  background: var(--hourx-client-text);
  color: #fff;
}

.dialog-secondary {
  margin-right: 8px;
  border: 1px solid #dbe2eb;
  background: #fff;
  color: #526176;
}

:deep(.el-checkbox__input.is-checked .el-checkbox__inner),
:deep(.el-checkbox__input.is-indeterminate .el-checkbox__inner) {
  border-color: var(--hourx-client-text);
  background-color: var(--hourx-client-text);
}

@media (max-width: 980px) {
  .cart-table-head,
  .cart-item {
    grid-template-columns: minmax(300px, 1fr) 120px 80px;
  }
}

@media (max-width: 760px) {
  .cart-page {
    padding: 24px 14px 52px;
  }

  .cart-page__header {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }

  .cart-card__topbar {
    padding: 0 16px;
  }

  .cart-card__topbar p {
    display: none;
  }

  .cart-group {
    padding: 0 14px 14px;
  }

  .cart-group__heading > span:last-child,
  .cart-table-head {
    display: none;
  }

  .cart-item {
    grid-template-columns: 1fr auto;
    gap: 14px 10px;
    margin-top: 10px;
    padding: 14px 12px 14px 42px;
  }

  .cart-item__select {
    top: 28px;
    left: 14px;
    transform: none;
  }

  .cart-item__service {
    grid-column: 1 / -1;
  }

  .cart-item__image {
    width: 94px;
    height: 94px;
    flex-basis: 94px;
  }

  .cart-item__price {
    position: relative;
    grid-column: 1 / 2;
    padding-top: 18px;
    text-align: start;
  }

  .cart-item__price::before {
    position: absolute;
    top: 0;
    left: 0;
    color: #8793a4;
    content: attr(data-label);
    font-size: 10px;
    font-weight: 600;
  }

  .cart-item__actions {
    grid-column: 2 / 3;
    align-items: center;
    justify-content: flex-end;
    flex-direction: row;
    padding-top: 18px;
  }

  .cart-summary {
    bottom: 8px;
    align-items: stretch;
    flex-direction: column;
    gap: 12px;
    padding: 14px;
  }

  .cart-summary__bulk,
  .cart-summary__prices {
    justify-content: space-between;
  }

  .cart-summary__breakdown {
    text-align: start;
  }

  .cart-summary__prices > button {
    min-width: 150px;
  }

  .cart-empty > div {
    align-items: stretch;
    flex-direction: column;
  }
}

@media (max-width: 480px) {
  .cart-item__image {
    width: 82px;
    height: 82px;
    flex-basis: 82px;
  }

  .cart-item__addons {
    display: none;
  }

  .cart-summary__breakdown > span {
    display: none;
  }

  .cart-summary__breakdown dl {
    min-width: 0;
    margin-top: 0;
  }

  .cart-summary__breakdown dl > div {
    grid-template-columns: auto auto;
    gap: 8px;
    font-size: 10px;
  }

  .cart-summary__breakdown .is-total dd {
    font-size: 15px;
  }

  .cart-summary__prices > button {
    min-width: 138px;
  }
}
.checkout-dialog__policy { margin-top: 20px; padding-top: 18px; border-top: 1px solid #e5e7eb; }
.checkout-promo { margin-top: 14px; }
.checkout-promo-note { margin: 0; color: var(--hourx-client-muted); font-size: 12px; line-height: 1.4; }
</style>
