import { tabbyUtilsExports } from './support/client-checkout.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import * as Vue from 'vue'

// Render the real shared entry and booking-success SFCs. Only navigation and
// application boundaries are local; no orders or payments are sent to a server.
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const plain = value => JSON.parse(JSON.stringify(value))
const transpile = source => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText
const load = (source, require = name => { throw new Error(`Unexpected dependency: ${name}`) }) => {
  const exports = {}
  runInNewContext(transpile(source), { exports, require, clearTimeout, setTimeout, URL })
  return exports
}
const supportedLocales = load(read('src/modules/client/locales/supported.ts'))
const fulfillment = load(read('src/modules/client/utils/customer-fulfillment.ts'))
const realModule = name => load(read(`src/modules/client/utils/${name}.ts`), dependency => {
  if (dependency === '@/modules/client/utils/customer-fulfillment') return fulfillment
  assert.equal(dependency, '@/modules/client/locales/supported')
  return supportedLocales
})
const addons = realModule('order-addons')
const dates = realModule('order-date-time')
const paymentReceipt = realModule('payment-receipt')
const localization = realModule('order-localization')
const listPage = realModule('order-list-page')
const visitProgress = realModule('package-visit-progress')
const richText = realModule('richText')
const accountDeletion = load(read('src/modules/client/locales/account-deletion.ts'))
const messages = load(read('src/modules/client/locales/index.ts'), function loadLocaleDependency(name) {
  if (name === './account-deletion') return accountDeletion
  if (name === './supported') return supportedLocales
  if (name === './extra-ar') return load(read('src/modules/client/locales/extra-ar.ts'), loadLocaleDependency)
  assert.ok(['./en.json', './zh.json', './ar.json'].includes(name))
  return JSON.parse(read(`src/modules/client/locales/${name.slice(2)}`))
}).default

const sfc = filename => {
  const { descriptor, errors } = parse(read(filename), { filename })
  assert.deepEqual(errors, [])
  const script = compileScript(descriptor, { id: filename })
  const template = compileTemplate({ source: descriptor.template.content, filename, id: filename,
    compilerOptions: { bindingMetadata: script.bindings } })
  assert.deepEqual(template.errors, [])
  return { script, render: load(template.code, () => Vue).render }
}
const entry = sfc('src/modules/client/components/AddExtraServiceButton.vue')
const success = sfc('src/modules/client/components/BookingSuccessView.vue')
const detailFilename = 'src/modules/client/components/ClientOrderDetailView.vue'
const detailDescriptor = parse(read(detailFilename), { filename: detailFilename }).descriptor
const detailScript = compileScript(detailDescriptor, { id: 'order-addon-detail-entry' })

const remove = node => {
  const siblings = node.parent?.children
  const index = siblings?.indexOf(node) ?? -1
  if (index >= 0) siblings.splice(index, 1)
  node.parent = null
}
const insert = (node, parent, anchor) => {
  if (node.parent) remove(node)
  const children = parent.children ||= []
  const index = anchor ? children.indexOf(anchor) : -1
  children.splice(index < 0 ? children.length : index, 0, node)
  node.parent = parent
}
const renderer = Vue.createRenderer({
  createElement: type => ({ type, props: {}, children: [] }),
  createText: text => ({ type: '#text', text }), createComment: () => ({ type: '#comment' }),
  insert, remove,
  setText: (node, text) => { node.text = text },
  setElementText: (node, text) => { node.text = text; node.children = [] },
  patchProp: (node, key, _previous, next) => { node.props[key] = next },
  parentNode: node => node.parent,
  nextSibling: node => node.parent?.children[node.parent.children.indexOf(node) + 1] || null,
  insertStaticContent(content, parent, anchor) {
    const node = { type: '#static', text: content.replace(/<[^>]+>/g, '') }
    insert(node, parent, anchor)
    return [node, node]
  },
})
const nodesOf = node => [node, ...(node.children || []).flatMap(nodesOf)]
const textOf = node => `${node.text || ''} ${(node.children || []).map(textOf).join(' ')}`.replace(/\s+/g, ' ').trim()
const hasClass = (node, name) => Vue.normalizeClass(node.props?.class).split(/\s+/).includes(name)
const entries = container => nodesOf(container).filter(node => node.type === 'button' && hasClass(node, 'addon-entry'))
const flush = async () => {
  for (let index = 0; index < 24; index++) await Promise.resolve()
  await Vue.nextTick()
}
const invoke = (handlers, event) => {
  for (const handler of Array.isArray(handlers) ? handlers : [handlers]) handler(event)
}

