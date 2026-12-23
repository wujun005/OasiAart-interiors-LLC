import { tabbyUtilsExports } from './support/client-checkout.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { compileScript, compileStyle, compileTemplate, parse } from '@vue/compiler-sfc';
import ts from 'typescript';
import * as Vue from 'vue';

// Run the real order-detail component and shared availability intersection against
// local boundaries. No orders, addresses, bookings, or payments are sent to a server.
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const plain = (value) => JSON.parse(JSON.stringify(value));
const transpile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;
const load = (source, require = () => { throw new Error('Unexpected dependency'); }) => {
  const exports = {};
  runInNewContext(transpile(source), { exports, require });
  return exports;
};
const filename = 'src/modules/client/components/ClientOrderDetailView.vue';
const { descriptor, errors } = parse(read(filename), { filename });
assert.deepEqual(errors, []);
const script = compileScript(descriptor, { id: 'package-followup-booking' });
const code = transpile(script.content);
const dates = load(read('src/modules/client/utils/order-date-time.ts'));
const locales = load(read('src/modules/client/locales/supported.ts'));
const fulfillment = load(read('src/modules/client/utils/customer-fulfillment.ts'));
const requireLocale = (name) => {
  assert.equal(name, '@/modules/client/locales/supported');
  return locales;
};
const localization = load(read('src/modules/client/utils/order-localization.ts'), (name) =>
  name === '@/modules/client/utils/customer-fulfillment' ? fulfillment : requireLocale(name));
const addons = load(read('src/modules/client/utils/order-addons.ts'), requireLocale);
const orderListPage = load(read('src/modules/client/utils/order-list-page.ts'));
const visitProgress = load(read('src/modules/client/utils/package-visit-progress.ts'));
const availabilityCode = read('src/modules/client/utils/package-booking-times.ts');
const futureDate = '2099-01-01';
const slots = [
  { time: '09:00', timeRange: 7, available: true },
  { time: '10:00', timeRange: 8, available: true },
];
const packageOrder = () => ({
  orderId: 42, orderNo: 'PK-42', orderType: 2, orderStatus: 1,
  packageId: 12, packageNameI18n: { en: 'Home care', zh: '居家套餐' },
  email: 'customer@example.test', validUntil: '2099-12-31',
  packageItems: [
    { bindType: 1, skuId: null, spuId: 7, spuNameI18n: { en: 'Cleaning', zh: '清洁' }, redeemTimes: 3, occupiedTimes: 1, remainingTimes: 2,
      serviceAddress: 'Cleaning Street', building: 'Villa 1', roomNo: 'A' },
    { bindType: 2, skuId: 302, spuId: 8, spuNameI18n: { en: 'AC service', zh: '空调服务' }, redeemTimes: 2, occupiedTimes: 1, remainingTimes: 1,
      serviceAddress: 'AC Street', building: 'Tower 2', roomNo: 'B' },
    { bindType: 2, skuId: 303, spuId: 9, spuNameI18n: { en: 'Used service' }, redeemTimes: 1, occupiedTimes: 1, remainingTimes: 0 },
  ],
  packageSnapshot: { items: [
    { bindType: 1, skuId: null, spuId: 7, chosenSkuId: 201, specs: [
      { specTypeNameI18n: { en: 'Home size' }, specValueNameI18n: { en: '2 bedrooms' } },
    ] },
    { bindType: 2, skuId: 302, spuId: 8, specs: [
      { specTypeNameI18n: { en: 'Units' }, specValueNameI18n: { en: '2 units' } },
    ] },
  ] },
  fulfillmentList: [],
});
const flush = async () => {
  for (let count = 0; count < 25; count += 1) await Promise.resolve();
  await Vue.nextTick();
};
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const renderer = Vue.createRenderer({
  createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
  insert() {}, remove() {}, setText() {}, setElementText() {}, patchProp() {},
  parentNode: () => null, nextSibling: () => null, insertStaticContent: () => [{}, {}],
});

