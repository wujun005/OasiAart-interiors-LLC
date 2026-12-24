import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { parse, compileScript, compileTemplate } from "@vue/compiler-sfc"
import ts from "typescript"
import * as Vue from "vue"
import { scheduleClock, loadCheckoutSchedule, checkSchedule, loadCheckoutResult, tabbyConfig, tabbyUtilsExports, analyticsStub, loadPackageCartAppointment, loadTabbyCheckout, packageCartFixture, packageCatalogFixture, supportedLocaleExports, promoUtils, checkFreeQuote, checkCouponWaiver, checkPromoFeedback } from "./support/client-checkout.mjs"

// Execute real checkout code with local boundary mocks; never create real orders,
// mutate a cart, load Stripe.js, or send a payment request.
const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8")
const clone = (value) => JSON.parse(JSON.stringify(value))
const transpile = (source) => ts.transpileModule(
  source.replaceAll("import.meta.env", '({ VITE_STRIPE_PUBLISHABLE_KEY: "pk_test_mock" })'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } },
).outputText
const flush = async () => {
  for (let index = 0; index < 20; index += 1) await Promise.resolve()
  await Vue.nextTick()
}
const zeroPriceStub = {
  ZERO_PRICE_PAYMENT_METHOD: "ZERO_PRICE",
  isZeroAmount(amount) {
    if (amount == null || (typeof amount === "string" && !String(amount).trim())) return false
    const value = Number(amount)
    return Number.isFinite(value) && value === 0
  },
  moneyAmount(amount) {
    if (amount == null || (typeof amount === "string" && !String(amount).trim())) return null
    const value = Number(amount)
    return Number.isFinite(value) ? value : null
  },
  isOrderPaid: (status) => Number(status) === 1,
  isPaidPayment: (payment) => payment?.paid === true,
  cartLineAmounts(record) {
    const amountWithTax = Number(record?.amountWithTax)
    const salePrice = Number(record?.salePrice)
    const amountWithoutTax = Number(record?.amountWithoutTax)
    const priceWithTax = Number.isFinite(amountWithTax) && amountWithTax >= 0
      ? amountWithTax
      : (Number.isFinite(salePrice) && salePrice > 0 ? salePrice : 0)
    const unitPrice = priceWithTax === 0
      ? 0
      : (Number.isFinite(amountWithoutTax) && amountWithoutTax > 0 ? amountWithoutTax : priceWithTax)
    return { unitPrice, priceWithTax, originalPrice: undefined }
  },
}
const deferred = () => {
  let resolve
  const promise = new Promise((yes) => { resolve = yes })
  return { promise, resolve }
}
const renderer = Vue.createRenderer({
  createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
  insert() {}, remove() {}, setText() {}, setElementText() {}, patchProp() {},
  parentNode: () => null, nextSibling: () => null,
  insertStaticContent: () => [{}, {}],
})
const filename = "src/modules/client/pages/order-confirm.vue"
const { descriptor } = parse(read(filename), { filename })
const script = compileScript(descriptor, { id: "package-direct-checkout" })
const code = transpile(script.content)
const plainTextExports = {}
runInNewContext(transpile(read("src/modules/client/utils/plain-text.ts")), { exports: plainTextExports })
const packageBookingCode = transpile(read("src/modules/client/composables/usePackageFirstBooking.ts"))
const packageTimesCode = transpile(read("src/modules/client/utils/package-booking-times.ts"))
const purchasedOrder = (orderId = 42, packageId = 2, spuIds = [12, 13]) => ({
  orderId, packageOrder: true, packageItems: [],
  packageSnapshot: { packageId, items: [
    { skuId: 201, chosenSkuId: 204, bindType: 1, spuId: spuIds[0], redeemTimes: 3, spuNameI18n: { en: "Home cleaning", zh: "家庭清洁" },
      specs: [{ specTypeNameI18n: { en: "Home size" }, specValueNameI18n: { en: "4 BHK" } }] },
    { skuId: 301, bindType: 2, spuId: spuIds[1], redeemTimes: 2, spuNameI18n: { en: "Home painting", zh: "家庭油漆" } },
  ] },
})
const timeOptions = [{ time: "09:00", timeRange: 7, available: true }]
const mutationCalls = (calls) => calls.api.filter((call) => ["saveContactAddress", "createPay"].includes(call.name))
const completeBooking = async (state) => {
  const address = { id: 1, fullName: "Test Customer", phoneCountryCode: "+971", phone: "501234567", address: "Test Street", building: "Villa 1" }
  state.addressList = [address]
  state.selectSavedAddress(address)
  state.form.serviceDate = "2099-01-01"
  state.form.remark = "Ring the doorbell once"
  await flush()
  state.form.timeRange = "7"
}

