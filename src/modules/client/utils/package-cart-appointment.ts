import {
  addCartPackageAppointment, deleteCartItem, getCartDetail, getCartList, packageDetail,
  type AddCartItemPayload, type ClientCartItemRecord, type PackageCatalogCard,
} from '@/modules/client/api';
import { getStoredAuthSnapshot } from '@/utils/auth-state';
import type { CartItem } from '@/modules/client/composables/useCart';
import { loadPackageBookingTimes } from './package-booking-times';
import { isOfferedFlag } from './sku-availability';

const positiveId = (value: unknown) => {
  const text = String(value ?? '').trim();
  return /^[1-9]\d*$/.test(text) && Number.isSafeInteger(Number(text)) ? text : '';
};

export const packageAppointmentDate = (value?: string) => {
  const day = value?.trim().match(/^\d{4}-\d{2}-\d{2}(?=$|[ T])/)?.[0] ?? '';
  const parsed = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(day) ? day : '';
};

export const packageAppointmentTime = (value: unknown) => {
  const range = Number(value);
  if (!Number.isInteger(range) || range < 7 || range > 29) return '';
  const minutes = 9 * 60 + (range - 7) * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

export const hasCartPackageAppointment = (item: {
  addressId?: number | string;
  serviceDateTime?: string;
  timeRange?: number | string;
}, now = Date.now()) => {
  const day = packageAppointmentDate(item.serviceDateTime);
  const time = packageAppointmentTime(item.timeRange);
  return Boolean(positiveId(item.addressId) && day && time &&
    Date.parse(`${day}T${time}:00+04:00`) >= now + 2 * 60 * 60 * 1000);
};

export const cartPackageBookingRoute = (item: CartItem, title: string, spec: string, mobile: boolean, resumeCart = false) => {
  const orderId = positiveId(item.orderId);
  const packageId = positiveId(item.packageId);
  if (!packageId || (!orderId && item.orderNo)) {
    return { name: mobile ? 'h5-orders' : 'order-list' };
  }
  return {
    name: mobile ? 'h5-order-confirm' : 'order-confirm',
    query: {
      mode: orderId ? 'package' : 'cart-package-visit',
      packageId,
      orderId: orderId || undefined,
      orderNo: item.orderNo,
      cartItemId: orderId ? undefined : item.id,
      resumeCart: !orderId && resumeCart ? '1' : undefined,
      title,
      specSummary: spec,
      titleI18n: JSON.stringify(item.titleI18n),
      imageUrls: JSON.stringify(item.image ? [item.image] : []),
      subtotal: item.unitPrice.toFixed(2),
      ...(item.free && item.originalPrice ? { originalSubtotal: item.originalPrice.toFixed(2) } : {}),
      ...(item.free && item.originalPriceWithTax ? { originalTotal: item.originalPriceWithTax.toFixed(2) } : {}),
      tax: (item.priceWithTax - item.unitPrice).toFixed(2),
      total: item.priceWithTax.toFixed(2),
    },
  };
};

export const resolveCartPackageServices = (card: PackageCatalogCard, row: ClientCartItemRecord) => {
  if (!Array.isArray(card.items) || !card.items.length) return null;
  const remaining = [...(row.packageSelections ?? [])];
  const services = [];
  for (const item of card.items) {
    const spuId = positiveId(item?.spuId);
    const itemId = positiveId(item?.packageItemId);
    if (!spuId) return null;
    const skuOptions = Array.isArray(item.skuOptions) ? item.skuOptions : [];
    const selectable = Number(item.bindType) === 1 || (Number(item.bindType) !== 2 && skuOptions.length > 0);
    const matches = remaining.filter((choice) => choice &&
      (positiveId(choice.packageItemId) ? positiveId(choice.packageItemId) === itemId : positiveId(choice.spuId) === spuId));
    if (matches.length > 1 || (selectable && matches.length !== 1)) return null;
    const choice = matches[0];
    if (choice?.spuId != null && positiveId(choice.spuId) !== spuId) return null;
    const value = selectable ? positiveId(choice?.skuId) : positiveId(item.skuId);
    const option = skuOptions.find((sku) => positiveId(sku?.skuId) === value && isOfferedFlag(sku.valid));
    if (!value || (selectable && !option) || (choice && positiveId(choice.skuId) !== value)) return null;
    if (choice) remaining.splice(remaining.indexOf(choice), 1);
    services.push({ value, spuId, name: item.spuNameI18n, specs: option?.specI18n ?? item.specI18n });
  }
  return remaining.length ? null : services;
};

export const loadPackagePurchaseServices = async (
  packageId: string,
  selections: Array<{ packageItemId?: unknown; spuId?: unknown; skuId?: unknown }>,
) => {
  if (!positiveId(packageId) || !Array.isArray(selections)) return null;
  const detail = await packageDetail(packageId);
  if (!detail || (detail.id != null && positiveId(detail.id) !== packageId)) return null;
  return resolveCartPackageServices(detail, {
    packageId,
    packageSelections: selections,
  } as ClientCartItemRecord);
};

export const loadCartPackageAppointment = async (cartItemId: string, packageId: string) => {
  if (!cartItemId || !positiveId(packageId)) return null;
  const row = await getCartDetail(cartItemId);
  if (!row || String(row.cartItemId) !== cartItemId || positiveId(row.packageId) !== packageId || row.orderId || row.orderNo) return null;
  const detail = await packageDetail(packageId);
  if (!detail || (detail.id != null && positiveId(detail.id) !== packageId)) return null;
  const services = resolveCartPackageServices(detail, row);
  return services?.length ? { row, detail, services } : null;
};

export const replaceCartPackageAppointment = async (
  cartItemId: string,
  packageId: string,
  appointment: Omit<AddCartItemPayload, 'skuDetail'>,
  current: () => boolean,
) => {
  const auth = getStoredAuthSnapshot();
  const sameSession = () => {
    const latest = getStoredAuthSnapshot();
    return auth.isLoggedIn && latest.isLoggedIn && latest.token === auth.token;
  };
  const active = () => current() && sameSession();
  if (!active()) return null;
  const booking = await loadCartPackageAppointment(cartItemId, packageId);
  if (!booking || !active()) return null;
  const options = await loadPackageBookingTimes(booking.services.map((service) => service.spuId), appointment.serviceTime);
  if (!active() || !options.some((option) => option.timeRange === appointment.timeRange) ||
    !hasCartPackageAppointment({ ...appointment, serviceDateTime: appointment.serviceTime })) return null;
  const replacement = await addCartPackageAppointment({
    ...appointment, packageId, packageSelections: booking.row.packageSelections ?? [],
  });
  const replacementId = String(replacement?.cartItemId ?? '');
  if (!replacementId || replacementId === cartItemId || !sameSession()) return null;
  if (!current()) {
    await deleteCartItem(replacementId);
    return null;
  }
  const saved = {
    ...replacement,
    serviceDateTime: replacement?.serviceDateTime || replacement?.serviceTime,
  };
  const signature = (services: typeof booking.services) => JSON.stringify(services.map(({ spuId, value }) => [spuId, value]));
  const savedServices = replacement && resolveCartPackageServices(booking.detail, replacement);
  if (!savedServices || signature(savedServices) !== signature(booking.services) ||
    positiveId(saved.packageId) !== packageId || saved.orderId || saved.orderNo ||
    !hasCartPackageAppointment(saved) || packageAppointmentDate(saved.serviceDateTime) !== appointment.serviceTime ||
    Number(saved.timeRange) !== appointment.timeRange || String(saved.addressId) !== String(appointment.addressId)) {
    await deleteCartItem(replacementId);
    return null;
  }
  try {
    await deleteCartItem(cartItemId);
  } catch (error) {
    // If the server removed the original despite a lost response, keep the verified replacement.
    if (!active()) throw error;
    const rows = await getCartList();
    if (!active()) throw error;
    if (rows.some((row) => String(row.cartItemId) === cartItemId)) {
      await deleteCartItem(replacementId);
      throw error;
    }
  }
  return active() ? replacementId : null;
};
