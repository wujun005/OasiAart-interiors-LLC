import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { compileScript, parse } from '@vue/compiler-sfc';
import ts from 'typescript';
import * as Vue from 'vue';

const filename = '../src/modules/admin/pages/home/index.vue';
const view = parse(readFileSync(new URL(filename, import.meta.url), 'utf8'), { filename }).descriptor;
const script = compileScript(view, { id: 'dashboard-access' });
const compiled = ts.transpileModule(script.content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

async function dashboard(grants) {
  const requests = [], links = [], exports = {};
  const request = key => async params => { requests.push({ key, params }); return { total: 5 }; };
  const bindings = {
    vue: Vue,
    'vue-i18n': { useI18n: () => ({ locale: Vue.ref('en'), t: key => key }) },
    'vue-router': { useRoute: () => ({ query: {} }), useRouter: () => ({ push: value => links.push(value) }) },
    '@/modules/admin/utils/menuPermission': {
      resolveAllowedAdminPath: path => grants.includes(path) ? path : '/admin/overview',
    },
    '@/modules/admin/api/order': { page: request('orders') },
    '@/modules/admin/api/spu': { page: request('services') },
    '@/modules/admin/api/user': { getPage: request('platform') },
    '@/modules/admin/api/supplierWorkbench': { onboardingPage: request('onboarding') },
    '@element-plus/icons-vue': {}, '@/assets/images/admin/operations-command-center.webp': {},
  };
  runInNewContext(compiled, { exports, console, require: name => bindings[name] });
  const state = exports.default.setup({}, { expose() {} });
  await Vue.nextTick();
  return { state, requests, links };
}

test('overview alone and sibling account menus never authorize platform requests or links', async () => {
  const { state, requests, links } = await dashboard(['/admin/overview', '/admin/users/suppliers', '/admin/customers']);
  assert.equal(requests.length, 0);
  assert.equal(state.metrics.value.some(item => item.path), false);
  assert.equal(state.quickEntries.value.length, 0);
  assert.equal(state.pendingOnboarding.value, null);
  state.goTo('/admin/products');
  state.goTo('/admin/orders');
  state.openPendingSuppliers();
  assert.equal(links.length, 0);
});

test('dashboard requests and displays only the exact pages granted', async () => {
  for (const [path, expectedRequest] of [
    ['/admin/products', 'services'], ['/admin/users/platform', 'platform'],
    ['/admin/basic/categories', null], ['/admin/orders', 'orders'],
  ]) {
    const { state, requests } = await dashboard([path]);
    assert.deepEqual(requests.map(r => r.key), expectedRequest ? [expectedRequest] : []);
    if (expectedRequest === 'platform') assert.equal(requests[0].params.accountKind, 'platform');
    assert.deepEqual(Array.from(state.quickEntries.value, item => item.path), [path]);
    assert.deepEqual(Array.from(state.metrics.value, item => item.path).filter(Boolean), expectedRequest ? [path] : []);
  }
});

test('only supplier management unlocks pending supplier reviews', async () => {
  const { state, requests, links } = await dashboard(['/admin/basic/suppliers']);
  assert.deepEqual(requests.map(r => r.key), ['onboarding']);
  assert.equal(state.pendingOnboarding.value, 5);
  state.openPendingSuppliers();
  assert.equal(links[0].path, '/admin/basic/suppliers');
});
