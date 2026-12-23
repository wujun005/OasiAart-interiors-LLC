<template>
  <div class="payment-result" :class="{ 'payment-result--mobile': mobile }" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
    <section class="receipt" aria-labelledby="receipt-heading">
      <header role="status" aria-live="polite" aria-atomic="true">
        <span class="status-icon" :class="{ success, warning: state === 'failed' || state === 'closed' }" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path v-if="success" d="m5 12 4.5 4.5L19 7" />
            <path v-else-if="state === 'checking' || state === 'pending'" d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2" />
            <path v-else d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6m0 3v.1" />
          </svg>
        </span>
        <h1 id="receipt-heading">{{ copy[state] }}</h1>
        <p>{{ message }}</p>
      </header>

      <div v-if="orders.length" class="details">
        <div v-for="order in orders" :key="order.orderNo" class="item">
          <strong>{{ serviceName(order) }}</strong>
          <span v-for="(line, index) in paidExtras" :key="index">{{ line }}</span>
          <span v-if="schedule(order)">{{ schedule(order) }}</span>
          <span class="reference">{{ copy.reference }} <bdi>{{ order.orderNo }}</bdi></span>
        </div>
        <div v-if="state === 'paid' && total != null" class="total">
          <span>{{ request?.addonId ? copy.addonAmount : copy.amount }}</span>
          <bdi dir="ltr"><small>AED</small> {{ total.toFixed(2) }}</bdi>
        </div>
      </div>

      <div class="actions">
        <button v-if="canRetry" class="primary" type="button" @click="retry++">{{ copy.retry }}</button>
        <button type="button" :class="canRetry ? 'link' : 'primary'" @click="viewBooking">{{ bookingAction }}</button>
      </div>
      <AddExtraServiceButton v-if="canAddExtra" class="extras" compact @click="goAddExtra" />
      <button type="button" class="link home" @click="router.push(mobile ? { name: 'h5-home' } : { path: '/' })">{{ copy.home }}</button>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { getClientOrderDetail, getClientOrderDetailById, type OrderListRecord } from '@/modules/client/api';
import { useCart } from '@/modules/client/composables/useCart';
import { normalizeClientLocale, pickContentText } from '@/modules/client/locales/supported';
import { formatServiceSchedule } from '@/modules/client/utils/order-date-time';
import { canAddPaidOrderAddons, singleOrderReference } from '@/modules/client/utils/order-addons';
import { customerOrderStatus } from '@/modules/client/utils/order-localization';
import { isPackage, receiptRequest, receiptOrderStatus, receiptTotal, verifyOrder, type ReceiptState } from '@/modules/client/utils/payment-receipt';
import AddExtraServiceButton from '@/modules/client/components/AddExtraServiceButton.vue';
import { trackPurchaseOnce } from '@/modules/client/utils/metaPixel';

const props = withDefaults(defineProps<{ mobile?: boolean }>(), { mobile: false });
const route = useRoute();
const router = useRouter();
const { locale } = useI18n({ useScope: 'global' });
const lang = computed(() => normalizeClientLocale(locale.value));
const { refreshCart } = useCart({ initialize: false });
const copy = computed(() => ({
  en: {
    paid: 'Payment successful', free: 'Order placed', pending: 'Payment pending', checking: 'Checking your payment',
    unknown: 'Payment not verified', failed: 'Payment not completed', closed: 'Order status changed',
    wait: 'Please don’t pay again while we check your order.', check: 'Check your orders before making another payment.',
    closedHint: 'Check your booking for the latest status.', freeHint: 'No payment was needed for this order.',
    packageHint: 'View your package to manage your visits.', cartHint: 'Check each booking for its latest status.',
    addonHint: 'Your add-ons are now part of this booking.', reference: 'Order ID', service: 'Home service', package: 'Package',
    amount: 'Amount paid', addonAmount: 'Paid for add-ons', view: 'View booking', viewPackage: 'View package',
    list: 'My orders', retry: 'Check status', home: 'Back to home',
  },
  zh: {
    paid: '支付成功', free: '下单成功', pending: '支付结果确认中', checking: '正在核对付款',
    unknown: '暂时无法确认付款', failed: '支付未完成', closed: '订单状态已更新',
    wait: '正在核对订单，请勿重复付款。', check: '请先到我的订单核对付款状态，避免重复支付。',
    closedHint: '请查看订单了解最新进度。', freeHint: '本次订单无需付款。',
    packageHint: '可在套餐详情中查看和管理每次上门。', cartHint: '可在我的订单中查看每笔预约的进度。',
    addonHint: '本次加购项目已添加到原预约。', reference: '订单编号', service: '上门服务', package: '套餐',
    amount: '实付金额', addonAmount: '本次加购实付', view: '查看预约', viewPackage: '查看套餐',
    list: '我的订单', retry: '查询支付状态', home: '返回首页',
  },
  ar: {
    paid: 'تم الدفع بنجاح', free: 'تم تقديم الطلب', pending: 'الدفع قيد التحقق', checking: 'نتحقق من دفعتك',
    unknown: 'تعذّر تأكيد الدفع', failed: 'لم يكتمل الدفع', closed: 'تغيّرت حالة الطلب',
    wait: 'يرجى عدم تكرار الدفع أثناء التحقق من طلبك.', check: 'تحقّق من حالة طلبك قبل تكرار الدفع.',
    closedHint: 'راجع حجزك لمعرفة آخر المستجدات.', freeHint: 'لم يكن هذا الطلب يتطلب أي دفعة.',
    packageHint: 'يمكنك إدارة زياراتك من تفاصيل الباقة.', cartHint: 'راجع طلباتك لمعرفة حالة كل حجز.',
    addonHint: 'تمت إضافة الخدمات الإضافية إلى حجزك.', reference: 'رقم الطلب', service: 'خدمة منزلية', package: 'باقة',
    amount: 'المبلغ المدفوع', addonAmount: 'المبلغ المدفوع للإضافات', view: 'عرض الحجز', viewPackage: 'عرض الباقة',
    list: 'طلباتي', retry: 'التحقق من حالة الدفع', home: 'العودة إلى الرئيسية',
  },
})[lang.value]);

