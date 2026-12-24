import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { compileScript, parse } from '@vue/compiler-sfc';
import TreeStore from 'element-plus/es/components/tree/src/model/tree-store.mjs';
import ts from 'typescript';
import * as Vue from 'vue';
import en from '../src/modules/admin/locales/en.ts';
import zh from '../src/modules/admin/locales/zh.ts';
import * as entry from '../src/modules/admin/utils/adminEntry.ts';
import * as groups from '../src/modules/admin/utils/adminMenuGroups.ts';
import * as actions from '../src/modules/admin/utils/admin-button-permission.ts';
import * as search from '../src/modules/admin/utils/menuSearch.ts';

const read = (path) => readFileSync(new URL('../src/modules/admin/' + path, import.meta.url), 'utf8');
const compile = (content) => ts.transpileModule(content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const filename = 'pages/user/index.vue';
const script = compile(compileScript(parse(read(filename), { filename }).descriptor, { id: 'permissions' }).content);
const messages = { zh, en };
const labels = {};
runInNewContext(compile(read('utils/adminMenuLabels.ts')), {
  exports: labels, require: () => ({ adminMessages: messages }),
});

const catalog = [
  { id: 1, name: '管理后台首页', path: '/admin', children: [
    { id: 2, path: '/admin/users', children: [
      { id: 3, path: '/admin/users/platform' },
      { id: 4, path: '/admin/users/suppliers' },
      { id: 5, path: 'btn:/admin/users:edit', name: '编辑' },
    ] },
    { id: 6, path: '/admin/basic' },
  ] },
  { id: 7, path: '/admin/account-deletions' },
  { id: 8, path: '/admin/customers' },
  { id: 9, path: '/admin/supplier-management', children: [
    { id: 10, path: '/admin/supplier-management/service-area', name: '服务区域' },
    { id: 11, path: '/admin/supplier-management/availability', name: '可用时间' },
    { id: 12, path: 'btn:/admin/supplier-management/orders:confirm' },
  ] },
];

function editor({ getAll = async () => catalog, getUserRoles = async () => [], grants = { superAdmin: true } } = {}) {
  const saved = [], errors = [], exports = {};
  const bindings = {
    vue: { ...Vue, onMounted() {} }, 'vue-router': { useRouter: () => ({}) },
    'element-plus': { ElMessage: { success() {}, error: (e) => errors.push(e) } },
    'vue-i18n': { useI18n: () => ({ t: (key) => key.split('.').reduce((obj, k) => obj[k], zh) }) },
    '@/modules/admin/stores/session': {},
    '@/modules/admin/utils/menuPermission': {
      adminMenuState: grants, hasAdminMenuAccess: path => grants.allowedPaths?.includes(path),
    },
    '@/modules/admin/utils/adminEntry': entry,
    '@/modules/admin/utils/adminMenuGroups': groups,
    '@/modules/admin/utils/adminMenuLabels': labels,
    '@/modules/admin/utils/menuSearch': search,
    '@/modules/admin/utils/admin-button-permission': actions,
    '@/modules/admin/api/user': { getAll, getUserRoles, assignUserRole: (v) => saved.push(JSON.parse(JSON.stringify(v))) },
  };
  runInNewContext(script, { exports, require: (id) => bindings[id] });
  const state = exports.default.setup({}, { expose() {} });
  const tree = Vue.markRaw(new TreeStore({
    key: 'id', defaultExpandAll: true, checkStrictly: true, props: state.permissionTreeProps,
    data: [], filterNodeMethod: state.permissionFilter,
  }));
  tree.initialize();
  state.permissionTreeRef.value = tree;
  Vue.watch(state.displayPermissionTree, (data) => tree.setData(data));
  const toggle = (id) => {
    tree.setChecked(id, !tree.getNode(id).checked, false);
    state.onPermissionCheck(tree.getNode(id).data, { checkedKeys: tree.getCheckedKeys() });
  };
  const filter = async (text) => {
    state.permissionSearch.value = text;
    await Vue.nextTick();
    // The UI tree filters asynchronously, node by node.
    await new Promise((resolve) => setImmediate(resolve));
  };
  return { state, tree, saved, errors, filter, toggle };
}

test('each additional page has bilingual labels and a distinct server ID', async () => {
  const entries = [
    '/admin/overview', '/admin/review-notices', '/admin/account-deletions',
    '/admin/account-deletions/suppliers', '/admin/supplier-management/overview',
    '/admin/suppliers', '/admin/developer/dev-config', '/admin/marketing/promotions',
  ].map((path, index) => ({ path, id: index + 1 }));
  const { state, saved, toggle } = editor({ getAll: async () => entries });
  await state.openAssignPermission({ id: 40 });
  for (const item of entries) {
    const terms = labels.menuSearchLabels(item);
    const key = labels.menuLabelKey(item);
    assert.deepEqual(Array.from(terms).slice(0, 2), [zh, en].map(locale =>
      key.split('.').reduce((object, part) => object[part], locale)));
    assert.ok(terms.every(Boolean), item.path);
  }
  toggle(4);
  await state.saveUserPermissions();
  assert.deepEqual(saved, [{ adminUserId: 40, menuIds: [4] }]);
});

test('legacy menus follow the sidebar groups without granting display-only or unrelated ancestors', async () => {
  const { state, tree, saved, toggle } = editor();
  await state.openAssignPermission({ id: 41 });
  assert.equal(state.permissionReady.value, true);
  assert.equal(tree.getNode(8).parent.data.path, '/admin/crm');
  assert.equal(tree.getNode(4).parent.data.path, '/admin/supplier-center');
  assert.equal(tree.getNode(2).parent.data.path, '/admin/system');
  assert.equal(tree.getNode(5).parent.data.id, 2);
  assert.equal(state.permissionLabel(tree.getNode(4).data), '供应商账号');
  assert.equal(state.permissionLabel(tree.getNode(8).parent.data), 'CRM 客户中心');
  assert.equal(state.permissionLabel(tree.getNode(8).data), '客户档案');
  toggle(8);
  await state.saveUserPermissions();
  assert.deepEqual(saved, [{ adminUserId: 41, menuIds: [8] }]);
});

test('selecting the platform supplier section never checks the supplier portal or user buttons', async () => {
  const { state, tree, saved, toggle } = editor();
  await state.openAssignPermission({ id: 45 });
  assert.equal(tree.getNode(9).level, 1);
  toggle(tree.getNode(4).parent.data.id);
  assert.equal(tree.getNode(4).checked, true);
  for (const id of [3, 5, 9, 10, 11]) assert.equal(tree.getNode(id).checked, false);
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds.sort((a, b) => a - b), [1, 2, 4]);
});

