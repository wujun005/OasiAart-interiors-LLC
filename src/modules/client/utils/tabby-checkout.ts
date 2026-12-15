// Keep both storefronts off until the live merchant credentials are ready.
export const TABBY_CHECKOUT_ENABLED = false

export function isHiddenTabbyMethod(value: unknown): boolean {
  return !TABBY_CHECKOUT_ENABLED && typeof value === 'string' && /tabby|تابي/i.test(value)
}

// Keep the pending-payment and refund instructions on legacy orders.
export function customerPaymentMessage(message: string): string {
  if (!isHiddenTabbyMethod(message)) return message
  return message
    .replace(/\bTabby\s+(?=(?:payment|order)\b)/gi, '')
    .replace(/\s*Tabby\s*(?=支付|订单)/gi, '')
    .replace(/(دفع|طلب)\s+(?:تابي|Tabby)/gi, '$1')
}

// Older checkout responses can include a hosted URL even for a card request.
export function checkoutRedirectUrl(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return ''
  try {
    const url = new URL(value, globalThis.location?.href)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    if (!TABBY_CHECKOUT_ENABLED && /(^|\.)tabby\.ai\.*$/i.test(url.hostname)) return ''
    return url.href
  } catch {
    return ''
  }
}

export function approvedTabbyCheckoutUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value)) return null
  try {
    const url = new URL(value)
    if (url.origin !== 'https://checkout.tabby.ai' || url.username || url.password) return null
    return url.href
  } catch {
    return null
  }
}

export function matchesTabbyTotal(amount: unknown, currency: unknown, displayedTotal: number): boolean {
  const text = typeof amount === 'string' || typeof amount === 'number' ? String(amount) : ''
  if (currency !== 'AED' || !/^\d+(\.\d{1,2})?$/.test(text) || !Number.isFinite(displayedTotal) || displayedTotal <= 0) return false
  return Math.round(Number(text) * 100) === Math.round(displayedTotal * 100)
}
