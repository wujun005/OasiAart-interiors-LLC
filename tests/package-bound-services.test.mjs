import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { parse, compileScript } from '@vue/compiler-sfc';
import ts from 'typescript';
import * as Vue from 'vue';

const filename = 'src/modules/client/components/PackageShowcase.vue';
const source = readFileSync(new URL(`../${filename}`, import.meta.url), 'utf8');
const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 };
function loadBindings(file) {
  const exports = {};
  const content = readFileSync(new URL(file, import.meta.url), 'utf8');
  runInNewContext(ts.transpileModule(content, { compilerOptions }).outputText, { exports });
  return exports;
}
const packageVisitExports = loadBindings('../src/modules/client/utils/package-visits.ts');
const localeExports = loadBindings('../src/modules/client/locales/supported.ts');
const { descriptor, errors } = parse(source, { filename });
assert.deepEqual(errors, []);
const code = ts.transpileModule(compileScript(descriptor, { id: 'bound-services' }).content, {
  compilerOptions,
}).outputText;
const renderer = Vue.createRenderer({
  createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
  insert() {}, remove() {}, setText() {}, setElementText() {}, patchProp() {},
  parentNode: () => null, nextSibling: () => null,
});
const plain = (value) => JSON.parse(JSON.stringify(value));

async function harness(t, { cardCount = 1 } = {}) {
  const locale = Vue.ref('en');
  let catalogCalls = 0;
  const exports = {};
  const bindings = [
    { spuId: 1, nameI18n: { en: '<b>Cleaning</b>', zh: '居家清洁' } },
    { spuId: 2, nameI18n: { en: 'AC maintenance', zh: '空调保养' } },
  ];
  runInNewContext(code, {
    exports, console,
    getComputedStyle: (grid) => ({ columnGap: grid.columnGap || '0px', direction: grid.direction || 'ltr' }),
    require(name) {
      if (name === 'vue') return Vue;
      if (name === 'vue-i18n') return { useI18n: () => ({ locale, t: (key, params) => {
        if (params?.count != null) return String(params.count);
        if (params?.price != null) return String(params.price);
        if (key === 'client.home.packages.serviceIncluded') return 'Included';
        if (key === 'client.home.packages.serviceFirstVisit') return 'Included on Visit 1';
        return `Service ${params?.index || ''}`.trim();
      } }) };
      if (name === '@/modules/client/utils/biz-tag') return { bizTagLabels: () => [] };
      if (name === '@/modules/client/utils/package-visits') return packageVisitExports;
      if (name === '@/modules/client/locales/supported') return localeExports;
      if (name === '@/modules/client/api') return {
        packageCatalog: async () => {
          catalogCalls += 1;
          return [{ categoryId: 1, nameI18n: { en: 'Home', zh: '家居' }, packages: Array.from(
            { length: cardCount },
            (_, index) => ({ id: 8 + index, displaySalePrice: 100, nameI18n: { en: 'Care plan' }, spus: bindings }),
          ) }];
        },
      };
      throw new Error(`Unexpected dependency: ${name}`);
    },
  });
  const app = renderer.createApp({ ...exports.default, render: () => null });
  const instance = app.mount({});
  t.after(() => app.unmount());
  await Vue.nextTick();
  await Vue.nextTick();
  return { state: instance.$.setupState, locale, catalogCalls: () => catalogCalls };
}

test('catalog cards show bound service names and locale changes reuse the loaded catalog', async (t) => {
  const { state, locale, catalogCalls } = await harness(t);
  assert.deepEqual(plain(state.groups[0].cards[0].services.map((service) => service.name)), ['Cleaning', 'AC maintenance']);
  locale.value = 'zh';
  await Vue.nextTick();
  assert.deepEqual(plain(state.groups[0].cards[0].services.map((service) => service.name)), ['居家清洁', '空调保养']);
  assert.equal(catalogCalls(), 1);
});

test('bound services deduplicate IDs, keep different services with the same name and support legacy items', async (t) => {
  const { state } = await harness(t);
  const services = state.boundServices({ items: [
    { spuId: 1, skuId: 11, spuNameI18n: { en: '<p>Cleaning</p>' } },
    { spuId: 1, skuId: 12, spuNameI18n: { en: 'Cleaning' } },
    { spuId: 2, spuNameI18n: { en: 'Cleaning' } },
    { spuNameI18n: { en: '<b>AC</b>' } },
    { spuNameI18n: { en: 'AC' } },
  ] });
  assert.deepEqual(plain(services), [
    { key: 'spu:1', name: 'Cleaning' }, { key: 'spu:2', name: 'Cleaning' }, { key: 'name:AC', name: 'AC' },
  ]);
});