async function harness(t, overrides = {}) {
  const calls = { api: [], cartOptions: [], cart: [], messages: [], push: [], back: 0, elements: [], renderErrors: [] }
  const route = Vue.reactive({ query: {
    mode: "package", packageId: "2", orderId: "42", title: "Cleaning package",
    subtotal: "89.25", tax: "4.46", total: "93.71", ...overrides.query,
  } })
  const locale = Vue.ref("en")
  const controls = {
    payment: overrides.payment || (async () => ({ data: { clientSecret: "pi_mock_secret", customerSessionClientSecret: "cuss_mock" } })),
    orderDetail: overrides.orderDetail || (async () => purchasedOrder()),
    availableTimes: overrides.availableTimes || (async () => timeOptions),
    saveContact: overrides.saveContact || (async () => 1),
  }
  const api = new Proxy({}, { get: (_, key) => async (...args) => {
    calls.api.push({ name: key, args: clone(args) })
    if (key === "createPay") return controls.payment(...args)
    if (key === "getClientOrderDetailById") return controls.orderDetail(...args)
    if (key === "getAvailableSelectTime") return controls.availableTimes(...args)
    if (key === "saveContactAddress") return controls.saveContact(...args)
    if (key in (overrides.api || {})) return overrides.api[key](...args)
    if (key === "getClientAddressList") return []
    return null
  } })
  const packageCartExports = loadPackageCartAppointment(api)
  const packageBookingExports = {}
  runInNewContext(packageBookingCode, { exports: packageBookingExports, require: (name) => {
    if (name === "vue") return Vue
    if (name === "@/modules/client/api") return api
    if (name === "@/modules/client/utils/plain-text") return plainTextExports
    if (name === "@/modules/client/utils/package-cart-appointment") return packageCartExports
    if (name === "@/modules/client/locales/supported") return supportedLocaleExports
    throw new Error(`Unexpected booking dependency: ${name}`)
  } })
  const packageTimesExports = {}
  const clock = scheduleClock(overrides.now)
  runInNewContext(packageTimesCode, { Date: clock, exports: packageTimesExports, require: (name) => {
    if (name === "@/modules/client/api") return api
    throw new Error(`Unexpected availability dependency: ${name}`)
  } })
  const browser = Object.assign(new EventTarget(), {
    location: { origin: "http://localhost:5173", pathname: "/order-confirm", href: "", assign: (url) => { browser.location.href = url } },
    history: { length: 1 },
    setTimeout: (callback) => { callback(); return 1 },
    Stripe: () => ({ elements: (params) => {
      calls.elements.push(clone(params))
      return { create: () => ({ mount() {}, destroy() {}, on() {} }) }
    } }),
  })
  const config = overrides.enableTabby === true ? tabbyConfig(true) : tabbyUtilsExports
  const tabbyExports = loadTabbyCheckout(route, browser, overrides.tabby, undefined, undefined, config)
  const exports = {}
  runInNewContext(code, {
    exports, window: browser,
    console: { error() {}, warn() {}, info() {} },
    require: (name) => {
      if (name === "vue") return Vue
      if (name === "@/modules/client/utils/plain-text") return plainTextExports
      if (name === "vue-i18n") return { useI18n: () => ({ t: (key) => key, locale }) }
      if (name === "vue-router") return {
        useRoute: () => route,
        useRouter: () => ({ resolve: to => ({ href: "/orders/success?" + new URLSearchParams(to.query) }), push: async (to) => calls.push.push(clone(to)), replace: async (to) => calls.replacement = clone(to), back: () => { calls.back += 1 } }),
      }
      if (name === "element-plus") return { ElMessage: Object.fromEntries(["warning", "error", "success"].map((kind) => [kind, (message) => calls.messages.push({ kind, message })])) }
      if (name.startsWith("element-plus/es/locale")) return {}
      if (name === "@/modules/client/api") return api
      if (name === "@/modules/client/locales/supported") return supportedLocaleExports
      if (name === "@/modules/client/utils/checkout-result") return loadCheckoutResult(browser)
      if (name === "@/modules/client/utils/metaPixel") return analyticsStub
      if (name === "@/modules/client/utils/zero-price") return zeroPriceStub
      if (name === "@/modules/client/utils/promo-code") return promoUtils
      if (name === "@/modules/client/composables/useTabbyCheckout") return tabbyExports
      if (name === "@/modules/client/utils/tabby-checkout") return config
      if (name === "@/modules/client/composables/usePackageFirstBooking") return packageBookingExports
      if (name === "@/modules/client/composables/useCheckoutSchedule") return loadCheckoutSchedule(api, packageTimesExports, clock)
      if (name === "@/modules/client/utils/package-cart-appointment") return packageCartExports
      if (name === "@/modules/client/composables/useCart") return { useCart: (options) => {
        calls.cartOptions.push(clone(options))
        return {
          ...Object.fromEntries(["addItem", "refreshCart", "removeItems"].map((key) => [key, async (...args) => calls.cart.push({ name: key, args: clone(args) })])),
          replacePackageVisit: packageCartExports.replaceCartPackageAppointment,
        }
      } }
      if (name === "@/modules/client/utils/order-localization") return {
        formatContactName: (first, last) => `${first} ${last}`.trim(),
        splitContactName: () => ({ firstName: "", lastName: "" }),
        readOrderSummaryAttachLines: () => [],
      }
      if (name.endsWith(".vue")) return {}
      throw new Error(`Unexpected dependency: ${name}`)
    },
  })
  const app = renderer.createApp({ ...exports.default, render: overrides.renderTemplate || (() => null) })
  if (overrides.renderTemplate) {
    app.config.errorHandler = (error) => calls.renderErrors.push(error)
    app.config.warnHandler = () => {}
  }
  const instance = app.mount({})
  t.after(() => app.unmount())
  await flush()
  const state = instance.$.setupState
  state.stripeElementContainerRef = {}
  return { state, calls, controls, route, locale, browser }
}

