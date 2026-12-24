import { readFileSync } from "node:fs"
import assert from "node:assert/strict"
import { runInNewContext } from "node:vm"
import ts from "typescript"
import * as Vue from "vue"

function moduleCode(path) {
  const source = readFileSync(new URL(`../../src/modules/client/${path}.ts`, import.meta.url), "utf8")
  return ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
}

const localeModule = moduleCode("locales/supported")
const checkoutResultModule = moduleCode("utils/checkout-result")
export function loadCheckoutResult(window) {
  const exports = {}
  runInNewContext(checkoutResultModule, { exports, window, URL })
  return exports
}

const tabbyModule = moduleCode("composables/useTabbyCheckout")
const tabbyUtils = moduleCode("utils/tabby-checkout")
const packageCartModule = moduleCode("utils/package-cart-appointment")
const packageTimesModule = moduleCode("utils/package-booking-times")
const scheduleModule = moduleCode("composables/useCheckoutSchedule")
const skuAvailabilityModule = moduleCode("utils/sku-availability")

export function scheduleClock(now = '2026-12-17T04:00:00+04:00') {
  return class extends Date {
    constructor(...args) { super(...(args.length ? args : [now])) }
    static now() { return Date.parse(now) }
  }
}

export function loadCheckoutSchedule(api, times, clock) {
  const exports = {}
  runInNewContext(scheduleModule, { exports, Date: clock, require(name) {
    if (name === "vue") return Vue
    if (name === "@/modules/client/api") return api
    if (name === "@/modules/client/utils/package-booking-times") return times
    throw new Error(name)
  } })
  return exports
}