test('missing service names use a readable fallback and malformed collections do not break cards', async (t) => {
  const { state } = await harness(t);
  for (const item of [{}, { spus: null }, { items: {} }, { spus: [null] }]) {
    assert.deepEqual(plain(state.boundServices(item)), []);
  }
  assert.deepEqual(plain(state.boundServices({ spus: [{ spuId: 4 }] })), [{ key: 'spu:4', name: 'Service 1' }]);
});

const fakeGrid = ({ clientWidth, scrollWidth, scrollLeft = 0, cardWidth = 280, columnGap = '20px', direction = 'ltr' }) => {
  const calls = [];
  const grid = {
    clientWidth,
    scrollWidth,
    scrollLeft,
    columnGap,
    direction,
    querySelector: () => ({ getBoundingClientRect: () => ({ width: cardWidth }) }),
    scrollBy(options) {
      calls.push(plain(options));
      const maxOffset = grid.scrollWidth - grid.clientWidth;
      const offset = grid.scrollLeft + options.left;
      grid.scrollLeft = direction === 'rtl' ? Math.max(-maxOffset, Math.min(0, offset))
        : Math.max(0, Math.min(maxOffset, offset));
    },
    scrollTo(options) { grid.scrollLeft = options.left; },
  };
  return { grid, calls };
};

test('package navigation tracks start, middle, end and absent overflow with a one-pixel tolerance', async (t) => {
  const { state } = await harness(t, { cardCount: 3 });
  const { grid } = fakeGrid({ clientWidth: 600, scrollWidth: 1000 });
  state.gridRef = grid;
  const expectNavigation = (overflow, previous, next) => {
    state.updateScrollState();
    assert.deepEqual([state.hasOverflow, state.canScrollPrevious, state.canScrollNext], [overflow, previous, next]);
  };
  expectNavigation(true, false, true);
  grid.scrollLeft = 0.5;
  expectNavigation(true, false, true);
  grid.scrollLeft = 150;
  expectNavigation(true, true, true);
  grid.scrollLeft = 399.5;
  expectNavigation(true, true, false);
  grid.scrollLeft = 400;
  expectNavigation(true, true, false);
  grid.scrollWidth = 600.5;
  grid.scrollLeft = 0;
  expectNavigation(false, false, false);
  grid.scrollWidth = 500;
  expectNavigation(false, false, false);
  state.gridRef = null;
  expectNavigation(false, false, false);
});

test('RTL home carousel starts at the right edge and can return after moving left', async (t) => {
  const { state } = await harness(t, { cardCount: 2 });
  const { grid, calls } = fakeGrid({ clientWidth: 340, scrollWidth: 560, direction: 'rtl' });
  state.gridRef = grid;
  state.updateScrollState();
  assert.deepEqual([state.canScrollPrevious, state.canScrollNext], [false, true]);

  state.scrollPackages(1);
  state.updateScrollState();
  assert.equal(calls[0].left, -300);
  assert.deepEqual([state.canScrollPrevious, state.canScrollNext], [true, false]);

  state.scrollPackages(-1);
  state.updateScrollState();
  assert.equal(calls[1].left, 300);
  assert.deepEqual([state.canScrollPrevious, state.canScrollNext], [false, true]);
});

test('package navigation moves one card plus the measured gap in either direction, including two cards in a narrow viewport', async (t) => {
  for (const dimensions of [
    { cardCount: 2, clientWidth: 340, scrollWidth: 562.5, cardWidth: 272.5, columnGap: '17.5px', step: 290 },
    { cardCount: 3, clientWidth: 720, scrollWidth: 900, cardWidth: 232, columnGap: '16.5px', step: 248.5 },
  ]) {
    const { state } = await harness(t, { cardCount: dimensions.cardCount });
    const { grid, calls } = fakeGrid(dimensions);
    state.gridRef = grid;
    state.updateScrollState();
    assert.equal(state.activeGroup.cards.length, dimensions.cardCount);
    assert.equal(state.hasOverflow, true);
    assert.equal(state.canScrollNext, true);
    state.scrollPackages(1);
    state.updateScrollState();
    assert.equal(state.canScrollPrevious, true);
    state.scrollPackages(-1);
    assert.deepEqual(calls, [
      { left: dimensions.step, behavior: 'smooth' },
      { left: -dimensions.step, behavior: 'smooth' },
    ]);
    assert.equal(grid.scrollLeft, 0);
  }
});

