// Layout is independent of authorization. Always pass the server's filtered tree
// (or the assignable catalog in the editor), never expand grants from this map.
export type AdminMenuNode = {
  id: string | number;
  name: string;
  path: string;
  icon?: string;
  parentId: string | number;
  sortOrder: number;
  children: AdminMenuNode[];
  disabled?: boolean;
};

const sections = [
  ['order-center', '订单中心', ['orders', 'comments']],
  ['service-center', '服务中心', ['products', 'package']],
  ['supplier-center', '供应商中心', [
    'basic/suppliers', 'basic/quotes', 'supplier-coverage', 'users/suppliers', 'account-deletions/suppliers',
  ]],
  ['crm', 'CRM 客户中心', ['customers']],
  ['marketing', '营销中心', [
    'marketing/coupons', 'marketing/campaigns', 'marketing/promotions', 'marketing/banners', 'marketing/festival-themes',
  ]],
  ['finance', '财务中心', []],
  ['basic', '基础配置', [
    'basic/categories', 'basic/subcategories', 'basic/specs', 'basic/spec-types',
    'basic/addon-categories', 'basic/addons', 'basic/service-areas',
  ]],
  ['system', '系统管理', ['users', 'account-deletions', 'notifications', 'review-notices', 'sys-config', 'developer']],
] as const;

const subgroups = [
  ['package', '套餐管理', [
    'package/categories', 'package/service-subcategories', 'package/spec-types',
    'package/specs', 'package/services', 'package/packages',
  ]],
  ['users', '用户管理', ['users/platform']],
  ['developer', '开发工具', ['developer/supplier-registration-whitelist', 'developer/dev-config']],
] as const;

const pendingCrm = [
  ['leads', '潜在客户'], ['segments', '客户分群'], ['tags', '标签管理'], ['channels', '渠道管理'],
  ['free-code', '免费 Code'], ['follow-ups', '客户跟进'], ['risk', '风控管理'],
] as const;

const pathOf = (key: string) => '/admin/' + key;
export const adminSectionPaths = sections.map(([key]) => pathOf(key));
// V141 derives these folders from page grants on read. The two older
// directories have existing explicit IDs and keep their original semantics.
export const isDisplayOnlySection = (path: string) =>
  adminSectionPaths.includes(path) && path !== '/admin/marketing' && path !== '/admin/basic';

const groups = [...sections, ...subgroups];
export const adminGroupPaths = new Set(groups.map(([key]) => pathOf(key)));
const pages = new Set(groups.flatMap(([, , keys]) => keys.map(pathOf)));
const pendingPaths = new Set(pendingCrm.map(([slug]) => pathOf('crm/' + slug)));

const displayNode = (path: string, name: string, disabled = false): AdminMenuNode => ({
  id: 'display:' + path, path, name, parentId: 0, sortOrder: 0, children: [], disabled,
});

/**
 * V140 has legacy containers, V141 has centers. A partial response may contain
 * only leaf IDs. Keep real IDs (including buttons) and wrap only present pages.
 * These parentIds are for display; use the original tree when saving grants.
 */
export function groupAdminMenus(
  nodes: AdminMenuNode[],
  { editor = false, showUnavailable = false } = {},
): AdminMenuNode[] {
  const collected = new Map<string, AdminMenuNode[]>();
  const overview: AdminMenuNode[] = [];
  const portal: AdminMenuNode[] = [];

  function collect(list: AdminMenuNode[]): AdminMenuNode[] {
    const other: AdminMenuNode[] = [];
    for (const item of list) {
      const { path } = item;
      if (path.startsWith('btn:')) {
        other.push(item);
        continue;
      }
      if (path === '/admin/supplier-management' || path.startsWith('/admin/supplier-management/')) {
        portal.push(item);
        continue;
      }
      if (pendingPaths.has(path)) continue; // No corresponding pages or actions yet.
      // In the sidebar only the real /admin/overview page is normalized to /admin.
      if (path === '/admin/overview' || (!editor && path === '/admin' && !item.children.length)) {
        overview.push({ ...item, parentId: 0, sortOrder: 0 });
        continue;
      }

      const children = collect(item.children);
      const key = path === '/admin/suppliers' ? '/admin/basic/suppliers'
        : path === '/admin/packages' ? '/admin/package/packages' : path;
      if (adminGroupPaths.has(key) || pages.has(key)) {
        const matches = collected.get(key) || [];
        matches.push({ ...item, children });
        collected.set(key, matches);
      } else if (!path || path === '/admin') {
        // Never reinterpret the legacy directory as the dashboard permission.
        if (children.length) other.push({ ...item, path: '', children });
      } else if (!item.children.length || children.length) {
        other.push({ ...item, children });
      }
    }
    return other;
  }

  const other = collect(nodes);
  const preview = showUnavailable && !editor;
  const result = editor ? overview : overview.slice(0, 1);
  // Build inner groups first so orphaned leaf grants stay in their proper section.
  for (const [key, name, children] of [...subgroups, ...sections]) {
    const path = pathOf(key);
    const sources = collected.get(path) || [];
    const group = sources[0] || displayNode(path, name);
    const entries = children.flatMap((child) => {
      const matches = collected.get(pathOf(child)) || [];
      return editor ? matches : matches.slice(0, 1);
    });
    if (preview && key === 'crm') {
      for (const [slug, label] of pendingCrm) entries.push(displayNode(pathOf('crm/' + slug), label, true));
    }
    // Keep supplier workspace permissions separate from the platform center's
    // "select all" in the editor, even when a dual-role user can see both.
    if (!editor && key === 'supplier-center') entries.push(...portal);
    entries.push(...sources.flatMap((item) => item.children));
    const top = adminSectionPaths.indexOf(path);
    const section: AdminMenuNode = {
      ...group, name, parentId: 0, sortOrder: (top + 1) * 10,
      children: entries.map((item, index) => ({ ...item, parentId: group.id, sortOrder: index + 1 })),
    };
    if (top < 0) collected.set(path, entries.length ? [section] : []);
    else if (entries.length) result.push(section);
    else if (preview && key === 'finance') result.push({ ...section, disabled: true });
  }
  if (editor) result.push(...portal);
  return [...result, ...other];
}
