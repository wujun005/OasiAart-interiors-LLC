import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import { createMemoryHistory, createRouter } from 'vue-router'
import ts from 'typescript'
import * as Vue from 'vue'
import { loadCheckoutResult } from './support/client-checkout.mjs'

const source = readFileSync(new URL('../src/modules/client/components/StripePaymentModal.vue', import.meta.url), 'utf8')
const code = ts.transpileModule(compileScript(parse(source).descriptor, { id: 'test-stripe' }).content
  .replaceAll('import.meta.env', '({ VITE_STRIPE_PUBLISHABLE_KEY: "pk_test_mock" })'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText

// Use a real router with each storefront's base, but never contact a payment service.
function checkout(mobile) {
  const name = mobile ? 'h5-booking-success' : 'booking-success'
  const router = createRouter({
    history: createMemoryHistory(mobile ? '/h5/#' : '/'),
    routes: [{ name, path: '/orders/success', component: {} }],
  })
  const location = new URL('https://shop.example.test' + (mobile ? '/h5/?source=private#/cart?address=private' : '/cart?address=private'))
  const window = { location }
  return { router, window, paths: loadCheckoutResult(window) }
}

for (const mobile of [false, true]) {
  test((mobile ? 'H5' : 'PC') + ' payment return preserves all batch references and omits checkout fields', () => {
    const { router, paths } = checkout(mobile)
    const base = 'https://shop.example.test' + (mobile ? '/h5/#' : '') + '/orders/success?'
    const result = paths.cartCheckoutResult(mobile, {
      orderIds: [101, 102], orderNos: ['A-1', 'B_2'], totalAmount: 210,
      payment: { orderId: 105, clientSecret: 'pi_mock_secret' },
    }, false)
    assert.equal(paths.stripeReturnUrl(router, result), base + 'kind=cart&orderId=101,102&orderNo=A-1,B_2')
    const free = paths.cartCheckoutResult(mobile, { payment: { orderId: 11, paid: true, amount: 0 } }, true)
    assert.equal(paths.stripeReturnUrl(router, free), base + 'kind=package&orderId=11')
    const normal = paths.checkoutResult(mobile, { kind: 'booking', orderId: 77, amount: '1', service: 'test' })
    assert.equal(paths.stripeReturnUrl(router, normal), base + 'kind=booking&orderId=77')
  })
}

test('card and wallet submissions leave the success decision to the receipt, and reject incomplete responses', async t => {
  const { router, window, paths } = checkout(true)
  const destination = paths.checkoutResult(true, { kind: 'addon', orderId: 73, addonPaymentId: 12 })
  const requests = [], events = []
  let result, confirmWallet
  window.Stripe = () => ({
    elements: () => ({
      create: () => ({ on(event, fn) { if (event === 'confirm') confirmWallet = fn } }),
    }),
    async confirmPayment(options) { requests.push(options); return result },
  })
  const exports = {}
  runInNewContext(code, { exports, window, require(name) {
    if (name === 'vue') return Vue
    if (name === 'vue-router') return { useRouter: () => router }
    if (name === '@/modules/client/utils/checkout-result') return paths
    throw new Error(name)
  } })
  const renderer = Vue.createRenderer({
    createComment: () => ({}), insert() {}, remove() {}, parentNode: () => null, nextSibling: () => null,
  })
  const app = renderer.createApp({ ...exports.default, render: () => null }, {
    visible: true, clientSecret: 'pi_mock_secret', locale: 'en', destination,
    onSubmitted: () => events.push('submitted'), onError: () => events.push('error'),
  })
  const state = app.mount({}).$.setupState
  t.after(() => app.unmount())
  await Vue.nextTick()
  for (const status of ['succeeded', 'processing', 'requires_capture']) {
    result = { paymentIntent: { status } }
    if (status === 'succeeded') await confirmWallet()
    else await state.confirmPayment()
    assert.deepEqual(events.splice(0), ['submitted'])
    const request = requests.at(-1)
    assert.equal(request.redirect, 'if_required')
    assert.equal(request.confirmParams.return_url, 'https://shop.example.test/h5/#/orders/success?kind=addon&orderId=73&addonPaymentId=12')
  }
  for (result of [undefined, {}, { paymentIntent: { status: 'canceled' } }, { paymentIntent: { status: 'requires_action' } },
    { error: {}, paymentIntent: { status: 'succeeded' } }, { error: { message: 'declined' } }]) {
    await state.confirmPayment()
    assert.deepEqual(events.splice(0), ['error'])
  }
})
