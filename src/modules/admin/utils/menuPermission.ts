import { reactive } from 'vue';
import {
  getAdminUserRoleIds,
  getAll,
  getCurrentUserRoles,
  listEnabledRoles,
} from '@/modules/admin/api/user';
import { buttonAllowed } from '@/modules/admin/utils/admin-button-permission';
import { getAdminAuthStorageValue } from '@/utils/auth-state';
import { useAdminSessionStore } from '@/modules/admin/stores/session';
import { ADMIN_NO_ACCESS_PATH, PLATFORM_ROLE_CODES, pickAdminEntryPath } from '@/modules/admin/utils/adminEntry';
import { adminGroupPaths, groupAdminMenus, type AdminMenuNode } from '@/modules/admin/utils/adminMenuGroups';

export type AdminMenuPermissionItem = AdminMenuNode;

// Augment Vue from a module so template checks retain Vue's own declarations.
declare module 'vue' {
  interface ComponentCustomProperties {
    canAction: typeof canAction;
  }
}

type RawMenuItem = {
  id?: number | string;
  name?: string;
  path?: string;
  icon?: string;
  parentId?: number | string;
  sortOrder?: number;
  children?: RawMenuItem[] | null;
};

type FlatRawMenuItem = {
  id: number | string;
  name?: string;
  path?: string;
  icon?: string;
  parentId: number | string;
  sortOrder?: number;
};

type AdminMenuPermissionState = {
  loaded: boolean;
  lastToken: string;
  menus: AdminMenuPermissionItem[];
  flatMenus: AdminMenuPermissionItem[];
  allowedPaths: string[];
  firstPath: string;
  superAdmin: boolean;
  supplierStaffOnly: boolean;
  grantedIds: Set<string>;
  buttonCodes: string[];
  buttonCatalog: string[];
};

const ROOT_PATH = '/admin';
const LOGIN_PATH = '/admin/login';
const SUPPLIER_PATH = '/admin/supplier-management';
const SUPPLIER_COVERAGE_PATH = `${SUPPLIER_PATH}/coverage-availability`;
const PACKAGE_LIST_PATH = '/admin/package/packages';
const MENU_GROUPS = new Set([...adminGroupPaths, SUPPLIER_PATH]);
const MENU_PATH_ALIASES: Record<string, string> = {
  '/admin/overview': ROOT_PATH,
  '/admin/packages': PACKAGE_LIST_PATH,
  '/admin/supplier': '/admin/supplier-management',
  '/admin/supplier/profile': '/admin/supplier-management/profile',
  '/admin/supplier/overview': '/admin/supplier-management/overview',
  '/admin/supplier/service-area': SUPPLIER_COVERAGE_PATH,
  '/admin/supplier/availability': SUPPLIER_COVERAGE_PATH,
  '/admin/supplier/coverage-availability': SUPPLIER_COVERAGE_PATH,
  '/admin/supplier-management/service-area': SUPPLIER_COVERAGE_PATH,
  '/admin/supplier-management/availability': SUPPLIER_COVERAGE_PATH,
  '/admin/supplier/orders': '/admin/supplier-management/orders',
  '/admin/supplier/services': '/admin/supplier-management/pricing',
  '/admin/supplier-management/services': '/admin/supplier-management/pricing',
  '/admin/suppliers': '/admin/basic/suppliers',
};

export const adminMenuState = reactive<AdminMenuPermissionState>({
  loaded: false,
  lastToken: '',
  menus: [],
  flatMenus: [],
  allowedPaths: [],
  firstPath: ROOT_PATH,
  superAdmin: false,
  supplierStaffOnly: false,
  grantedIds: new Set(),
  buttonCodes: [],
  buttonCatalog: [],
});

let pendingLoad: Promise<void> | null = null;
let loadVersion = 0;

