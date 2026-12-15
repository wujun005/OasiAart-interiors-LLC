import test from "node:test"
import assert from "node:assert/strict"
import * as Vue from "vue"
import { tabbyConfig, loadTabbyCheckout, tabbyUtilsExports } from "./support/client-checkout.mjs"

const url = "https://checkout.tabby.ai/session-42"
const pending = { status: "pending", amount: "105.00", currency: "AED", checkoutUrl: url }
const renderer = Vue.createRenderer({
  createComment: () => ({}), insert() {}, remove() {}, parentNode: () => null, nextSibling: () => null,
})

async function harness(t, { enabled = true, surface = 'web', query = { orderId: "42", total: "105.00" }, api = {}, stored = {}, userId = "20" } = {}) {
  const route = Vue.reactive({ query })
  const destinations = []
  const replacements = []
  const statusRequests = []
  const storage = new Map(Object.entries(stored))
  const account = { id: userId }
  const browser = Object.assign(new EventTarget(), {
    location: { assign: (destination) => destinations.push(destination) },
    sessionStorage: {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  })
  const { useTabbyCheckout } = loadTabbyCheckout(route, browser, {
    getTabbyAvailability: async () => ({ available: true }),
    createTabbySession: async () => pending,
    ...api,
    getTabbyStatus: async (orderId) => {
      statusRequests.push(orderId)
      return api.getTabbyStatus ? api.getTabbyStatus(orderId) : pending
    },
  }, async (target) => replacements.push(JSON.parse(JSON.stringify(target))), () => ({ isLoggedIn: true, userInfo: { userId: account.id } }), tabbyConfig(enabled))
  const context = Vue.ref(null)
  const total = Vue.computed(() => Number(route.query.total ?? context.value?.total ?? 0))
  let checkout
  const app = renderer.createApp({ setup() {
    checkout = useTabbyCheckout(Vue.computed(() => Number(route.query.orderId)), surface, context, total)
    return () => null
  } })
  app.mount({})
  t.after(() => app.unmount())
  await checkout.initialize()
  return { checkout, route, context, browser, account, destinations, replacements, statusRequests }
}

test("only the exact official HTTPS Tabby hosted checkout origin is accepted", () => {
  const { approvedTabbyCheckoutUrl } = tabbyUtilsExports
  assert.equal(approvedTabbyCheckoutUrl(url), url)
  for (const unsafe of ["http://checkout.tabby.ai/", "https://checkout.tabby.ai.evil.test/", "https://checkout.tabby.ai@evil.test/", "https://x@checkout.tabby.ai/", "https://checkout.tabby.ai:8443/", "//checkout.tabby.ai/", "https://api.tabby.ai/"]) {
    assert.equal(approvedTabbyCheckoutUrl(unsafe), null, unsafe)
  }
})

test("a Tabby redirect never establishes success without the owned backend status", async (t) => {
  let status = pending
  const { checkout, context, replacements, statusRequests } = await harness(t, {
    query: { orderId: "42", tabbyReturn: "1", status: "paid", payment_id: "caller-controlled" },
    stored: { "hourx.tabby.checkout.web.20.42": JSON.stringify({ orderId: "42", mode: "package", total: "105.00" }) },
    api: { getTabbyStatus: async () => status },
  })
  assert.equal(context.value.mode, "package")
  assert.deepEqual(statusRequests, [42])
  assert.deepEqual(replacements, [])
  assert.equal(checkout.blocked.value, true)
  assert.equal(checkout.resumeUrl.value, url)

  status = { status: "paid", packageOrder: true, orderNo: "ORDER-42", amount: "105.00", currency: "AED" }
  await checkout.checkStatus()
  assert.deepEqual(replacements, [{ name: "booking-success", query: { orderId: "42", orderNo: "ORDER-42", kind: "package", amount: "105.00" } }])
})

test("a different amount blocks Tabby redirects and resumes until the displayed amount matches", async (t) => {
  const { checkout, route, destinations } = await harness(t)
  route.query.total = "103.00"
  await checkout.start(42)
  assert.deepEqual(destinations, [])
  assert.equal(checkout.feedback.value, "amount_changed")
  assert.equal(checkout.blocked.value, true)
  checkout.resume()
  assert.deepEqual(destinations, [])

  route.query.total = "105.00"
  await checkout.checkStatus()
  route.query.total = "107.00"
  checkout.resume()
  assert.deepEqual(destinations, [])
  assert.equal(checkout.feedback.value, "amount_changed")
})

test("same-tab account changes clear stored checkout details and verified status belongs to the current account", async (t) => {
  const { checkout, context, browser, account, destinations } = await harness(t, {
    query: { orderId: "42", tabbyReturn: "1" },
    stored: { "hourx.tabby.checkout.web.20.42": JSON.stringify({ orderId: "42", title: "Prior account's package", total: "105.00" }) },
  })
  assert.equal(context.value.title, "Prior account's package")
  account.id = "21"
  browser.dispatchEvent(new Event("storage"))
  assert.equal(context.value, null)
  assert.equal(checkout.resumeUrl.value, null)
  checkout.resume()
  assert.deepEqual(destinations, [])
})

test("a disabled backend leaves card payment available without creating a Tabby session", async (t) => {
  const { checkout, statusRequests, destinations } = await harness(t, {
    api: { getTabbyAvailability: async () => ({ available: false, active: false }) },
  })
  assert.equal(checkout.available.value, false)
  assert.equal(checkout.selected.value, "card")
  assert.equal(checkout.blocked.value, false)
  assert.deepEqual(statusRequests, [])
  assert.deepEqual(destinations, [])
})

for (const [surface, routeName] of [['web', 'order-list'], ['h5', 'h5-orders']]) {
  test(`${surface} blocks legacy Tabby returns and never starts a replacement payment`, async (t) => {
    const attempts = []
    const { checkout, statusRequests, destinations, replacements, context } = await harness(t, {
      enabled: tabbyUtilsExports.TABBY_CHECKOUT_ENABLED,
      surface,
      query: { orderId: "42", tabbyReturn: "1", status: "paid" },
      stored: { [`hourx.tabby.checkout.${surface}.20.42`]: JSON.stringify({ orderId: "42", mode: "package", total: "105.00" }) },
      api: {
        getTabbyAvailability: async () => { attempts.push('availability'); return { available: true } },
        createTabbySession: async () => { attempts.push('create'); return pending },
      },
    })
    await checkout.refreshAvailability()
    await checkout.start()
    await checkout.checkStatus()
    await checkout.resume()
    assert.equal(checkout.available.value, false)
    assert.equal(checkout.selected.value, 'card')
    assert.equal(context.value, null)
    assert.equal(checkout.blocked.value, true)
    assert.deepEqual(replacements, [{ name: routeName }])
    assert.deepEqual([attempts, statusRequests, destinations], [[], [], []])
  })
}

test("legacy payment errors retain instructions without promoting a disabled method", () => {
  const { customerPaymentMessage } = tabbyUtilsExports
  assert.equal(customerPaymentMessage("此订单正在等待 Tabby 支付确认"), "此订单正在等待支付确认")
  assert.equal(customerPaymentMessage("Contact support for a refund on this Tabby order."), "Contact support for a refund on this order.")
  assert.equal(customerPaymentMessage("تأكيد دفع تابي"), "تأكيد دفع")
  assert.equal(customerPaymentMessage("Check the address on Tabby Street."), "Check the address on Tabby Street.")
})

test("disabled checkout filters legacy Tabby method labels and hosted links only", () => {
  const disabled = tabbyConfig(false)
  assert.equal(disabled.isHiddenTabbyMethod("Tabby Pay in 4"), true)
  assert.equal(disabled.isHiddenTabbyMethod("تابي"), true)
  assert.equal(disabled.isHiddenTabbyMethod("Apple Pay"), false)
  assert.equal(disabled.checkoutRedirectUrl(url), "")
  assert.equal(disabled.checkoutRedirectUrl("https://checkout.stripe.com/fixture"), "https://checkout.stripe.com/fixture")
  assert.equal(tabbyConfig(true).checkoutRedirectUrl(url), url)
})
