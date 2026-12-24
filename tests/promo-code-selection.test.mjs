import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as Vue from 'vue'
import { loadCheckoutResult, supportedLocaleExports, tabbyUtilsExports, zeroPriceUtils } from './support/client-checkout.mjs'

function loadModule(path, modules, globals = {}) {
  const cart = path.endsWith('.vue')
  const file = cart ? path : `client/${path}.ts`
  const text = readFileSync(new URL(`../src/modules/${file}`, import.meta.url), 'utf8')
  const source = cart ? compileScript(parse(text).descriptor, { id: 'cart-test' }).content : text
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  runInNewContext(outputText, {
    exports,
    ...globals,
    require(name) {
      if (name.endsWith('.vue') || name.endsWith('.png')) return {}
      assert.ok(Object.hasOwn(modules, name), name)
      return modules[name]
    },
  })
  return exports
}

const promoModule = (api = {}, globals = {}) => loadModule('utils/promo-code', {
  '@/modules/client/api': api,
  '@/modules/client/locales/supported': supportedLocaleExports,
  '@/modules/client/utils/zero-price': zeroPriceUtils,
}, globals)
const { couponRejectText, promoRequestFailure, takePendingCoupon } = promoModule()

function loadPromoCode(quoteCoupon, pending = takePendingCoupon) {
  return loadModule('composables/usePromoCode', {
    vue: Vue,
    '@/modules/client/utils/promo-code': { quoteCoupon, couponRejectText, promoRequestFailure, takePendingCoupon: pending },
  }).usePromoCode
}

const quote = { couponCode: 'SAVE10', discountAmount: 10, payableWithTax: 95 }
const booking = { spuId: 1, specValueIds: [11], attachItems: [] }

test('a banner coupon survives cart loading and is prefilled once on single-item checkout', () => {
  const storage = new Map([['hourx.pendingCoupon', 'PARTY5']])
  const utils = promoModule({}, { sessionStorage: { getItem: key => storage.get(key), removeItem: key => storage.delete(key) } })
  const signature = Vue.ref('')
  const promo = loadPromoCode(async () => ({ quote }), utils.takePendingCoupon)(() => signature.value)
  promo.startCheckout()
  assert.equal(promo.code.value, '')
  signature.value = 'cart-1'
  promo.startCheckout()
  assert.equal(promo.code.value, 'PARTY5')
  assert.equal(promo.active.value, null)
  promo.startCheckout()
  assert.equal(promo.code.value, '')
})

test('an incomplete coupon response does not become a free quote', async () => {
  for (const payableWithTax of [null, undefined, '', '  ', false, 'invalid', -1]) {
    const utils = promoModule({ verifyCoupon: async () => ({ usable: true, payableWithTax }) })
    const result = await utils.quoteCoupon({ couponCode: 'SAVE99' }, 'en')
    assert.equal(result.quote, null)
  }
})

for (const platform of ['client', 'h5']) {
  test(platform + ' cart sends waived coupons to the server and waits for paid confirmation', async t => {
    const requests = [], errors = [], destinations = []
    const window = { location: new URL('https://shop.example.test/cart') }
    const items = Vue.ref([{ id: '1', spuId: '1', unitPrice: 100, priceWithTax: 105, free: false }])
    let paid = false
    const api = {
      verifyCoupon: async ({ couponCode }) => ({
        usable: true, couponCode, amountBeforeDiscount: 105, discountAmount: 99,
        waivedAmountWithTax: couponCode === 'SAVE99' ? '1.05' : null,
        payableTax: 0, payableWithTax: couponCode === 'SAVE99' ? '0.00' : '2.00',
      }),
      checkoutCart: async (...args) => {
        requests.push(args)
        return { orderIds: [42], totalAmount: 0, payment: { paid, clientSecret: 'should-not-be-used' } }
      },
    }
    const utils = promoModule(api)
    const component = loadModule(platform + '/pages/cart.vue', {
      vue: Vue,
      'vue-i18n': { useI18n: () => ({ t: key => key, locale: Vue.ref('en') }) },
      'vue-router': { useRoute: () => ({ query: {} }), useRouter: () => ({ replace: target => destinations.push(target) }) },
      'element-plus': { ElMessage: { error: message => errors.push(message) } },
      '@element-plus/icons-vue': {},
      vant: { showFailToast: message => errors.push(message) },
      '@/utils/auth-state': { getStoredAuthSnapshot: () => ({ isLoggedIn: true }) },
      '@/modules/h5/composables/useAuth': { useAuth: () => ({ isLoggedIn: Vue.ref(true) }) },
      '@/modules/client/composables/useCart': { useCart: () => ({ items, selectedItems: items, refreshCart: async () => {} }) },
      '@/modules/client/composables/usePromoCode': { usePromoCode: loadPromoCode(utils.quoteCoupon) },
      '@/modules/client/api': api,
      '@/modules/client/locales/supported': supportedLocaleExports,
      '@/modules/client/utils/zero-price': zeroPriceUtils,
      '@/modules/client/utils/checkout-result': loadCheckoutResult(window),
      '@/modules/client/utils/tabby-checkout': tabbyUtilsExports,
      '@/modules/client/utils/promo-code': utils,
      '@/modules/client/utils/metaPixel': {},
      '@/modules/client/utils/order-date-time': {},
      '@/modules/client/utils/package-cart-appointment': {},
    }, { window }).default
    const renderer = Vue.createRenderer({ createComment: () => ({}), insert() {}, remove() {} })
    const app = renderer.createApp({ ...component, render: () => null })
    const state = app.mount({}).$.setupState
    t.after(() => app.unmount())
    await state.openCheckout()
    state.promoCode = 'SAVE99'
    await state.applyPromo()
    assert.equal(state.cartIsFree, true)
    assert.equal(state.activeCoupon.waivedAmountWithTax, 1.05)
    assert.equal(state.checkoutOriginalTotal, 105)
    assert.equal(state.promoSignature, '1')
    state.resetPromo()
    assert.equal(state.payableTotal, 105)
    state.promoCode = 'PAID'
    await state.applyPromo()
    assert.equal(state.cartIsFree, false)
    assert.equal(state.payableTotal, 2)
    state.resetPromo()
    state.promoCode = 'SAVE99'
    await state.applyPromo()
    state.checkoutPolicyAgreed = true
    await state.confirmCheckout()
    assert.deepEqual(requests[0].slice(1), ['ZERO_PRICE', undefined, 'SAVE99'])
    assert.deepEqual(errors, ['client.orderConfirm.summary.confirmFailed'])
    assert.equal(state.stripeVisible, false)
    assert.equal(destinations.length, 0)
    paid = true
    await state.confirmCheckout()
    assert.equal(destinations[0].query.orderId, '42')
    assert.equal(state.stripeVisible, false)
  })
}

