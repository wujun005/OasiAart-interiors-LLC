import { computed, ref, watch } from 'vue'
import { couponRejectText, promoRequestFailure, quoteCoupon, type CouponQuote, type CouponVerifyBody } from '@/modules/client/utils/promo-code'

export function usePromoCode(signature: () => string) {
  const pendingCoupon = typeof sessionStorage === 'undefined'
    ? ''
    : (sessionStorage.getItem('hourx.pendingCoupon') || '')
  if (pendingCoupon) sessionStorage.removeItem('hourx.pendingCoupon')
  const code = ref(pendingCoupon)
  const loading = ref(false)
  const error = ref('')
  const quote = ref<CouponQuote | null>(null)
  const signed = ref('')
  const dropped = ref(false)
  let verification = 0

  const active = computed(() => (
    quote.value && signed.value === signature() ? quote.value : null
  ))

  watch(code, () => {
    error.value = ''
    dropped.value = false
  }, { flush: 'sync' })

  watch(signature, (next) => {
    error.value = ''
    if (!quote.value || next === signed.value) return
    quote.value = null
    signed.value = ''
    code.value = ''
    dropped.value = true
  })

  const reset = () => {
    verification++
    code.value = ''
    loading.value = false
    error.value = ''
    quote.value = null
    signed.value = ''
    dropped.value = false
  }

  const rejectCheckout = (failure: unknown, locale: string) => {
    if (!active.value || !failure || typeof failure !== 'object'
      || !('code' in failure) || failure.code !== 'COUPON_UNUSABLE') return false
    quote.value = null
    signed.value = ''
    const message = 'message' in failure && typeof failure.message === 'string' ? failure.message : ''
    error.value = couponRejectText({ message }, locale)
    return true
  }

  const apply = async (
    body: CouponVerifyBody | null,
    locale: string,
    emptyText: string,
    invalidText: string,
  ) => {
    if (loading.value) return null
    const couponCode = code.value.trim()
    error.value = ''
    dropped.value = false
    if (!couponCode) {
      quote.value = null
      signed.value = ''
      error.value = emptyText
      return null
    }
    if (!body) {
      error.value = invalidText
      return null
    }
    const requestedSignature = signature()
    const request = ++verification
    loading.value = true
    try {
      const result = await quoteCoupon({ ...body, couponCode }, locale)
      if (request !== verification) return null
      if (requestedSignature !== signature()) {
        dropped.value = true
        return null
      }
      if (!result.quote) {
        quote.value = null
        signed.value = ''
        error.value = result.message
        return null
      }
      quote.value = result.quote
      signed.value = requestedSignature
      code.value = result.quote.couponCode
      return result.quote
    } catch (caught) {
      if (request !== verification || requestedSignature !== signature()) return null
      quote.value = null
      signed.value = ''
      error.value = promoRequestFailure(caught, locale)
      return null
    } finally {
      if (request === verification) loading.value = false
    }
  }

  return { code, loading, error, quote, signed, dropped, active, apply, rejectCheckout, reset }
}