async function harness(t, overrides = {}) {
  const calls = { availability: [], bookings: [], savedAddresses: 0, messages: [], errors: [], detail: [] };
  const route = Vue.reactive({ params: { orderNo: 'PK-42' }, query: {} });
  const locale = Vue.ref('en');
  const controls = {
    order: overrides.order || packageOrder(),
    readDetail: overrides.readDetail || (() => controls.order),
    availability: overrides.availability || (async ({ spuId }) =>
      spuId === 8 ? [slots[0], { ...slots[1], available: false }] : slots),
    fulfill: overrides.fulfill || (async () => 'PK-42-SPU7-N2, PK-42-SKU302-N2'),
  };
  const api = {
    getClientOrderDetail: async (orderNo) => { calls.detail.push(orderNo); return plain(await controls.readDetail(orderNo)); },
    getClientProfile: async () => ({ email: 'customer@example.test' }),
    getAvailableSelectTime: async (params) => { calls.availability.push(plain(params)); return controls.availability(params); },
    getClientAddressList: async () => { calls.savedAddresses += 1; return []; },
    fulfillPackageOrder: async (params) => { calls.bookings.push(plain(params)); return controls.fulfill(params); },
    getRefundReasons: async () => [],
    checkOrderRefund: overrides.checkRefund,
    getOrderRefundAmount: overrides.refundAmount,
    requestOrderRefund: overrides.requestRefund,
  };
  const availability = load(availabilityCode, (name) => {
    assert.equal(name, '@/modules/client/api');
    return api;
  });
  const exports = {};
  runInNewContext(code, {
    exports,
    console: { error: (...args) => calls.errors.push(args), warn() {} },
    require(name) {
      if (name === 'vue') return Vue;
      if (name === 'vue-i18n') return { useI18n: () => ({ locale, t: (key) => key }) };
      if (name === 'vue-router') return {
        useRoute: () => route,
        useRouter: () => ({ push: async () => {}, replace: async () => {} }),
      };
      if (name === 'element-plus') return { ElMessage: Object.fromEntries(
        ['warning', 'success', 'error'].map((kind) => [kind, (message) => calls.messages.push({ kind, message })]),
      ) };
      if (name.startsWith('element-plus/es/locale/')) return {};
      if (name === '@/modules/client/api') return api;
      if (name === '@/modules/client/composables/useCart') return { useCart: () => ({ cartCount: Vue.ref(0), refreshCart: async () => {} }) };
      if (name === '@/modules/client/utils/package-booking-times') return availability;
      if (name === '@/modules/client/utils/package-visit-progress') return visitProgress;
      if (name === '@/modules/client/utils/customer-fulfillment') return fulfillment;
      if (name === '@/modules/client/locales/supported') return locales;
      if (name === '@/modules/client/utils/order-date-time') return dates;
      if (name === '@/modules/client/utils/tabby-checkout') return tabbyUtilsExports;
      if (name === '@/modules/client/utils/order-localization') return localization;
      if (name === '@/modules/client/utils/order-addons') return addons;
      if (name === '@/modules/client/utils/zero-price') return load(read('src/modules/client/utils/zero-price.ts'));
      if (name === '@/modules/client/utils/order-list-page') return orderListPage;
      if (name === '@/modules/client/utils/richText') return { normalizeRichTextHtml: (value) => value || '' };
      if (name.endsWith('.vue') || name.endsWith('.png')) return {};
      throw new Error(`Unexpected component dependency: ${name}`);
    },
  });
  const app = renderer.createApp({ ...exports.default, render: () => null }, { mobile: overrides.mobile ?? true });
  const instance = app.mount({});
  t.after(() => app.unmount());
  await flush();
  return { state: instance.$.setupState, route, locale, controls, calls };
}

async function chooseDate(state, date = futureDate) {
  await state.openBookVisit();
  state.bookForm.serviceDate = date;
  await flush();
}

test('regular booking keeps localized arrival status without the arrival time', async (t) => {
  for (const [mobile, language, label] of [
    [false, 'zh-CN', '已到达'], [true, 'en', 'Arrived'], [true, 'ar-AE', 'تم الوصول'],
  ]) {
    const { state, locale } = await harness(t, { mobile, order: {
      orderNo: 'PK-42', orderType: 1, orderStatus: 1, paymentStatus: 1,
      supplierId: 98123, supplierName: 'Example Dispatch',
      supplierServiceStatus: '1',
      supplierServiceStatusI18n: { en: 'Example Dispatch arrived', zh: '供应商已到达', ar: 'وصل مقدم الخدمة' },
      supplierDepartTime: '2099-01-01T09:01:00', supplierArriveTime: '2099-01-01T09:25:00',
    } });
    locale.value = language;
    assert.equal(state.statusText, label);
    assert.match(state.statusBoxTitle, new RegExp(label));
    assert.equal(state.displayedProgressIndex, 3);
    assert.equal(state.displayedProgressSteps[3].label, label);
    assert.equal(state.displayedProgressSteps[3].time, '');
    assert.equal(state.canRescheduleRegularOrder, false);
  }
  const { state } = await harness(t, { order: {
    orderNo: 'PK-42', orderType: 1, orderStatus: 1, paymentStatus: 1,
    supplierServiceStatus: 0, serviceStarted: true,
  } });
  assert.equal(state.canRescheduleRegularOrder, false);
});

