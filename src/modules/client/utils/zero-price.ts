export const ZERO_PRICE_PAYMENT_METHOD = "ZERO_PRICE"

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

export const moneyAmount = (amount: unknown): number | null => {
  if (typeof amount !== "number" && typeof amount !== "string") return null
  if (typeof amount === "string" && !amount.trim()) return null
  const value = Number(amount)
  return Number.isFinite(value) ? value : null
}

export const isZeroAmount = (
  amount: number | string | null | undefined,
): boolean => {
  const value = moneyAmount(amount)
  return value === 0
}

export const hasFreeOrderPrice = (order: {
  orderAmount?: number | string | null
  originalAmountWithTax?: number | string | null
} | null | undefined) =>
  isZeroAmount(order?.orderAmount) && (moneyAmount(order?.originalAmountWithTax) ?? 0) >= 0.01

export const isPaidPayment = (payment: { paid?: unknown } | null | undefined): boolean =>
  payment?.paid === true

export const isOrderPaid = (paymentStatus: unknown): boolean =>
  Number(paymentStatus) === 1

export const cartLineAmounts = (
  record: {
    salePrice?: unknown
    amountWithoutTax?: unknown
    amountWithTax?: unknown
    originalPrice?: unknown
    originalPriceWithTax?: unknown
  },
  taxRate: number,
) => {
  const amountWithTax = moneyAmount(record.amountWithTax)
  const amountWithoutTax = moneyAmount(record.amountWithoutTax)
  const salePrice = moneyAmount(record.salePrice)
  const taxedKnown = amountWithTax != null && amountWithTax >= 0
  const priceBeforeTax = amountWithoutTax ?? salePrice
  const free = taxedKnown ? amountWithTax === 0 : amountWithTax == null && priceBeforeTax === 0
  const priceWithTax = roundMoney(
    taxedKnown
      ? amountWithTax
      : Math.max(0, priceBeforeTax ?? 0) * (1 + taxRate),
  )
  const unitPrice = roundMoney(
    free
      ? 0
      : amountWithoutTax != null && amountWithoutTax > 0
        ? amountWithoutTax
        : salePrice != null && salePrice > 0
          ? salePrice
          : (taxedKnown ? amountWithTax : 0) / (1 + taxRate),
  )
  const catalog = moneyAmount(record.originalPrice)
  const originalPrice = (free || unitPrice > 0) && catalog != null && catalog > unitPrice + 0.009
    ? roundMoney(catalog)
    : undefined
  const taxedCatalog = moneyAmount(record.originalPriceWithTax)
  const originalPriceWithTax = free && taxedCatalog != null && taxedCatalog >= 0.01
    ? roundMoney(taxedCatalog)
    : undefined
  return { unitPrice, priceWithTax, originalPrice, originalPriceWithTax, free }
}

// A partial sum is not a valid comparison for the entire checkout.
export const freeCartOriginalTotal = (
  items: readonly { free: boolean; originalPriceWithTax?: number }[],
): number | null => {
  if (!items.length) return null
  let total = 0
  for (const item of items) {
    const amount = moneyAmount(item.originalPriceWithTax)
    if (!item.free || amount == null || amount < 0.01) return null
    total += amount
  }
  return roundMoney(total)
}
