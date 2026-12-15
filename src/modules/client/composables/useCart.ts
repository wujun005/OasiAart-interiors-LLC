import { computed, ref } from 'vue';
import {
  addCartItem,
  addCartPackageAppointment,
  addPackageToCart,
  getCartDetail,
  getCartList,
  removeCartItems,
  type AddCartItemPayload,
  type ClientCartItemRecord,
  type CartSkuDetail,
} from '@/modules/client/api';
import {
  formatOrderAddOns,
  formatOrderSpecs,
} from '@/modules/client/utils/order-localization';
import { packageAppointmentTime, replaceCartPackageAppointment } from '@/modules/client/utils/package-cart-appointment';

export type CartLocalizedText = Record<string, string>;

export interface CartItem {
  id: string;
  spuId: string;
  isPackage: boolean;
  packageId?: string;
  orderId?: string;
  orderNo?: string;
  skuId?: string;
  titleI18n: CartLocalizedText;
  categoryI18n?: CartLocalizedText;
  image?: string;
  specSummary?: string;
  specSummaryI18n?: CartLocalizedText;
  addOns?: string[];
  addOnsI18n?: CartLocalizedText[];
  attachSelections?: ClientCartItemRecord['attachSelections'];
  selectedSpecValueIds?: string[];
  specValueNameI18n?: Record<string, CartLocalizedText>;
  skuDetail?: CartSkuDetail;
  packageSelections?: Array<{
    packageItemId?: number;
    spuId?: number;
    skuId: number;
  }>;
  /** Service price before VAT, used for cart line-item display. */
  unitPrice: number;
  /** Catalog price before the package or campaign discount, when it is higher. */
  originalPrice?: number;
  /** Amount charged for the line item after VAT. */
  priceWithTax: number;
  detailPath?: string;
  selected: boolean;
  addressId?: number | string;
  serviceAddress?: string;
  serviceTimeDisplay?: string;
  serviceDateTime?: string;
  timeRange?: number | string;
  expiresAt?: string;
}

const TAX_RATE = 0.05;
const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const CART_TIME_RANGES: Record<string, string> = {
  '1': '09:00-11:00',
  '2': '11:00-13:00',
  '3': '13:00-15:00',
  '4': '15:00-17:00',
  '5': '17:00-19:00',
  '6': '19:00-21:00',
};
const cartItems = ref<CartItem[]>([]);
const cartLoading = ref(false);
const cartError = ref('');
let initialized = false;
let loadingPromise: Promise<void> | null = null;
let cartRevision = 0;

const normalizeCartServiceDateTime = (record: ClientCartItemRecord, isPackage: boolean) => {
  const value = String(record.serviceDateTime || record.serviceTime || '').trim();
  if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(value)) return value;

  const rawTimeRange = String(record.timeRange ?? '').trim();
  const timeRange = (isPackage ? packageAppointmentTime(rawTimeRange) : '') || CART_TIME_RANGES[rawTimeRange]
    || (/^\d{1,2}:\d{2}\s*[-~–—]\s*\d{1,2}:\d{2}$/.test(rawTimeRange)
      ? rawTimeRange
      : '');
  return timeRange ? `${value} ${timeRange}` : value;
};