test('package cards count shared visits once and do not repeat the scroll instruction', async (t) => {
  assert.doesNotMatch(source, /packages__scroll-hint|scrollHint/);
  const { state } = await harness(t);
  const card = state.toCard({
    id: 4,
    displaySalePrice: 400,
    redeemTimes: 5,
    nameI18n: { en: 'Home Cleaning & AC - 4 Visits' },
    items: [
      { spuId: 1, redeemTimes: 4, spuNameI18n: { en: 'Home Cleaning' } },
      { spuId: 2, redeemTimes: 1, spuNameI18n: { en: 'AC Cleaning' } },
    ],
  }, 'Home', 0);
  assert.equal(card.visits, '4');
  assert.equal(card.visitCount, 4);
  const listed = state.toCard({
    id: 38,
    displaySalePrice: 400,
    redeemTimes: 5,
    items: [],
    nameI18n: { en: 'Home Cleaning + AC - 4 Visits' },
  }, 'Home', 0);
  assert.equal(listed.visits, '4');
  assert.equal(listed.visitCount, 4);
});

test('two services with two shared visits show both visits and the correct price per visit', async (t) => {
  const { state } = await harness(t);
  const card = state.toCard({
    id: 11, displaySalePrice: 240, visitNumber: 2, redeemTimes: 2,
    packageName: 'Massage + Maid', items: [], spus: [{ spuId: 7 }, { spuId: 8 }],
  }, 'Home', 0);
  assert.equal(card.visitCount, 2);
  assert.equal(card.perVisit, '120.00');
  assert.deepEqual(plain(card.services.map(({ detail }) => detail)), ['2', '2']);
});

test('catalog bundles use a different photo for each service and combine single redemptions', async (t) => {
  const { state } = await harness(t);
  const item = {
    id: 11,
    displaySalePrice: 230,
    redeemTimes: 2,
    nameI18n: { en: 'Deep Cleaning + AC — 1 Visit Each' },
    imageUrls: ['cover.webp'],
    spus: [
      { spuId: 1, nameI18n: { en: 'Deep Cleaning' }, imageUrls: ['shared.webp', 'cleaning.webp'] },
      { spuId: 2, nameI18n: { en: 'AC Cleaning' }, imageUrls: ['shared.webp'] },
    ],
  };
  const card = state.toCard(item, 'Home', 0);
  assert.equal(card.bundle, true);
  assert.equal(card.visitCount, 1);
  assert.deepEqual(plain(card.images), ['cleaning.webp', 'shared.webp']);
  assert.deepEqual(plain(card.services.map(({ detail }) => detail)), ['Included', 'Included']);

  const conflicting = state.toCard({ ...item, items: [{ spuId: 1, redeemTimes: 3 }] }, 'Home', 0);
  assert.equal(conflicting.visitCount, 3);
  const named = state.toCard({ ...item, nameI18n: { en: 'Deep Cleaning + AC — 2 Visits' } }, 'Home', 0);
  assert.equal(named.visitCount, 2);
});

test('duplicate service photos fall back to the package cover and rows use only known redemption counts', async (t) => {
  const { state } = await harness(t);
  const item = {
    id: 12,
    displaySalePrice: 400,
    redeemTimes: 5,
    nameI18n: { en: 'Home Cleaning + AC — 4 Visits' },
    imageUrls: ['cover.webp'],
    spus: [
      { spuId: 1, nameI18n: { en: 'Home Cleaning' }, imageUrls: ['shared.webp'] },
      { spuId: 2, nameI18n: { en: 'AC Cleaning' }, imageUrls: ['shared.webp'] },
    ],
  };
  const listed = state.toCard(item, 'Home', 0);
  assert.deepEqual(plain(listed.images), ['cover.webp']);
  assert.equal(listed.visitCount, 4);
  assert.deepEqual(plain(listed.services.map(({ detail }) => detail)), ['Included', 'Included']);

  const detailed = state.toCard({
    ...item,
    items: [{ spuId: 2, redeemTimes: 1 }, { spuId: 1, redeemTimes: 4 }],
  }, 'Home', 0);
  assert.deepEqual(plain(detailed.services.map(({ detail }) => detail)), ['4', 'Included on Visit 1']);
});