const normalizePath = (rawPath?: unknown): string => {
  if (typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed === '#') return '';
  if (/^https?:\/\//i.test(trimmed)) return '';
  const withoutQuery = trimmed.split(/[?#]/, 1)[0]?.trim();
  if (!withoutQuery) return '';

  let path = withoutQuery;
  if (path === '/') {
    path = ROOT_PATH;
  } else if (path.startsWith('/api')) {
    return '';
  } else if (!path.startsWith('/')) {
    path = path.startsWith('admin/') ? `/${path}` : `${ROOT_PATH}/${path}`;
  } else if (!path.startsWith(ROOT_PATH)) {
    path = `${ROOT_PATH}${path}`;
  }
  path = path.replace(/\/{2,}/g, '/');
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  return MENU_PATH_ALIASES[path] || path;
};

const isButtonPath = (rawPath?: unknown) =>
  typeof rawPath === 'string' && rawPath.trim().startsWith('btn:');

const SUPPLIER_PORTAL_BUTTON_PREFIX = 'btn:/admin/supplier-management/';

const isSupplierPortalButton = (rawPath?: unknown) =>
  typeof rawPath === 'string' && rawPath.trim().startsWith(SUPPLIER_PORTAL_BUTTON_PREFIX);

const collectButtonPaths = (list: RawMenuItem[], target: string[] = []) => {
  list.forEach((item) => {
    const path = typeof item?.path === 'string' ? item.path.trim() : '';
    if (isButtonPath(path) && !isSupplierPortalButton(path)) target.push(path);
    if (Array.isArray(item?.children) && item.children.length) {
      collectButtonPaths(item.children, target);
    }
  });
  return target;
};

const withoutButtonMenus = (list: RawMenuItem[]): RawMenuItem[] =>
  list.flatMap((item) => {
    if (isButtonPath(item?.path)) return [];
    const children = Array.isArray(item?.children)
      ? withoutButtonMenus(item.children)
      : item?.children;
    return [{ ...item, children }];
  });

const parseMenuList = (res: any): RawMenuItem[] => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.list)) return res.list;
  if (Array.isArray(res?.data?.list)) return res.data.list;
  return [];
};

const flattenRawMenus = (
  list: RawMenuItem[],
  parentId?: number | string,
  target: FlatRawMenuItem[] = [],
) => {
  list.forEach((item) => {
    if (item?.id === undefined || item?.id === null) return;
    const currentParent =
      parentId !== undefined
        ? parentId
        : item.parentId === undefined || item.parentId === null
          ? 0
          : item.parentId;
    target.push({
      id: item.id,
      name: item.name,
      path: item.path,
      icon: item.icon ?? undefined,
      parentId: currentParent,
      sortOrder: item.sortOrder,
    });
    if (Array.isArray(item.children) && item.children.length) {
      flattenRawMenus(item.children, item.id, target);
    }
  });
  return target;
};

const sortMenus = (list: AdminMenuPermissionItem[]) => {
  list.sort((a, b) => {
    const orderA = Number(a.sortOrder || 0);
    const orderB = Number(b.sortOrder || 0);
    if (orderA !== orderB) return orderA - orderB;
    return String(a.id).localeCompare(String(b.id));
  });
  list.forEach((item) => sortMenus(item.children));
};

const flattenMenus = (
  list: AdminMenuPermissionItem[],
  target: AdminMenuPermissionItem[] = [],
) => {
  list.forEach((item) => {
    target.push(item);
    if (item.children.length) {
      flattenMenus(item.children, target);
    }
  });
  return target;
};

const findFirstPath = (list: AdminMenuPermissionItem[]): string => {
  for (const item of list) {
    const childPath = findFirstPath(item.children);
    if (childPath) return childPath;
    if (!item.disabled && !item.children.length && item.path && item.path !== LOGIN_PATH) return item.path;
  }
  return '';
};

const pruneMenus = (
  list: AdminMenuPermissionItem[],
): AdminMenuPermissionItem[] =>
  list
    .map((item) => ({
      ...item,
      children: pruneMenus(item.children),
    }))
    .filter((item) => {
      if (item.children.length > 0) return true;
      return !!item.path && item.path.startsWith(ROOT_PATH) && item.path !== LOGIN_PATH && !MENU_GROUPS.has(item.path);
    });

const unwrap = (payload: any) => (
  payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload
);

const currentUserRoleCodes = async () => {
  const me = await useAdminSessionStore().currentUser();
  const userId = Number(me?.id || 0);
  if (!userId) return [] as string[];
  const [roleRes, mineRes] = await Promise.all([
    listEnabledRoles(),
    getAdminUserRoleIds(userId),
  ]);
  const roles = unwrap(roleRes);
  const mine = unwrap(mineRes);
  const mineIds = new Set((Array.isArray(mine) ? mine : []).map((id: number) => Number(id)));
  return (Array.isArray(roles) ? roles : [])
    .filter((role: { id?: number; code?: string }) => mineIds.has(Number(role.id)))
    .map((role: { code?: string }) => String(role.code || ''))
    .filter(Boolean);
};

const hasMenuPath = (nodes: AdminMenuPermissionItem[], path: string): boolean =>
  nodes.some((node) => node.path === path || hasMenuPath(node.children, path));

const findMenuByPath = (
  nodes: AdminMenuPermissionItem[],
  path: string,
): AdminMenuPermissionItem | undefined => {
  for (const node of nodes) {
    if (node.path === path) return node;
    const found = findMenuByPath(node.children, path);
    if (found) return found;
  }
  return undefined;
};