export function checkSchedule(test, platform, harness, purchasedOrder) {
  const query = { mode: '', packageId: '', spuId: '43', total: '0', subtotal: '0', tax: '0' }
  const early = { time: '9:00', timeRange: 7, available: true }
  const later = { time: '10:00', timeRange: 9, avaiable: 1 }
  const settled = () => new Promise(setImmediate)
  const writes = calls => calls.api
    ? calls.api.filter(call => ['saveContactAddress', 'createPay'].includes(call.name)).map(call => call.args[0])
    : [...calls.saveContact, ...calls.createPay]

  test(`${platform} free service automatically skips a closed Dubai evening and a full day`, async t => {
    const dates = []
    const { state, calls } = await harness(t, {
      query, now: '2026-12-17T18:27:00+04:00',
      orderDetail: async () => ({ orderId: 42, orderAmount: 0 }),
      availableTimes: async ({ serviceTime }) => {
        dates.push(serviceTime)
        if (serviceTime === '2026-12-17') return [{ ...early, time: '20:00', timeRange: 29 }]
        if (serviceTime === '2026-12-18') return [{ ...early, available: 'false' }]
        return [later, early, { ...early, time: '08:30', timeRange: 6, available: false }]
      },
    })
    await settled()
    assert.deepEqual(dates, ['2026-12-17', '2026-12-18', '2026-12-19'])
    assert.equal(state.isZeroCheckout, true)
    assert.equal(state.form.serviceDate, '2026-12-19')
    assert.equal(state.form.timeRange, '7')
    assert.equal(state.selectableTimeOptions.map(slot => slot.timeRange).join(), '7,9')
    assert.equal(state.buildServiceDateTime(), '2026-12-19 09:00')
    assert.deepEqual(writes(calls), [])
  })

  test(`${platform} preserves a valid saved time and stops on same-day slots exactly two hours away`, async t => {
    const { state } = await harness(t, {
      query, now: '2026-12-17T07:00:00+04:00',
      api: { getLatestAddress: async () => ({ serviceTime: '2026-12-17', timeRange: 9 }) },
      availableTimes: async () => [early, later],
    })
    await settled()
    assert.equal(state.buildServiceDateTime(), '2026-12-17 10:00')
    state.form.timeRange = '7'
    await state.fetchAvailableTimes(true)
    assert.equal(state.buildServiceDateTime(), '2026-12-17 09:00')
  })

  test(`${platform} package search requires a common slot and stops at the validity boundary`, async t => {
    const requests = []
    const { state } = await harness(t, {
      query: { orderNo: 'PK-42' },
      orderDetail: async () => ({ ...purchasedOrder(), validUntil: '2026-12-18T23:59:59+04:00' }),
      availableTimes: async params => {
        requests.push(params)
        return params.spuId % 2 === 0 ? [early] : [later]
      },
    })
    await settled()
    assert.deepEqual(requests.map(r => r.serviceTime), ['2026-12-17','2026-12-17','2026-12-18','2026-12-18'])
    assert.ok(requests.every(r => r.orderNo === 'PK-42' && r.packageId))
    assert.equal(state.isTimeOptionsLoading, false)
    assert.equal(state.form.timeRange, '')
    assert.equal(state.buildServiceDateTime(), undefined)
  })

  test(`${platform} initial lookup is bounded and API errors stop the search until retry`, async t => {
    let count = 0
    const { state } = await harness(t, { query, availableTimes: async () => {
      if (++count === 1) throw new Error('network')
      return []
    } })
    await settled()
    assert.equal(count, 1)
    assert.equal(state.timeLoadFailed, true)
    assert.equal(state.form.timeRange, '')
    await state.handleServiceTimeOpen()
    assert.equal(count, 9)
    assert.equal(state.timeLoadFailed, false)
    assert.equal(state.form.timeRange, '')
  })

  test(`${platform} a date picked during lookup takes precedence over late search results`, async t => {
    let resolve
    const pending = new Promise(done => { resolve = done })
    const { state } = await harness(t, { query, availableTimes: async ({ serviceTime }) => {
      if (serviceTime === '2026-12-17') return []
      return serviceTime === '2026-12-18' ? pending : [later]
    } })
    await settled()
    state.form.serviceDate = '2026-12-23'
    await settled()
    resolve([early])
    await settled()
    assert.equal(state.buildServiceDateTime(), '2026-12-23 10:00')
  })

  test(`${platform} checkout never submits a replacement when a manually selected slot closes`, async t => {
    let closed = false
    const { state, calls } = await harness(t, {
      query,
      orderDetail: async () => ({ orderId: 42, orderAmount: 0 }),
      availableTimes: async () => [early, { ...later, available: !closed }],
      saveContact: async () => { throw new Error('server rejected the time') },
    })
    await settled()
    const address = { id: 1, fullName: 'Test Customer', phoneCountryCode: '+971', phone: '501234567', address: 'Test Street', building: 'Villa 1' }
    state.addressList = [address]
    state.selectSavedAddress(address)
    state.form.timeRange = '9'
    state.handleConfirm()
    state.agreedPolicy = true
    closed = true
    await state.confirmPolicyAndContinue()
    assert.equal(state.form.timeRange, '7')
    assert.deepEqual(writes(calls), [])

    // Another explicit confirmation is required. A save failure must not start payment.
    state.handleConfirm()
    state.agreedPolicy = true
    await state.confirmPolicyAndContinue()
    assert.equal(writes(calls).length, 1)
    assert.equal(writes(calls)[0].serviceTime, '2026-12-17')
    assert.equal(writes(calls)[0].timeRange, 7)
  })
}

export const supportedLocaleExports = {}
runInNewContext(localeModule, { exports: supportedLocaleExports })

export const zeroPriceUtils = {}
runInNewContext(moduleCode("utils/zero-price"), { exports: zeroPriceUtils })
export const promoUtils = {}
runInNewContext(moduleCode("utils/promo-code"), {
  exports: promoUtils,
  require: name => {
    if (name === "@/modules/client/locales/supported") return supportedLocaleExports
    if (name === "@/modules/client/utils/zero-price") return zeroPriceUtils
    if (name === "@/modules/client/api") return {}
    throw new Error(name)
  },
})