test('removing platform user grants cannot orphan the moved supplier account in an older catalog', async () => {
  const { state, tree, saved, toggle } = editor({ getUserRoles: async () => [
    { ...catalog[0], children: [catalog[0].children[0]] },
  ] });
  await state.openAssignPermission({ id: 48 });
  toggle(2);
  assert.equal(tree.getNode(4).checked, true);
  assert.equal(tree.getNode(5).checked, false);
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds.sort((a, b) => a - b), [1, 2, 4]);
});

test('search expands matches in either language or by path and preserves unrelated hidden checks', async () => {
  const { state, tree, saved, filter, toggle } = editor({ getUserRoles: async () => [catalog[3]] });
  await state.openAssignPermission({ id: 42 });
  const supplierCenter = tree.getNode(4).parent;
  supplierCenter.collapse();
  for (const text of ['供应商账号', 'SUPPLIER ACCOUNTS', '/users/suppliers']) {
    await filter(text);
    assert.equal(supplierCenter.expanded, true);
    assert.equal(tree.getNode(4).visible, true);
    assert.equal(tree.getNode(3).visible, false);
    assert.equal(tree.getNode(5).visible, false);
  }
  toggle(supplierCenter.data.id);
  await filter('CRM');
  assert.equal(tree.getNode(8).visible, true);
  assert.equal(tree.getNode(2).visible, false);
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds.sort((a, b) => a - b), [1, 2, 4, 9, 10, 11, 12]);
});