function context(query = {}, getOrder = ref => ({
  orderNo: ref.startsWith('PK') ? ref : 'HX' + ref.replace(/^HX/, ''),
  orderId: ref.replace(/^(HX|PK)/, ''), orderAmount: '105.00',
  orderType: ref.startsWith('PK') ? 2 : 1, statusNameI18n: { en: 'Confirmed' },
  canAddAttach: true, spuName: 'Cleaning',
})) {
  const locale = Vue.ref('en')
  const purchases = []
  const cartRefreshes = []
  const route = Vue.reactive({ params: { orderNo: 'HX11' }, query })
  const pushes = []
  const router = { push: async target => { pushes.push(plain(target)) }, replace: async () => {} }
  const translate = (key, params = {}) => {
    const result = key.split('.').reduce((part, name) => part?.[name], messages[locale.value])
    assert.equal(typeof result, 'string', `Missing localized entry text: ${key}`)
    return result.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''))
  }
  const require = name => {
    if (name === 'vue') return Vue
    if (name === 'vue-i18n') return { useI18n: () => ({ locale, t: translate }) }
    if (name === 'vue-router') return { useRoute: () => route, useRouter: () => router }
    if (name === '@/modules/client/locales/supported') return supportedLocales
    if (name === '@/modules/client/utils/order-date-time') return dates
    if (name === '@/modules/client/utils/payment-receipt') return paymentReceipt
    if (name === '@/modules/client/api') return { getClientOrderDetail: getOrder, getClientOrderDetailById: getOrder }
    if (name === '@/modules/client/composables/useCart') return {
      useCart: () => ({ refreshCart: async () => cartRefreshes.push(true) }),
    }
    if (name === '@/modules/client/utils/order-addons') return addons
    if (name === '@/modules/client/utils/tabby-checkout') return tabbyUtilsExports
    if (name === '@/modules/client/utils/order-localization') return localization
    if (name === '@/modules/client/utils/metaPixel') return { trackPurchaseOnce: event => purchases.push(plain(event)) }
    if (name === '@/modules/client/components/AddExtraServiceButton.vue') return { __esModule: true, default: component(entry, require) }
    throw new Error(`Unexpected entry dependency: ${name}`)
  }
  return { locale, route, pushes, purchases, cartRefreshes, require }
}
function component(compiled, require) {
  return { ...load(compiled.script.content, require).default, render: compiled.render }
}
async function mount(t, compiled, props = {}, ctx = context()) {
  const reactiveProps = Vue.reactive(props)
  const container = { type: 'root', children: [] }
  const view = component(compiled, ctx.require)
  let instance
  const app = renderer.createApp({ setup: () => () => Vue.h(view, { ...reactiveProps,
    ref: value => { if (value) instance = value },
  }) })
  app.mount(container)
  t.after(() => app.unmount())
  await flush()
  return { ...ctx, container, props: reactiveProps, state: instance.$.setupState }
}

test('shared extra-service entry renders localized title, explanation and action, and forwards the original click event', async t => {
  const clicks = []
  const { container, locale, props } = await mount(t, entry, { compact: true, onClick: event => clicks.push(event) })
  assert.equal(entries(container).length, 1)
  const button = entries(container)[0]
  for (const value of ['+ Add-ons', 'Add more services to your existing booking.', 'Choose extras']) {
    assert.ok(textOf(button).includes(value))
  }
  assert.equal(button.props.type, 'button')
  assert.equal(button.props.disabled, false)
  const click = new Event('click', { bubbles: true })
  invoke(button.props.onClick, click)
  assert.equal(clicks.length, 1)
  assert.equal(clicks[0], click, 'The parent must receive the same event so .stop can block card navigation')
  locale.value = 'zh'
  await flush()
  for (const value of ['+ 追加服务', '为已有预约添加更多服务。', '去挑选']) {
    assert.ok(textOf(entries(container)[0]).includes(value))
  }
  locale.value = 'ar'
  await flush()
  for (const value of ['+ الإضافات', 'أضف المزيد من الخدمات إلى حجزك الحالي.', 'اختر الإضافات']) {
    assert.ok(textOf(entries(container)[0]).includes(value))
  }
  props.disabled = true
  await flush()
  assert.equal(entries(container)[0].props.disabled, true)
})