const normalizeRecord = (record: ClientCartItemRecord): CartItem => {
  const title = String(record.productName || '').trim() || 'Service';
  const productNameI18n = record.productNameI18n && typeof record.productNameI18n === 'object'
    ? record.productNameI18n
    : {};
  const englishSpecs = formatOrderSpecs(record.specSelections, 'en');
  const chineseSpecs = formatOrderSpecs(record.specSelections, 'zh');
  const englishAddOns = formatOrderAddOns(record.attachSelections, 'en');
  const chineseAddOns = formatOrderAddOns(record.attachSelections, 'zh');
  const fallbackSpec = String(record.specDesc || '').trim();
  const specValueNameI18n = Object.fromEntries(
    (record.specSelections || [])
      .map((selection) => [
        String(selection.specValueId ?? '').trim(),
        selection.specValueNameI18n || {
          en: String(selection.specValueName || '').trim(),
          zh: String(selection.specValueName || '').trim(),
        },
      ] as const)
      .filter(([id]) => Boolean(id)),
  );
  const skuDetail = record.spuId
    ? {
        spuId: record.spuId,
        specValueIds: (record.specValueIds || []).map((item) => String(item)),
        attachItems: (record.attachItems || [])
          .filter((item) => item.attachValueId !== undefined && item.attachValueId !== null)
          .map((item) => ({
            attachValueId: item.attachValueId as number | string,
            quantity: Math.max(1, Number(item.quantity) || 1),
          })),
      }
    : undefined;
  const packageId = String(record.packageId ?? '').trim();
  const isPackage = Boolean(packageId) || Number(record.orderType) === 2;
  const packageNameI18n = record.nameI18n && typeof record.nameI18n === 'object'
    ? record.nameI18n
    : {};
  const titleI18n = Object.keys(productNameI18n).length
    ? productNameI18n
    : Object.keys(packageNameI18n).length
      ? packageNameI18n
      : { en: title, zh: title };
  const salePrice = Number(record.salePrice);
  const amountWithoutTax = Number(record.amountWithoutTax);
  const amountWithTax = Number(record.amountWithTax);
  const unitPrice = roundMoney(
    Number.isFinite(salePrice) && salePrice > 0
      ? salePrice
      : Number.isFinite(amountWithoutTax) && amountWithoutTax > 0
        ? amountWithoutTax
        : (Number.isFinite(amountWithTax) ? amountWithTax : 0) / (1 + TAX_RATE),
  );
  const priceWithTax = roundMoney(
    Number.isFinite(amountWithTax) && amountWithTax > 0
      ? amountWithTax
      : unitPrice * (1 + TAX_RATE),
  );
  const catalogPrice = Number(record.originalPrice);
  const originalPrice = Number.isFinite(catalogPrice) && catalogPrice > unitPrice + 0.009
    ? roundMoney(catalogPrice)
    : undefined;
  const packageImage = (record.imageUrls || []).find((url) => String(url || '').trim());
  return {
    id: String(record.cartItemId || ''),
    spuId: String(record.spuId ?? ''),
    isPackage,
    packageId: isPackage ? packageId : undefined,
    orderId: record.orderId == null ? undefined : String(record.orderId).trim(),
    orderNo: record.orderNo?.trim(),
    skuId: String(record.skuCode || ''),
    titleI18n,
    categoryI18n: { en: 'Home Services', zh: '家居服务' },
    image: String(packageImage || record.spuImage || ''),
    specSummary: englishSpecs || fallbackSpec,
    specSummaryI18n: {
      en: englishSpecs || fallbackSpec,
      zh: chineseSpecs || fallbackSpec,
    },
    addOns: englishAddOns ? englishAddOns.split(' · ') : [],
    addOnsI18n: englishAddOns || chineseAddOns
      ? [{ en: englishAddOns, zh: chineseAddOns }]
      : [],
    attachSelections: Array.isArray(record.attachSelections) ? record.attachSelections : [],
    selectedSpecValueIds: (record.specValueIds || []).map((item) => String(item)),
    specValueNameI18n,
    skuDetail,
    packageSelections: Array.isArray(record.packageSelections) ? record.packageSelections : [],
    unitPrice,
    originalPrice,
    priceWithTax,
    detailPath: isPackage && packageId
      ? `/packages/${packageId}`
      : record.spuId ? `/services/detail/${record.spuId}` : '/',
    selected: true,
    addressId: record.addressId,
    serviceAddress: [
      record.serviceAddress,
      record.building,
      record.roomNo,
      record.community,
    ]
      .map((value) => String(value || '').trim())
      .filter(Boolean)
      .join(', '),
    serviceTimeDisplay: String(record.serviceTimeDisplay || '').trim(),
    serviceDateTime: normalizeCartServiceDateTime(record, isPackage),
    timeRange: record.timeRange,
    expiresAt: String(record.expiresAt || '').trim(),
  };
};