checkSchedule(test, "PC", harness, purchasedOrder)

test("PC package confirmation compiles with a read-only included-service list, address, time and note forms", () => {
  const result = compileTemplate({ source: descriptor.template.content, filename, id: "package-direct-checkout", compilerOptions: { bindingMetadata: script.bindings } })
  assert.deepEqual(result.errors, [])
  assert.match(descriptor.template.content, /v-if="isPackageMode"/)
  assert.match(descriptor.template.content, /v-for="option in packageServiceOptions"/)
  assert.doesNotMatch(descriptor.template.content, /v-model="packageSkuId"/)
  assert.match(descriptor.template.content, /v-model="form\.serviceDate"/)
  assert.match(descriptor.template.content, /v-model(?:\.trim)?="form\.remark"/)
  assert.doesNotMatch(descriptor.template.content, /<section v-if="!isPackageMode" class="order-card"/)
})

test('PC coupon feedback and totals stay in sync on rejection, apply and removal', t =>
  checkPromoFeedback(t, harness, flush))

test('PC waived coupons stay removable and require paid confirmation without Stripe', t =>
  checkCouponWaiver(t, harness, flush))

test('PC free checkout uses the matching pre-tax and VAT-inclusive prices, then resets on navigation', t =>
  checkFreeQuote(t, harness, flush))