test('package visits show completion time while keeping statuses and reschedule limits', async (t) => {
  const order = packageOrder();
  const arrival = '2099-01-01T09:25:00';
  order.packageView = { fulfillmentList: [
    { fulfillmentNo: 'PK-42-SPU7-N1', spuId: 7, scheduleStatus: 1, serviceStatus: 1,
      supplierName: 'Example Dispatch', serviceStatusI18n: { en: 'Example Dispatch arrived' }, arriveTime: arrival,
      suppliers: [
        { supplierId: 98123, supplierName: 'Example Dispatch', serviceStatus: 1,
          departTime: '2099-01-01T09:05:00', arriveTime: '2099-01-01T09:24:00' },
        { supplierId: 98567, supplierName: 'Second Dispatch', serviceStatus: 1,
          departTime: '2099-01-01T09:15:00', arriveTime: '2099-01-01T09:27:00' },
      ] },
    { fulfillmentNo: 'PK-42-SPU7-N2', spuId: 7, scheduleStatus: 1, serviceStatus: 0, serviceStarted: true },
    { fulfillmentNo: 'PK-42-SPU7-N3', spuId: 7, scheduleStatus: 1, serviceStatus: 0,
      suppliers: [{ supplierId: 98123, serviceStatus: 3, departTime: '2099-01-01T09:05:00' }] },
    { fulfillmentNo: 'PK-42-SPU7-N4', spuId: 7, scheduleStatus: 2, serviceStatus: 1,
      scheduleStatusI18n: { en: 'Example Dispatch cancelled' },
      cancelTime: '2099-01-01T09:30:00', cancelReason: 'Example Dispatch request' },
    { fulfillmentNo: 'PK-42-SPU7-N5', spuId: 7, scheduleStatus: 1, serviceStatus: 1,
      suppliers: [{ serviceStatus: 1, arriveTime: arrival }, { serviceStatus: 1 }] },
    { fulfillmentNo: 'PK-42-SPU7-N6', spuId: 7, scheduleStatus: 1, serviceStatus: 2,
      serviceDateTime: '2099-01-01T09:00:00', departTime: '2099-01-01T08:55:00', arriveTime: arrival,
      suppliers: [
        { serviceStatus: 2, completeTime: '2099-01-01T10:30:00' },
        { serviceStatus: 2, completeTime: '2099-01-01T10:40:00' },
      ] },
  ] };
  const { state } = await harness(t, { order });
  const [arrived, redacted, legacy, cancelled, missingTime, completed] = state.packageFulfillmentViews;
  assert.equal(arrived.statusText, 'Arrived');
  assert.equal(arrived.completedAtText, '');
  assert.equal(redacted.statusText, 'Not started');
  assert.equal(redacted.canReschedule, false);
  assert.equal(legacy.canReschedule, false);
  assert.equal(legacy.completedAtText, '');
  assert.equal(cancelled.statusText, 'Cancelled');
  assert.match(cancelled.cancelTimeText, /9:30/);
  assert.equal(missingTime.completedAtText, '');
  assert.equal(completed.statusText, 'Service completed');
  assert.match(completed.scheduleText, /9:00 AM/);
  assert.match(completed.completedAtText, /10:40 AM/);
  assert.doesNotMatch(JSON.stringify(state.packageFulfillmentViews), /8:55|9:15|9:25|9:27/);
  assert.doesNotMatch(JSON.stringify(state.packageFulfillmentViews), /Dispatch|98123|98567|supplier/i);
  assert.doesNotMatch(descriptor.template.content, /visit\.supplier|Service providers/);
});

test('cancellation opens its confirmation with the quoted refund without submitting it', async (t) => {
  const calls = [];
  const { state } = await harness(t, {
    checkRefund: async (orderNo) => { calls.push(['check', orderNo]); return { canRefund: true }; },
    refundAmount: async (orderNo) => { calls.push(['quote', orderNo]); return { refundAmount: 93.50, handlingFee: 6.50 }; },
    requestRefund: async () => { calls.push(['submit']); },
  });
  // A package-wide refund check is only relevant when requesting a cancellation quote.
  assert.deepEqual(calls, []);
  await state.cancelFromManage();

  assert.equal(state.cancelDialogVisible, true);
  assert.match(state.cancelForm.amountText, /93\.50/);
  assert.match(state.cancelForm.handlingFeeText, /6\.50/);
  assert.deepEqual(calls, [['check', 'PK-42'], ['quote', 'PK-42']]);
});