const request = computed(() => receiptRequest(route.query));
const orders = ref<OrderListRecord[]>([]);
const state = ref<ReceiptState>('checking');
const retry = ref(0);
const success = computed(() => state.value === 'paid' || state.value === 'free');
const total = computed(() => receiptTotal(orders.value, request.value?.addonId ?? ''));
const single = computed(() => orders.value.length === 1 ? orders.value[0] : undefined);
const paidExtras = computed(() => {
  const id = request.value?.addonId;
  if (!id || !success.value) return [];
  return (single.value?.attachSelections ?? [])
    .filter(item => String(item.addonPaymentId) === id)
    .map(item => {
      const name = pickContentText(item.attachValueNameI18n, lang.value, item.attachValueName);
      return name && Number(item.quantity) > 1 ? `${name} × ${item.quantity}` : name;
    })
    .filter(Boolean);
});
const canRetry = computed(() => request.value && ['unknown', 'pending'].includes(state.value));
const bookingAction = computed(() => !single.value ? copy.value.list : isPackage(single.value) ? copy.value.viewPackage : copy.value.view);
const message = computed(() => {
  const words = copy.value;
  if (state.value === 'pending' || state.value === 'checking') return words.wait;
  if (state.value === 'closed') return words.closedHint;
  if (!success.value) return words.check;
  if (state.value === 'free') return words.freeHint;
  if (request.value?.addonId) return words.addonHint;
  const order = single.value;
  if (!order) return words.cartHint;
  if (isPackage(order)) return words.packageHint;
  return customerOrderStatus(order, receiptOrderStatus(order), locale.value)?.message ?? words.closedHint;
});

function serviceName(order: OrderListRecord) {
  if (isPackage(order)) return pickContentText(order.packageNameI18n || order.nameI18n, lang.value, copy.value.package);
  return pickContentText(order.spuNameI18n, lang.value, order.spuName || copy.value.service);
}

function schedule(order: OrderListRecord) {
  // A package header can contain an old time. Use the actual visit, when unambiguous.
  const visits = order.fulfillmentList?.filter(item => !item.cancelTime);
  const source = isPackage(order) ? (visits?.length === 1 ? visits[0] : undefined) : order;
  const time = source?.serviceDateTime || source?.serviceTimeDisplay;
  return time ? formatServiceSchedule(time, lang.value, time) : '';
}

// Only a matching order from the signed-in customer's API can confirm payment.
// A successful redirect, a supplied amount or a paid parent order is insufficient.
watch([request, retry], ([current], _, onCleanup) => {
  let active = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => { active = false; clearTimeout(timer); });
  orders.value = [];
  const failed = route.query.outcome === 'failed';
  if (!current) {
    state.value = failed ? 'failed' : 'unknown';
    return;
  }
  state.value = 'checking';
  const { references, addonId } = current;
  const records: OrderListRecord[] = [];
  const delays = [1500, 3000, 6000];
  const check = async (attempt: number) => {
    try {
      // Avoid opening an unbounded number of requests for a cart.
      for (let start = 0; start < references.length; start += 4) {
        await Promise.all(references.slice(start, start + 4).map(async ({ id, no }, offset) => {
          const index = start + offset;
          const previous = records[index];
          if (previous && verifyOrder(previous, addonId) === 'paid') return;
          const order = await (no ? getClientOrderDetail(no) : getClientOrderDetailById(id!));
          if (!order?.orderNo || (no && no !== order.orderNo) || (id && id !== String(order.orderId))) {
            throw new Error('Unmatched checkout order');
          }
          records[index] = order;
        }));
        if (!active) return;
      }
    } catch {
      if (active) state.value = 'unknown';
      return;
    }
    orders.value = [...records];
    const states = records.map(order => verifyOrder(order, addonId));
    if (states.includes('closed')) state.value = 'closed';
    else if (states.includes('unknown')) state.value = 'unknown';
    else if (states.includes('pending')) {
      state.value = failed ? 'failed' : 'pending';
      const delay = delays[attempt];
      if (!failed && delay != null) timer = setTimeout(() => void check(attempt + 1), delay);
    } else {
      state.value = total.value === 0 ? 'free' : 'paid';
      if (addonId) return;
      void refreshCart().catch(() => {});
      if (!total.value) return;
      const numbers = records.map(item => item.orderNo!);
      trackPurchaseOnce({
        orderId: numbers.join(','), contentIds: numbers,
        contentName: records.map(serviceName).join(', '),
        contentType: single.value && isPackage(single.value) ? 'product_group' : 'product',
        value: total.value,
      });
    }
  };
  void check(0);
}, { immediate: true });

