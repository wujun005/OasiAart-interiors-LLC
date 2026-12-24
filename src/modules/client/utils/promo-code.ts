import { verifyCoupon, type CouponVerifyResult, type PackageSkuSelection } from '@/modules/client/api'
import { localeText, pickPromotionText } from '@/modules/client/locales/supported'
import { moneyAmount } from '@/modules/client/utils/zero-price'

export function takePendingCoupon() {
  if (typeof sessionStorage === 'undefined') return ''
  const code = sessionStorage.getItem('hourx.pendingCoupon') || ''
  if (code) sessionStorage.removeItem('hourx.pendingCoupon')
  return code
}

export interface CouponQuote {
  couponCode: string
  discountAmount: number
  amountBeforeDiscount: number | null
  waivedAmountWithTax: number | null
  payableWithoutTax: number
  payableTax: number
  payableWithTax: number
}

export interface CouponVerifyBody {
  couponCode?: string
  spuId?: number | string
  specValueIds?: Array<number | string>
  attachItems?: Array<{ attachValueId: number | string; quantity: number }>
  packageId?: number | string
  selections?: PackageSkuSelection[]
}

export const couponRejectText = (
  result: Pick<CouponVerifyResult, 'message' | 'messageI18n'> | null | undefined,
  locale: string,
) => pickPromotionText(result?.messageI18n, locale, result?.message) || localeText(locale, {
  en: 'This coupon code cannot be used',
  zh: '券码无法使用',
  ar: 'لا يمكن استخدام رمز القسيمة',
})

// Only replace transport errors. Different business reasons share COUPON_UNUSABLE.
export function promoRequestFailure(error: unknown, locale: string, retryText?: string) {
  const message = error && typeof error === 'object' && 'message' in error
    ? pickPromotionText(null, locale, error.message)
    : ''
  if (!message || /^(?:request failed|network error|timeout|failed to fetch|unknown request error)/i.test(message)) {
    return retryText || localeText(locale, {
      en: 'We couldn’t check your promo code. Please try again.',
      zh: '暂时无法验证优惠码，请稍后重试。',
      ar: 'تعذر التحقق من الرمز الترويجي. يرجى المحاولة مرة أخرى.',
    })
  }
  return message
}

export async function quoteCoupon(body: CouponVerifyBody, locale: string) {
  const couponCode = String(body.couponCode || '').trim()
  const result = await verifyCoupon({ ...body, couponCode })
  // A missing total must never be interpreted as a free booking.
  const payableWithTax = moneyAmount(result?.payableWithTax)
  if (!result?.usable || payableWithTax == null || payableWithTax < 0) {
    return { quote: null as CouponQuote | null, message: couponRejectText(result, locale) }
  }
  return {
    quote: {
      couponCode: String(result.couponCode || '').trim() || couponCode,
      discountAmount: moneyAmount(result.discountAmount) ?? 0,
      amountBeforeDiscount: moneyAmount(result.amountBeforeDiscount),
      waivedAmountWithTax: moneyAmount(result.waivedAmountWithTax),
      payableWithoutTax: moneyAmount(result.payableWithoutTax) ?? 0,
      payableTax: moneyAmount(result.payableTax) ?? 0,
      payableWithTax,
    } satisfies CouponQuote,
    message: '',
  }
}

export function cartItemCouponBody(item: {
  packageId?: string
  spuId?: string
  skuDetail?: {
    specValueIds?: Array<number | string>
    attachItems?: Array<{ attachValueId: number | string; quantity: number }>
  }
  packageSelections?: PackageSkuSelection[]
}): CouponVerifyBody | null {
  if (item.packageId) {
    return {
      packageId: item.packageId,
      selections: item.packageSelections || [],
    }
  }
  if (!item.spuId) return null
  return {
    spuId: item.spuId,
    specValueIds: item.skuDetail?.specValueIds || [],
    attachItems: item.skuDetail?.attachItems || [],
  }
}
