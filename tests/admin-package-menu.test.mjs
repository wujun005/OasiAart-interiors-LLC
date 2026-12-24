import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as Vue from 'vue';
import { compileScript, parse } from '@vue/compiler-sfc';
import * as adminMenuGroups from '../src/modules/admin/utils/adminMenuGroups.ts';
import * as adminEntry from '../src/modules/admin/utils/adminEntry.ts';
import { buttonAllowed } from '../src/modules/admin/utils/admin-button-permission.ts';

const source = readFileSync(new URL('../src/modules/admin/utils/menuPermission.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source.replaceAll('import.meta.env.DEV', 'false'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const packagePaths = [
  '/admin/package/categories',
  '/admin/package/service-subcategories',
  '/admin/package/spec-types',
  '/admin/package/specs',
  '/admin/package/services',
  '/admin/package/packages',
];
const packageSortOrders = [1, 2, 3, 4, 5, 6];
const plain = (value) => JSON.parse(JSON.stringify(value));

// Execute the real hydration and permission code, with only API, auth and Vue boundaries mocked.
async function loadMenus(menus, roleCodes = ['PLATFORM_OPERATIONS'], catalog = menus) {
  const exports = {};
  runInNewContext(code, {
    exports,
    console,
    require(name) {
      if (name === 'vue') return { reactive: (state) => state };
      if (name === '@/modules/admin/api/user') return {
        getAll: async () => ({ data: catalog }),
        getCurrentUserRoles: async () => ({ data: menus }),
        listEnabledRoles: async () => roleCodes.map((code, id) => ({ id: id + 1, code })),
        getAdminUserRoleIds: async () => roleCodes.map((_, id) => id + 1),
      };
      if (name === '@/utils/auth-state') return { getAdminAuthStorageValue: () => 'menu-test-token' };
      if (name === '@/modules/admin/stores/session') return {
        useAdminSessionStore: () => ({ currentUser: async () => ({ id: 1 }) }),
      };
      if (name === '@/modules/admin/utils/adminMenuGroups') return adminMenuGroups;
      if (name === '@/modules/admin/utils/adminEntry') return adminEntry;
      if (name === '@/modules/admin/utils/admin-button-permission') return { buttonAllowed };
      throw new Error(`Unexpected dependency: ${name}`);
    },
  });
  await exports.loadAdminMenuPermissions();
  return exports;
}

function assertPackageGroup(api, parentId) {
  const state = api.adminMenuState;
  const parent = state.flatMenus.find((menu) => menu.path === '/admin/package');
  assert.ok(parent, 'package group exists');
  if (parentId !== undefined) assert.equal(parent.id, parentId);
  assert.deepEqual(plain(parent.children.map((child) => child.path)), packagePaths);
  assert.deepEqual(plain(parent.children.map((child) => child.sortOrder)), packageSortOrders);
  parent.children.forEach((child) => assert.equal(child.parentId, parent.id));
  packagePaths.forEach((path) => {
    assert.equal(state.flatMenus.filter((menu) => menu.path === path).length, 1);
    assert.ok(state.allowedPaths.includes(path));
    assert.equal(api.resolveAllowedAdminPath(path), path);
  });
  return parent;
}

test('the legacy super admin fallback includes the full package group beside services', async () => {
  const api = await loadMenus([{ id: 1, path: '/admin/products', name: 'Services' }], ['SUPER_ADMIN']);
  const parent = assertPackageGroup(api);
  const services = api.adminMenuState.menus.find(m => m.path === '/admin/service-center');
  assert.equal(services.children[0].path, '/admin/products');
  assert.equal(services.children[1], parent);
  assert.equal(parent.children[4].icon, 'goods');
});

test('an existing package list still receives the new service menu and reuses server IDs', async () => {
  const api = await loadMenus([{
    id: 10, path: '/admin/package', name: 'Packages', children: [
      { id: 11, path: packagePaths[0], name: 'Categories', sortOrder: 90 },
      { id: 12, path: packagePaths[5], name: 'Packages', sortOrder: 1 },
    ],
  }], ['SUPER_ADMIN']);
  const parent = assertPackageGroup(api, 10);
  assert.equal(parent.children[0].id, 11);
  assert.equal(parent.children[5].id, 12);
});

test('existing service, category and list pages are regrouped without duplicate destinations', async () => {
  const api = await loadMenus([
    { id: 11, path: packagePaths[0], name: 'Categories' },
    { id: 12, path: packagePaths[5], name: 'Packages' },
    { id: 20, path: '/admin/basic', name: 'Basic', children: [
      { id: 21, path: packagePaths[4], name: 'Custom service label', icon: 'goods' },
      { id: 22, path: packagePaths[4], name: 'Duplicate service grant' },
      { id: 23, path: '/admin/basic/specs', name: 'Specifications' },
    ] },
  ], ['SUPER_ADMIN']);
  const parent = assertPackageGroup(api);
  assert.deepEqual(plain(parent.children.map((child) => child.id)), [
    11,
    'fixed-package-service-subcategories',
    'fixed-package-spec-types',
    'fixed-package-specs',
    21,
    12,
  ]);
  assert.equal(parent.children[4].name, 'Custom service label');
  const basic = api.adminMenuState.flatMenus.find((menu) => menu.id === 20);
  assert.deepEqual(plain(basic.children.map((child) => child.id)), [23]);
});

test('a complete server package group keeps its identities and remains stable after reload', async () => {
  const api = await loadMenus([{
    id: 30, path: '/admin/package', name: 'Packages', children: [
      { id: 33, path: packagePaths[5], name: 'List', sortOrder: 1 },
      { id: 32, path: packagePaths[4], name: 'Services', sortOrder: 3 },
      { id: 31, path: packagePaths[0], name: 'Categories', sortOrder: 2 },
    ],
  }], ['SUPER_ADMIN']);
  assert.deepEqual(plain(assertPackageGroup(api, 30).children.map((child) => child.id)), [
    31,
    'fixed-package-service-subcategories',
    'fixed-package-spec-types',
    'fixed-package-specs',
    32,
    33,
  ]);
  await api.loadAdminMenuPermissions(true);
  assert.deepEqual(plain(assertPackageGroup(api, 30).children.map((child) => child.id)), [
    31,
    'fixed-package-service-subcategories',
    'fixed-package-spec-types',
    'fixed-package-specs',
    32,
    33,
  ]);
});

test('a super administrator retains the legacy quote shortcut beside suppliers', async () => {
  const api = await loadMenus([{
    id: 2,
    path: '/admin/basic',
    name: 'Basic',
    children: [
      { id: 3, path: '/admin/basic/suppliers', name: 'Suppliers', sortOrder: 8 },
      { id: 4, path: '/admin/basic/service-areas', name: 'Areas', sortOrder: 9 },
    ],
  }], ['SUPER_ADMIN']);
  const suppliers = api.adminMenuState.menus.find((menu) => menu.path === '/admin/supplier-center');
  const paths = suppliers.children.map((child) => child.path);
  assert.ok(paths.includes('/admin/basic/suppliers'));
  const supplierIndex = paths.indexOf('/admin/basic/suppliers');
  assert.equal(paths[supplierIndex + 1], '/admin/basic/quotes');
  assert.equal(api.adminMenuState.flatMenus.find((menu) => menu.path === '/admin/basic/quotes').name, '报价管理');
  assert.equal(api.resolveAllowedAdminPath('/admin/basic/quotes'), '/admin/basic/quotes');
});

test('a supplier portal does not receive the platform quote menu', async () => {
  const api = await loadMenus([{
    id: 1,
    path: '/admin/supplier-management',
    children: [{ id: 2, path: '/admin/supplier-management/orders' }],
  }]);
  assert.equal(api.adminMenuState.flatMenus.some((menu) => menu.path === '/admin/basic/quotes'), false);
  assert.equal(api.resolveAllowedAdminPath('/admin/basic/quotes'), '');
});

test('an orders-only grant cannot grant the staff workspace to an owner or platform account', async () => {
  const orders = [{ id: 1, path: '/admin/supplier-management/orders' }];
  for (const roles of [['SUPPLIER'], ['PLATFORM_OPERATIONS'], ['SUPPLIER', 'SUPPLIER_STAFF'], []]) {
    const api = await loadMenus(orders, roles);
    assert.equal(api.isSupplierStaffOrdersOnly(), false);
    assert.equal(api.hasAdminMenuAccess('/admin/supplier-management/pricing'), false);
  }
  const staff = await loadMenus(orders, ['SUPPLIER_STAFF']);
  assert.equal(staff.isSupplierStaffOrdersOnly(), true);
  staff.resetAdminMenuPermissions();
  assert.equal(staff.isSupplierStaffOrdersOnly(), false);
});

test('supplier-only accounts cannot use stale platform order grants, dual-role accounts retain their grant', async () => {
  const grants = [
    { id: 1, path: '/admin/orders' },
    { id: 2, path: '/admin/orders/h5' },
    { id: 3, path: '/admin/supplier-management/orders' },
  ];
  for (const role of ['SUPPLIER', 'SUPPLIER_STAFF']) {
    const api = await loadMenus(grants, [role]);
    assert.equal(api.resolveAllowedAdminPath('/admin/orders'), '');
    assert.equal(api.resolveAllowedAdminPath('/admin/orders/h5'), '');
    assert.equal(api.resolveAllowedAdminPath('/admin/supplier-management/orders'), '/admin/supplier-management/orders');
  }
  const mixed = await loadMenus(grants, ['SUPPLIER', 'PLATFORM_OPERATIONS']);
  assert.equal(mixed.resolveAllowedAdminPath('/admin/orders'), '/admin/orders');
});

test('dashboard skips the platform order request and links when the path resolves only to overview', async () => {
  const filename = '../src/modules/admin/pages/home/index.vue';
  const view = parse(readFileSync(new URL(filename, import.meta.url), 'utf8'), { filename }).descriptor;
  const script = compileScript(view, { id: 'admin-home-order-access' });
  const compiled = ts.transpileModule(script.content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  for (const enabled of [false, true]) {
    const menus = [{ id: 1, path: '/admin/overview' }];
    if (enabled) menus.push({ id: 2, path: '/admin/orders' });
    const permissions = await loadMenus(menus, ['PLATFORM_OPERATIONS']);
    const exports = {};
    const metric = async () => ({ total: 1 });
    let requests = 0;
    runInNewContext(compiled, { exports, console, require(name) {
      if (name === 'vue') return Vue;
      if (name === 'vue-i18n') return { useI18n: () => ({ locale: Vue.ref('en'), t: key => key }) };
      if (name === 'vue-router') return { useRoute: () => ({ query: {} }), useRouter: () => ({}) };
      if (name === '@/modules/admin/utils/menuPermission') return permissions;
      if (name === '@/modules/admin/api/order') return { page: () => { requests++; return metric(); } };
      if (name.startsWith('@/modules/admin/api/')) return { page: metric, getPage: metric, onboardingPage: metric };
      if (name === '@element-plus/icons-vue' || name.endsWith('.webp')) return {};
      throw new Error(name);
    } });
    const state = exports.default.setup({}, { expose() {} });
    await Vue.nextTick();
    assert.equal(requests, Number(enabled));
    assert.equal(state.metrics.value.some(item => item.key === 'orders'), enabled);
    assert.equal(state.quickEntries.value.some(item => item.key === 'orders'), enabled);
  }
});

test('button permissions stay out of navigation and follow the catalog', async () => {
  const api = await loadMenus([{
    id: 6,
    path: '/admin/orders',
    name: 'Orders',
    children: [{ id: 100, path: 'btn:/admin/orders:export', name: 'Export' }],
  }]);
  assert.equal(api.adminMenuState.allowedPaths.some((path) => String(path).includes('btn:')), false);
  assert.equal(api.adminMenuState.flatMenus.some((menu) => String(menu.path).includes('btn:')), false);
  assert.deepEqual(plain(api.adminMenuState.buttonCodes), ['btn:/admin/orders:export']);
  assert.equal(api.canAction('btn:/admin/orders:export'), true);

  api.adminMenuState.buttonCatalog = ['btn:/admin/orders:export'];
  api.adminMenuState.superAdmin = false;
  assert.equal(api.canAction('btn:/admin/orders:export'), true);
  api.adminMenuState.buttonCodes = [];
  assert.equal(api.canAction('btn:/admin/orders:export'), false);
  assert.equal(api.canAction('btn:/admin/orders:missing'), true);
  api.adminMenuState.superAdmin = true;
  assert.equal(api.canAction('btn:/admin/orders:export'), true);
});

test('account menus are separate permissions and are not opened by the parent page', async () => {
  const api = await loadMenus([{
    id: 8,
    path: '/admin/users',
    name: 'Users',
    children: [
      { id: 81, path: '/admin/users/platform', name: 'Platform accounts' },
      { id: 9, path: 'btn:/admin/users:create', name: 'Create' },
    ],
  }], ['SUPER_ADMIN']);
  const parent = api.adminMenuState.flatMenus.find((menu) => menu.path === '/admin/users');
  assert.ok(parent);
  assert.deepEqual(plain(parent.children.map((child) => child.path)), ['/admin/users/platform']);
  assert.equal(api.resolveAllowedAdminPath('/admin/users/platform'), '/admin/users/platform');
  assert.equal(api.resolveAllowedAdminPath('/admin/users/suppliers'), '');
  assert.deepEqual(plain(api.adminMenuState.buttonCodes), ['btn:/admin/users:create']);
});

test('supplier-only and empty-menu accounts receive no package grants', async () => {
  for (const [menus, roles] of [
    [[], []],
    [[{ id: 1, path: '/admin/supplier-management', children: [
      { id: 2, path: '/admin/supplier-management/orders' },
    ] }], []],
    [[{ id: 1, path: '/admin/supplier-management', children: [
      { id: 2, path: '/admin/supplier-management/profile' },
    ] }], ['SUPPLIER']],
  ]) {
    const api = await loadMenus(menus, roles);
    assert.equal(api.adminMenuState.allowedPaths.some((path) => path.startsWith('/admin/package')), false);
    packagePaths.forEach((path) => assert.equal(api.resolveAllowedAdminPath(path), ''));
  }
});

test('explicit customer grants survive, stay separate from supplier accounts and can be revoked', async () => {
  const roles = ['PLATFORM_BUSINESS_DEVELOPMENT'];
  const home = { id: 1, path: '/admin', children: [
    { id: 2, path: '/admin/users', children: [{ id: 3, path: '/admin/users/suppliers' }] },
  ] };
  const customer = { id: 4, path: '/admin/customers' };
  const granted = [home, customer];
  const api = await loadMenus(granted, roles);
  assert.deepEqual(plain(api.adminMenuState.allowedPaths), ['/admin/users/suppliers', '/admin/customers']);
  assert.equal(api.adminMenuState.flatMenus.find(item => item.path === customer.path).id, 4);
  assert.equal(api.resolveAllowedAdminPath('/admin/users/platform'), '');
  assert.equal(api.hasAdminMenuAccess('/admin'), false);
  assert.equal(api.resolveAllowedAdminPath('/admin/customers?search=4'), customer.path);
  granted.pop();
  await api.loadAdminMenuPermissions(true);
  assert.equal(api.resolveAllowedAdminPath(customer.path), '');
  assert.equal(api.hasAdminMenuAccess('/admin/users/suppliers'), true);
  const onlyCustomers = await loadMenus([customer], roles);
  assert.deepEqual(plain(onlyCustomers.adminMenuState.allowedPaths), [customer.path]);
  assert.equal(onlyCustomers.getFirstAllowedAdminPath(), customer.path);
});

test('each delegated platform leaf works independently without granting its siblings or parent', async () => {
  const leaves = ['customers', 'users/suppliers', 'users/platform', 'comments', 'supplier-coverage',
    'orders', 'review-notices', 'products', 'basic/suppliers', 'basic/quotes', 'basic/service-areas',
    'basic/categories', 'basic/subcategories', 'basic/spec-types', 'basic/specs',
    'basic/addon-categories', 'basic/addons',
    'marketing/coupons', 'marketing/campaigns', 'marketing/promotions', 'marketing/banners',
    'marketing/festival-themes', 'account-deletions', 'account-deletions/suppliers',
    'developer/dev-config', 'developer/supplier-registration-whitelist', 'sys-config', 'notifications',
  ].map(p => '/admin/' + p).concat(packagePaths);
  const catalog = leaves.map((path, id) => ({ id: id + 1, path }));
  for (const leaf of catalog) {
    const api = await loadMenus([leaf], ['PLATFORM_BUSINESS_DEVELOPMENT'], catalog);
    assert.deepEqual(plain(api.adminMenuState.allowedPaths), [leaf.path]);
    for (const path of leaves) assert.equal(api.hasAdminMenuAccess(path), path === leaf.path, path);
  }
});

test('each supplier owner menu can be granted alone without unlocking other sections', async () => {
  const children = ['overview', 'profile', 'service-area', 'orders', 'pricing', 'package-pricing', 'staff']
    .map((section, index) => ({ id: index + 2, path: '/admin/supplier-management/' + section }));
  const parent = { id: 1, path: '/admin/supplier-management', children };
  for (const leaf of children) {
    const api = await loadMenus([{ ...parent, children: [leaf] }], ['SUPPLIER'], [parent]);
    assert.equal(api.adminMenuState.allowedPaths.length, 1, leaf.path);
    assert.equal(api.isSupplierStaffOrdersOnly(), false);
    for (const { path } of children) assert.equal(api.hasAdminMenuAccess(path), path === leaf.path, path);
  }
});

test('parent menus, enabled catalog entries and hidden buttons never stand in for page grants', async () => {
  const catalog = [{ id: 1, path: '/admin', children: [
    { id: 2, path: '/admin/package', children: [{ id: 3, path: '/admin/package/packages' }] },
  ] }];
  const api = await loadMenus([{ id: 1, path: '/admin' }, { id: 2, path: '/admin/package' }], ['PLATFORM_OPERATIONS'], catalog);
  assert.deepEqual(plain(api.adminMenuState.allowedPaths), []);
  assert.equal(api.getFirstAllowedAdminPath(), '/admin/no-access');
  const overview = await loadMenus([{ id: 7, path: '/admin/overview' }], ['PLATFORM_OPERATIONS'], catalog);
  assert.deepEqual(plain(overview.adminMenuState.allowedPaths), ['/admin']);
  assert.equal(overview.resolveAllowedAdminPath('/admin/customers'), '');
  assert.equal(overview.hasAdminMenuAccess('https://example.com'), false);
  assert.equal(overview.hasAdminMenuAccess('/api/platform/customer/page'), false);
});

test('a supplier, staff, unresolved or unknown role cannot obtain platform pages through stale grants', async () => {
  for (const roles of [['SUPPLIER'], ['SUPPLIER_STAFF'], [], ['UNKNOWN']]) {
    const api = await loadMenus([
      {id: 1, path: '/admin/customers'}, {id: 2, path: '/admin/users/suppliers'},
      {id: 3, path: '/admin/comments'}, {id: 4, path: '/admin/developer/dev-config'},
      {id: 5, path: '/admin/supplier-management/orders'},
    ], roles);
    assert.deepEqual(plain(api.adminMenuState.allowedPaths), ['/admin/supplier-management/orders']);
  }
});

test('the nine platform sections present the same pages before and after V141, pending links never authorize', async () => {
  const items = [
    { id: 11, path: '/admin/orders' },
    { id: 12, path: '/admin/products' },
    { id: 13, path: '/admin/suppliers' },
    { id: 14, path: '/admin/customers' },
    { id: 15, path: '/admin/marketing/coupons' },
    { id: 16, path: '/admin/basic/service-areas' },
    { id: 17, path: '/admin/users/platform' },
    { id: 18, path: '/admin/overview' },
    { id: 19, path: '/admin/comments' },
  ];
  const legacy = await loadMenus([{ id: 1, path: '/admin', children: items }], ['SUPER_ADMIN']);
  const migrated = await loadMenus([
    { id: 1, path: '/admin' },
    { id: 2, path: '/admin/order-center', children: [items[0], items[8]] },
    { id: 3, path: '/admin/service-center', children: [items[1]] },
    { id: 4, path: '/admin/supplier-center', children: [items[2]] },
    { id: 5, path: '/admin/crm', children: [items[3]] },
    { id: 6, path: '/admin/marketing', children: [items[4]] },
    { id: 7, path: '/admin/basic', children: [items[5]] },
    { id: 8, path: '/admin/system', children: [{ id: 9, path: '/admin/users', children: [items[6]] }] },
    items[7],
  ], ['SUPER_ADMIN']);
  assert.deepEqual(plain(migrated.adminMenuState.allowedPaths), plain(legacy.adminMenuState.allowedPaths));
  for (const api of [legacy, migrated]) {
    const { menus, flatMenus, allowedPaths } = api.adminMenuState;
    assert.deepEqual(plain(menus.map(item => item.path)), [
      '/admin', '/admin/order-center', '/admin/service-center', '/admin/supplier-center', '/admin/crm',
      '/admin/marketing', '/admin/finance', '/admin/basic', '/admin/system',
    ]);
    assert.deepEqual(plain(menus[4].children.map(item => item.path)), [
      '/admin/customers', '/admin/crm/leads', '/admin/crm/segments', '/admin/crm/tags',
      '/admin/crm/channels', '/admin/crm/free-code', '/admin/crm/follow-ups', '/admin/crm/risk',
    ]);
    for (const item of items) assert.ok(flatMenus.some(menu => menu.id === item.id), item.path);
    const locked = flatMenus.filter(item => item.disabled);
    assert.equal(locked.length, 8);
    for (const { path } of locked) {
      assert.equal(allowedPaths.includes(path), false);
      assert.equal(api.resolveAllowedAdminPath(path), '');
    }
    assert.equal(api.resolveAllowedAdminPath('/admin/suppliers'), '/admin/basic/suppliers');
    assert.equal(api.resolveAllowedAdminPath('/admin/basic'), '/admin/basic/service-areas');
    assert.equal(api.resolveAllowedAdminPath('/admin/crm'), '/admin/customers');
    assert.equal(api.resolveAllowedAdminPath('/admin/system'), '/admin/users/platform');
    assert.equal(api.getFirstAllowedAdminPath(), '/admin');
  }
});

test('group bookmarks select the first authorized descendant independently of legacy path prefixes', async () => {
  const grants = [
    'comments', 'package/specs', 'basic/quotes', 'marketing/banners', 'developer/dev-config',
  ].map((slug, id) => ({ id: id + 1, path: '/admin/' + slug }));
  const api = await loadMenus(grants);
  assert.equal(api.getFirstAllowedAdminPath(), '/admin/comments');
  for (const [section, leaf] of [
    ['order-center', 'comments'], ['service-center', 'package/specs'], ['package', 'package/specs'],
    ['supplier-center', 'basic/quotes'], ['marketing', 'marketing/banners'],
    ['system', 'developer/dev-config'], ['developer', 'developer/dev-config'],
  ]) {
    assert.equal(api.resolveAllowedAdminPath('/admin/' + section), '/admin/' + leaf);
    assert.equal(api.hasAdminMenuAccess('/admin/' + section), false);
  }
  for (const slug of ['basic', 'orders', 'crm', 'finance', 'users', 'products', 'marketing/coupons']) {
    assert.equal(api.resolveAllowedAdminPath('/admin/' + slug), '');
  }
  assert.equal(api.adminMenuState.flatMenus.some(item => item.disabled), false);
  grants.splice(0, grants.length);
  await api.loadAdminMenuPermissions(true);
  assert.equal(api.adminMenuState.menus.length, 0);
  assert.equal(api.getFirstAllowedAdminPath(), '/admin/no-access');
});

test('an empty legacy root or new directory is never a dashboard or page grant', async () => {
  const raw = ['/admin', ...adminMenuGroups.adminGroupPaths].map((path, i) => ({ id: i + 1, path }));
  const api = await loadMenus(raw, ['PLATFORM_FINANCE'], []);
  assert.equal(api.adminMenuState.allowedPaths.length, 0);
  assert.equal(api.adminMenuState.menus.length, 0);
  assert.equal(api.resolveAllowedAdminPath('/admin'), '');
  assert.equal(api.getFirstAllowedAdminPath(), '/admin/no-access');
});