function viewBooking() {
  const orderNo = single.value?.orderNo;
  if (orderNo) {
    void router.push({ name: props.mobile ? 'h5-order-detail' : 'order-detail', params: { orderNo } });
  } else {
    void router.push({ name: props.mobile ? 'h5-orders' : 'order-list' });
  }
}

const addonReference = computed(() => singleOrderReference(route.query.orderId, route.query.orderNo));
const canAddExtra = computed(() => success.value && !request.value?.addonId && route.query.kind !== 'package'
  && addonReference.value && single.value && canAddPaidOrderAddons(single.value, receiptOrderStatus(single.value)));

function goAddExtra() {
  const ref = addonReference.value;
  if (!canAddExtra.value || !ref) return;
  void router.push({
    name: props.mobile ? 'h5-order-addons' : 'order-addons',
    query: {
      ...(ref.orderId ? { orderId: ref.orderId } : {}),
      ...(ref.orderNo ? { orderNo: ref.orderNo } : {}),
    },
  });
}
</script>

<style scoped>
.payment-result {
  --ink: #071c32;
  --muted: #576473;
  --green: #087764;
  display: grid;
  place-items: center;
  min-height: calc(100svh - 80px);
  padding: 40px 20px;
  background: #f7f6f2;
  color: var(--ink);
}
.payment-result--mobile {
  min-height: 100svh;
  padding: max(20px, env(safe-area-inset-top)) 14px max(20px, env(safe-area-inset-bottom));
}
.payment-result, .receipt, .receipt * { box-sizing: border-box; }
.receipt {
  width: min(100%, 520px);
  min-width: 0;
  padding: 34px clamp(20px, 5vw, 36px) 18px;
  background: #fff;
  border: 1px solid #e7e5de;
  box-shadow: 0 12px 34px #071c320a;
  border-radius: 24px;
  text-align: center;
  overflow-wrap: anywhere;
}
.status-icon {
  display: inline-grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #f7f1e7;
  color: #8b6c3f;
  box-shadow: 0 0 0 7px #fcfaf6;
}
.status-icon.success { color: white; background: var(--green); box-shadow: 0 0 0 7px #e7f5ef; }
.status-icon.warning { color: #aa423f; background: #fcefee; box-shadow: 0 0 0 7px #fff8f7; }
.status-icon svg { width: 32px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.receipt h1 { margin: 22px 0 8px; font-size: clamp(24px, 5vw, 30px); font-weight: 750; line-height: 1.2; }
.receipt p { max-width: 40ch; margin: 0 auto; color: var(--muted); font-size: 14px; line-height: 1.55; }
.details { margin: 22px 0 0; border: 1px solid #e6e5de; border-radius: 14px; text-align: start; background: #fbfaf7; }
.item { display: grid; gap: 6px; padding: 16px; font-size: 14px; line-height: 1.45; }
.item strong { font-size: 16px; font-weight: 700; }
.item + .item { border-top: 1px solid #e6e5de; }
.reference { font-size: 12px; color: var(--muted); }
.reference bdi { margin-inline-start: 4px; font-variant-numeric: tabular-nums; }
.total {
  display: flex;
  gap: 6px 14px;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  padding: 13px 16px;
  border-top: 1px dashed #d1d1c9;
  font-size: 14px;
  font-weight: 600;
}
.total bdi { font-size: 23px; font-weight: 750; color: var(--green); }
.total small { font-size: 14px; }
.actions { display: grid; margin-top: 20px; gap: 6px; }
.primary, .link { cursor: pointer; font: inherit; font-size: 15px; font-weight: 650; border: none; padding: 10px; border-radius: 12px; }
.primary { min-height: 50px; color: #fff; background: var(--ink); }
.link { min-height: 44px; color: var(--ink); background: transparent; }
.home { display: block; margin: 6px auto 0; color: var(--muted); font-size: 14px; }
.extras { margin-top: 14px; }
.primary:focus-visible, .link:focus-visible { outline: 3px solid #86cabc; outline-offset: 2px; }
@media (max-width: 520px) {
  .receipt { padding: 28px 18px 12px; border-radius: 20px; }
  .item, .total { padding: 13px; }
}
</style>