const supplierPortalOrder = [
  `${SUPPLIER_PATH}/overview`,
  `${SUPPLIER_PATH}/profile`,
  `${SUPPLIER_PATH}/coverage-availability`,
  `${SUPPLIER_PATH}/service-area`,
  `${SUPPLIER_PATH}/availability`,
  `${SUPPLIER_PATH}/pricing`,
  `${SUPPLIER_PATH}/package-pricing`,
  `${SUPPLIER_PATH}/orders`,
  `${SUPPLIER_PATH}/staff`,
  `${SUPPLIER_PATH}/schedule`,
  `${SUPPLIER_PATH}/settlement`,
];

const pinSupplierStaffMenu = (roots: AdminMenuPermissionItem[]) => {
  const staffPath = `${SUPPLIER_PATH}/staff`;
  if (hasMenuPath(roots, staffPath)) return;
  const parent = findMenuByPath(roots, SUPPLIER_PATH);
  if (!parent) return;
  parent.children.push({
    id: 'supplier-staff',
    name: '员工管理',
    path: staffPath,
    icon: 'userfilled',
    parentId: parent.id,
    sortOrder: 80,
    children: [],
  });
};

const orderSupplierPortalMenus = (roots: AdminMenuPermissionItem[]) => {
  const parent = findMenuByPath(roots, SUPPLIER_PATH);
  if (!parent) return;
  parent.children.forEach((child) => {
    const index = supplierPortalOrder.indexOf(child.path);
    if (index >= 0) child.sortOrder = (index + 1) * 10;
  });
};

// Preserve legacy super-admin shortcuts without replacing server IDs or
// manufacturing any authorizations for other roles. The shared grouping pass
// handles their placement just like it handles an explicitly granted page.
const addLegacySuperAdminPages = (roots: AdminMenuPermissionItem[]) => {
  const defaults = [
    ['overview', ROOT_PATH, '工作台', 'house'],
    ['supplier-registration-whitelist', '/admin/developer/supplier-registration-whitelist', '供应商注册白名单', 'setting'],
    ['dev-config', '/admin/developer/dev-config', '研发配置', 'setting'],
    ['package-categories', '/admin/package/categories', '套餐分类', 'collection'],
    ['package-service-subcategories', '/admin/package/service-subcategories', '套餐服务子类', 'folder-opened'],
    ['package-spec-types', '/admin/package/spec-types', '套餐计价方式类型', 'ticket'],
    ['package-specs', '/admin/package/specs', '套餐计价方式', 'tickets'],
    ['package-services', '/admin/package/services', '套餐服务管理', 'goods'],
    ['package-list', PACKAGE_LIST_PATH, '套餐列表', 'tickets'],
    ['supplier-coverage', '/admin/supplier-coverage', '数据大盘', 'data-analysis'],
    ['comments', '/admin/comments', '评论管理', 'chat-dot-round'],
    ['marketing-coupons', '/admin/marketing/coupons', '优惠券', 'ticket'],
    ['marketing-campaigns', '/admin/marketing/campaigns', '限时活动', 'clock'],
    ['marketing-banners', '/admin/marketing/banners', '横幅广告和弹出窗口', 'picture'],
    ['customers', '/admin/customers', '客户档案', 'user'],
  ] as const;
  const add = (id: string, path: string, name: string, icon: string) => {
    if (!hasMenuPath(roots, path)) {
      roots.push({ id: 'fixed-' + id, path, name, icon, parentId: 0, sortOrder: 0, children: [] });
    }
  };
  for (const [id, path, name, icon] of defaults) add(id, path, name, icon);
  if (hasMenuPath(roots, '/admin/basic/suppliers')) {
    add('supplier-quotes', '/admin/basic/quotes', '报价管理', 'price-tag');
  }
};