test("PC package cart scheduling saves the exact selections on a common visit before checkout", async (t) => {
  const { state, calls } = await harness(t, {
    query: { mode: 'cart-package-visit', packageId: '12', orderId: '', cartItemId: 'package-cart', resumeCart: '1' },
    api: {
      getCartDetail: async () => packageCartFixture,
      packageDetail: async () => packageCatalogFixture,
      addCartPackageAppointment: async (appointment) => ({ ...appointment, cartItemId: 'package-scheduled' }),
      deleteCartItem: async () => true,
    },
  })
  await completeBooking(state)
  assert.equal(state.getValidationMessage(), '')
  state.handleConfirm()
  await new Promise(setImmediate)
  assert.deepEqual(mutationCalls(calls), [])
  assert.equal(state.policyDialogVisible, false)
  assert.deepEqual([...new Set(calls.api.filter(({ name }) => name === 'getAvailableSelectTime').map(({ args }) => args[0].spuId))], [7, 8])
  const booked = calls.api.find(({ name }) => name === 'addCartPackageAppointment').args[0]
  assert.deepEqual(booked.packageSelections, packageCartFixture.packageSelections)
  assert.deepEqual([booked.serviceTime, booked.timeRange, booked.addressId], ['2099-01-01', 7, 1])
  assert.deepEqual(calls.api.filter(({ name }) => name === 'deleteCartItem').map(({ args }) => args), [['package-cart']])
  assert.deepEqual(calls.replacement, { name: 'cart', query: { checkout: '1' } })
})

test("PC package checkout ignores stale Tabby selection even when eligible", async (t) => {
  const attempts = []
  const { state, calls, browser } = await harness(t, {
    tabby: {
      getTabbyAvailability: async () => { attempts.push("availability"); return { available: true } },
      createTabbySession: async () => { attempts.push("session") },
    },
  })
  await completeBooking(state)
  assert.equal(state.tabbyAvailable, false)
  assert.equal(state.tabbyBlocked, false)
  state.checkoutPaymentMethod = "tabby"
  state.handleConfirm()
  state.agreedPolicy = true
  await state.confirmPolicyAndContinue()
  assert.deepEqual(attempts, [])
  const writes = mutationCalls(calls)
  assert.deepEqual(writes.map(({ name }) => name), ["saveContactAddress", "createPay"])
  assert.deepEqual(writes.map(({ args }) => args[0].paymentMethod), ["stripe", "stripe"])
  assert.equal(state.stripeDialogVisible, true)
  assert.equal(browser.location.href, "")
})

test("PC package checkout saves booking details before sending the customer to eligible Tabby checkout", async (t) => {
  const hosted = "https://checkout.tabby.ai/12345"
  const sequence = []
  const { state, calls, browser } = await harness(t, {
    saveContact: async () => { sequence.push("save-address"); return 1 },
    enableTabby: true,
    tabby: {
      getTabbyAvailability: async () => ({ available: true }),
      createTabbySession: async (orderId, surface) => {
        sequence.push("tabby-session")
        assert.equal(orderId, 42)
        assert.equal(surface, "web")
        return { status: "pending", checkoutUrl: hosted, amount: "93.71", currency: "AED" }
      },
    },
  })
  await completeBooking(state)
  state.checkoutPaymentMethod = "tabby"
  state.handleConfirm()
  state.agreedPolicy = true
  await state.confirmPolicyAndContinue()
  assert.deepEqual(sequence, ["save-address", "tabby-session"])
  const writes = mutationCalls(calls)
  assert.equal(writes.length, 1)
  assert.equal(writes[0].args[0].paymentMethod, "tabby")
  assert.equal(browser.location.href, hosted)
  assert.equal(state.tabbyBlocked, true)
})

test("PC first-visit confirmation executes the actual template before and after booking form completion", async (t) => {
  const result = compileTemplate({ source: descriptor.template.content, filename, id: "pc-first-visit-render", compilerOptions: { bindingMetadata: script.bindings } })
  const template = {}
  runInNewContext(transpile(result.code), { exports: template, require: () => ({ ...Vue, withDirectives: (vnode) => vnode }) })
  const { state, calls } = await harness(t, { renderTemplate: template.render })
  await completeBooking(state)
  await flush()
  assert.deepEqual(calls.renderErrors, [])
  assert.equal(state.getValidationMessage(), "")
})