test('a refund quote arriving after navigation cannot reopen the cancellation dialog', async (t) => {
  const quote = deferred();
  const { state, route } = await harness(t, {
    checkRefund: async () => ({ canRefund: true }),
    refundAmount: () => quote.promise,
  });
  const pending = state.cancelFromManage();
  await flush();
  route.params.orderNo = 'PK-43';
  quote.resolve({ refundAmount: 93.50, handlingFee: 6.50 });
  await pending;

  assert.equal(state.cancelDialogVisible, false);
});

test('the follow-up dialog compiles with a read-only service list and per-service locked addresses', () => {
  const template = compileTemplate({ source: descriptor.template.content, filename, id: 'package-followup-booking', compilerOptions: { bindingMetadata: script.bindings } });
  assert.deepEqual(template.errors, []);
  for (const style of descriptor.styles) {
    const result = compileStyle({ source: style.content, filename, id: 'package-followup-booking', scoped: style.scoped, preprocessLang: style.lang });
    assert.deepEqual(result.errors, []);
  }
  assert.match(descriptor.template.content, /v-for="item in packageBookableServices"/);
  assert.match(descriptor.template.content, /item\.lockedAddress/);
  assert.doesNotMatch(descriptor.template.content, /bookForm\.skuId|selectedBookService/);
});

test('SPU quotas with null sku IDs and fixed SKUs both book once; exhausted services are skipped', async (t) => {
  const { state, calls } = await harness(t);
  assert.equal(state.canBookPackageVisit, true);
  assert.deepEqual(plain(state.packageBookableServices.map((item) => item.name)), ['Cleaning', 'AC service']);
  assert.equal(state.packageBookableServices[0].spec, 'Home size: 2 bedrooms');
  await chooseDate(state);
  assert.deepEqual(calls.availability, [
    { spuId: 7, serviceTime: futureDate, orderNo: 'PK-42', packageId: 12 },
    { spuId: 8, serviceTime: futureDate, orderNo: 'PK-42', packageId: 12 },
  ]);
  assert.deepEqual(plain(state.bookTimeOptions), [slots[0]]);
  state.bookForm.timeRange = 7;
  await state.submitBookVisit();
  assert.deepEqual(calls.bookings, [{ orderNo: 'PK-42', serviceDate: futureDate, timeRange: 7 }]);
  assert.equal(calls.savedAddresses, 0);
});

test('PC and H5 show a two-of-three package in progress and keep its next visit bookable', async (t) => {
  const order = packageOrder();
  order.packageItems = [{ ...order.packageItems[0], occupiedTimes: 2, remainingTimes: 1, completedTimes: 2 }];
  order.fulfillmentList = [1, 2].map((sequence) => ({
    fulfillmentNo: 'PK-42-SPU7-N' + sequence, spuId: 7, seqNo: sequence, scheduleStatus: 1, serviceStatus: 2,
  }));
  for (const mobile of [false, true]) {
    const { state } = await harness(t, { order, mobile });
    assert.equal(state.statusText, 'Package in progress');
    assert.equal(state.displayedProgressIndex, 1);
    assert.equal(state.packageVisitTotalText, '2 of 3 visits completed.');
    assert.equal(state.packageFulfillmentViews[0].statusText, 'Service completed');
    assert.equal(state.visitStepLabel(state.packageVisitPlan.rounds[2]), 'To be scheduled');
    assert.equal(state.canBookPackageVisit, true);
    assert.equal(state.scheduleVisitLabel, 'Schedule Visit 3');
  }
});

test('PC and H5 cap the timeline at the snapshot count and consume cancelled visits before applying the 21h rule', async (t) => {
  const order = packageOrder();
  order.visitNumber = 6;
  order.packageSnapshot.visitNumber = 3;
  order.remainingTimes = 1;
  order.packageItems = order.packageItems.slice(0, 2);
  order.fulfillmentList = [
    { fulfillmentNo: 'PK-42-SPU7-N1', spuId: 7, seqNo: 1, scheduleStatus: 2 },
    { fulfillmentNo: 'PK-42-SPU7-N2', spuId: 7, seqNo: 2, scheduleStatus: 1, serviceStatus: 2 },
    { fulfillmentNo: 'PK-42-SPU7-N4', spuId: 7, seqNo: 4, scheduleStatus: 2 },
  ];
  for (const mobile of [false, true]) {
    const { state } = await harness(t, { order, mobile });
    assert.equal(state.packageVisitPlan.total, 3);
    assert.equal(state.packageVisitPlan.available, 1);
    assert.equal(state.packageFulfillmentViews[2].visitLabel, 'Package visit');
    assert.equal(state.packageFulfillmentViews[2].statusText, 'Cancelled');
    assert.equal(state.scheduleVisitLabel, 'Schedule Visit 3');
    assert.equal(state.bookLeadHours, 21);
    assert.equal(state.canBookPackageVisit, true);
    const closed = { ...order, orderStatus: 2, remainingTimes: 0, canFulfill: false };
    const result = await harness(t, { order: closed, mobile });
    assert.equal(result.state.statusText, 'Package completed');
    assert.equal(result.state.packageVisitPlan.next, null);
    assert.equal(result.state.canBookPackageVisit, false);
  }
});