export async function checkFreeQuote(t, harness, flush) {
  const query = { mode: '', packageId: '', spuId: '43', subtotal: '280', tax: '14', total: '294' }
  let order = { orderId: 42, orderAmount: 0, originalAmountWithoutTax: '280.00', originalAmountWithTax: '294.00' }
  const { state, route } = await harness(t, {
    query: { ...query, couponCode: 'STALE', couponDiscount: '10' },
    orderDetail: async () => order,
  })
  assert.equal(state.isZeroCheckout, true)
  assert.equal(state.canEditPromo, false)
  assert.equal(state.voucherCode, '')
  assert.equal(state.voucherDiscount, 0)
  assert.equal(state.originalSubtotal, 280)
  assert.equal(state.originalTotal, 294)
  assert.deepEqual([state.subtotal, state.tax, state.total], [0, 0, 0])

  order = { orderId: 43, orderAmount: 105 }
  route.query = { ...query, orderId: '43', subtotal: '0', total: '0', originalTotal: '294' }
  await flush()
  assert.equal(state.freeQuote, false)
  assert.equal(state.originalTotal, null)
  assert.equal(state.originalSubtotal, null)
  assert.equal(state.total, 105)

  route.query = { ...query, mode: 'cart', orderId: '', subtotal: '0', tax: '0', total: '0', originalSubtotal: '120', originalTotal: '126' }
  await flush()
  assert.equal(state.freeQuote, true)
  assert.equal(state.isZeroCheckout, false)
  assert.equal(state.originalSubtotal, 120)
  assert.equal(state.originalTotal, 126)

  route.query = { ...route.query, originalTotal: '' }
  await flush()
  assert.equal(state.originalTotal, null)
  assert.equal(state.originalSubtotal, 120)
  route.query = { ...route.query, total: '' }
  await flush()
  assert.equal(state.freeQuote, false)
  assert.equal(state.originalSubtotal, null)
}

export async function checkCouponWaiver(t, harness, flush) {
  const query = { mode: '', packageId: '', spuId: '43', subtotal: '100', tax: '5', total: '105' }
  const coupon = { couponCode: 'SAVE99', discountAmount: 99, waivedAmountWithTax: 1.05 }
  const api = { applyOrderCoupon: async (_, code) => code
    ? { ...coupon, couponCode: code, amountWithoutTax: 0, taxAmount: 0, amountWithTax: '0.00' }
    : { amountWithoutTax: 100, taxAmount: 5, amountWithTax: 105 } }
  let paid = false
  const payments = []
  const payment = async payload => {
    payments.push({ ...payload })
    return { data: { paid, orderId: 42, clientSecret: 'should-not-be-used' } }
  }
  const { state, calls, route } = await harness(t, {
    query, api, payment, createPay: payment, orderDetail: async () => ({ orderId: 42, orderAmount: 105 }),
  })
  state.promoCode = 'SAVE99'
  await state.applyCheckoutPromo()
  route.query = calls.replacement.query
  await flush()
  assert.equal(state.isZeroCheckout, true)
  assert.equal(state.canEditPromo, true)
  assert.equal(state.payableBlocked, false)
  assert.equal(state.voucherCode, 'SAVE99')
  assert.equal(state.voucherDiscount, 99)
  assert.equal(state.serverCoupon.waivedAmountWithTax, 1.05)
  assert.deepEqual([state.subtotal, state.tax, state.total, state.originalTotal], [0, 0, 0, 105])
  await assert.rejects(state.startStripePayment(42), /confirmFailed/)
  assert.deepEqual(payments, [{ orderId: 42, paymentMethod: 'ZERO_PRICE' }])
  assert.equal(calls.replacement.name, undefined)
  await state.removeCheckoutPromo()
  route.query = calls.replacement.query
  await flush()
  assert.equal(state.isZeroCheckout, false)
  assert.equal(state.voucherCode, '')
  assert.deepEqual([state.subtotal, state.tax, state.total, state.originalTotal], [100, 5, 105, null])

  const reopened = await harness(t, {
    query, payment, createPay: payment, orderDetail: async () => ({
      orderId: 42, orderAmount: 0, originalAmountWithTax: 105, originalAmountWithoutTax: 100, coupon,
    }),
  })
  assert.equal(reopened.state.canEditPromo, true)
  assert.equal(reopened.state.voucherCode, 'SAVE99')
  assert.equal(reopened.state.originalTotal, 105)
  assert.equal(reopened.state.serverCoupon.waivedAmountWithTax, 1.05)
  paid = true
  await reopened.state.startStripePayment(42)
  assert.deepEqual(payments[1], { orderId: 42, paymentMethod: 'ZERO_PRICE' })
  assert.match(reopened.calls.replacement.name, /booking-success$/)
}

