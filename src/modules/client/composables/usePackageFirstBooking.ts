import { computed, onScopeDispose, ref, watch, type Ref } from 'vue';
import { getClientOrderDetailById, type OrderListRecord } from '@/modules/client/api';
import { pickContentText } from '@/modules/client/locales/supported';
import { toPlainText } from '@/modules/client/utils/plain-text';
import { loadCartPackageAppointment, loadPackagePurchaseServices } from '@/modules/client/utils/package-cart-appointment';

export interface PackageFirstServiceOption {
  value: string;
  spuId: string;
  label: string;
  spec: string;
}

const positiveId = (value: unknown) => {
  const text = String(value ?? '').trim();
  return /^[1-9]\d*$/.test(text) && Number.isSafeInteger(Number(text)) ? text : '';
};

/** Every included service is booked once, using the purchased SKU snapshot. */
export const usePackageFirstBooking = (
  isPackageMode: Readonly<Ref<boolean>>,
  getOrderId: () => string,
  locale: Readonly<Ref<string>>,
  getPackageId: () => string,
  getCartItemId: () => string | null = () => null,
  getSelections: () => Array<{ packageItemId?: unknown; spuId?: unknown; skuId?: unknown }> | null = () => null,
) => {
  const order = ref<OrderListRecord | null>(null);
  const cart = ref<Awaited<ReturnType<typeof loadCartPackageAppointment>>>(null);
  const loading = ref(false);
  const failed = ref(false);
  let requestSequence = 0;
  const isChinese = computed(() => locale.value.startsWith('zh'));
  const localized = (map?: Record<string, string>) =>
    toPlainText(pickContentText(map, locale.value));
  const parsedServices = computed<PackageFirstServiceOption[] | null>(() => {
    if (cart.value) return cart.value.services.map(({ value, spuId, name, specs }) => ({
      value, spuId,
      label: localized(name) || (locale.value.startsWith('ar') ? 'خدمة الباقة' : isChinese.value ? '套餐服务' : 'Included service'),
      spec: (specs ?? []).filter(Boolean)
        .map((line) => [localized(line.specTypeNameI18n), localized(line.specValueNameI18n)]
          .filter(Boolean).join(': ')).filter(Boolean).join(' · '),
    }));
    const items = order.value?.packageSnapshot?.items;
    if (!Array.isArray(items) || !items.length) return null;
    const visitsPerService = positiveId(order.value?.packageSnapshot?.visitNumber) || positiveId(order.value?.visitNumber);
    const seen = new Set<string>();
    const services: PackageFirstServiceOption[] = [];
    for (const item of items) {
      if (!item || typeof item !== 'object') return null;
      const value = positiveId(Number(item.bindType) === 1 ? item.chosenSkuId : item.chosenSkuId ?? item.skuId);
      const spuId = positiveId(item.spuId);
      const visits = Number(visitsPerService || item.redeemTimes);
      if (!value || !spuId || !Number.isSafeInteger(visits) || visits <= 0) return null;
      const key = `${spuId}:${value}`;
      if (seen.has(key)) continue;
      seen.add(key);
      services.push({
        value,
        spuId,
        label: localized(item.spuNameI18n) || (locale.value.startsWith('ar') ? 'خدمة الباقة' : isChinese.value ? '套餐服务' : 'Included service'),
        spec: (Array.isArray(item.specs) ? item.specs : []).filter(Boolean)
          .map((line) => [localized(line.specTypeNameI18n), localized(line.specValueNameI18n)]
            .filter(Boolean).join(': ')).filter(Boolean).join(' · '),
      });
    }
    return services;
  });
  const options = computed(() => parsedServices.value || []);
  const error = computed(() => failed.value
    ? (locale.value.startsWith('ar') ? 'تعذر تحميل خدمات الباقة. يرجى المحاولة مرة أخرى.' : isChinese.value ? '套餐服务加载失败，请重试' : 'Unable to load included services. Please try again.') : '');
  const reload = async () => {
    const sequence = ++requestSequence;
    order.value = null;
    cart.value = null;
    failed.value = false;
    loading.value = false;
    if (!isPackageMode.value) return;
    const orderId = positiveId(getOrderId());
    const packageId = positiveId(getPackageId());
    const cartItemId = getCartItemId();
    const selections = getSelections();
    if ((!orderId && !cartItemId && selections == null) || !packageId) {
      failed.value = true;
      return;
    }
    loading.value = true;
    try {
      if (cartItemId !== null) {
        const result = await loadCartPackageAppointment(cartItemId, packageId);
        if (sequence !== requestSequence) return;
        cart.value = result;
        failed.value = !result;
        return;
      }
      if (!orderId && selections != null) {
        const services = await loadPackagePurchaseServices(packageId, selections);
        if (sequence !== requestSequence) return;
        cart.value = services?.length
          ? { services } as NonNullable<typeof cart.value>
          : null;
        failed.value = !services?.length;
        return;
      }
      const result = await getClientOrderDetailById(orderId);
      if (sequence !== requestSequence) return;
      if (!result || (result.packageOrder !== true && Number(result.orderType) !== 2)
        || positiveId(result.orderId) !== orderId
        || positiveId(result.packageSnapshot?.packageId ?? result.packageId) !== packageId) {
        failed.value = true;
        return;
      }
      order.value = result;
    } catch {
      if (sequence === requestSequence) failed.value = true;
    } finally {
      if (sequence === requestSequence) loading.value = false;
    }
  };
  const validationMessage = computed(() => {
    if (!isPackageMode.value) return '';
    if (loading.value) return locale.value.startsWith('ar') ? 'جارٍ تحميل خدمات الباقة. يرجى الانتظار.' : isChinese.value ? '正在加载套餐服务，请稍候' : 'Included services are loading. Please wait.';
    if (error.value) return error.value;
    if (!parsedServices.value?.length) return locale.value.startsWith('ar')
      ? 'بيانات خدمات الباقة المشتراة غير مكتملة. ارجع إلى تفاصيل الباقة وحاول مرة أخرى.'
      : isChinese.value
      ? '套餐已购服务信息不完整，请返回套餐详情后重试'
      : 'The purchased package services are incomplete. Please return to the package details and try again.';
    return '';
  });
  watch(() => [isPackageMode.value, getOrderId(), getPackageId(), getCartItemId(), JSON.stringify(getSelections())] as const, () => { void reload(); }, { immediate: true });
  onScopeDispose(() => { requestSequence += 1; });
  return { options, loading, error, reload, validationMessage };
};