const hydrateMenuState = (list: RawMenuItem[], roleCodes: string[] = []) => {
  const superAdmin = roleCodes.includes('SUPER_ADMIN');
  const platform = superAdmin || roleCodes.some((code) => PLATFORM_ROLE_CODES.has(code));
  const supplier = roleCodes.includes('SUPPLIER');
  adminMenuState.supplierStaffOnly = !platform && !supplier && roleCodes.includes('SUPPLIER_STAFF');
  adminMenuState.grantedIds = new Set(flattenRawMenus(list).map((item) => String(item.id)));
  adminMenuState.buttonCodes = Array.from(new Set(collectButtonPaths(list)));
  const rawFlatItems = flattenRawMenus(withoutButtonMenus(list));
  const nodeMap = new Map<string, AdminMenuPermissionItem>();

  rawFlatItems.forEach((item) => {
    const key = String(item.id);
    let normalizedPath = normalizePath(item.path);
    // /admin is the historical container even when the last child was
    // revoked or the catalog is unavailable. Only /admin/overview is a grant.
    if (normalizedPath === ROOT_PATH && item.path?.trim() !== '/admin/overview') normalizedPath = '';
    const normalizedParentId =
      item.parentId === undefined || item.parentId === null ? 0 : item.parentId;
    const existing = nodeMap.get(key);
    if (existing) {
      if (!existing.path && normalizedPath) {
        existing.path = normalizedPath;
      }
      if (!existing.name && item.name) {
        existing.name = item.name.trim();
      }
      if (!existing.icon && item.icon) {
        existing.icon = item.icon?.trim() || '';
      }
      return;
    }
    nodeMap.set(key, {
      id: item.id,
      name: item.name?.trim() || '',
      path: normalizedPath,
      icon: item.icon?.trim() || '',
      parentId: normalizedParentId,
      sortOrder: Number(item.sortOrder || 0),
      children: [],
    });
  });

  // Old coverage and availability grants now describe the same destination.
  // Retain one menu for each supplier path and reparent any existing children;
  // this only combines permissions that were present in the server response.
  const supplierMenuByPath = new Map<string, AdminMenuPermissionItem>();
  const duplicateMenuIds = new Map<string, string>();
  nodeMap.forEach((node, key) => {
    if (node.path !== SUPPLIER_PATH && !node.path.startsWith(`${SUPPLIER_PATH}/`)) return;
    const existing = supplierMenuByPath.get(node.path);
    if (!existing) {
      supplierMenuByPath.set(node.path, node);
      return;
    }
    duplicateMenuIds.set(key, String(existing.id));
    nodeMap.delete(key);
  });

  const roots: AdminMenuPermissionItem[] = [];
  nodeMap.forEach((node) => {
    const originalParentKey = String(node.parentId);
    const parentKey = duplicateMenuIds.get(originalParentKey) || originalParentKey;
    const parent =
      parentKey && parentKey !== '0' ? nodeMap.get(parentKey) : undefined;
    if (parent && parent !== node) {
      node.parentId = parent.id;
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  });

  if (!platform) {
    // Supplier and staff credentials must not inherit stale platform grants.
    const keepPortal = (nodes: AdminMenuPermissionItem[]) => {
      for (let index = nodes.length - 1; index >= 0; index--) {
        const node = nodes[index]!;
        keepPortal(node.children);
        if (node.path === SUPPLIER_PATH || node.path.startsWith(SUPPLIER_PATH + '/')) continue;
        if (node.children.length) node.path = '';
        else nodes.splice(index, 1);
      }
    };
    keepPortal(roots);
  }
  if (superAdmin) addLegacySuperAdminPages(roots);
  if (supplier) {
    if (superAdmin) pinSupplierStaffMenu(roots);
    orderSupplierPortalMenus(roots);
  }
  sortMenus(roots);
  const menus = platform
    ? groupAdminMenus(pruneMenus(roots), { showUnavailable: superAdmin })
    : pruneMenus(roots);
  const flat = flattenMenus(menus);
  const allowedPaths = Array.from(
    new Set(
      flat
        .filter((item) => !item.disabled && !item.children.length && !MENU_GROUPS.has(item.path))
        .map((item) => item.path)
        .filter(
          (path) =>
            !!path && path !== LOGIN_PATH && path.startsWith(ROOT_PATH),
        ),
    ),
  );

  adminMenuState.menus = menus;
  adminMenuState.flatMenus = flat;
  adminMenuState.allowedPaths = allowedPaths;
  adminMenuState.firstPath = findFirstPath(menus) || ROOT_PATH;
};

export const resetAdminMenuPermissions = () => {
  loadVersion += 1;
  pendingLoad = null;
  adminMenuState.loaded = false;
  adminMenuState.lastToken = '';
  adminMenuState.menus = [];
  adminMenuState.flatMenus = [];
  adminMenuState.allowedPaths = [];
  adminMenuState.firstPath = ROOT_PATH;
  adminMenuState.superAdmin = false;
  adminMenuState.supplierStaffOnly = false;
  adminMenuState.grantedIds = new Set();
  adminMenuState.buttonCodes = [];
  adminMenuState.buttonCatalog = [];
};

export const loadAdminMenuPermissions = async (force = false) => {
  const token = getAdminAuthStorageValue('token');
  if (!token) {
    resetAdminMenuPermissions();
    const isSupplierDemoPreview =
      import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('preview') === 'supplier';
    if (isSupplierDemoPreview) {
      hydrateMenuState([]);
    }
    adminMenuState.loaded = true;
    return adminMenuState;
  }

  if (
    !force &&
    adminMenuState.loaded &&
    adminMenuState.lastToken &&
    adminMenuState.lastToken === token
  ) {
    return adminMenuState;
  }

  if (pendingLoad && !force) {
    await pendingLoad;
    return adminMenuState;
  }

  const version = loadVersion + 1;
  loadVersion = version;
  const task = (async () => {
    const res = await getCurrentUserRoles();
    if (version !== loadVersion) return;
    let roleCodes: string[] = [];
    try {
      roleCodes = await currentUserRoleCodes();
    } catch (error) {
      console.error('Failed to resolve the current account roles for the menu:', error);
    }
    if (version !== loadVersion) return;
    const superAdmin = roleCodes.includes('SUPER_ADMIN');
    let catalog: string[] = [];
    if (typeof getAll === 'function') {
      try {
        const all = parseMenuList(await getAll());
        catalog = collectButtonPaths(all);
      } catch (error) {
        console.error('Failed to load the button permission catalog:', error);
        catalog = [];
      }
    }
    if (version !== loadVersion) return;
    adminMenuState.superAdmin = superAdmin;
    adminMenuState.buttonCatalog = Array.from(new Set(catalog));
    hydrateMenuState(parseMenuList(res), roleCodes);
    adminMenuState.lastToken = token;
    adminMenuState.loaded = true;
  })()
    .catch((error) => {
      if (version !== loadVersion) return;
      adminMenuState.loaded = false;
      adminMenuState.lastToken = '';
      adminMenuState.menus = [];
      adminMenuState.flatMenus = [];
      adminMenuState.allowedPaths = [];
      adminMenuState.firstPath = ROOT_PATH;
      adminMenuState.superAdmin = false;
      adminMenuState.supplierStaffOnly = false;
      adminMenuState.grantedIds = new Set();
      adminMenuState.buttonCodes = [];
      adminMenuState.buttonCatalog = [];
      throw error;
    })
    .finally(() => {
      if (pendingLoad === task) pendingLoad = null;
    });

  pendingLoad = task;
  await pendingLoad;
  return adminMenuState;
};

export { ADMIN_NO_ACCESS_PATH };

export const canAction = (code: string) => {
  if (isSupplierPortalButton(code)) return true;
  return buttonAllowed({
    superAdmin: adminMenuState.superAdmin,
    catalog: adminMenuState.buttonCatalog,
    granted: adminMenuState.buttonCodes,
    code,
  });
};

export const getFirstAllowedAdminPath = () =>
  pickAdminEntryPath(adminMenuState.allowedPaths, adminMenuState.firstPath);

/** 只分配订单菜单的主账号不能因此取得员工工作台的其他入口。 */
export const isSupplierStaffOrdersOnly = () =>
  adminMenuState.supplierStaffOnly && adminMenuState.allowedPaths.includes(`${SUPPLIER_PATH}/orders`);

export const resolveAllowedAdminPath = (path: string) => {
  const normalized = normalizePath(path);
  if (!normalized) return '';
  if (normalized === LOGIN_PATH) return LOGIN_PATH;
  if (!normalized.startsWith(ROOT_PATH)) return normalized;
  if (normalized === ADMIN_NO_ACCESS_PATH) return ADMIN_NO_ACCESS_PATH;
  if (adminMenuState.allowedPaths.includes(normalized)) return normalized;
  if (adminMenuState.superAdmin && (normalized === '/admin/review-notices' ||
      normalized === '/admin/account-deletions/suppliers')) return normalized;

  // A section can include pages with unrelated legacy URLs. Never infer
  // access from a URL prefix or turn a directory into a wildcard grant.
  if (normalized === ROOT_PATH) return adminMenuState.allowedPaths[0] || '';
  if (MENU_GROUPS.has(normalized)) {
    const group = findMenuByPath(adminMenuState.menus, normalized);
    const target = group && findFirstPath(group.children);
    if (target && adminMenuState.allowedPaths.includes(target)) return target;
    // Older bookmarks used /admin/users for both account types.
    if (normalized === '/admin/users' && adminMenuState.allowedPaths.includes('/admin/users/suppliers')) {
      return '/admin/users/suppliers';
    }
  }
  return '';
};

export const hasAdminMenuAccess = (path: string) => {
  const normalized = normalizePath(path);
  return !!normalized && resolveAllowedAdminPath(normalized) === normalized;
};