const refreshCart = async () => {
  if (loadingPromise) return loadingPromise;
  const requestRevision = cartRevision;
  const selectedState = new Map(
    cartItems.value.map((item) => [item.id, item.selected] as const),
  );
  cartLoading.value = true;
  cartError.value = '';
  loadingPromise = (async () => {
    try {
      const list = await getCartList();
      const detailed = await Promise.all(
        list.map(async (item) => {
          if (item.packageId) return item;
          try {
            return (await getCartDetail(String(item.cartItemId))) || item;
          } catch {
            return item;
          }
        }),
      );
      if (requestRevision === cartRevision) {
        cartItems.value = detailed
          .filter((item) => Boolean(item.cartItemId))
          .map(normalizeRecord)
          .map((item) => ({
            ...item,
            selected: selectedState.get(item.id) ?? true,
          }));
      }
    } catch (error: any) {
      if (requestRevision === cartRevision) {
        cartItems.value = [];
      }
      cartError.value = String(error?.message || 'Failed to load booking cart');
    } finally {
      cartLoading.value = false;
      loadingPromise = null;
    }
  })();
  return loadingPromise;
};

const initializeCart = () => {
  if (initialized) return;
  initialized = true;
  void refreshCart();
};

export const useCart = (options: { initialize?: boolean } = {}) => {
  if (options.initialize !== false) initializeCart();

  const selectedItems = computed(() => cartItems.value.filter((item) => item.selected));
  const cartCount = computed(() => cartItems.value.length);
  const selectedCount = computed(() => selectedItems.value.length);
  const selectedLineCount = computed(() => selectedItems.value.length);
  const allSelected = computed(() => cartItems.value.length > 0 && cartItems.value.every((item) => item.selected));
  const partiallySelected = computed(() => selectedItems.value.length > 0 && !allSelected.value);
  const subtotal = computed(() => roundMoney(
    selectedItems.value.reduce((sum, item) => sum + item.unitPrice, 0),
  ));
  const total = computed(() => roundMoney(
    selectedItems.value.reduce((sum, item) => sum + item.priceWithTax, 0),
  ));
  const tax = computed(() => roundMoney(total.value - subtotal.value));

  const addItem = async (payload: AddCartItemPayload) => {
    const cartItemId = await addCartItem(payload);
    await refreshCart();
    return cartItemId;
  };

  const addPackage = async (packageId: string | number, selections: Parameters<typeof addPackageToCart>[1] = []) => {
    const cartItem = await addPackageToCart(packageId, selections);
    await refreshCart();
    return cartItem;
  };

  const addPackageVisit = async (params: Parameters<typeof addCartPackageAppointment>[0]) => {
    const cartItem = await addCartPackageAppointment(params);
    await refreshCart();
    return cartItem;
  };

  const setSelected = (id: string, selected: boolean) => {
    const item = cartItems.value.find((entry) => entry.id === id);
    if (item) item.selected = selected;
  };

  const replacePackageVisit = async (...args: Parameters<typeof replaceCartPackageAppointment>) => {
    const selected = cartItems.value.find((item) => item.id === args[0])?.selected;
    const replacement = await replaceCartPackageAppointment(...args);
    if (!replacement) return null;
    await refreshCart();
    if (selected !== undefined) setSelected(replacement, selected);
    return replacement;
  };

  const setAllSelected = (selected: boolean) => {
    cartItems.value.forEach((item) => {
      item.selected = selected;
    });
  };

  const removeItems = async (ids: string[]) => {
    if (!ids.length) return;
    await removeCartItems(ids);
    await refreshCart();
  };

  const clearCart = async () => {
    const localIds = cartItems.value.map((item) => item.id).filter(Boolean);
    cartRevision += 1;
    cartItems.value = [];
    cartError.value = '';

    try {
      const serverItems = await getCartList();
      const ids = Array.from(new Set([
        ...localIds,
        ...serverItems.map((item) => String(item.cartItemId || '')).filter(Boolean),
      ]));
      if (ids.length) {
        await removeCartItems(ids);
      }
    } catch (error: any) {
      cartError.value = String(error?.message || 'Failed to clear booking cart');
      throw error;
    }
  };

  return {
    items: cartItems,
    selectedItems,
    cartCount,
    selectedCount,
    selectedLineCount,
    allSelected,
    partiallySelected,
    subtotal,
    tax,
    total,
    isLoading: cartLoading,
    error: cartError,
    addItem,
    addPackage,
    addPackageVisit,
    replacePackageVisit,
    refreshCart,
    setSelected,
    setAllSelected,
    removeItems,
    clearCart,
  };
};
