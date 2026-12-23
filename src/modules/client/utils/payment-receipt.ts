import type { OrderListRecord } from '@/modules/client/api';
import type { LocationQuery } from 'vue-router';

export type ReceiptState = 'checking' | 'pending' | 'paid' | 'free' | 'closed' | 'failed' | 'unknown';

function keys(value: LocationQuery[string] | undefined) {
  if (value == null || value === '') return [];
  return (Array.isArray(value) ? value : [value]).flatMap(part => String(part ?? '').split(/[,，]/).map(s => s.trim()));
}

export function receiptRequest(query: LocationQuery) {
  const ids = keys(query.orderId);
  const numbers = keys(query.orderNo);
  const count = Math.max(ids.length, numbers.length);
  // Treat a partial batch or repeated identifier as unverified, never as a single purchase.
  if (!count || (ids.length && numbers.length && ids.length !== numbers.length)
    || ids.some(id => !/^[1-9]\d*$/.test(id)) || numbers.some(no => !/^[\w-]+$/.test(no))
    || new Set(ids).size !== ids.length || new Set(numbers).size !== numbers.length) return null;
  const addon = query.kind === 'addon' || query.addonPaymentId != null;
  const addonId = typeof query.addonPaymentId === 'string' ? query.addonPaymentId : '';
  if (addon && (count !== 1 || !/^[1-9]\d*$/.test(addonId))) return null;
  return {
    references: Array.from({ length: count }, (_, i) => ({ id: ids[i], no: numbers[i] })),
    addonId,
  };
}

// The detail endpoint may only carry the canonical OrderHeaderStatus labels.
// Require an exact match so "Unpaid" and "Not confirmed" cannot look paid.
const statusCodes = new Map<string, number>([
  ['unpaid', 0], ['未支付', 0], ['confirmed', 1], ['已确认', 1],
  ['completed', 2], ['已完成', 2], ['cancelled', 3], ['已取消', 3],
  ['refunding', 4], ['退款中', 4], ['refunded', 5], ['已退款', 5],
  ['refundrefuse', 6], ['退款失败', 6],
]);

export function receiptOrderStatus(order: OrderListRecord) {
  const code = String(order.orderStatus ?? order.status ?? '').trim();
  if (code) return /^[0-6]$/.test(code) ? Number(code) : null;
  const names = order.statusNameI18n;
  const name = names?.en || names?.['en-US'] || names?.en_US || names?.zh || order.statusName;
  return statusCodes.get(name?.trim().toLowerCase() ?? '') ?? null;
}

export function isPackage(order: OrderListRecord) {
  return order.packageOrder === true || Number(order.orderType) === 2 || order.packageId != null;
}

export function verifyOrder(order: OrderListRecord, addonId: string): ReceiptState {
  const status = receiptOrderStatus(order);
  if (order.refundInfo?.status || (status !== null && status >= 3)) return 'closed';
  if (status === 0 || String(order.paymentStatus) === '0') return 'pending';
  if (status == null || (order.paymentStatus != null && String(order.paymentStatus) !== '1')) return 'unknown';
  if (addonId && !order.attachSelections?.some(item => String(item.addonPaymentId) === addonId)) {
    // The parent booking was paid before this add-on was purchased.
    return status === 2 ? 'closed' : 'pending';
  }
  return 'paid';
}

function cents(raw: unknown) {
  if (typeof raw !== 'number' && typeof raw !== 'string') return null;
  if (String(raw).trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

export function receiptTotal(orders: OrderListRecord[], addonId: string) {
  let total = 0;
  for (const order of orders) {
    // The header total includes later add-ons. Only display the present transaction.
    let amount = addonId ? 0 : cents(order.paymentSummary?.total ?? order.orderAmount);
    if (amount == null) return null;
    for (const item of order.attachSelections ?? []) {
      if (!item.addonPaymentId || (addonId && String(item.addonPaymentId) !== addonId)) continue;
      const line = cents(item.amountWithTax);
      if (line == null) return null;
      amount += addonId ? line : -line;
    }
    if (amount < 0 || (addonId && amount === 0)) return null;
    total += amount;
  }
  return total / 100;
}