test('checkout rejection clears only the rejected quote and keeps the code editable', async () => {
  const promo = loadPromoCode(async () => ({ quote }))(() => 'cart-1')
  promo.code.value = 'SAVE10'
  await promo.apply(booking, 'en', '', '')
  assert.equal(promo.rejectCheckout({ code: 'NO_SLOT', message: 'Slot changed' }, 'en'), false)
  assert.equal(promo.active.value.payableWithTax, 95)
  const message = 'This promo code can’t be used on this discounted service.'
  assert.equal(promo.rejectCheckout({ code: 'COUPON_UNUSABLE', message }, 'en'), true)
  assert.equal(promo.active.value, null)
  assert.equal(promo.error.value, message)
  assert.equal(promo.code.value, 'SAVE10')
  promo.code.value = 'NEW'
  await Vue.nextTick()
  assert.equal(promo.error.value, '')
})

test('closing and reopening the same booking ignores an old verification response', async () => {
  let finish
  const promo = loadPromoCode(() => new Promise(resolve => { finish = resolve }))(() => 'cart-1')
  promo.code.value = 'SAVE10'
  const pending = promo.apply(booking, 'en', '', '')
  promo.reset()
  finish({ quote })
  assert.equal(await pending, null)
  assert.equal(promo.active.value, null)
  assert.equal(promo.error.value, '')
})

test('cart verification errors distinguish a failed connection from an ineligible code', async () => {
  const promo = loadPromoCode(async () => { throw new Error('timeout of 20000ms exceeded') })(() => 'cart-1')
  promo.code.value = 'SAVE10'
  await promo.apply(booking, 'en', '', '')
  assert.equal(promo.error.value, 'We couldn’t check your promo code. Please try again.')
})

test('voucher rejections use the selected language and hide Chinese-only errors in English', async () => {
  const message = '优惠券已过期'
  const messageI18n = { en: 'Voucher expired', ar: 'انتهت صلاحية القسيمة', zh: message }
  assert.equal(couponRejectText({ message, messageI18n }, 'en'), messageI18n.en)
  assert.equal(couponRejectText({ message, messageI18n }, 'ar-AE'), messageI18n.ar)
  assert.equal(couponRejectText({ message }, 'zh-CN'), message)
  assert.equal(couponRejectText({ message }, 'en'), 'This coupon code cannot be used')

  const usePromoCode = loadPromoCode(async () => { throw new Error(message) })
  const promo = usePromoCode(() => 'service-1')
  promo.code.value = 'TEST00'
  await promo.apply(booking, 'en', 'Enter a voucher', 'Select options')
  assert.equal(promo.error.value, 'We couldn’t check your promo code. Please try again.')
})

test('an in-flight voucher quote cannot apply after the booking options change', async () => {
  let finish
  let requests = 0
  const usePromoCode = loadPromoCode(() => {
    requests += 1
    return new Promise(resolve => { finish = resolve })
  })
  const signature = Vue.ref('service-1/spec-11')
  const promo = usePromoCode(() => signature.value)
  promo.code.value = 'save10'

  const verification = promo.apply(booking, 'en', 'Enter a voucher', 'Select options')
  assert.equal(await promo.apply(booking, 'en', 'Enter a voucher', 'Select options'), null)
  assert.equal(requests, 1)
  signature.value = 'service-1/spec-12'
  await Vue.nextTick()
  finish({ quote })

  assert.equal(await verification, null)
  assert.equal(promo.active.value, null)
  assert.equal(promo.dropped.value, true)
  assert.equal(promo.loading.value, false)
})

test('the verified voucher is active only for the submitted booking options', async () => {
  const usePromoCode = loadPromoCode(async () => ({ quote }))
  const signature = Vue.ref('service-1/spec-11')
  const promo = usePromoCode(() => signature.value)
  promo.code.value = 'save10'

  assert.equal(await promo.apply(booking, 'en', 'Enter a voucher', 'Select options'), quote)
  assert.equal(promo.active.value?.couponCode, 'SAVE10')
  signature.value = 'service-1/spec-11/add-on-31'
  await Vue.nextTick()
  assert.equal(promo.active.value, null)
  assert.equal(promo.dropped.value, true)
})
