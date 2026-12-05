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