test('virtual checkboxes reflect visible grants and a filtered toggle leaves other pages alone', async () => {
  const orders = { id: 31, path: '/admin/orders' };
  const comments = { id: 32, path: '/admin/comments' };
  const { state, tree, saved, toggle, filter } = editor({
    getAll: async () => [orders, comments, catalog[2]],
    getUserRoles: async () => [orders, catalog[2]],
  });
  await state.openAssignPermission({ id: 47 });
  const group = tree.getNode(31).parent;
  assert.equal(group.checked, false);
  assert.equal(tree.getNode(8).parent.checked, true);
  await filter('/admin/orders');
  assert.equal(group.checked, true);
  toggle(group.data.id);
  await filter('客户管理');
  assert.equal(tree.getNode(8).visible, true);
  await filter('');
  assert.equal(group.checked, false);
  assert.equal(tree.getNode(31).checked, false);
  assert.equal(tree.getNode(32).checked, false);
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds, [8]);
});

test('migrated CRM keeps the page and button IDs but does not submit its derived folder ID', async () => {
  const root = { id: 1, path: '/admin' };
  const crm = { id: 26, path: '/admin/crm', children: [
    { id: 8, path: '/admin/customers', children: [
      { id: 27, path: 'btn:/admin/customers:edit', name: '编辑客户' },
    ] },
  ] };
  const { state, tree, saved, toggle } = editor({
    getAll: async () => [root, crm, { id: 28, path: '/admin/overview' }],
    getUserRoles: async () => [root, catalog[3].children[2]],
  });
  await state.openAssignPermission({ id: 44 });
  assert.equal(tree.getNode(8).parent.data.id, 26);
  assert.equal(tree.getNode(28).checked, false);
  toggle(26);
  await Vue.nextTick();
  assert.equal(tree.getNode(27).checked, true);
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds.sort((a, b) => a - b), [1, 8, 12, 27]);
});

const orderCenter = { id: 30, path: '/admin/order-center', children: [
  { id: 31, path: '/admin/orders' }, { id: 32, path: '/admin/comments' },
] };
const orderOnly = {
  getAll: async () => [orderCenter],
  getUserRoles: async () => [{ ...orderCenter, children: [orderCenter.children[0]] }],
};

test('an injected directory ID never indicates full access when only one page is granted', async () => {
  const { state, tree, saved, filter } = editor(orderOnly);
  await state.openAssignPermission({ id: 49 });
  assert.equal(tree.getNode(30).checked, false);
  assert.equal(tree.getNode(31).checked, true);
  assert.equal(tree.getNode(32).checked, false);
  await filter('/admin/orders');
  assert.equal(tree.getNode(30).checked, true);
  await filter('');
  assert.equal(tree.getNode(30).checked, false);
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds, [31]);
});

test('delegates can toggle the visible, editable pages without holding the directory ID', async () => {
  const grants = {
    superAdmin: false, allowedPaths: ['/admin/users/platform'],
    buttonCodes: ['btn:/admin/users:permission'], grantedIds: new Set(['32']),
  };
  const { state, tree, saved, filter, toggle } = editor({ ...orderOnly, grants });
  state.currentUserId.value = 100;
  await state.openAssignPermission({ id: 101, roles: [{ code: 'PLATFORM_BUSINESS_DEVELOPMENT' }] });
  assert.equal(tree.getNode(30).disabled, false);
  assert.equal(tree.getNode(30).checked, false);
  await filter('/admin/orders');
  assert.equal(tree.getNode(30).disabled, true);
  await filter('/admin/comments');
  assert.equal(tree.getNode(30).disabled, false);
  toggle(30);
  assert.equal(tree.getNode(30).checked, true);
  assert.equal(tree.getNode(32).checked, true);
  await filter('');
  assert.equal(tree.getNode(31).checked, true);
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds.sort((a, b) => a - b), [31, 32]);
});

test('legacy marketing and basic folders remain stored grants', async () => {
  const folders = [
    { id: 41, path: '/admin/basic', children: [{ id: 42, path: '/admin/basic/categories' }] },
    { id: 43, path: '/admin/marketing', children: [{ id: 44, path: '/admin/marketing/coupons' }] },
  ];
  const { state, saved, toggle } = editor({ getAll: async () => folders });
  await state.openAssignPermission({ id: 50 });
  toggle(42);
  await Vue.nextTick();
  toggle(44);
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds.sort((a, b) => a - b), [41, 42, 43, 44]);
});