export async function checkPromoFeedback(t, harness, flush) {
  const rejected = 'This promo code can’t be used on this discounted service.'
  const query = { mode: '', packageId: '', spuId: '43', subtotal: '280', tax: '14', total: '294' }
  let removalAttempts = 0
  const api = { applyOrderCoupon: async (_, code) => {
    if (code === 'WELCOME20') throw Object.assign(new Error(rejected), { code: 'COUPON_UNUSABLE' })
    if (code === 'TIMEOUT') throw new Error('Network Error')
    if (!code && ++removalAttempts === 1) return null
    return code
      ? { couponCode: code, discountAmount: 20, amountWithoutTax: 260, taxAmount: 13, amountWithTax: 273 }
      : { couponCode: '', discountAmount: 0, amountWithoutTax: 280, taxAmount: 14, amountWithTax: 294 }
  } }
  const original = { orderId: 42, orderAmount: 294 }
  let detail = Promise.resolve(original)
  const { state, calls, route } = await harness(t, { query, api, orderDetail: () => detail })
  const amounts = () => [state.subtotal, state.tax, state.total, state.voucherDiscount]
  state.promoCode = 'WELCOME20'
  await state.applyCheckoutPromo()
  assert.equal(state.promoError, rejected)
  assert.deepEqual(amounts(), [280, 14, 294, 0])
  state.promoCode = 'TIMEOUT'
  await state.applyCheckoutPromo()
  assert.equal(state.promoError, 'client.orderConfirm.summary.promoUnavailable')
  let finishDetail
  detail = new Promise(resolve => { finishDetail = resolve })
  const staleRefresh = state.refreshServerPayable()
  state.promoCode = 'SAVE20'
  await state.applyCheckoutPromo()
  route.query = calls.replacement.query
  finishDetail(original)
  await staleRefresh
  await flush()
  assert.equal(state.promoError, '')
  assert.deepEqual(amounts(), [260, 13, 273, 20])
  await state.removeCheckoutPromo()
  assert.equal(state.promoError, 'client.orderConfirm.summary.promoRemoveFailed')
  assert.deepEqual(amounts(), [260, 13, 273, 20])
  await state.removeCheckoutPromo()
  route.query = calls.replacement.query
  await flush()
  assert.equal(state.promoError, '')
  assert.deepEqual(amounts(), [280, 14, 294, 0])
}

export const tabbyUtilsExports = {}
runInNewContext(tabbyUtils, { exports: tabbyUtilsExports, URL })

// Two separate test contexts keep the enabled sandbox scenario independent of
// the storefront flag. Never mutate the running app or the shared module.
export function tabbyConfig(enabled) {
  const exports = {}
  runInNewContext(tabbyUtils, { exports, URL })
  exports.TABBY_CHECKOUT_ENABLED = enabled
  return exports
}

export const analyticsStub = { trackAddToCart() {}, trackInitiateCheckout() {} }

export const packageCartFixture = {
  cartItemId: 'package-cart',
  packageId: 12,
  packageSelections: [{ packageItemId: 15, spuId: 7, skuId: 204 }],
};

export const packageCatalogFixture = {
  id: 12,
  items: [
    { packageItemId: 15, spuId: 7, bindType: 1, skuOptions: [{ skuId: 204 }, { skuId: 201 }] },
    { packageItemId: 16, spuId: 8, bindType: 2, skuId: 301 },
  ],
};

export function loadPackageCartAppointment(api, auth = () => ({ isLoggedIn: true, token: 'fixture' })) {
  const exports = {}
  const availability = {}
  const skuAvailability = {}
  runInNewContext(packageTimesModule, { exports: availability, require: () => api })
  runInNewContext(skuAvailabilityModule, { exports: skuAvailability })
  runInNewContext(packageCartModule, { exports, require: (name) => {
    if (name === '@/modules/client/api') return api
    if (name === '@/utils/auth-state') return { getStoredAuthSnapshot: auth }
    if (name === './package-booking-times') return availability
    if (name === './sku-availability') return skuAvailability
    throw new Error(`Unexpected package cart dependency: ${name}`)
  } })
  return exports
}

export function loadTabbyCheckout(route, browser, api = {}, replace = async () => {}, getStoredAuthSnapshot = () => ({ isLoggedIn: true, userInfo: { userId: '20' } }), config = tabbyUtilsExports) {
  const exports = {}
  runInNewContext(tabbyModule, {
    exports,
    window: browser,
    require: (name) => {
      if (name === "vue") return Vue
      if (name === "vue-router") return { useRoute: () => route, useRouter: () => ({ replace }) }
      if (name === "@/modules/client/utils/tabby-checkout") return config
      if (name === "@/utils/auth-state") return { getStoredAuthSnapshot }
      if (name === "@/modules/client/api/tabby") return { getTabbyAvailability: async () => ({ available: false }), ...api }
      throw new Error(`Unexpected Tabby checkout dependency: ${name}`)
    },
  })
  return exports
}