test('entry stops Enter and Space propagation without blocking unrelated keys or emitting a second click', async t => {
  const clicks = []
  const { container } = await mount(t, entry, { onClick: event => clicks.push(event) })
  const button = entries(container)[0]
  for (const [callback, type] of [['onKeydown', 'keydown'], ['onKeyup', 'keyup']]) {
    for (const key of ['Enter', ' ']) {
      const event = new Event(type, { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'key', { value: key })
      invoke(button.props[callback], event)
      assert.equal(event.cancelBubble, true, `${type} ${JSON.stringify(key)} must not open the enclosing order card`)
      assert.equal(event.defaultPrevented, false, 'Native button keyboard activation must remain available')
    }
    const ordinary = new Event(type, { bubbles: true })
    Object.defineProperty(ordinary, 'key', { value: 'a' })
    invoke(button.props[callback], ordinary)
    assert.equal(ordinary.cancelBubble, false)
  }
  assert.deepEqual(clicks, [])
})

for (const mobile of [false, true]) {
  test(`${mobile ? 'H5' : 'web'} booking success renders one prominent entry and keeps both order references when navigating`, async t => {
    const ctx = context({ kind: 'booking', orderId: '11', orderNo: 'HX11', amount: '105.00', service: 'Cleaning' })
    const { container, pushes } = await mount(t, success, { mobile }, ctx)
    assert.equal(textOf(nodesOf(container).find(node => node.type === 'h1')), 'Payment successful')
    assert.ok(textOf(container).includes('Payment received. We are arranging your service professional.'))
    assert.equal(entries(container).length, 1)
    assert.equal(entries(container)[0].parent.type, 'section', 'The callout is separate from the ordinary action buttons')
    invoke(entries(container)[0].props.onClick, new Event('click'))
    assert.deepEqual(pushes, [{ name: mobile ? 'h5-order-addons' : 'order-addons', query: { orderId: '11', orderNo: 'HX11' } }])
    const buttons = nodesOf(container).filter(node => hasClass(node, 'primary'))
    assert.equal(buttons.length, 1)
    invoke(buttons[0].props.onClick, new Event('click'))
    assert.deepEqual(pushes.at(-1), { name: mobile ? 'h5-order-detail' : 'order-detail', params: { orderNo: 'HX11' } })
  })
}

test('the receipt waits for every charge, ignores URL totals, and only then updates the cart and purchase event', async t => {
  let settled = false
  const ctx = context({ kind: 'cart', orderId: '11,12', redirect_status: 'succeeded', amount: '999.99' }, id => ({
    orderNo: 'HX' + id, orderId: Number(id), orderAmount: id === '11' ? '105.10' : '52.40',
    statusNameI18n: { en: id === '11' || settled ? 'Confirmed' : 'Unpaid' },
  }))
  const { container, purchases, cartRefreshes, pushes } = await mount(t, success, { mobile: true }, ctx)
  assert.match(textOf(container), /Payment pending/)
  assert.doesNotMatch(textOf(container), /Payment successful|999\.99|Amount paid/)
  assert.deepEqual([purchases.length, cartRefreshes.length], [0, 0])
  const tapPrimary = () => invoke(nodesOf(container).find(node => hasClass(node, 'primary')).props.onClick, new Event('click'))
  settled = true
  tapPrimary()
  await flush()
  assert.match(textOf(container), /Payment successful.*AED 157\.50/)
  assert.deepEqual([purchases.length, cartRefreshes.length, purchases[0].value], [1, 1, 157.5])
  assert.deepEqual(purchases[0].contentIds, ['HX11', 'HX12'])
  tapPrimary()
  assert.deepEqual(pushes, [{ name: 'h5-orders' }])
})

test('a paid booking and a past extra cannot confirm a new add-on payment', async t => {
  let extras = [{ addonPaymentId: 2, amountWithTax: '5.25', attachValueName: 'Previous extra' }]
  const ctx = context({ kind: 'addon', orderId: '11', addonPaymentId: '7' }, () => ({
    orderId: 11, orderNo: 'HX11', orderAmount: 120.75, orderStatus: 1, paymentStatus: 1,
    attachSelections: extras, canAddAttach: true,
  }))
  const { state, route, container, purchases, cartRefreshes } = await mount(t, success, {}, ctx)
  assert.equal(state.state, 'pending')
  extras = [...extras, { addonPaymentId: 7, amountWithTax: '6.30', attachValueNameI18n: { en: 'Curtains' }, quantity: 2 },
    { addonPaymentId: 7, amountWithTax: '4.20', attachValueName: 'Carpet' }]
  state.retry++
  await flush()
  assert.match(textOf(container), /Payment successful.*Paid for add-ons AED 10\.50/)
  assert.match(textOf(container), /Curtains × 2.*Carpet/)
  assert.doesNotMatch(textOf(container), /Previous extra/)
  assert.equal(entries(container).length, 0)
  assert.deepEqual([purchases.length, cartRefreshes.length], [0, 0])
  route.query = { orderId: '11' }
  await flush()
  assert.match(textOf(container), /Amount paid AED 105\.00/)
  assert.equal(purchases[0].value, 105)
})

test('invalid receipts, API failures, refunds and cancelled payments never show a paid receipt', async t => {
  const ctx = context({}, id => {
    if (id === '5') throw new Error('offline')
    return { orderId: id, orderNo: 'HX' + id, orderAmount: 50,
      statusNameI18n: { en: ({ 1: 'Cancelled', 2: 'Refunded', 3: 'Unpaid', 4: 'Not confirmed' })[id] || 'Confirmed' } }
  })
  const { route, container, state, purchases, cartRefreshes } = await mount(t, success, {}, ctx)
  for (const [query, expected] of [
    [{ redirect_status: 'succeeded' }, 'unknown'],
    [{ orderId: '1' }, 'closed'], [{ orderId: '2' }, 'closed'],
    [{ orderId: '3', outcome: 'failed' }, 'failed'], [{ orderId: '4' }, 'unknown'],
    [{ orderId: '5' }, 'unknown'], [{ orderId: '6', orderNo: 'HX7' }, 'unknown'],
    [{ orderId: '6,6' }, 'unknown'], [{ orderId: '6,7', orderNo: 'HX6' }, 'unknown'],
    [{ orderId: '6', kind: 'addon' }, 'unknown'], [{ orderId: '6', addonPaymentId: '0' }, 'unknown'],
  ]) {
    route.query = query
    await flush()
    assert.equal(state.state, expected, JSON.stringify(query))
    assert.doesNotMatch(textOf(container), /Payment successful|Amount paid/)
    assert.equal(entries(container).length, 0)
  }
  assert.deepEqual([purchases.length, cartRefreshes.length], [0, 0])
})

test('a late response cannot replace a newer free booking or trigger purchase tracking', async t => {
  let finish
  const ctx = context({ orderId: '11' }, id => id === '11' ? new Promise(resolve => { finish = resolve })
    : { orderId: 12, orderNo: 'HX12', orderAmount: 0, statusNameI18n: { zh: '已确认' } })
  const { route, state, container, purchases, cartRefreshes } = await mount(t, success, {}, ctx)
  assert.equal(state.state, 'checking')
  route.query = { orderId: '12' }
  await flush()
  finish({ orderId: 11, orderNo: 'HX11', orderStatus: 1, orderAmount: 125 })
  await flush()
  assert.match(textOf(container), /Order placed.*HX12/)
  assert.doesNotMatch(textOf(container), /HX11|Payment successful|Amount paid/)
  assert.deepEqual([purchases.length, cartRefreshes.length], [0, 1])
})

test('payment redirects remove Stripe credentials before login and analytics, preserving booking references', () => {
  const { cleanPaymentReturn } = realModule('payment-return')
  const site = 'https://hourx.test'
  const stripe = 'payment_intent_client_secret=secret&payment_intent=pi_1&redirect_status=succeeded'
  const path = '/orders/success?orderId=11&kind=addon&addonPaymentId=7'
  assert.equal(cleanPaymentReturn(site + path + '&' + stripe, false), site + path)
  assert.equal(cleanPaymentReturn(site + '/h5/?' + stripe + '#' + path, true), site + '/h5/#' + path)
  assert.equal(cleanPaymentReturn(site + '/h5/#' + path + '&' + stripe, true), site + '/h5/#' + path)
  assert.equal(cleanPaymentReturn(site + '/payment/success?orderNo=HX11', false), site + '/orders/success?orderNo=HX11')
  assert.equal(cleanPaymentReturn(site + '/payment/failure', false), site + '/orders/success?outcome=failed')
  assert.equal(cleanPaymentReturn(site + '/h5/?redirect_status=canceled#' + path, true), site + '/h5/#' + path + '&outcome=failed')
  assert.equal(cleanPaymentReturn(site + '/profile?setup_intent=si_1', false), undefined)
})

test('customer booking status follows supplier acceptance, operations and refund-provider data', async t => {
  const { state, locale } = await detailHarness(t, true)
  const paid = { ...state.order }
  const cases = [
    [{}, 'Payment received. We are arranging your service professional.'],
    [{ supplierAssigned: true, supplierServiceStatus: 0 }, 'We are still arranging your service. Our support team will assist you shortly.'],
    [{ supplierServiceStatus: 4 }, 'Your booking is confirmed.'],
    [{ bookingFulfilmentStatus: 'unable_to_fulfil' }, 'We are unable to fulfil your booking. Our support team will contact you regarding rescheduling or a refund.'],
    [{ orderStatus: 5, refundInfo: { status: 'pending' } }, 'Your refund is being processed.'],
    [{ orderStatus: 5, refundInfo: { status: 'issued' } }, 'Your refund is being processed.'],
    [{ orderStatus: 5, refundInfo: { status: 'succeeded' } }, 'Your refund has been issued.'],
    [{ orderStatus: 5, refundInfo: { status: 'failed' } }, 'The refund could not be completed. Please contact support.'],
    [{ orderStatus: 5 }, 'Please contact support for an update on your refund.'],
    [{ orderType: 2, supplierServiceStatus: 4 }, 'View your package visits for the latest progress.'],
    [{ orderStatus: undefined, statusNameI18n: { en: 'Completed', zh: '已完成' } }, 'This service has been completed. Thank you for choosing HourX.'],
  ]
  for (const [data, message] of cases) {
    state.order = { ...paid, ...data }
    assert.equal(state.statusBoxMessage, message)
  }
  locale.value = 'zh'
  assert.equal(state.statusText, '已完成')
})

test('success entry accepts either single reference and reacts when the current order reference changes', async t => {
  const ctx = context({ orderNo: 'HX11' })
  const { container, route, pushes } = await mount(t, success, {}, ctx)
  assert.equal(entries(container).length, 1)
  invoke(entries(container)[0].props.onClick, new Event('click'))
  assert.deepEqual(pushes.at(-1), { name: 'order-addons', query: { orderNo: 'HX11' } })
  route.query = { orderId: ['22'] }
  await flush()
  invoke(entries(container)[0].props.onClick, new Event('click'))
  assert.deepEqual(pushes.at(-1), { name: 'order-addons', query: { orderId: '22' } })
})

test('package and mixed checkout receipts confirm payment without claiming a supplier has been arranged', async t => {
  const ctx = context({ kind: 'package', orderNo: 'PK11' })
  const { container, route } = await mount(t, success, {}, ctx)
  assert.ok(textOf(container).includes('View your package to manage your visits.'))
  route.query = { orderNo: 'HX11, PK11' }
  await flush()
  assert.ok(textOf(container).includes('Check each booking for its latest status.'))
  assert.ok(!textOf(container).includes('We are arranging your service professional.'))
})

test('success hides extra-service entry for packages, missing references, and any multiple-order reference', async t => {
  const { container, route, pushes, state } = await mount(t, success)
  const ineligibleQueries = [
    {}, { orderId: '' }, { orderNo: ' ' },
    { kind: 'package', orderId: '11', orderNo: 'HX11' },
    { orderId: '11,12' }, { orderNo: 'HX11,HX12' },
    { orderId: ['11', '12'] }, { orderNo: ['HX11', 'HX12'] },
    { orderId: '11,12', orderNo: 'HX11' },
    { orderId: '11', orderNo: 'HX11,HX12' },
  ]
  for (const query of ineligibleQueries) {
    route.query = query
    await flush()
    assert.equal(entries(container).length, 0, `Unexpected extra-service entry for ${JSON.stringify(query)}`)
    state.goAddExtra()
  }
  assert.deepEqual(pushes, [], 'The route guard also blocks stale or programmatic CTA callbacks')
})

async function detailHarness(t, mobile, statusFields = {}, apiOverrides = {}) {
  const ctx = context()
  const api = {
    getClientOrderDetail: async () => ({ orderId: 11, orderNo: 'HX11', orderType: 1, orderStatus: 1,
      paymentStatus: 1, spuId: 8, email: 'customer@example.test', reviewed: true, ...statusFields }),
    ...apiOverrides,
  }
  const require = name => {
    if (name === '@/modules/client/api') return api
    if (name === '@/modules/client/composables/useCart') return { useCart: () => ({ cartCount: Vue.ref(0), refreshCart: async () => {} }) }
    if (name === '@/modules/client/utils/tabby-checkout') return tabbyUtilsExports
    if (name === '@/modules/client/utils/order-localization') return localization
    if (name === '@/modules/client/utils/zero-price') return load(read('src/modules/client/utils/zero-price.ts'));
    if (name === '@/modules/client/utils/order-list-page') return listPage
    if (name === '@/modules/client/utils/package-visit-progress') return visitProgress
    if (name === '@/modules/client/utils/customer-fulfillment') return fulfillment
    if (name === '@/modules/client/utils/richText') return richText
    if (name === '@/modules/client/utils/package-booking-times') return { loadPackageBookingTimes: async () => [] }
    if (name === 'element-plus') return { ElMessage: { error() {}, warning() {}, success() {} } }
    if (name.startsWith('element-plus/es/locale/') || name.endsWith('.png') || name.endsWith('.vue')) return {}
    return ctx.require(name)
  }
  const view = load(detailScript.content, require).default
  const app = renderer.createApp({ ...view, render: () => null }, { mobile })
  const instance = app.mount({ type: 'root', children: [] })
  t.after(() => app.unmount())
  await flush()
  return { ...ctx, state: instance.$.setupState }
}

for (const mobile of [false, true]) {
  test(`${mobile ? 'H5' : 'web'} voucher uses the order translation and keeps the paid totals`, async t => {
    const zh = '二折优惠 · 最高优惠 10 迪拉姆'
    const en = '80% off · up to AED 10'
    const ar = 'خصم 80% بحد أقصى 10 دراهم'
    const { state, locale } = await detailHarness(t, mobile, {
      paymentSummary: {
        rows: [
          { name: 'Painting', amount: '0.72' },
          { name: 'Home Size', amount: '2.43' },
          { name: 'Wall + Ceiling', amount: '2.10' },
        ],
        voucherCode: 'TEST00', voucherOffer: zh, savedAmount: '10.00', vat: '0.25', total: '5.25',
      },
      coupon: { couponCode: 'TEST00', offerI18n: { zh, en, ar }, offerText: zh, discountAmount: '10.00' },
    })
    for (const [language, expected] of [
      ['en', `Voucher · TEST00 · ${en}`],
      ['zh', `优惠券 · TEST00 · ${zh}`],
      ['ar', `قسيمة · TEST00 · ${ar}`],
    ]) {
      locale.value = language
      assert.equal(state.paymentVoucherLabel, expected)
      assert.equal(state.couponLabel, expected)
      assert.equal(state.serverPaymentSummary.savedAmount, 10)
      assert.equal(state.displayedVat, 0.25)
      assert.equal(state.displayedOrderTotal, 5.25)
    }
    locale.value = 'en'
    state.order.paymentSummary.voucherCode = ''
    assert.equal(state.paymentVoucherLabel, 'Voucher')
    state.order.paymentSummary.voucherCode = 'TEST00'
    state.order.coupon.couponCode = 'OTHER'
    assert.equal(state.paymentVoucherLabel, 'Voucher · TEST00')
    state.order.coupon.couponCode = 'TEST00'
    state.order.coupon.offerI18n = { zh, en: zh }
    assert.equal(state.paymentVoucherLabel, 'Voucher · TEST00')
    assert.equal(state.couponLabel, 'Voucher · TEST00')
    state.order.paymentSummary.voucherOffer = en
    assert.equal(state.paymentVoucherLabel, `Voucher · TEST00 · ${en}`)
    locale.value = 'ar'
    assert.equal(state.paymentVoucherLabel, `قسيمة · TEST00 · ${en}`)
    state.order.paymentSummary = null
    assert.equal(state.couponLabel, 'قسيمة · TEST00')
  })

  test(`${mobile ? 'H5' : 'web'} payment summary hides legacy Tabby without attributing it to a card`, async t => {
    const { state } = await detailHarness(t, mobile)
    const order = { ...state.order, cardLast4: '4242', cardBrand: 'Visa' }
    for (const fields of [{ paymentMethod: 'tabbyhold' }, { paymentMethod: 'TABBY' }, { paymentMethodDetail: 'Tabby Pay in 4' }, { paymentMethodDetail: 'تابي' }]) {
      state.order = { ...order, ...fields }
      assert.equal(state.paymentSummaryText, '')
    }
    state.order = { ...order, paymentMethodDetail: 'Apple Pay' }
    assert.match(state.paymentSummaryText, /Apple Pay/)
  })

  test(`${mobile ? 'H5' : 'web'} payment summary lists one tax-inclusive amount per item`, async t => {
    const { state } = await detailHarness(t, mobile)
    state.order = {
      ...state.order,
      orderAmount: '94.50',
      paymentSummary: {
        rows: [
          { name: 'Home cleaning', detail: '3 hours', amount: '84.00' },
          { name: 'Home Size', detail: '1 BHK', amount: '10.50' },
          { name: '', detail: '', amount: '1' },
        ],
        vat: '4.50',
        total: '94.50',
        savedAmount: '10.50',
        voucherCode: 'SAVE',
        voucherOffer: '80% off',
      },
      coupon: {
        couponCode: 'OLD',
        amountBeforeDiscount: '105',
        discountAmount: '10.50',
        lines: [{ nameEn: 'Service fee', originalWithTax: '105', discountedWithTax: '94.50', discountAmount: '10.50' }],
      },
    }
    assert.deepEqual(state.serverPaymentSummary.rows.map((row) => [row.label, row.amount]), [
      ['Home cleaning · 3 hours', 84],
      ['Home Size · 1 BHK', 10.5],
    ])
    assert.equal(state.serverPaymentSummary.savedAmount, 10.5)
    assert.equal(state.serverPaymentSummary.vat, 4.5)
    assert.equal(state.serverPaymentSummary.total, 94.5)
    assert.equal(state.displayedVat, 4.5)
    assert.equal(state.displayedOrderTotal, 94.5)
    assert.match(state.paymentVoucherLabel, /SAVE/)
    assert.match(state.paymentVoucherLabel, /80% off/)
    assert.equal(state.couponPriceLines.length, 1)
  })

  test(`${mobile ? 'H5' : 'web'} ordinary detail keeps service statuses and only shows completion time`, async t => {
    const { state } = await detailHarness(t, mobile)
    const paid = { ...state.order }
    for (const [index, code] of [0, 4, 3, 1, 2].entries()) {
      state.order = { ...paid, supplierServiceStatus: String(code) }
      assert.equal(state.displayedProgressIndex, index)
      assert.deepEqual(plain(state.displayedProgressSteps.map(step => step.label)), ['Not started', 'Accepted', 'On the way', 'Arrived', 'Service completed'])
      assert.equal(state.displayedProgressSteps.some(step => step.time), false)
      assert.equal(state.canRescheduleRegularOrder, index < 2)
    }
    state.order = { ...paid, supplierServiceStatus: 1, supplierServiceStatusI18n: { en: 'Provider is at the address' },
      supplierDepartTime: '2026-12-05 09:10:00', supplierArriveTime: '2026-12-05 09:28:00' }
    assert.equal(state.statusText, 'Arrived')
    assert.equal(state.displayedProgressSteps.some(step => step.time), false)
    state.order = { ...state.order, orderStatus: 2, supplierServiceStatus: 2, supplierCompleteTime: '2026-12-05 11:07:00' }
    assert.deepEqual(plain(state.displayedProgressSteps.map(step => step.time)), ['', '', '', '', '5 Dec 2026 · 11:07 AM'])
    state.order = { ...state.order, orderStatus: 3 }
    assert.deepEqual(plain(state.displayedProgressSteps.map(step => step.label)), ['Payment received', 'Cancelled', 'Closed'])
  })
}

const visit = (overrides = {}) => ({
  fulfillmentNo: 'HX11-SKU7-N1', skuId: 7, spuId: 8,
  serviceStatus: 4, scheduleStatus: 1, serviceDate: '2099-06-01', serviceDateTime: '2099-06-01 09:00–10:00',
  ...overrides,
})

test('package detail prefers an empty nested history over stale flat records and reads old flat responses', async t => {
  const flat = visit({ supplierName: 'Legacy provider' })
  const { state } = await detailHarness(t, false, { orderType: 2, fulfillmentList: [flat], packageView: { fulfillmentList: [] } })
  assert.equal(state.packageFulfillmentViews.length, 0)
  assert.equal(state.packageVisitPlan.total, 0)
  state.order = { ...state.order, packageView: undefined }
  assert.equal(state.packageFulfillmentViews[0].fulfillmentNo, flat.fulfillmentNo)
  assert.equal('supplierName' in state.packageFulfillmentViews[0], false)
  assert.equal(state.packageFulfillmentViews[0].canReschedule, true)
  assert.equal(state.packageVisitPlan.total, 1)
})

test('package detail preserves aggregate status and milestone times and locks reschedule on departure', async t => {
  const fulfillmentList = [visit({
    serviceStatusI18n: { en: 'Visit confirmed', zh: '预约已确认' },
    suppliers: [
      { supplierId: 6, supplierName: 'Cleaning team', serviceStatus: 3, serviceStatusI18n: { en: 'Travelling' }, departTime: '2099-06-01 08:45:00' },
      { supplierId: 9, supplierName: 'Maintenance team', serviceStatus: 4 },
    ],
  }), visit({ fulfillmentNo: 'HX11-SKU7-N2', serviceStatus: 3 }), visit({ fulfillmentNo: 'HX11-SKU7-N3' })]
  const { state, locale } = await detailHarness(t, true, { orderType: 2, packageView: { fulfillmentList } })
  const first = state.packageFulfillmentViews[0]
  assert.equal(first.statusText, 'Accepted')
  assert.equal('suppliers' in first, false)
  assert.equal(first.completedAtText, '')
  assert.deepEqual(plain(state.packageFulfillmentViews.map(item => item.canReschedule)), [false, false, true])
  locale.value = 'zh'
  assert.equal(state.packageFulfillmentViews[0].statusText, '已接单')
  state.openVisitReschedule(first)
  assert.equal(state.rescheduleDialogVisible, false)
})

for (const mobile of [false, true]) {
  test(`${mobile ? 'H5' : 'web'} reschedules only the eligible visit even when the package refund check disallows rescheduling`, async t => {
    const calls = []
    const fulfillmentList = [
      visit({ seqNo: 1, timeRange: 7, rescheduleUsed: true, canReschedule: false }),
      // A previous time change did not consume this customer's free reschedule.
      visit({ seqNo: 2, fulfillmentNo: 'HX11-SKU7-N2', timeRange: 7, serviceDate: '2099-06-02',
        serviceDateTime: '2099-06-02 09:00–10:00', rescheduled: true, rescheduleUsed: false, canReschedule: true }),
    ]
    // The post-submit refresh deliberately returns the pre-change snapshot.
    const { state } = await detailHarness(t, mobile, { orderType: 2, packageView: { fulfillmentList } }, {
      checkOrderRefund: async () => ({ canReschedule: false }),
      getAvailableSelectTime: async () => [{ time: '11:00–11:30', timeRange: 11, available: true }],
      reschedulePackageFulfillment: async data => { calls.push(plain(data)); return true },
    })
    const [used, eligible] = state.packageFulfillmentViews
    assert.equal(used.canReschedule, false)
    assert.match(used.rescheduleNotice, /already used.*free reschedule/i)
    state.openVisitReschedule(used)
    assert.equal(state.rescheduleDialogVisible, false)
    assert.equal(eligible.canReschedule, true)
    assert.ok(!eligible.rescheduleNotice)
    state.openVisitReschedule(eligible)
    assert.equal(state.rescheduleDialogVisible, true)
    assert.equal(state.rescheduleLeadHours, 21)
    assert.match(state.packageRescheduleGuidance, /once, at least 2 hours/)
    assert.doesNotMatch(state.packageRescheduleGuidance, /for free|21 hours/)
    if (mobile) state.changeMobileRescheduleDate('2099-06-03')
    else {
      state.rescheduleForm.serviceTime = '2099-06-03'
      state.handleRescheduleDateChange()
    }
    await flush()
    state.rescheduleForm.timeRange = 11
    await state.submitReschedule()
    assert.deepEqual(calls, [{ fulfillmentNo: 'HX11-SKU7-N2', serviceDate: '2099-06-03', timeRange: 11 }])
    assert.equal(state.rescheduleConfirmationOpen, true)
    assert.equal(state.packageFulfillmentViews[1].canReschedule, false)
    assert.ok(state.packageFulfillmentViews[1].rescheduleNotice)
  })

  test(`${mobile ? 'H5' : 'web'} derives legacy visit eligibility independently and hides notices for inactive visits`, async t => {
    const fulfillmentList = [
      { rescheduled: true }, {}, { serviceDate: '2001-06-01', serviceDateTime: '2001-06-01 09:00–10:00' },
      { scheduleStatus: 2 }, { serviceStatus: 3 },
      { serviceStatus: 1 }, { serviceStatus: 2 }, { scheduleStatus: 0 },
    ].map((fields, index) => visit({ seqNo: index + 1, fulfillmentNo: `HX11-SKU7-N${index + 1}`, ...fields }))
    const { state, locale } = await detailHarness(t, mobile, { orderType: 2, fulfillmentList }, {
      checkOrderRefund: async () => ({ canReschedule: false }),
    })
    locale.value = 'zh'
    const views = state.packageFulfillmentViews
    assert.deepEqual(plain(views.filter(item => item.canReschedule).map(item => item.fulfillmentNo)), ['HX11-SKU7-N2'])
    assert.match(views[0].rescheduleNotice, /免费改期.*已使用/)
    assert.ok(!views[1].rescheduleNotice)
    assert.match(views[2].rescheduleNotice, /不足 2 小时/)
    assert.ok(views.slice(3).every(item => !item.rescheduleNotice))
  })
}

test('a per-visit refusal and a missing sequence are handled independently of the order header', async t => {
  const fulfillmentList = [
    visit({ fulfillmentNo: 'HX11-SPU8-N2', canReschedule: true, rescheduled: true }),
    visit({ fulfillmentNo: 'HX11-SPU8-N1', canReschedule: false, cannotRescheduleReason: { zh: '当前无法更改此预约' } }),
  ]
  const { state, locale } = await detailHarness(t, true, { orderType: 2, rescheduled: true, fulfillmentList }, {
    getAvailableSelectTime: async () => [],
  })
  locale.value = 'zh'
  const [second, first] = state.packageFulfillmentViews
  assert.equal(first.canReschedule, false)
  assert.equal(first.rescheduleNotice, '当前无法更改此预约')
  assert.equal(second.canReschedule, true)
  state.openVisitReschedule(second)
  await flush()
  assert.equal(state.rescheduleLeadHours, 21)
  assert.match(state.packageRescheduleGuidance, /改期一次.*2 小时/)
  assert.doesNotMatch(state.packageRescheduleGuidance, /免费|21 小时/)
})

test('Dubai package visits allow exactly two hours before the original visit and 21 hours before a repeat slot', () => {
  const noon = Date.parse('2099-06-01T12:00:00+04:00')
  const original = visit({ timeRange: 17, serviceDateTime: '2099-06-01 14:00–14:30' })
  assert.equal(fulfillment.packageVisitRescheduleCutoff(original), noon)
  assert.equal(fulfillment.packageVisitRescheduleCutoff(visit({ serviceDateTime: '2099-06-01 2:00 PM' })), noon)
  assert.equal(fulfillment.packageVisitRescheduleBlock(original, noon), null)
  assert.equal(fulfillment.packageVisitRescheduleBlock(original, noon + 1), 'tooLate')
  assert.equal(fulfillment.packageSlotMeetsLead('2099-06-02', 7, 21, new Date(noon)), true)
  assert.equal(fulfillment.packageSlotMeetsLead('2099-06-02', 7, 21, new Date(noon + 1)), false)
})

test('the Dubai 09:00 visit cutoff is independent of the customer’s time zone and local calendar day', () => {
  const morning = visit({ timeRange: '7' })
  assert.equal(fulfillment.packageVisitRescheduleCutoff(morning), Date.parse('2099-06-01T03:00:00Z'))
  assert.equal(fulfillment.packageVisitRescheduleBlock(morning, Date.parse('2099-05-31T20:00:00-07:00')), null)
  assert.equal(fulfillment.packageVisitRescheduleBlock(morning, Date.parse('2099-06-01T11:00:00.001+08:00')), 'tooLate')
})

test('package reschedule uses the visit endpoint, reads back the new date, and rejects a stale dialog', async t => {
  const calls = []
  let latest = visit()
  const order = () => ({ orderId: 11, orderNo: 'HX11', orderType: 2, orderStatus: 1, paymentStatus: 1,
    email: 'customer@example.test', reviewed: true, packageView: { fulfillmentList: [latest] } })
  const { state } = await detailHarness(t, true, {}, {
    getClientOrderDetail: async orderNo => { calls.push(['detail', orderNo]); return order() },
    getAvailableSelectTime: async () => [{ time: '11:00–12:00', timeRange: 9, available: true }],
    reschedulePackageFulfillment: async data => {
      calls.push(['reschedule', plain(data)])
      latest = visit({ serviceDate: data.serviceDate, serviceDateTime: `${data.serviceDate} 11:00–12:00` })
      return true
    },
  })
  state.openVisitReschedule(state.packageFulfillmentViews[0])
  state.changeMobileRescheduleDate('2099-06-03')
  await flush()
  state.rescheduleForm.timeRange = 9
  await state.submitReschedule()
  assert.deepEqual(calls, [['detail', 'HX11'], ['reschedule', { fulfillmentNo: latest.fulfillmentNo, serviceDate: '2099-06-03', timeRange: 9 }], ['detail', 'HX11']])
  assert.equal(state.packageFulfillmentViews[0].serviceDate, '2099-06-03')
  assert.equal(state.rescheduleDialogVisible, false)
  assert.equal(state.rescheduleConfirmationOpen, true)
  assert.equal(state.latestReschedule.fulfillmentNo, latest.fulfillmentNo)
  state.viewRescheduledBooking()
  assert.equal(state.rescheduleConfirmationOpen, false)
  assert.equal(state.highlightedVisit, latest.fulfillmentNo)

  const visits = state.order.packageView.fulfillmentList
  visits.push(visit({ fulfillmentNo: 'HX11-SKU7-N2', seqNo: 2, serviceDate: '2099-06-04', serviceDateTime: '2099-06-04 09:00–10:00' }))
  state.openVisitReschedule(state.packageFulfillmentViews[1])
  assert.equal(state.rescheduleDialogVisible, true)
  await flush()
  visits[1].suppliers = [{ supplierName: 'Just departed', serviceStatus: 3 }]
  state.rescheduleForm.timeRange = 9
  await state.submitReschedule()
  assert.equal(state.rescheduleDialogVisible, false)
  assert.equal(calls.length, 3)
})

test('ordinary reschedule keeps a canonical saved slot and success after the detail refresh fails', async t => {
  let attempts = 0
  let writes = 0
  const { state } = await detailHarness(t, true, {}, {
    getClientOrderDetail: async () => {
      if (++attempts > 1) throw new Error('read failed')
      return { orderId: 11, orderNo: 'HX11', orderType: 1, orderStatus: 1, paymentStatus: 1, spuId: 8,
        supplierServiceStatus: 4, serviceDateTime: '2099-06-01 09:00–10:00', email: 'customer@example.test' }
    },
    getAvailableSelectTime: async () => [{ time: '11:00–12:00', timeRange: 9, available: true }],
    rescheduleOrder: async () => {
      writes += 1
      return { serviceTime: '2099-06-03', timeRangeLabel: '11:30–12:00' }
    },
  })
  state.openReschedule()
  state.changeMobileRescheduleDate('2099-06-03')
  await flush()
  state.rescheduleForm.timeRange = 9
  await state.submitReschedule()
  await state.submitReschedule()
  assert.equal(writes, 1)
  assert.equal(state.rescheduleConfirmationOpen, true)
  assert.equal(state.rescheduleDialogVisible, false)
  assert.equal(state.latestReschedule.slot, '11:30–12:00')
  assert.match(state.formattedServiceSchedule, /3 Jun 2099 · 11:30 AM–12:00 PM Dubai time/)
  assert.equal(state.statusText, 'Accepted')
})

test('leaving a booking while rescheduling ignores a late success without another detail request', async t => {
  let finish
  let reads = 0
  const { state, route } = await detailHarness(t, true, {}, {
    getClientOrderDetail: async () => {
      reads += 1
      return { orderId: 11, orderNo: 'HX11', orderType: 1, orderStatus: 1, paymentStatus: 1, spuId: 8,
        serviceDateTime: '2099-06-01 09:00–10:00', email: 'customer@example.test' }
    },
    getAvailableSelectTime: async () => [{ time: '11:00–12:00', timeRange: 9, available: true }],
    rescheduleOrder: () => new Promise(resolve => { finish = resolve }),
  })
  state.openReschedule()
  state.changeMobileRescheduleDate('2099-06-03')
  await flush()
  state.rescheduleForm.timeRange = 9
  const result = state.submitReschedule()
  assert.equal(state.isRescheduleSubmitting, true)
  route.params.orderNo = 'HX12'
  finish({ serviceTime: '2099-06-03', timeRangeLabel: '11:00–12:00' })
  await result
  assert.equal(state.rescheduleConfirmationOpen, false)
  assert.equal(state.latestReschedule, null)
  assert.equal(state.rescheduleDialogVisible, false)
  assert.equal(reads, 1)
})

for (const mobile of [false, true]) {
  test(`${mobile ? 'H5' : 'web'} detail opens the add-on page for an eligible order after arrival`, async t => {
    const { state, pushes } = await detailHarness(t, mobile)
    const arrived = { ...state.order, supplierServiceStatus: 1, serviceDateTime: '2000-01-01 10:00-12:00' }
    state.order = { ...arrived, canAddAttach: true }
    await flush()
    assert.equal(state.canAddExtra, true)
    state.runAction('add-addons')
    assert.deepEqual(pushes.at(-1), { name: mobile ? 'h5-order-addons' : 'order-addons', query: { orderId: '11', orderNo: 'HX11' } })

    state.order = { ...arrived, canAddAttach: false }
    await flush()
    assert.equal(state.canAddExtra, false)
  })

  test(`${mobile ? 'H5' : 'web'} detail keeps the standalone entry route and removes the duplicate secondary action`, async t => {
    const { state, pushes } = await detailHarness(t, mobile)
    assert.equal(state.canAddExtra, true)
    assert.deepEqual(plain(state.visibleActions.map(action => action.key)), ['manage-booking'])
    state.runAction('add-addons')
    assert.deepEqual(pushes.at(-1), { name: mobile ? 'h5-order-addons' : 'order-addons', query: { orderId: '11', orderNo: 'HX11' } })
    state.order = { ...state.order, canAddAttach: false }
    await flush()
    assert.equal(state.canAddExtra, false, 'The server can explicitly disable extras on a paid order')
    state.order = { ...state.order, orderStatus: 6, canAddAttach: undefined }
    await flush()
    assert.equal(state.canAddExtra, true)
    assert.deepEqual(plain(state.visibleActions), [], 'An add-ons-only order must not retain an empty footer action')
    state.order = { ...state.order, orderType: 2, packageId: 9 }
    await flush()
    assert.equal(state.canAddExtra, false)
    state.order = { ...state.order, orderType: 1, packageId: undefined, orderStatus: 3 }
    await flush()
    assert.equal(state.canAddExtra, false)
  })
}