test('returned credits retain the original lead time and the cancellation prompt uses the visible visit number', async (t) => {
  const order = packageOrder();
  order.visitNumber = 3;
  order.packageItems = [order.packageItems[0]];
  order.remainingTimes = 3;
  order.fulfillmentList = [{ fulfillmentNo: 'PK-42-SPU7-N1', spuId: 7, seqNo: 1, scheduleStatus: 2 }];
  const { state } = await harness(t, { order });
  assert.equal(state.packageVisitPlan.next, 1);
  assert.equal(state.bookLeadHours, 21);
  const followup = { ...order, remainingTimes: 0, fulfillmentList: [
    ...order.fulfillmentList,
    ...[2, 3, 4].map((seqNo) => ({
      fulfillmentNo: 'PK-42-SPU7-N' + seqNo, spuId: 7, seqNo, scheduleStatus: 1, serviceStatus: seqNo < 4 ? 2 : 0,
    })),
  ] };
  const { state: full } = await harness(t, { order: followup });
  assert.equal(full.packageVisitPlan.total, 3);
  assert.equal(full.packageVisitPlan.completed, 2);
  assert.equal(full.packageVisitPlan.scheduled, 1);
  assert.equal(full.packageFulfillmentViews[3].visitLabel, 'Visit 3');
  full.cancelVisit(full.packageFulfillmentViews[3]);
  assert.equal(full.cancelVisitCopy.title, 'Cancel Visit 3?');
  assert.match(full.cancelVisitCopy.remaining, /counts as used/);
  assert.equal(full.cancelVisitTarget.fulfillmentNo, 'PK-42-SPU7-N4');
});

test('PC and H5 show cancelled counts in all three languages and no phantom pending visits without a history', async (t) => {
  for (const mobile of [false, true]) {
    const order = { ...packageOrder(), orderStatus: 2, visitNumber: 3, cancelledTimes: 1, canFulfill: false };
    order.packageItems = order.packageItems.slice(0, 2).map((item) => ({
      ...item, completedTimes: 2, cancelledTimes: 1, remainingTimes: 0, occupiedTimes: 3, inProgressTimes: 0,
    }));
    const { state, locale } = await harness(t, { order, mobile });
    assert.equal(state.statusText, 'Package completed');
    assert.equal(state.packageVisitTotalText, '3 total · 2 completed · 1 cancelled');
    assert.equal(state.showPackageVisitTrack, false);
    assert.equal(state.canBookPackageVisit, false);
    assert.equal(state.packagePreviousVisitOpen, false);
    assert.match(state.packageServiceSummaries[0].timesText, /visitCancelled/);
    locale.value = 'zh';
    assert.equal(state.packageVisitTotalText, '共 3 次 · 已完成 2 次 · 已取消 1 次');
    locale.value = 'ar';
    assert.equal(state.packageVisitTotalText, 'الإجمالي 3 · المكتملة 2 · الملغاة 1');
  }
});

test('sparse first-visit cancellations consume a credit and a missing open visit still blocks rebooking', async (t) => {
  const order = packageOrder();
  order.visitNumber = 3;
  order.cancelledTimes = 1;
  order.packageItems = [{
    ...order.packageItems[0], remainingTimes: undefined, occupiedTimes: undefined,
    completedTimes: 0, inProgressTimes: 0,
  }];
  const { state } = await harness(t, { order });
  assert.equal(state.canBookPackageVisit, true);
  assert.equal(state.scheduleVisitLabel, 'Schedule Visit 2');
  assert.equal(state.bookLeadHours, 21);
  assert.equal(state.showPackageVisitTrack, false);
  state.order.packageItems[0].inProgressTimes = 1;
  assert.equal(state.packagePreviousVisitOpen, true);
  assert.equal(state.canBookPackageVisit, false);
  state.order.packageItems[0].inProgressTimes = 0;
  state.order.packageItems[0].completedTimes = 1;
  assert.equal(state.scheduleVisitLabel, 'Schedule Visit 3');
  assert.equal(state.canBookPackageVisit, true);
});

