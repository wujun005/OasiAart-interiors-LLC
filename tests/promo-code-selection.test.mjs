import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as Vue from 'vue'
import { supportedLocaleExports } from './support/client-checkout.mjs'

function loadModule(path, modules) {
  const source = readFileSync(new URL(`../src/modules/client/${path}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  runInNewContext(outputText, {
    exports,
    require(name) {
      assert.ok(Object.hasOwn(modules, name), name)
      return modules[name]
    },
  })
  return exports
}

const { couponRejectText, promoRequestFailure } = loadModule('utils/promo-code', {
  '@/modules/client/api': {},
  '@/modules/client/locales/supported': supportedLocaleExports,
})

function loadPromoCode(quoteCoupon) {
  return loadModule('composables/usePromoCode', {
    vue: Vue,
    '@/modules/client/utils/promo-code': { quoteCoupon, couponRejectText, promoRequestFailure },
  }).usePromoCode
}

const quote = { couponCode: 'SAVE10', discountAmount: 10, payableWithTax: 95 }
const booking = { spuId: 1, specValueIds: [11], attachItems: [] }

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