test('unmodified legacy grants do not acquire missing pages or lose hidden directories', async () => {
  const button = { id: 14, path: 'btn:/admin/orders:refund' };
  const emptyDirectory = { id: 15, path: '/admin/basic' };
  const { state, tree, saved } = editor({
    getAll: async () => [{ id: 13, path: '/admin/orders', children: [button] }, emptyDirectory],
    getUserRoles: async () => [button, emptyDirectory],
  });
  await state.openAssignPermission({ id: 46 });
  assert.equal(tree.getNode(14).checked, true);
  assert.equal(tree.getNode(13).checked, false);
  assert.ok(!tree.getNode(15));
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds.sort((a, b) => a - b), [14, 15]);
});

test('selecting a new section in a legacy catalog affects only the grants a delegated operator owns', async () => {
  const grants = {
    superAdmin: false, allowedPaths: ['/admin/users/platform'],
    buttonCodes: ['btn:/admin/users:permission'], grantedIds: new Set(['4']),
  };
  const { state, tree, saved, toggle } = editor({ grants, getUserRoles: async () => [catalog[2]] });
  state.currentUserId.value = 100;
  await state.openAssignPermission({ id: 101, roles: [{ code: 'PLATFORM_BUSINESS_DEVELOPMENT' }] });
  const group = tree.getNode(4).parent;
  assert.equal(group.disabled, false);
  assert.equal(tree.getNode(8).parent.disabled, true);
  toggle(group.data.id);
  assert.equal(tree.getNode(4).checked, true);
  assert.equal(tree.getNode(8).checked, true);
  assert.equal(tree.getNode(3).checked, false);
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds.sort((a, b) => a - b), [4, 8]);
});

test('a delayed response cannot replace the current user’s checks', async () => {
  const first = Promise.withResolvers();
  const { state, saved } = editor({ getUserRoles: async id => id === 1 ? first.promise : [catalog[2]] });
  const opening = state.openAssignPermission({ id: 1 });
  await state.saveUserPermissions();
  assert.equal(saved.length, 0);
  await state.openAssignPermission({ id: 2 });
  first.resolve([catalog[3]]);
  await opening;
  await state.saveUserPermissions();
  assert.deepEqual(saved, [{ adminUserId: 2, menuIds: [8] }]);
});

test('delegated assignments cannot change protected accounts or unowned permissions in a branch', async () => {
  const grants = {
    superAdmin: false, allowedPaths: ['/admin/users/platform'],
    buttonCodes: ['btn:/admin/users:permission'], grantedIds: new Set(['1', '2', '3']),
  };
  const existing = [{ ...catalog[0], children: [
    { ...catalog[0].children[0], children: [{ id: 4, path: '/admin/users/suppliers' }] },
  ] }];
  const { state, tree, saved, toggle } = editor({ grants, getUserRoles: async () => existing });
  state.currentUserId.value = 100;
  const target = { id: 101, roles: [{ code: 'PLATFORM_BUSINESS_DEVELOPMENT' }] };
  for (const row of [{ ...target, id: 100 }, { id: 102, roles: [{ code: 'SUPER_ADMIN' }] },
    { id: 103, roles: [{ code: 'SUPPLIER' }] }]) {
    await state.openAssignPermission(row);
    assert.equal(state.permissionDialogVisible.value, false);
  }
  await state.openAssignPermission(target);
  assert.equal(tree.getNode(4).disabled, true);
  assert.equal(tree.getNode(3).disabled, false);
  toggle(2);
  await Vue.nextTick();
  assert.equal(tree.getNode(4).checked, true);
  toggle(2);
  await Vue.nextTick();
  assert.equal(tree.getNode(5).checked, false);
  await state.saveUserPermissions();
  assert.deepEqual(saved[0].menuIds.sort((a, b) => a - b), [1, 2, 3, 4]);
});

test('a missing catalog, malformed grant, unlisted grant or failed request never overwrites permissions', async () => {
  for (const opts of [
    { getAll: async () => [] },
    { getUserRoles: async () => ({}) },
    { getUserRoles: async () => [{ id: 53 }] },
    { getAll: async () => [{ id: 'fixed-customers', path: '/admin/customers' }] },
    { getAll: async () => { throw new Error('offline'); } },
  ]) {
    const { state, errors, saved } = editor(opts);
    await state.openAssignPermission({ id: 43 });
    await state.saveUserPermissions();
    assert.equal(errors.length, 1);
    assert.equal(saved.length, 0);
    assert.equal(state.permissionReady.value, false);
  }
});