test('H5 retains the cancelled visit number and offers only the remaining third visit', async (t) => {
  const order = packageOrder();
  order.packageItems = [{ ...order.packageItems[0], occupiedTimes: 2, remainingTimes: 1 }];
  order.packageView = { fulfillmentList: [
    { fulfillmentNo: 'PK-42-SPU7-N1', spuId: 7, skuId: 201, seqNo: 1, scheduleStatus: 1, serviceStatus: 2 },
    { fulfillmentNo: 'PK-42-SPU7-N2', spuId: 7, skuId: 201, seqNo: 2, scheduleStatus: 2, serviceStatus: 0 },
  ] };
  const { state } = await harness(t, { order });
  assert.equal(state.showNextVisitInActions, true);
  assert.equal(state.scheduleVisitLabel, 'Schedule Visit 3');
  assert.equal(state.packageVisitPlan.available, 1);
  assert.equal(state.visitStepLabel(state.packageVisitPlan.rounds[1]), 'Cancelled');
  assert.equal(state.packageFulfillmentViews[1].visitLabel, 'Visit 2');
  assert.equal(state.packageFulfillmentViews[1].canReschedule, false);
});

test('H5 advances from Schedule Visit 2 to Visit 3 after completion and hides the action after the last visit', async (t) => {
  const order = packageOrder();
  order.packageItems = [order.packageItems[0]];
  const history = [
    { fulfillmentNo: 'PK-42-SPU7-N1', spuId: 7, skuId: 201, seqNo: 1, scheduleStatus: 1, serviceStatus: 2 },
  ];
  order.packageView = { fulfillmentList: history };
  const { state, calls } = await harness(t, { order, fulfill: async ({ serviceDate }) => {
    const item = order.packageItems[0];
    item.remainingTimes -= 1;
    item.occupiedTimes += 1;
    order.canFulfill = item.remainingTimes > 0;
    const seqNo = history.length + 1;
    const fulfillmentNo = 'PK-42-SPU7-N' + seqNo;
    history.push({
      fulfillmentNo, spuId: 7, skuId: 201, seqNo, scheduleStatus: 1, serviceStatus: 0, serviceDate,
    });
    return fulfillmentNo;
  } });
  assert.match(descriptor.template.content, /v-for="visit in packageVisitPlan\.rounds"/);
  assert.match(descriptor.template.content, /v-if="showNextVisitInActions"[\s\S]*?\{\{ scheduleVisitLabel \}\}/);
  assert.equal(state.showNextVisitInActions, true);
  assert.equal(state.scheduleVisitLabel, 'Schedule Visit 2');
  const counts = () => {
    const { completed, scheduled, available } = state.packageVisitPlan;
    return [completed, scheduled, available];
  };
  assert.deepEqual(counts(), [1, 0, 2]);
  assert.equal(state.visitStepLabel(state.packageVisitPlan.rounds[1]), 'To be scheduled');

  await chooseDate(state);
  state.bookForm.timeRange = 7;
  await state.submitBookVisit();
  assert.equal(state.bookVisitVisible, false);
  assert.equal(state.canBookPackageVisit, false);
  assert.equal(state.showNextVisitInActions, false);
  assert.equal(state.packageVisitPlan.next, null);
  assert.deepEqual(counts(), [1, 1, 0]);
  assert.equal(state.packageFulfillmentViews.find((visit) => visit.fulfillmentNo.endsWith('-N2')).visitLabel, 'Visit 2');
  await state.openBookVisit();
  assert.equal(state.bookVisitVisible, false);
  assert.equal(calls.bookings.length, 1);

  history[1].serviceStatus = 2;
  await state.reloadCurrentOrder();
  assert.equal(state.showNextVisitInActions, true);
  assert.equal(state.scheduleVisitLabel, 'Schedule Visit 3');
  assert.deepEqual(counts(), [2, 0, 1]);

  await chooseDate(state, '2099-01-02');
  state.bookForm.timeRange = 7;
  await state.submitBookVisit();
  assert.equal(state.canBookPackageVisit, false);
  assert.equal(state.showNextVisitInActions, false);
  assert.equal(state.packageVisitPlan.next, null);
  assert.deepEqual(counts(), [2, 1, 0]);
  assert.equal(state.packageFulfillmentViews.find((visit) => visit.fulfillmentNo.endsWith('-N3')).visitLabel, 'Visit 3');
  assert.deepEqual(calls.detail, ['PK-42', 'PK-42', 'PK-42', 'PK-42']);
  assert.deepEqual(calls.bookings, [
    { orderNo: 'PK-42', serviceDate: futureDate, timeRange: 7 },
    { orderNo: 'PK-42', serviceDate: '2099-01-02', timeRange: 7 },
  ]);
});