test("PC package checkout requires address/time/policy, saves first booking before payment and never writes the cart", async (t) => {
  const { state, calls } = await harness(t)
  assert.equal(state.isPackageMode, true)
  assert.deepEqual(calls.cartOptions, [{ initialize: false }])
  assert.ok(calls.api.some((call) => call.name === "getClientOrderDetailById" && call.args[0] === "42"))
  assert.equal(calls.api.some((call) => call.name === "packageDetail"), false)
  assert.ok(calls.api.some((call) => call.name === "getClientAddressList"))
  assert.notEqual(state.getValidationMessage(), "")
  assert.deepEqual(clone(state.packageServiceOptions.map((service) => service.value)), ["204", "301"])
  assert.equal(state.packageServiceOptions[0].spec, "Home size: 4 BHK")
  await completeBooking(state)
  assert.equal(state.getValidationMessage(), "")
  assert.deepEqual(calls.api.filter((call) => call.name === "getAvailableSelectTime").map((call) => call.args[0].spuId), [12, 13, 12, 13])
  state.handleConfirm()
  assert.equal(state.policyDialogVisible, true)
  assert.equal(state.agreedPolicy, false)
  await state.confirmPolicyAndContinue()
  await state.submitBooking()
  assert.deepEqual(mutationCalls(calls), [])
  state.agreedPolicy = true
  await state.confirmPolicyAndContinue()
  const writes = mutationCalls(calls)
  assert.deepEqual(writes.map((call) => call.name), ["saveContactAddress", "createPay"])
  assert.equal(Object.hasOwn(writes[0].args[0], "packageSkuId"), false)
  assert.equal(writes[0].args[0].orderId, 42)
  assert.equal(writes[0].args[0].serviceTime, "2099-01-01")
  assert.equal(writes[0].args[0].timeRange, 7)
  assert.equal(writes[0].args[0].remark, "Ring the doorbell once")
  assert.equal(writes[0].args[0].serviceAddress, "Test Street")
  assert.deepEqual(writes[1].args, [{ orderId: 42, paymentMethod: "stripe", validationUrl: "http://localhost:5173/order-confirm" }])
  assert.deepEqual(calls.cart, [])
  assert.equal(state.stripeDialogVisible, true)
  assert.equal(state.stripeClientSecret, "pi_mock_secret")
  assert.equal(state.stripeCustomerSessionClientSecret, "cuss_mock")
  assert.equal(calls.elements[0].customerSessionClientSecret, "cuss_mock")
  assert.equal(state.isSubmitting, false)
})

test("PC package payment double clicks are deduplicated and failure remains retryable", async (t) => {
  const saving = deferred()
  const gate = deferred()
  const { state, calls, controls } = await harness(t, { saveContact: () => saving.promise, payment: () => gate.promise })
  await completeBooking(state)
  state.agreedPolicy = true
  const pending = state.submitBooking()
  await flush()
  await state.submitBooking()
  assert.deepEqual(mutationCalls(calls).map((call) => call.name), ["saveContactAddress"])
  assert.equal(state.isSubmitting, true)
  saving.resolve(1)
  await flush()
  await state.submitBooking()
  assert.equal(calls.api.filter((call) => call.name === "createPay").length, 1)
  assert.equal(calls.api.filter((call) => call.name === "saveContactAddress").length, 1)
  assert.equal(state.isSubmitting, true)
  gate.resolve(null)
  await pending
  assert.equal(state.isSubmitting, false)
  assert.equal(calls.messages.at(-1).kind, "error")
  controls.payment = async () => ({ data: { approvalUrl: "https://checkout.example.test/mock" } })
  await state.submitBooking()
  assert.equal(calls.api.filter((call) => call.name === "createPay").length, 2)
  assert.deepEqual(calls.cart, [])
})

test("PC never creates payment if saving the first booking fails", async (t) => {
  const { state, calls } = await harness(t, { saveContact: async () => { throw new Error("First booking unavailable") } })
  await completeBooking(state)
  state.agreedPolicy = true
  await state.submitBooking()
  assert.deepEqual(mutationCalls(calls).map((call) => call.name), ["saveContactAddress"])
  assert.equal(state.isSubmitting, false)
  assert.equal(calls.messages.at(-1).message, "First booking unavailable")
})

