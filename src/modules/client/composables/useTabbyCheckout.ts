import { computed, defineAsyncComponent, onMounted, onScopeDispose, ref, watch, type Ref } from 'vue'
import { useRoute, useRouter, type LocationQuery } from 'vue-router'
import { createTabbySession, getTabbyAvailability, getTabbyStatus, type TabbyResult, type TabbySurface } from '@/modules/client/api/tabby'
import { TABBY_CHECKOUT_ENABLED, approvedTabbyCheckoutUrl, matchesTabbyTotal } from '@/modules/client/utils/tabby-checkout'
import { getStoredAuthSnapshot } from '@/utils/auth-state'

export type TabbyFeedback = 'pending' | 'rejected' | 'expired' | 'not_started' | 'unverified' | 'unavailable' | 'amount_changed'

export const TabbyPaymentOptions = TABBY_CHECKOUT_ENABLED
  ? defineAsyncComponent(() => import('@/modules/client/components/TabbyPaymentOptions.vue'))
  : null

export function useTabbyCheckout(
  orderId: Readonly<Ref<number | null>>,
  surface: TabbySurface,
  context: Ref<LocationQuery | null>,
  displayedTotal: Readonly<Ref<number>>,
) {
  const route = useRoute()
  const router = useRouter()
  const selected = ref<'card' | 'tabby'>('card')
  const available = ref(false)
  const active = ref(false)
  const checking = ref(false)
  const feedback = ref<TabbyFeedback | null>(null)
  const resumeUrl = ref<string | null>(null)
  const returned = computed(() => route.query.tabbyReturn === '1')
  const blocked = computed(() => active.value || (returned.value && !context.value))
  const ordersRoute = surface === 'h5' ? 'h5-orders' : 'order-list'
  const state = { selected, available, active, checking, feedback, resumeUrl, returned, blocked, ordersRoute }

  if (!TABBY_CHECKOUT_ENABLED) {
    // An old return link is not evidence of payment. Show server-backed orders
    // without restoring the browser session or starting another payment.
    watch(returned, (isReturn) => {
      if (isReturn) void router.replace({ name: ordersRoute })
    }, { immediate: true })
    const skip = async () => {}
    return { ...state, initialize: skip, start: skip, checkStatus: skip, resume: skip, refreshAvailability: skip }
  }

  let generation = 0
  let availabilitySequence = 0
  let resumePayment: TabbyResult | null = null

  const storageKey = (id: number, userId: string) => `hourx.tabby.checkout.${surface}.${userId}.${id}`
  const account = () => {
    const auth = getStoredAuthSnapshot()
    return auth.isLoggedIn ? auth.userInfo.userId || '' : ''
  }
  let currentAccount = account()
  const current = (id: number, request: number) => orderId.value === id && generation === request && currentAccount === account()

  const readContext = (id: number): LocationQuery | null => {
    if (!currentAccount) return null
    try {
      const raw = window.sessionStorage.getItem(storageKey(id, currentAccount))
      const saved: unknown = raw ? JSON.parse(raw) : null
      if (saved && typeof saved === 'object' && 'orderId' in saved && saved.orderId === String(id)) {
        return saved as LocationQuery
      }
    } catch { /* Checkout still verifies when browser storage is blocked. */ }
    return null
  }

  const saveContext = (id: number) => {
    if (!currentAccount) return
    try {
      const { tabbyReturn, ...query } = { ...context.value, ...route.query }
      window.sessionStorage.setItem(storageKey(id, currentAccount), JSON.stringify({ ...query, orderId: String(id) }))
    } catch { /* Checkout still works when browser storage is blocked. */ }
  }

  const rememberPendingPayment = (result: TabbyResult) => {
    resumePayment = result
    const ready = matchesTabbyTotal(result.amount, result.currency, displayedTotal.value)
    feedback.value = ready ? 'pending' : 'amount_changed'
    resumeUrl.value = ready ? approvedTabbyCheckoutUrl(result.checkoutUrl) : null
  }

  const checkStatus = async () => {
    const id = orderId.value
    if (id === null || checking.value) return
    const request = generation
    checking.value = true
    active.value = true
    try {
      const result = await getTabbyStatus(id)
      if (!current(id, request)) return
      resumeUrl.value = null
      switch (result?.status) {
        case 'paid': {
          const isPackage = result.packageOrder ?? ((context.value?.mode ?? route.query.mode) === 'package')
          await router.replace({
            name: surface === 'h5' ? 'h5-booking-success' : 'booking-success',
            query: {
              orderId: String(id),
              kind: isPackage ? 'package' : 'booking',
              ...(result.orderNo ? { orderNo: result.orderNo } : {}),
              ...(result.amount != null ? { amount: String(result.amount) } : {}),
            },
          })
          try { window.sessionStorage.removeItem(storageKey(id, currentAccount)) } catch { /* The order is already verified. */ }
          break
        }
        case 'pending':
          rememberPendingPayment(result)
          break
        case 'rejected':
        case 'expired':
        case 'not_started':
          feedback.value = result.status
          active.value = false
          if (result.status !== 'not_started') available.value = false
          selected.value = 'card'
          break
        default:
          feedback.value = 'unverified'
      }
    } catch {
      if (current(id, request)) feedback.value = 'unverified'
    } finally {
      if (current(id, request)) checking.value = false
    }
  }

  const refreshAvailability = async () => {
    const id = orderId.value
    if (id === null || blocked.value) return
    const request = generation
    const sequence = ++availabilitySequence
    try {
      const eligibility = await getTabbyAvailability(id)
      if (!current(id, request) || sequence !== availabilitySequence || blocked.value) return
      available.value = eligibility?.available === true
      if (!available.value) selected.value = 'card'
      if (eligibility?.active === true) await checkStatus()
    } catch {
      if (!current(id, request) || sequence !== availabilitySequence || blocked.value) return
      available.value = false
      selected.value = 'card'
    }
  }

  const initialize = async () => {
    const id = orderId.value
    const request = ++generation
    currentAccount = account()
    selected.value = 'card'
    available.value = false
    active.value = returned.value
    checking.value = false
    feedback.value = null
    resumeUrl.value = null
    resumePayment = null
    context.value = null
    if (id === null) return
    if (returned.value) {
      context.value = readContext(id)
      await checkStatus()
      if (!current(id, request) || active.value || !context.value) return
    }
    await refreshAvailability()
  }

  const start = async (id: number) => {
    if (id !== orderId.value || blocked.value) return
    const request = generation
    active.value = true
    feedback.value = null
    try {
      const result = await createTabbySession(id, surface)
      if (!current(id, request)) return
      if (result?.status === 'rejected' || result?.status === 'expired' || result?.status === 'not_started') {
        feedback.value = result.status === 'not_started' ? 'unavailable' : result.status
        active.value = false
        available.value = false
        selected.value = 'card'
        return
      }
      if (result?.status === 'pending') {
        saveContext(id)
        rememberPendingPayment(result)
        if (resumeUrl.value) window.location.assign(resumeUrl.value)
        return
      }
    } catch {
      if (!current(id, request)) return
    }
    if (current(id, request)) await checkStatus()
  }

  const resume = () => {
    const id = orderId.value
    if (id === null || !resumeUrl.value || !resumePayment || checking.value || !active.value) return
    if (currentAccount !== account()) {
      void initialize()
      return
    }
    if (!matchesTabbyTotal(resumePayment.amount, resumePayment.currency, displayedTotal.value)) {
      rememberPendingPayment(resumePayment)
      return
    }
    saveContext(id)
    window.location.assign(resumeUrl.value)
  }

  watch(orderId, () => { void initialize() })
  const refreshAccount = () => {
    if (currentAccount !== account()) void initialize()
  }
  onMounted(() => {
    window.addEventListener('storage', refreshAccount)
    window.addEventListener('focus', refreshAccount)
  })
  onScopeDispose(() => {
    generation += 1
    window.removeEventListener('storage', refreshAccount)
    window.removeEventListener('focus', refreshAccount)
  })

  return { ...state, initialize, start, checkStatus, resume, refreshAvailability }
}