test('H5 keeps the booked visit closed if detail refresh fails and permits refresh without booking again', async (t) => {
  const order = packageOrder();
  let reads = 0;
  const { state, calls } = await harness(t, {
    order,
    readDetail: () => {
      reads += 1;
      if (reads === 2) throw new Error('Detail temporarily unavailable');
      return order;
    },
    fulfill: async () => {
      order.packageItems[0].remainingTimes = 1;
      order.packageItems[1].remainingTimes = 0;
      return 'PK-42-SPU7-N2';
    },
  });
  await chooseDate(state);
  state.bookForm.timeRange = 7;
  await state.submitBookVisit();
  assert.equal(state.bookVisitVisible, false);
  assert.equal(state.packageVisitRefreshNeeded, true);
  assert.equal(state.canBookPackageVisit, false);
  await state.openBookVisit();
  assert.equal(state.bookVisitVisible, false);
  await state.retryPackageVisitRefresh();
  assert.equal(state.packageVisitRefreshNeeded, false);
  assert.equal(state.canBookPackageVisit, true);
  assert.equal(state.scheduleVisitLabel, 'Schedule Visit 3');
  assert.equal(calls.bookings.length, 1);
});

test('availability is deduplicated by SPU even when multiple remaining services share one SPU', async (t) => {
  const order = packageOrder();
  order.packageItems.push({ bindType: 2, skuId: 202, spuId: 7, remainingTimes: 1, spuNameI18n: { en: 'Another cleaning option' } });
  const { state, calls } = await harness(t, { order });
  await chooseDate(state);
  assert.equal(state.packageBookableServices.length, 3);
  assert.deepEqual(calls.availability.map((item) => item.spuId), [7, 8]);
});

test('fully locked services show separate addresses and never send a shared contact or address', async (t) => {
  const { state, calls } = await harness(t);
  await chooseDate(state);
  assert.deepEqual(plain(state.packageBookableServices.map((item) => item.lockedAddress)), [
    'Cleaning Street · Villa 1 · A', 'AC Street · Tower 2 · B',
  ]);
  assert.equal(state.needsBookAddress, false);
  Object.assign(state.bookForm, { firstName: 'Do not reuse', phone: '000', serviceAddress: 'Incorrect shared location' });
  state.bookForm.timeRange = 7;
  await state.submitBookVisit();
  for (const key of ['skuId', 'packageItemId', 'firstName', 'phone', 'serviceAddress', 'building', 'remark']) {
    assert.equal(key in calls.bookings[0], false, `${key} must not override per-service locks`);
  }
});

test('mixed locked and new services require a new shared address without copying another service contact', async (t) => {
  const order = packageOrder();
  delete order.packageItems[1].serviceAddress;
  delete order.packageItems[1].building;
  delete order.packageItems[1].roomNo;
  // A cancelled first visit no longer locks the service address.
  order.fulfillmentList.push({ skuId: 302, spuId: 8, scheduleStatus: 2, serviceAddress: 'Cancelled address', firstName: 'Old contact', phone: '000' });
  const { state, calls } = await harness(t, { order });
  await chooseDate(state);
  assert.equal(state.needsBookAddress, true);
  assert.equal(state.bookForm.firstName, '');
  assert.equal(state.bookForm.serviceAddress, '');
  assert.equal(state.packageBookableServices[1].lockedAddress, '');
  assert.equal(calls.savedAddresses, 1);
  state.bookForm.timeRange = 7;
  await state.submitBookVisit();
  assert.equal(calls.bookings.length, 0);
  Object.assign(state.bookForm, { firstName: 'New', lastName: 'Contact', phone: '+971500001111', serviceAddress: 'New address', building: 'New tower' });
  await state.submitBookVisit();
  assert.equal(calls.bookings[0].serviceAddress, 'New address');
  assert.equal(calls.bookings[0].firstName, 'New');
  assert.equal('skuId' in calls.bookings[0], false);
  assert.equal('packageItemId' in calls.bookings[0], false);
});

test('failed or malformed availability for any service fails closed and can be retried', async (t) => {
  for (const invalid of ['failure', 'malformed']) {
    await t.test(invalid, async (t) => {
      const { state, calls, controls } = await harness(t, { availability: async ({ spuId }) => {
        if (spuId === 8) {
          if (invalid === 'failure') throw new Error('Availability unavailable');
          return { data: slots };
        }
        return slots;
      } });
      await chooseDate(state);
      assert.equal(state.bookTimeLoading, false);
      assert.ok(state.bookTimeError);
      assert.deepEqual(plain(state.bookTimeOptions), []);
      state.bookForm.timeRange = 7;
      await state.submitBookVisit();
      assert.equal(calls.bookings.length, 0);
      controls.availability = async () => slots;
      await state.fetchBookAvailableTimes();
      assert.equal(state.bookTimeError, '');
      assert.equal(state.bookTimeOptions.length, 2);
    });
  }
});