test("PC switching package orders ignores stale shared availability and keeps the purchased service list", async (t) => {
  const old = deferred()
  const current = deferred()
  const { state, calls, route } = await harness(t, {
    orderDetail: async (id) => id === "42" ? purchasedOrder() : purchasedOrder(43, 3, [14, 15]),
    availableTimes: ({ spuId }) => spuId < 14 ? old.promise : current.promise,
  })
  state.form.serviceDate = "2099-01-01"
  await flush()
  route.query.orderId = "43"
  route.query.packageId = "3"
  await flush()
  current.resolve([{ time: "10:00", timeRange: 9, available: true }])
  await flush()
  old.resolve(timeOptions)
  await flush()
  assert.equal(state.availableTimeRecords[0].timeRange, 9)
  assert.equal(state.form.timeRange, "9")
  assert.deepEqual(clone(state.packageServiceOptions.map((service) => service.spuId)), ["14", "15"])
  assert.deepEqual(calls.api.filter((call) => call.name === "getAvailableSelectTime").map((call) => call.args[0].spuId), [12, 13, 12, 13, 14, 15])
  assert.deepEqual(mutationCalls(calls), [])
})

test("PC cannot pay when any included service has no common slot or its availability fails", async (t) => {
  for (const scenario of ["no-common-slot", "failed"]) {
    const { state, calls } = await harness(t, { availableTimes: async ({ spuId }) => {
      if (spuId === 12) return timeOptions
      if (scenario === "failed") throw new Error("Painting availability failed")
      return [{ time: "10:00", timeRange: 9, available: true }]
    } })
    await completeBooking(state)
    state.agreedPolicy = true
    assert.deepEqual(clone(state.availableTimeRecords), [])
    if (scenario === "failed") {
      state.availableTimeRecords = clone(timeOptions)
      state.form.timeRange = "7"
    }
    assert.notEqual(state.getValidationMessage(), "")
    await state.submitBooking()
    assert.deepEqual(mutationCalls(calls), [])
  }
})

test("PC rejects a manually restored old slot while the new date is loading and after no common slot is found", async (t) => {
  const gate = deferred()
  const { state, calls } = await harness(t, { availableTimes: ({ serviceTime }) =>
    serviceTime === "2099-01-01" ? Promise.resolve(timeOptions) : gate.promise })
  await completeBooking(state)
  assert.equal(state.getValidationMessage(), "")
  state.agreedPolicy = true
  state.form.serviceDate = "2099-01-02"
  await flush()
  state.availableTimeRecords = clone(timeOptions)
  state.form.timeRange = "7"
  assert.equal(state.isTimeOptionsLoading, true)
  assert.notEqual(state.getValidationMessage(), "")
  await state.submitBooking()
  assert.deepEqual(mutationCalls(calls), [])
  gate.resolve([{ time: "09:00", timeRange: 7, available: false }])
  await new Promise(setImmediate)
  assert.equal(state.isTimeOptionsLoading, false)
  state.form.timeRange = "7"
  assert.deepEqual(clone(state.availableTimeRecords), [])
  await state.submitBooking()
  assert.deepEqual(mutationCalls(calls), [])
})

test("PC deduplicates a pending first-booking save and does not pay after navigating to another order", async (t) => {
  const saving = deferred()
  const { state, calls, route } = await harness(t, { saveContact: () => saving.promise })
  await completeBooking(state)
  state.agreedPolicy = true
  const pending = state.submitBooking()
  await flush()
  await state.submitBooking()
  assert.deepEqual(mutationCalls(calls).map((call) => call.name), ["saveContactAddress"])
  assert.equal(mutationCalls(calls)[0].args[0].orderId, 42)
  route.query.orderId = "43"
  await flush()
  saving.resolve(1)
  await pending
  assert.deepEqual(mutationCalls(calls).map((call) => call.name), ["saveContactAddress"])
  assert.equal(state.isSubmitting, false)
})

