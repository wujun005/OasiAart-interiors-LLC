import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as Vue from 'vue'
import { stringifyQuery } from 'vue-router'
import * as availability from '../src/modules/client/utils/sku-availability.ts'

const pages = {
  desktop: '../src/modules/client/pages/product-detail.vue',
  h5: '../src/modules/h5/pages/product-detail.vue',
}

const renderer = Vue.createRenderer({
  createComment: () => ({}),
  insert() {}, remove() {}, parentNode: () => null, nextSibling: () => null,
})

const settle = async () => {
  for (let i = 0; i < 32; i += 1) await Vue.nextTick()
}

const product = {
  nameI18n: { en: 'Basic Home Cleaning' },
  minPrice: 72,
  specBindings: [
    { specTypeId: 1, specValueIds: [11, 12, 13] },
    { specTypeId: 2, specValueIds: [21, 22] },
  ],
  specTypeNameI18n: { 1: { en: 'Duration' }, 2: { en: 'Materials' } },
  specValueNameI18n: {
    11: { en: '2 hrs' }, 12: { en: '3 hrs' }, 13: { en: '4 hrs' },
    21: { en: 'Without materials' }, 22: { en: 'With materials' },
  },
}

const offer = (ids) => {
  if (ids === '11,21') return { valid: 1, skuId: 101, price: 72, totalPrice: 72, totalPriceWithTax: 75.60 }
  if (ids === '12,22') return {
    valid: 1, skuId: 202, price: 104, totalPrice: 104, totalPriceWithTax: 109.20,
    totalOriginalPriceWithTax: 131.25,
  }
  return { valid: 0 }
}