test('a missing, unavailable or outdated slot cannot submit even when a time range is assigned', async (t) => {
  const { state, calls } = await harness(t);
  await chooseDate(state);
  state.bookForm.timeRange = 99;
  await state.submitBookVisit();
  state.bookTimeOptions = [{ ...slots[0], available: false }];
  state.bookForm.timeRange = 7;
  await state.submitBookVisit();
  state.bookTimeOptions = [slots[0]];
  state.lastBookTimeKey = 'outdated services or date';
  await state.submitBookVisit();
  assert.equal(calls.bookings.length, 0);
});

test('services with no common time slot cannot be booked', async (t) => {
  const { state, calls } = await harness(t, { availability: async ({ spuId }) =>
    spuId === 7 ? [slots[0]] : [slots[1]],
  });
  await chooseDate(state);
  assert.deepEqual(plain(state.bookTimeOptions), []);
  assert.equal(state.bookTimeReady, false);
  state.bookForm.timeRange = 7;
  await state.submitBookVisit();
  assert.equal(calls.bookings.length, 0);
});

test('a later date owns the availability state while an earlier response remains in flight', async (t) => {
  const old = deferred();
  const current = deferred();
  const { state, calls } = await harness(t, { availability: ({ serviceTime }) => serviceTime === futureDate ? old.promise : current.promise });
  await chooseDate(state);
  state.bookForm.serviceDate = '2099-01-02';
  state.bookForm.timeRange = 7;
  await state.submitBookVisit();
  assert.equal(calls.bookings.length, 0, 'pending availability blocks booking');
  old.resolve([slots[0]]);
  await flush();
  assert.deepEqual(plain(state.bookTimeOptions), []);
  assert.equal(state.bookTimeLoading, true);
  current.resolve([slots[1]]);
  await flush();
  assert.deepEqual(plain(state.bookTimeOptions), [slots[1]]);
  assert.equal(state.bookTimeLoading, false);
});

test('closing and reopening on the same date rejects the previous dialog response', async (t) => {
  const old = deferred();
  const current = deferred();
  let lookup = 0;
  const { state } = await harness(t, { availability: () => (++lookup <= 2 ? old.promise : current.promise) });
  await chooseDate(state);
  state.closeBookVisit();
  assert.equal(state.bookTimeLoading, false);
  await chooseDate(state);
  current.resolve([slots[1]]);
  await flush();
  old.resolve([slots[0]]);
  await flush();
  assert.deepEqual(plain(state.bookTimeOptions), [slots[1]]);
  assert.equal(state.bookForm.timeRange, null);
});

test('route changes close the package dialog and reject availability from the previous order', async (t) => {
  const gate = deferred();
  const { state, route, calls } = await harness(t, { availability: () => gate.promise });
  await chooseDate(state);
  route.params.orderNo = 'PK-other';
  assert.equal(state.bookVisitVisible, false);
  assert.equal(state.bookTimeLoading, false);
  gate.resolve(slots);
  await flush();
  assert.deepEqual(plain(state.bookTimeOptions), []);
  state.bookForm.timeRange = 7;
  await state.submitBookVisit();
  assert.equal(calls.bookings.length, 0);
});

test('a service becoming exhausted invalidates the previous full-service slot cache', async (t) => {
  const { state, calls } = await harness(t);
  await chooseDate(state);
  state.bookForm.timeRange = 7;
  state.order.packageItems[1].remainingTimes = 0;
  assert.equal(state.bookForm.timeRange, null);
  assert.equal(state.bookTimeLoading, true);
  await flush();
  assert.deepEqual(calls.availability.map((item) => item.spuId), [7, 8, 7]);
  assert.equal(state.packageBookableServices.length, 1);
});

test('normal service rescheduling keeps its existing single-service availability lookup', async (t) => {
  const order = { orderId: 42, orderNo: 'PK-42', orderType: 1, orderStatus: 1, spuId: 7, email: 'customer@example.test', serviceDateTime: `${futureDate} 09:00-10:00` };
  const { state, calls } = await harness(t, { order });
  state.openReschedule();
  await flush();
  assert.equal(state.isPackageOrder, false);
  assert.equal(state.rescheduleDialogVisible, true);
  assert.deepEqual(calls.availability, [{ spuId: 7, serviceTime: futureDate, orderNo: 'PK-42' }]);
  assert.equal(state.rescheduleAvailableTimeRecords.length, 2);
  assert.equal(state.bookVisitVisible, false);
});