test("PC package confirmation rejects invalid identifiers without API mutations", async (t) => {
  const { state, route, calls } = await harness(t)
  state.agreedPolicy = true
  for (const key of ["orderId", "packageId"]) {
    const original = route.query[key]
    for (const value of ["", "0", "-1", "NaN", "Infinity", "1.5"]) {
      route.query[key] = value
      assert.notEqual(state.getValidationMessage(), "")
      await state.submitBooking()
    }
    route.query[key] = original
  }
  assert.deepEqual(mutationCalls(calls), [])
  assert.deepEqual(calls.cart, [])
})

test("PC checkout replaces the payment step with a server-verified package result", async (t) => {
  const { state, calls, browser } = await harness(t)
  await completeBooking(state)
  browser.location.pathname = "/orders/confirm"
  browser.location.href = "http://localhost:5173/orders/confirm?address=private"
  state.stripeElements = {}
  const requests = []
  state.stripeInstance = {
    async confirmPayment(options) {
      requests.push(clone(options))
      return { paymentIntent: { status: "processing" } }
    },
  }
  await state.handleStripeConfirm()
  assert.equal(requests[0].redirect, "if_required")
  assert.equal(requests[0].confirmParams.return_url, "http://localhost:5173/orders/success?kind=package&orderId=42")
  assert.deepEqual(calls.replacement, { name: "booking-success", query: { orderId: "42", kind: "package" } })
  assert.deepEqual(calls.cart, [])
  assert.deepEqual(calls.messages, [])
  state.goBack()
  assert.deepEqual(calls.push.at(-1), { name: "package-detail", params: { id: "2" } })
})

test("PC normal service checkout retains saved address and booking-time validation", async (t) => {
  const { state, calls } = await harness(t, { query: { mode: "", spuId: "12" } })
  assert.equal(state.isPackageMode, false)
  assert.deepEqual(calls.cartOptions, [{ initialize: true }])
  assert.ok(calls.api.some((call) => call.name === "getLatestAddress"))
  assert.ok(calls.api.some((call) => call.name === "getClientAddressList"))
  assert.notEqual(state.getValidationMessage(), "")
  state.handleConfirm()
  assert.equal(state.policyDialogVisible, false)
  assert.ok(!calls.api.some((call) => call.name === "createPay"))
})

test("PC confirmation strips rich-text titles, including old checkout URLs and language switches", async (t) => {
  const { state, route, locale, calls } = await harness(t, { query: {
    title: "<p>Fallback package</p>",
    titleI18n: JSON.stringify({ en: "<p>Massage <strong>3 visits</strong></p>", zh: "<p>柔式上门按摩3次</p>" }),
  } })
  assert.equal(state.summaryTitle, "Massage 3 visits")
  locale.value = "zh"
  assert.equal(state.summaryTitle, "柔式上门按摩3次")
  route.query.titleI18n = JSON.stringify({ zh: "<p><br></p>" })
  assert.equal(state.summaryTitle, "Fallback package")
  route.query.title = "<p><br></p>"
  assert.equal(state.summaryTitle, "client.orderConfirm.summary.itemDefault")
  assert.deepEqual(mutationCalls(calls), [])
})

test("package direct-order API marks new orders as requiring a first visit", async () => {
  const calls = []
  const exports = {}
  runInNewContext(transpile(read("src/modules/client/api/index.ts")), {
    exports,
    require: () => ({ __esModule: true, default: { post: async (...args) => {
      calls.push(clone(args))
      return { data: "42" }
    } } }),
  })
  assert.equal(await exports.createPackageOrder("2"), "42")
  assert.deepEqual(calls, [["/client/order/placePackage", { packageId: "2", bookFirstVisit: true, orderSource: "WEB" }]])
})

