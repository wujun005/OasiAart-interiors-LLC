import type { Router } from 'vue-router';
import type { CartCheckoutResult } from '@/modules/client/api';

type Reference = {
  kind: 'booking' | 'package' | 'cart' | 'addon';
  orderId?: number | string;
  orderNo?: string;
  addonPaymentId?: number | string;
};

// Both inline confirmation and bank redirects go to the same server-verified view.
// Only pass references, never the checkout URL, address, client secret, or price.
export function checkoutResult(mobile: boolean, reference: Reference) {
  const query: Record<string, string> = { kind: reference.kind };
  if (reference.orderId) query.orderId = String(reference.orderId);
  if (reference.orderNo) query.orderNo = reference.orderNo;
  if (reference.kind === 'addon' && reference.addonPaymentId) {
    query.addonPaymentId = String(reference.addonPaymentId);
  }
  return { name: mobile ? 'h5-booking-success' : 'booking-success', query };
}

export type CheckoutResultRoute = ReturnType<typeof checkoutResult>;

export function cartCheckoutResult(mobile: boolean, result: CartCheckoutResult, singlePackage: boolean) {
  const multiple = (result.orderIds?.length ?? 0) > 1 || (result.orderNos?.length ?? 0) > 1;
  return checkoutResult(mobile, {
    kind: multiple ? 'cart' : singlePackage ? 'package' : 'booking',
    orderId: result.orderIds?.join(',') || (multiple ? undefined : result.payment?.orderId),
    orderNo: result.orderNos?.join(',') || (multiple ? undefined : result.payment?.orderNo),
  });
}

export function stripeReturnUrl(router: Router, destination: CheckoutResultRoute) {
  // H5 uses hash history. Resolve relative to its entry path, without the old query.
  const { origin, pathname } = window.location;
  return new URL(router.resolve(destination).href, origin + pathname).href;
}

type StripeConfirmation = { error?: { message?: string }; paymentIntent?: { status?: string } };

export function checkStripeSubmission(result: StripeConfirmation | undefined, locale: string) {
  if (result?.error?.message) throw new Error(result.error.message);
  const status = result?.paymentIntent?.status;
  if (!result?.error && (status === 'succeeded' || status === 'processing' || status === 'requires_capture')) return;
  throw new Error(locale.startsWith('ar') ? 'تعذّر تأكيد الدفع. تحقّق من حالة طلبك.'
    : locale.startsWith('zh') ? '暂时无法确认付款，请查看订单状态。'
    : 'Unable to confirm payment. Check your order status.');
}
