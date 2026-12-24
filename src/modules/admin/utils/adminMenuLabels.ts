import { adminMessages, type AdminLocale } from '@/modules/admin/locales';

type MenuLabelSource = { path?: string; children?: readonly unknown[] | null };

const menuLabelKeyByPath: Record<string, string> = {
  '/admin': 'admin.layout.overview',
  '/admin/overview': 'admin.layout.overview',
  '/admin/order-center': 'admin.layout.orderCenter',
  '/admin/service-center': 'admin.layout.serviceCenter',
  '/admin/supplier-center': 'admin.layout.supplierCenter',
  '/admin/crm': 'admin.layout.crmCenter',
  '/admin/crm/leads': 'admin.layout.crmLeads',
  '/admin/crm/segments': 'admin.layout.crmSegments',
  '/admin/crm/tags': 'admin.layout.crmTags',
  '/admin/crm/channels': 'admin.layout.crmChannels',
  '/admin/crm/free-code': 'admin.layout.crmFreeCode',
  '/admin/crm/follow-ups': 'admin.layout.crmFollowUps',
  '/admin/crm/risk': 'admin.layout.crmRisk',
  '/admin/finance': 'admin.layout.financeCenter',
  '/admin/system': 'admin.layout.systemManagement',
  '/admin/review-notices': 'admin.reviewNotice.label',
  '/admin/account-deletions': 'admin.layout.accountDeletions',
  '/admin/account-deletions/suppliers': 'admin.layout.supplierAccountDeletions',
  '/admin/supplier-coverage': 'admin.layout.dataBoard',
  '/admin/comments': 'admin.layout.comments',
  '/admin/marketing': 'admin.layout.marketing',
  '/admin/marketing/coupons': 'admin.layout.coupons',
  '/admin/marketing/campaigns': 'admin.layout.campaigns',
  '/admin/marketing/promotions': 'admin.layout.websitePromotions',
  '/admin/marketing/banners': 'admin.layout.banners',
  '/admin/marketing/festival-themes': 'admin.layout.festivalThemes',
  '/admin/orders': 'admin.layout.order',
  '/admin/products': 'admin.layout.product',
  '/admin/packages': 'admin.layout.packages',
  '/admin/package': 'admin.layout.packages',
  '/admin/package/categories': 'admin.layout.packageCategories',
  '/admin/package/service-subcategories': 'admin.layout.packageServiceSubcategories',
  '/admin/package/spec-types': 'admin.layout.packageSpecTypes',
  '/admin/package/specs': 'admin.layout.packageSpecs',
  '/admin/package/services': 'admin.layout.packageServices',
  '/admin/package/packages': 'admin.layout.packageList',
  '/admin/customers': 'admin.layout.customers',
  '/admin/users': 'admin.layout.user',
  '/admin/users/platform': 'admin.layout.platformAccounts',
  '/admin/users/suppliers': 'admin.layout.supplierAccounts',
  '/admin/basic': 'admin.layout.basicData',
  '/admin/basic/categories': 'admin.layout.categoryL1',
  '/admin/basic/subcategories': 'admin.layout.categoryL2',
  '/admin/basic/spec-types': 'admin.layout.specType',
  '/admin/basic/specs': 'admin.layout.spec',
  '/admin/basic/addon-categories': 'admin.layout.addonCategory',
  '/admin/basic/addons': 'admin.layout.addon',
  '/admin/suppliers': 'admin.layout.supplier',
  '/admin/basic/suppliers': 'admin.layout.supplier',
  '/admin/basic/quotes': 'admin.layout.supplierQuotes',
  '/admin/basic/service-areas': 'admin.layout.serviceAreas',
  '/admin/notifications': 'admin.layout.notifications',
  '/admin/sys-config': 'admin.layout.sysConfig',
  '/admin/developer': 'admin.layout.developerTools',
  '/admin/developer/supplier-registration-whitelist': 'admin.layout.supplierRegistrationWhitelist',
  '/admin/developer/dev-config': 'admin.layout.devConfig',
  '/admin/supplier-management': 'admin.supplierPortal.workspaceTitle',
  '/admin/supplier-management/overview': 'admin.layout.supplierOverview',
  '/admin/supplier-management/profile': 'admin.supplierPortal.profile',
  '/admin/supplier-management/service-area': 'admin.supplierPortal.coverage',
  '/admin/supplier-management/coverage-availability': 'admin.supplierPortal.coverage',
  '/admin/supplier-management/staff': 'admin.layout.supplierStaff',
  '/admin/supplier-management/schedule': 'admin.layout.supplierSchedule',
  '/admin/supplier-management/availability': 'admin.supplierPortal.coverage',
  '/admin/supplier-management/orders': 'admin.layout.supplierOrders',
  '/admin/supplier-management/pricing': 'admin.supplierPortal.services',
  '/admin/supplier-management/package-pricing': 'admin.supplierPortal.packages',
  '/admin/supplier-management/settlement': 'admin.layout.supplierSettlement',
};

export const menuLabelKey = (item: MenuLabelSource) => {
  if (!item.path || (item.path === '/admin' && item.children?.length)) return '';
  return menuLabelKeyByPath[item.path] || '';
};

const localeText = (localeName: AdminLocale, key: string) => {
  const value = key.split('.').reduce<unknown>((node, part) => {
    if (!node || typeof node !== 'object') return undefined;
    return (node as Record<string, unknown>)[part];
  }, adminMessages[localeName]);
  return typeof value === 'string' ? value : '';
};

// Keep familiar search terms working after the taxonomy migration.
const legacyLabels: Record<string, string[]> = {
  'admin.layout.overview': ['概览'],
  'admin.layout.customers': ['客户管理', 'Customers'],
  'admin.layout.basicData': ['基础数据', 'Basic data'],
};

export const menuSearchLabels = (item: MenuLabelSource) => {
  const key = menuLabelKey(item);
  if (!key) return [];
  return [localeText('zh', key), localeText('en', key), ...(legacyLabels[key] || [])];
};