test("order details keep nested package fields and root supplier progress", async () => {
  const calls = []
  const exports = {}
  const flat = {
    orderNo: "OV8", orderType: 2, supplierServiceStatus: 4,
    packageItems: [{ skuId: 7 }], fulfillmentList: [{ fulfillmentNo: "earlier" }],
  }
  const nested = {
    ...flat,
    packageView: {
      packageOrder: true, remainingTimes: 0, canFulfill: false,
      packageItems: [{ skuId: 9 }], fulfillmentList: [], supplierServiceStatus: 2,
    },
  }
  runInNewContext(transpile(read("src/modules/client/api/index.ts")), {
    exports,
    require: () => ({ __esModule: true, default: { get: async (...args) => {
      calls.push(clone(args))
      return { data: args[1].params.orderId ? flat : nested }
    } } }),
  })
  const detail = clone(await exports.getClientOrderDetail("OV8"))
  assert.equal(detail.supplierServiceStatus, 4)
  assert.equal(detail.remainingTimes, 0)
  assert.equal(detail.canFulfill, false)
  assert.deepEqual(detail.packageItems, [{ skuId: 9 }])
  assert.deepEqual(detail.fulfillmentList, [])
  assert.deepEqual(detail.packageView, nested.packageView)
  assert.deepEqual(clone(await exports.getClientOrderDetailById(8)), flat)
  assert.deepEqual(calls, [
    ["/client/order/detail", { params: { orderNo: "OV8" } }],
    ["/client/order/detail", { params: { orderId: 8 } }],
  ])
})

test("cart state can be read without eager requests, while explicit add and default initialization still fetch", async () => {
  const calls = []
  const exports = {}
  runInNewContext(transpile(read("src/modules/client/composables/useCart.ts")), {
    exports,
    require: (name) => {
      if (name === "vue") return Vue
      if (name.endsWith("/api")) return {
        getCartList: async () => { calls.push("list"); return [] },
        addPackageToCart: async (id) => { calls.push(["add", id]); return { cartItemId: "mock" } },
      }
      if (name.endsWith("order-localization")) return {}
      if (name.endsWith("package-cart-appointment")) return loadPackageCartAppointment({})
      if (name.endsWith("zero-price")) return zeroPriceStub
      throw new Error(`Unexpected cart dependency: ${name}`)
    },
  })
  const lazy = exports.useCart({ initialize: false })
  await flush()
  assert.deepEqual(calls, [])
  assert.equal(lazy.cartCount.value, 0)
  await lazy.addPackage("2")
  assert.deepEqual(calls, [["add", "2"], "list"])
  calls.length = 0
  exports.useCart()
  await flush()
  assert.deepEqual(calls, ["list"])
})

test('editing an unchecked package keeps the replacement unchecked', async () => {
  let rows = [packageCartFixture]
  const exports = {}
  runInNewContext(transpile(read('src/modules/client/composables/useCart.ts')), {
    exports,
    require: (name) => {
      if (name === 'vue') return Vue
      if (name.endsWith('/api')) return { getCartList: async () => rows }
      if (name.endsWith('order-localization')) return { formatOrderSpecs: () => '', formatOrderAddOns: () => '' }
      if (name.endsWith('package-cart-appointment')) return {
        ...loadPackageCartAppointment({}),
        replaceCartPackageAppointment: async () => {
          rows = [{ ...packageCartFixture, cartItemId: 'package-scheduled' }]
          return 'package-scheduled'
        },
      }
      if (name.endsWith('zero-price')) return zeroPriceStub
      throw new Error(`Unexpected cart dependency: ${name}`)
    },
  })
  const cart = exports.useCart({ initialize: false })
  await cart.refreshCart()
  cart.setSelected('package-cart', false)
  const replacement = await cart.replacePackageVisit('package-cart', '12', {}, () => true)
  assert.equal(replacement, 'package-scheduled')
  assert.equal(cart.items.value[0].id, 'package-scheduled')
  assert.equal(cart.items.value[0].selected, false)
})


test("PC zero price and stale payment responses use the original order identity", async t => {
  const gate = deferred()
  const { state, calls, route } = await harness(t, { payment: () => gate.promise })
  const pending = state.startStripePayment(42)
  route.query.orderId = "43"
  gate.resolve({ data: { paid: true, orderId: 42, orderNo: "ORD-42" } })
  await pending
  assert.equal(calls.replacement, undefined)
  const confirmed = await harness(t, { payment: async () => ({ data: { paid: true, orderId: 42, orderNo: "ORD-42" } }) })
  await confirmed.state.startStripePayment(42)
  assert.deepEqual(confirmed.calls.replacement, {
    name: "booking-success",
    query: { kind: "package", orderId: "42", orderNo: "ORD-42" },
  })
})