async function mount(t, platform, { loggedIn = true, initialQuote = offer('11,21') } = {}) {
  const filename = pages[platform]
  const source = readFileSync(new URL(filename, import.meta.url), 'utf8')
  const { descriptor, errors } = parse(source, { filename })
  assert.deepEqual(errors, [])
  const script = compileScript(descriptor, { id: platform })
  assert.deepEqual(compileTemplate({
    source: descriptor.template.content,
    filename,
    id: platform,
    compilerOptions: { bindingMetadata: script.bindings },
  }).errors, [])

  const checkout = []
  const orders = []
  const route = Vue.reactive({ params: { spuId: '3' }, query: {}, path: '/product/3', fullPath: '/product/3' })
  let finishNewQuote
  const mocks = {
    vue: Vue,
    'vue-i18n': { useI18n: () => ({ t: (key) => key, locale: Vue.ref('en') }) },
    'vue-router': {
      useRoute: () => route,
      useRouter: () => ({
        push: async (destination) => checkout.push(destination),
        resolve: ({ path, query }) => ({ fullPath: `${path}?${stringifyQuery(query)}` }),
      }),
    },
    'element-plus': { ElMessage: { error: (message) => assert.fail(message) } },
    '@/utils/auth-state': { getStoredAuthSnapshot: () => ({ isLoggedIn: loggedIn }) },
    '@/modules/client/locales': { setClientLocale() {} },
    '@/modules/client/locales/supported': {
      pickContentText: (value, locale, fallback) => value?.[locale] || fallback || '',
      pickContentList: () => [],
    },
    '@/modules/client/composables/useCart': { useCart: () => ({ cartCount: Vue.ref(0) }) },
    '@/modules/client/utils/biz-tag': { bizTagLabels: () => [] },
    '@/modules/client/utils/order-addons': { attachShownAt: () => true },
    '@/modules/client/utils/metaPixel': { trackViewContent() {} },
    '@/modules/client/utils/richText': { normalizeRichTextHtml: (value) => value },
    '@/modules/client/utils/order-localization': {
      formatContactName: () => '',
      localizeOrderText: (value, fallback) => value?.en || fallback,
    },
    '@/modules/client/utils/order-date-time': { formatCreatedAt: () => '' },
    '@/modules/client/utils/sku-availability': availability,
    '@/modules/client/api': {
      getProductDetail: async () => product,
      getProductSku: async (payload) => {
        const ids = payload.specValueIds.join(',')
        if (ids === '12,22' && 'attachItems' in payload) {
          return new Promise((resolve) => { finishNewQuote = () => resolve(offer(ids)) })
        }
        if (ids === '11,21' && 'attachItems' in payload) return initialQuote
        return offer(ids)
      },
      createOrder: async (payload) => {
        orders.push(JSON.parse(JSON.stringify(payload)))
        return '700'
      },
    },
  }
  const converted = ts.transpileModule(script.content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const exports = {}
  runInNewContext(converted, {
    exports,
    require: (name) => {
      if (name.endsWith('.vue')) return {}
      if (name in mocks) return mocks[name]
      throw new Error(`Unexpected dependency: ${name}`)
    },
  })
  const app = renderer.createApp({ ...exports.default, render: () => null })
  const state = app.mount({}).$.setupState
  t.after(() => app.unmount())
  await settle()
  return { checkout, orders, state, source, finishNewQuote: () => finishNewQuote() }
}

for (const platform of Object.keys(pages)) {
  test(`${platform}: options appear before details and checkout uses the latest quoted variant`, async (t) => {
    const { checkout, orders, state, source, finishNewQuote } = await mount(t, platform)
    const optionsSection = platform === 'h5' ? 'class="h5-detail-card h5-detail-card--booking"' : 'class="booking-side"'
    const detailsSection = platform === 'h5' ? '<DetailContentTabs>' : 'class="product-detail-tabs"'
    assert.ok(source.indexOf(optionsSection) >= 0 && source.indexOf(optionsSection) < source.indexOf(detailsSection))
    assert.doesNotMatch(source, /<BookingOptionsSheet/)
    assert.equal(state.canStartBooking, true)
    assert.equal(Array.from(state.visibleSpecGroups[0].options, (option) => option.id).join(','), '11,12')

    state.selectSpecValue('1', '12')
    assert.equal(state.canStartBooking, false)
    await settle()
    await state.startBooking('book')
    assert.equal(orders.length, 0)

    finishNewQuote()
    await settle()
    assert.equal(state.canStartBooking, true)
    assert.equal(state.totalPrice, 109.20)
    await state.startBooking('cart')
    assert.equal(orders.length, 0)
    assert.equal(checkout[0].query.mode, 'cart')
    assert.deepEqual(JSON.parse(checkout[0].query.cartSkuDetail).specValueIds, [12, 22])
    assert.equal(checkout[0].query.skuId, '202')

    await state.startBooking('book')
    assert.deepEqual(orders[0].specValueIds, [12, 22])
    assert.equal(checkout[1].query.orderId, '700')
    assert.equal(checkout[1].query.total, '109.20')
  })

  test(`${platform}: login return carries the selected options without placing an order`, async (t) => {
    const { checkout, orders, state, finishNewQuote } = await mount(t, platform, { loggedIn: false })
    state.selectSpecValue('1', '12')
    await settle()
    finishNewQuote()
    await settle()
    await state.startBooking('book')
    assert.equal(orders.length, 0)
    const redirect = new URL(checkout[0].query.redirect, 'http://example.test')
    assert.deepEqual(JSON.parse(redirect.searchParams.get('specSelections')), [
      { specTypeId: '1', specValueId: '12' }, { specTypeId: '2', specValueId: '22' },
    ])
  })

  test(`${platform}: an untaxed quote blocks purchase but a confirmed zero total works`, async (t) => {
    const pending = await mount(t, platform, { initialQuote: { valid: 1, totalPrice: 72 } })
    assert.equal(pending.state.canStartBooking, false)
    await pending.state.startBooking('book')
    assert.equal(pending.orders.length, 0)

    const free = await mount(t, platform, {
      initialQuote: { valid: 1, totalPrice: 0, totalTaxPrice: 0, originalPrice: 100, totalOriginalPrice: 120, totalOriginalPriceWithTax: 126 },
    })
    assert.equal(free.state.canStartBooking, true)
    assert.equal(free.state.freeQuote, true)
    assert.equal(free.state.totalPrice, 0)
    await free.state.startBooking('cart')
    await free.state.startBooking('book')
    for (const { query } of free.checkout) {
      assert.equal(query.originalSubtotal, '120')
      assert.equal(query.originalTotal, '126')
      assert.equal(query.total, '0.00')
    }
    assert.equal(free.checkout.length, 2)
  })
}
