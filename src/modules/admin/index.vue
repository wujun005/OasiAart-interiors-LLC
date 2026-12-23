<template>
  <div
    class="admin-page"
    :class="{
      'admin-page--orders-h5': isOrdersH5,
      'admin-page--supplier': isSupplierPortal,
      'admin-page--collapsed': isSidebarCollapsed,
    }"
  >
    <el-container class="layout">
      <el-aside
        v-if="!isOrdersH5"
        :width="isSidebarCollapsed ? '88px' : '272px'"
        class="sidebar"
      >
        <div class="brand">
          <span class="brand__mark">
            <img
              src="/assets/images/client/hourx-mark.svg"
              :alt="isSidebarCollapsed ? 'HourX' : ''"
            />
          </span>
          <span v-show="!isSidebarCollapsed" class="brand__copy">
            <strong>HourX</strong>
            <small>{{ brandLabel }}</small>
          </span>
        </div>
        <SupplierIdentityCard v-if="isSupplierPortal" :compact="isSidebarCollapsed" />
        <div v-show="!isSidebarCollapsed" class="navigation-label">{{ navigationLabel }}</div>
        <label v-if="menuTree.length" v-show="!isSidebarCollapsed" class="menu-search">
          <el-icon aria-hidden="true"><Search /></el-icon>
          <input
            v-model="menuQuery"
            type="search"
            enterkeyhint="search"
            :placeholder="t('admin.layout.menuSearch')"
            :aria-label="t('admin.layout.menuSearch')"
            @keydown.enter.prevent="openMenuSearchMatch"
            @keydown.esc.prevent="menuQuery = ''"
          />
          <button
            v-if="menuQuery"
            type="button"
            class="menu-search__clear"
            :aria-label="t('admin.layout.menuSearchClear')"
            @click="menuQuery = ''"
          >
            ×
          </button>
        </label>
        <el-menu
          v-show="displayedMenuTree.length"
          :key="menuRenderKey"
          :default-active="activeMenu"
          :default-openeds="openedMenuIndexes"
          :collapse="isSidebarCollapsed"
          :collapse-transition="false"
          class="menu"
          @select="handleSelect"
        >
          <PermissionMenuItem
            v-for="item in displayedMenuTree"
            :key="item.id"
            :item="item"
            :resolve-icon="resolveMenuIcon"
            :resolve-label="resolveMenuLabel"
            :resolve-badge="resolveSupplierBadge"
          />
        </el-menu>
        <div v-if="!menuTree.length" class="menu-empty">
          {{ t('admin.layout.noMenuPermission') }}
        </div>
        <div v-else-if="!isSidebarCollapsed && normalizedMenuQuery && !displayedMenuTree.length" class="menu-empty">
          {{ t('admin.layout.menuSearchEmpty') }}
        </div>
        <div class="sidebar-foot">
          <span class="sidebar-foot__signal" aria-hidden="true"><i /></span>
          <span v-show="!isSidebarCollapsed" class="sidebar-foot__copy">
            <strong>{{ systemOnlineLabel }}</strong>
            <small>{{ secureConsoleLabel }}</small>
          </span>
        </div>
      </el-aside>
      <el-container class="workspace">
        <el-header class="header">
          <div class="header-leading">
            <div v-if="route.name === 'admin-supplier-orders-h5'" class="staff-mobile-brand" aria-label="HourX">
              <img src="/assets/images/client/hourx-mark.svg" alt="" />
              <strong>HourX</strong>
            </div>
            <button
              v-if="!isOrdersH5"
              type="button"
              class="sidebar-toggle"
              :aria-label="sidebarToggleLabel"
              :title="sidebarToggleLabel"
              @click="toggleSidebar"
            >
              <el-icon><component :is="isSidebarCollapsed ? Expand : Fold" /></el-icon>
            </button>
            <div class="page-heading">
              <span class="page-heading__eyebrow">{{ consoleLabel }}</span>
              <h1 class="breadcrumb" :title="pageTitle">{{ pageTitle }}</h1>
            </div>
          </div>
          <div class="actions">
            <div v-if="!isOrdersH5" class="header-date">
              <span>{{ todayLabel }}</span>
              <strong>{{ formattedDate }}</strong>
            </div>
            <el-select
              v-model="currentLocale"
              size="small"
              class="lang-switcher"
              :aria-label="t('admin.common.language')"
              @change="handleLocaleChange"
            >
              <el-option value="zh" :label="t('admin.common.langZh')" />
              <el-option value="en" :label="t('admin.common.langEn')" />
            </el-select>
            <el-button
              class="header-icon-button"
              circle
              :aria-label="t('admin.common.refresh')"
              :title="t('admin.common.refresh')"
              @click="refresh"
            >
              <el-icon><Refresh /></el-icon>
            </el-button>
            <ReviewNoticeBell v-if="!isSupplierPortal && !isOrdersH5" />
            <div v-if="!isOrdersH5" class="account-chip">
              <span class="account-chip__avatar">{{ accountInitial }}</span>
              <span class="account-chip__copy">
                <strong>{{ accountName }}</strong>
                <small>{{ administratorLabel }}</small>
              </span>
            </div>
            <el-button
              class="password-button"
              :aria-label="t('admin.common.changePassword')"
              :title="t('admin.common.changePassword')"
              @click="openPasswordDialog"
            >
              <el-icon><Lock /></el-icon>
              <span>{{ t('admin.common.changePassword') }}</span>
            </el-button>
            <el-button
              class="logout-button"
              :aria-label="t('admin.common.logout')"
              :title="t('admin.common.logout')"
              @click="handleLogout"
            >
              <el-icon><SwitchButton /></el-icon>
              <span>{{ t('admin.common.logout') }}</span>
            </el-button>
          </div>
        </el-header>
        <el-dialog
          v-model="passwordVisible"
          class="own-password-dialog"
          :title="t('admin.common.changePassword')"
          width="min(420px, calc(100vw - 32px))"
          append-to-body
        >
          <el-form label-position="top" @submit.prevent="saveOwnPassword">
            <el-radio-group v-model="passwordForm.method" class="password-method">
              <el-radio-button value="old">{{ t('admin.login.useOldPassword') }}</el-radio-button>
              <el-radio-button value="code">{{ t('admin.login.useVerifyCode') }}</el-radio-button>
            </el-radio-group>
            <el-form-item v-if="passwordForm.method === 'old'" :label="t('admin.user.form.oldPassword')" required>
              <el-input
                v-model="passwordForm.oldPassword"
                type="password"
                show-password
                autocomplete="current-password"
                :placeholder="t('admin.user.form.oldPasswordPlaceholder')"
              />
            </el-form-item>
            <template v-else>
              <el-form-item :label="t('admin.login.phoneLabel')" required>
                <div class="password-phone">
                  <el-select v-model="passwordForm.dialCode" class="dial-prepend">
                    <el-option v-for="item in PHONE_DIAL_OPTIONS" :key="item.value" :label="item.value" :value="item.value" />
                  </el-select>
                  <el-input v-model="passwordForm.phone" maxlength="15" inputmode="numeric" placeholder="501234567" />
                </div>
              </el-form-item>
              <el-form-item :label="t('admin.login.codeLabel')" required>
                <div class="password-phone">
                  <el-input v-model="passwordForm.code" maxlength="6" inputmode="numeric" :placeholder="t('admin.login.codePlaceholder')" />
                  <el-button :disabled="passwordCodeWait > 0 || passwordSending" @click="sendOwnCode">
                    {{ passwordCodeWait > 0 ? t('admin.login.resendIn', { seconds: passwordCodeWait }) : t('admin.login.sendCode') }}
                  </el-button>
                </div>
              </el-form-item>
            </template>
            <el-form-item :label="t('admin.user.form.newPassword')" required>
              <el-input
                v-model="passwordForm.newPassword"
                type="password"
                show-password
                autocomplete="new-password"
                :placeholder="t('admin.user.form.newPasswordPlaceholder')"
              />
            </el-form-item>
            <el-form-item :label="t('admin.user.form.confirmPassword')" required>
              <el-input
                v-model="passwordForm.confirmPassword"
                type="password"
                show-password
                autocomplete="new-password"
                :placeholder="t('admin.user.form.confirmPasswordPlaceholder')"
              />
            </el-form-item>
          </el-form>
          <template #footer>
            <el-button @click="passwordVisible = false">{{ t('admin.user.actions.cancel') }}</el-button>
            <el-button type="primary" :loading="passwordSaving" @click="saveOwnPassword">{{ t('admin.user.actions.save') }}</el-button>
          </template>
        </el-dialog>
        <el-dialog
          v-model="passwordGateRequired"
          class="password-gate"
          width="440px"
          align-center
          :title="t('admin.passwordGate.title')"
          :close-on-click-modal="false"
          :close-on-press-escape="false"
          :show-close="false"
          append-to-body
        >
          <p class="password-gate__note">{{ t('admin.passwordGate.desc') }}</p>
          <el-form label-position="top" @submit.prevent>
            <el-form-item :label="t('admin.login.newPassword')">
              <el-input v-model="passwordGateForm.password" type="password" show-password autocomplete="new-password" />
            </el-form-item>
            <el-form-item :label="t('admin.login.confirmPassword')">
              <el-input v-model="passwordGateForm.confirm" type="password" show-password autocomplete="new-password" />
            </el-form-item>
          </el-form>
          <template #footer>
            <el-button type="primary" :loading="passwordGateSaving" @click="submitInitialPassword">
              {{ t('admin.user.actions.save') }}
            </el-button>
          </template>
        </el-dialog>
        <el-main class="content">
          <RouterView v-slot="{ Component: RouteComponent }">
            <Transition name="admin-route" mode="out-in">
              <component v-if="!passwordGatePending && !passwordGateRequired" :is="RouteComponent" :key="contentKey" />
            </Transition>
          </RouterView>
        </el-main>
      </el-container>
    </el-container>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, type Component } from 'vue';
import axios from 'axios';
import { ElMessage, ElNotification } from 'element-plus';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
  House,
  Document,
  User,
  Goods,
  Present,
  FolderOpened,
  CollectionTag,
  Collection,
  Tickets,
  Ticket,
  Clock,
  Picture,
  OfficeBuilding,
  UserFilled,
  Calendar,
  List,
  PriceTag,
  DataAnalysis,
  ChatDotRound,
  Location,
  Wallet,
  Fold,
  Expand,
  Refresh,
  Lock,
  Bell,
  Setting,
  SwitchButton,
  Search,
  Menu as MenuIcon,
} from '@element-plus/icons-vue';
import { ADMIN_LOCALE_STORAGE_KEY, adminMessages, type AdminLocale } from '@/modules/admin/locales';
import { filterAdminMenu } from '@/modules/admin/utils/menuSearch';
import {
  clearAdminAuthState,
  getAdminAuthStorageValue,
} from '@/utils/auth-state';
import PermissionMenuItem from '@/modules/admin/components/PermissionMenuItem.vue';
import ReviewNoticeBell from '@/modules/admin/components/ReviewNoticeBell.vue';
import SupplierIdentityCard from '@/modules/admin/components/SupplierIdentityCard.vue';
import {
  adminMenuState,
  isSupplierStaffOrdersOnly,
  loadAdminMenuPermissions,
  resetAdminMenuPermissions,
  resolveAllowedAdminPath,
  type AdminMenuPermissionItem,
} from '@/modules/admin/utils/menuPermission';
import { useAdminSessionStore } from '@/modules/admin/stores/session';
import { supplierShelfNoticeUnread } from '@/modules/admin/utils/supplierShelfNotice';
import { setInitialAdminPassword, updateAdminUserPassword } from '@/modules/admin/api/user'
import { platformAttention } from '@/modules/admin/api/order'
import { resetAdminPassword, sendAdminVerifyCode } from '@/modules/admin/api'
import { DEFAULT_PHONE_DIAL, PHONE_DIAL_OPTIONS, joinPhone, splitPhone } from '@/utils/phone-dial';

const route = useRoute();
const refreshTick = ref(0);
const contentKey = computed(() => `${route.matched[1]?.path || route.path}:${refreshTick.value}`);
const isOrdersH5 = computed(() =>
  route.name === 'admin-orders-h5' || route.name === 'admin-supplier-orders-h5');
const isSupplierPortal = computed(() => route.path.startsWith('/admin/supplier-management'));
const isStaffOrdersWorkspace = computed(() => isSupplierStaffOrdersOnly());
const session = useAdminSessionStore();
const router = useRouter();
const { t, locale } = useI18n({ useScope: 'global' });
const currentLocale = ref<AdminLocale>(locale.value === 'en' ? 'en' : 'zh');
const getInitialSidebarCollapsed = () => {
  try {
    if (isSupplierPortal.value) return window.innerWidth < 760;
    return window.innerWidth < 1180 || localStorage.getItem('hourx.admin.sidebarCollapsed') === '1';
  } catch {
    return false;
  }
};
const isSidebarCollapsed = ref(getInitialSidebarCollapsed());
const menuQuery = ref('');
const supplierMenuOrder = [
  '/admin/supplier-management/overview',
  '/admin/supplier-management/profile',
  '/admin/supplier-management/coverage-availability',
  '/admin/supplier-management/pricing',
  '/admin/supplier-management/package-pricing',
  '/admin/supplier-management/orders',
  '/admin/supplier-management/staff',
];
const menuTree = computed(() => {
  if (!isSupplierPortal.value) return adminMenuState.menus;
  const menus = new Map<string, AdminMenuPermissionItem>();
  adminMenuState.flatMenus.forEach((item) => {
    const path = item.path === '/admin/supplier-management'
      ? '/admin/supplier-management/overview'
      : item.path;
    if (!supplierMenuOrder.includes(path) || menus.has(path)) return;
    menus.set(path, { ...item, path, children: [] });
  });
  const individual = Number(session.details[String(session.me?.supplierId || '')]?.supplierType) === 2;
  return supplierMenuOrder.flatMap((path) => {
    if (!menus.has(path) || (individual && path.endsWith('/staff'))) return [];
    return [menus.get(path)!];
  });
});
const getMenuIndex = (item: AdminMenuPermissionItem) =>
  item.path || `menu-${item.id}`;

const localeText = (localeName: AdminLocale, key: string) => {
  const value = key.split('.').reduce<unknown>((node, part) => {
    if (!node || typeof node !== 'object') return undefined;
    return (node as Record<string, unknown>)[part];
  }, adminMessages[localeName]);
  return typeof value === 'string' ? value : '';
};

const menuSearchLabels = (item: AdminMenuPermissionItem) => {
  const key = item.path ? menuLabelKeyByPath[item.path] : '';
  return key ? [localeText('zh', key), localeText('en', key)] : [];
};

const normalizedMenuQuery = computed(() => menuQuery.value.trim());
const displayedMenuTree = computed(() => (
  isSidebarCollapsed.value
    ? menuTree.value
    : filterAdminMenu(menuTree.value, normalizedMenuQuery.value, menuSearchLabels)
));
const menuRenderKey = computed(() => (
  isSidebarCollapsed.value ? 'collapsed' : `expanded:${normalizedMenuQuery.value.toLowerCase()}`
));

const menuByPath = computed(() => {
  const map = new Map<string, AdminMenuPermissionItem>();
  adminMenuState.flatMenus.forEach((item) => {
    if (item.path) {
      map.set(item.path, item);
    }
  });
  menuTree.value.forEach((item) => {
    if (item.path) map.set(item.path, item);
  });
  return map;
});

const defaultOpeneds = computed(() =>
  adminMenuState.flatMenus
    .filter((item) => Array.isArray(item.children) && item.children.length > 0)
    .map((item) => getMenuIndex(item)),
);
const openedMenuIndexes = computed(() => {
  if (!normalizedMenuQuery.value || isSidebarCollapsed.value) return defaultOpeneds.value;
  const indexes: string[] = [];
  const walk = (items: AdminMenuPermissionItem[]) => {
    items.forEach((item) => {
      if (!item.children?.length) return;
      indexes.push(getMenuIndex(item));
      walk(item.children);
    });
  };
  walk(displayedMenuTree.value);
  return indexes;
});

const activeMenu = computed(() => {
  const path = resolveAllowedAdminPath(route.path);
  return path || '';
});

const pageTitle = computed(() => {
  if (route.name === 'admin-supplier-orders-h5') return t('admin.layout.supplierOrders');
  if (route.path === '/admin/review-notices') return t('admin.reviewNotice.label');
  if (!activeMenu.value) return t('admin.layout.overview');
  const activeItem = menuByPath.value.get(activeMenu.value);
  return activeItem ? resolveMenuLabel(activeItem) : t('admin.layout.overview');
});

const brandLabel = computed(() => route.path.startsWith('/admin/supplier-management')
  ? t('admin.layout.supplierPortal')
  : t('admin.layout.logo'));

const consoleLabel = computed(() => currentLocale.value === 'zh'
  ? '运营管理中枢'
  : 'OPERATIONS CONSOLE');
const navigationLabel = computed(() => currentLocale.value === 'zh' ? '工作导航' : 'WORKSPACE');
const systemOnlineLabel = computed(() => currentLocale.value === 'zh' ? '安全会话已连接' : 'Secure session connected');
const secureConsoleLabel = computed(() => currentLocale.value === 'zh' ? '安全运营环境' : 'Secure operations');
const administratorLabel = computed(() => isSupplierPortal.value
  ? (currentLocale.value === 'zh' ? '供应商账号' : 'Supplier account')
  : (currentLocale.value === 'zh' ? '管理员' : 'Administrator'));
const todayLabel = computed(() => currentLocale.value === 'zh' ? '今天' : 'Today');
const sidebarToggleLabel = computed(() => {
  if (isSidebarCollapsed.value) {
    return currentLocale.value === 'zh' ? '展开侧边栏' : 'Expand sidebar';
  }
  return currentLocale.value === 'zh' ? '收起侧边栏' : 'Collapse sidebar';
});
const formattedDate = computed(() => new Intl.DateTimeFormat(
  currentLocale.value === 'zh' ? 'zh-CN' : 'en-GB',
  { month: 'short', day: '2-digit', weekday: 'short' },
).format(new Date()));
const accountName = computed(() => getAdminAuthStorageValue('username')
  || (isSupplierPortal.value ? 'HourX Supplier' : 'HourX Admin'));
const accountInitial = computed(() => accountName.value.trim().charAt(0).toUpperCase() || 'H');

const toggleSidebar = () => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value;
  try {
    localStorage.setItem(
      'hourx.admin.sidebarCollapsed',
      isSidebarCollapsed.value ? '1' : '0',
    );
  } catch {
    // The layout remains usable when browser storage is unavailable.
  }
};

const handleViewportResize = () => {
  if (window.innerWidth < 760) {
    isSidebarCollapsed.value = true;
  } else if (isSupplierPortal.value) {
    isSidebarCollapsed.value = false;
  }
};

watch(isSupplierPortal, (supplierPortal) => {
  if (supplierPortal) isSidebarCollapsed.value = window.innerWidth < 760;
});

watch(
  () => [isSupplierPortal.value, session.me?.supplierId, isOrdersH5.value, isStaffOrdersWorkspace.value] as const,
  ([supplierPortal, supplierId, ordersH5, staffOrdersWorkspace]) => {
    if (!supplierPortal || !supplierId || ordersH5 || staffOrdersWorkspace) return;
    session.supplierDetail(supplierId).catch((error) => {
      console.error('Failed to load supplier identity:', error);
    });
  },
  { immediate: true },
);

type OrderAttentionNotice = {
  eventId?: number | null
  orderId?: number | null
  orderNo?: string
  productName?: string
  kind?: string
  phase?: string | null
  seqNo?: number | null
  titleI18n?: Record<string, string>
}
const seenAttention = new Set<string>()
const attentionHandles: Array<{ close: () => void }> = []
let attentionTimer = 0
const attentionKey = (item: OrderAttentionNotice) =>
  item.eventId
    ? `event:${item.eventId}`
    : `${item.orderId}:${item.kind || ''}:${item.seqNo ?? ''}:${item.phase || ''}`
const attentionText = (item: OrderAttentionNotice) => {
  const language = locale.value === 'en' ? 'en' : 'zh'
  const titled = item.titleI18n?.[language] || item.titleI18n?.zh || item.titleI18n?.en
  if (titled) return titled
  const seq = item.seqNo
  if (item.kind === 'cancel') {
    return seq
      ? t('admin.orders.table.attentionCancel', { seq })
      : t('admin.orders.table.attentionCancelPlain')
  }
  if (item.kind === 'reschedule') return t('admin.orders.table.attentionReschedule')
  if (item.kind === 'package_rebook') return t('admin.orders.table.attentionPackageRebook')
  if (item.kind === 'supplier_reject') return t('admin.orders.table.attentionSupplierReject')
  if (item.kind === 'supplier_accept_timeout') return t('admin.orders.table.attentionAcceptTimeout')
  if (item.kind === 'addon_paid') return t('admin.orders.table.attentionAddonPaid')
  if (item.kind === 'refund') {
    if (item.phase === 'succeeded') return t('admin.orders.table.attentionRefundSucceeded')
    if (item.phase === 'rejected') return t('admin.orders.table.attentionRefundRejected')
    if (item.phase === 'failed') return t('admin.orders.table.attentionRefundFailed')
    return t('admin.orders.table.attentionRefundPending')
  }
  if (item.kind === 'status' && item.phase === '2') return t('admin.orders.table.attentionStatusCompleted')
  if (item.kind === 'status') return t('admin.orders.table.attentionStatus')
  return t('admin.orders.table.attentionTitle')
}
const openAttentionOrder = (item: OrderAttentionNotice) => {
  if (!item.orderId) return
  router.push({
    name: route.name === 'admin-orders-h5' ? 'admin-orders-h5' : 'admin-orders',
    query: {
      attentionOrderId: String(item.orderId),
      attentionOrderNo: item.orderNo || '',
      attentionKind: item.kind || '',
    },
  })
}
const showAttention = (item: OrderAttentionNotice) => {
  const handle = ElNotification({
    title: t('admin.orders.table.attentionPopupTitle'),
    message: [attentionText(item), item.productName || item.orderNo, t('admin.orders.table.attentionPopupOpen')]
      .filter(Boolean)
      .join('\n'),
    position: 'top-right',
    duration: 0,
    offset: 72,
    customClass: 'order-attention-notification',
    onClick: () => {
      handle.close()
      openAttentionOrder(item)
    },
  })
  attentionHandles.push(handle)
  while (attentionHandles.length > 3) attentionHandles.shift()?.close()
}
const pollAttention = async () => {
  if (isSupplierPortal.value || isStaffOrdersWorkspace.value || resolveAllowedAdminPath('/admin/orders') !== '/admin/orders') return
  try {
    const response = await platformAttention()
    const body = response?.data?.data ?? response?.data ?? response
    const list: OrderAttentionNotice[] = Array.isArray(body) ? body : []
    const fresh = list.filter((item) => item?.orderId && !seenAttention.has(attentionKey(item)))
    list.forEach((item) => {
      if (item?.orderId) seenAttention.add(attentionKey(item))
    })
    fresh.slice(0, 3).forEach(showAttention)
  } catch {
    // A failed notice check should not interrupt the rest of the console.
  }
}
onMounted(() => {
  window.addEventListener('resize', handleViewportResize, { passive: true })
  void pollAttention()
  attentionTimer = window.setInterval(() => void pollAttention(), 15000)
});
onBeforeUnmount(() => {
  window.removeEventListener('resize', handleViewportResize);
  window.clearInterval(passwordCodeTimer);
  window.clearInterval(attentionTimer);
  attentionHandles.splice(0).forEach((handle) => handle.close());
});

const handleSelect = (path: string) => {
  if (!path || !path.startsWith('/')) return;
  if (path === route.path) return;
  if (import.meta.env.DEV && route.query.preview === 'supplier') {
    router.push({ path, query: { preview: 'supplier' } });
    return;
  }
  router.push(path);
};
const openMenuSearchMatch = () => {
  const leaves: AdminMenuPermissionItem[] = [];
  const walk = (items: AdminMenuPermissionItem[]) => {
    items.forEach((item) => {
      if (item.children?.length) walk(item.children);
      else if (item.path) leaves.push(item);
    });
  };
  walk(displayedMenuTree.value);
  if (leaves.length === 1) handleSelect(leaves[0].path);
};

const handleLocaleChange = (lang: AdminLocale) => {
  locale.value = lang;
  currentLocale.value = lang;
  localStorage.setItem(ADMIN_LOCALE_STORAGE_KEY, lang);
  document.documentElement.lang = lang;
};

const refresh = () => {
  session.reset();
  session.currentUser().catch((error) => {
    console.error('Failed to refresh current account:', error);
  });
  refreshTick.value += 1;
  router.replace({ path: route.path, query: { ...route.query, t: Date.now() } });
};

const passwordVisible = ref(false);
const passwordSaving = ref(false);
const passwordSending = ref(false);
const passwordCodeWait = ref(0);
let passwordCodeTimer = 0;
const passwordForm = reactive({
  method: 'old' as 'old' | 'code',
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
  dialCode: DEFAULT_PHONE_DIAL,
  phone: '',
  code: '',
});

const openPasswordDialog = async () => {
  passwordForm.method = 'old';
  passwordForm.oldPassword = '';
  passwordForm.newPassword = '';
  passwordForm.confirmPassword = '';
  passwordForm.dialCode = DEFAULT_PHONE_DIAL;
  passwordForm.phone = '';
  passwordForm.code = '';
  passwordVisible.value = true;
  try {
    const me = await useAdminSessionStore().currentUser();
    const parts = splitPhone(me?.phone);
    passwordForm.dialCode = parts.code;
    passwordForm.phone = parts.local;
  } catch {
    passwordForm.dialCode = DEFAULT_PHONE_DIAL;
  }
};

const sendOwnCode = async () => {
  const phone = joinPhone(passwordForm.dialCode, passwordForm.phone);
  if (!phone) {
    ElMessage.warning(t('admin.login.phoneRequired'));
    return;
  }
  passwordSending.value = true;
  try {
    const result = await sendAdminVerifyCode(phone);
    ElMessage.success(result?.message || t('admin.login.codeSent'));
    passwordCodeWait.value = 60;
    window.clearInterval(passwordCodeTimer);
    passwordCodeTimer = window.setInterval(() => {
      passwordCodeWait.value -= 1;
      if (passwordCodeWait.value <= 0) window.clearInterval(passwordCodeTimer);
    }, 1000);
  } catch (error: any) {
    ElMessage.error(error?.message || t('admin.user.message.passwordSaveFailed'));
  } finally {
    passwordSending.value = false;
  }
};

const saveOwnPassword = async () => {
  const newPassword = passwordForm.newPassword.trim();
  if (newPassword.length < 6) {
    ElMessage.warning(t('admin.user.validation.passwordMin'));
    return;
  }
  if (newPassword !== passwordForm.confirmPassword.trim()) {
    ElMessage.warning(t('admin.user.validation.passwordMismatch'));
    return;
  }
  if (passwordForm.method === 'old') {
    const oldPassword = passwordForm.oldPassword.trim();
    if (!oldPassword) {
      ElMessage.warning(t('admin.user.validation.oldPasswordRequired'));
      return;
    }
    if (newPassword === oldPassword) {
      ElMessage.warning(t('admin.common.passwordSame'));
      return;
    }
    passwordSaving.value = true;
    try {
      await updateAdminUserPassword({ oldPassword, newPassword });
      ElMessage.success(t('admin.user.message.passwordSaveSuccess'));
      passwordVisible.value = false;
    } catch (error: any) {
      ElMessage.error(error?.message || t('admin.user.message.passwordSaveFailed'));
    } finally {
      passwordSaving.value = false;
    }
    return;
  }
  const phone = joinPhone(passwordForm.dialCode, passwordForm.phone);
  if (!phone) {
    ElMessage.warning(t('admin.login.phoneRequired'));
    return;
  }
  if (!/^\d{6}$/.test(passwordForm.code.trim())) {
    ElMessage.warning(t('admin.login.codeRequired'));
    return;
  }
  passwordSaving.value = true;
  try {
    await resetAdminPassword({ phone, verifyCode: passwordForm.code.trim(), newPassword });
    ElMessage.success(t('admin.login.passwordReset'));
    passwordVisible.value = false;
  } catch (error: any) {
    ElMessage.error(error?.message || t('admin.user.message.passwordSaveFailed'));
  } finally {
    passwordSaving.value = false;
  }
};

const handleLogout = async () => {
  clearAdminAuthState();
  delete axios.defaults.headers.common.Authorization;
  useAdminSessionStore().reset();
  resetAdminMenuPermissions();
  supplierShelfNoticeUnread.value = false;
  ElMessage.success(t('admin.common.logoutSuccess'));
  await router.replace('/admin/login');
};

const iconMap: Record<string, Component> = {
  house: House,
  goods: Goods,
  document: Document,
  user: User,
  folderopened: FolderOpened,
  collectiontag: CollectionTag,
  collection: Collection,
  tickets: Tickets,
  ticket: Ticket,
  picture: Picture,
  clock: Clock,
  officebuilding: OfficeBuilding,
  userfilled: UserFilled,
  calendar: Calendar,
  list: List,
  pricetag: PriceTag,
  dataanalysis: DataAnalysis,
  chatdotround: ChatDotRound,
  location: Location,
  wallet: Wallet,
  bell: Bell,
  setting: Setting,
};

const resolveMenuIcon = (item: AdminMenuPermissionItem) => {
  const iconKey = item.icon?.replace(/[-_\s]/g, '').toLowerCase() || '';
  if (iconKey && iconMap[iconKey]) {
    return iconMap[iconKey];
  }
  const path = item.path || '';
  if (path.startsWith('/admin/supplier-coverage')) return DataAnalysis;
  if (path.startsWith('/admin/comments')) return ChatDotRound;
  if (path.startsWith('/admin/marketing/campaigns')) return Clock;
  if (path.startsWith('/admin/marketing/banners') || path.startsWith('/admin/marketing/promotions')) return Picture;
  if (path.startsWith('/admin/marketing')) return Ticket;
  if (path.startsWith('/admin/products')) return Goods;
  if (path.startsWith('/admin/package/services')) return Goods;
  if (path.startsWith('/admin/package/packages')) return Tickets;
  if (path.startsWith('/admin/package/categories')) return Collection;
  if (path.startsWith('/admin/package/service-subcategories')) return FolderOpened;
  if (path.startsWith('/admin/package/spec-types')) return Ticket;
  if (path.startsWith('/admin/package/specs')) return Tickets;
  if (path.startsWith('/admin/package') || path.startsWith('/admin/packages')) return Present;
  if (path.startsWith('/admin/orders')) return Document;
  if (path.startsWith('/admin/customers')) return User;
  if (path.startsWith('/admin/users/suppliers')) return OfficeBuilding;
  if (path.startsWith('/admin/users')) return User;
  if (path.startsWith('/admin/supplier-management/overview')) return DataAnalysis;
  if (path.startsWith('/admin/supplier-management/profile')) return Document;
  if (path.startsWith('/admin/supplier-management/service-area')) return Location;
  if (path.startsWith('/admin/supplier-management/coverage-availability')) return Location;
  if (path.startsWith('/admin/supplier-management/staff')) return UserFilled;
  if (path.startsWith('/admin/supplier-management/schedule')) return Calendar;
  if (path.startsWith('/admin/supplier-management/availability')) return Calendar;
  if (path.startsWith('/admin/supplier-management/orders')) return List;
  if (path.startsWith('/admin/supplier-management/package-pricing')) return Present;
  if (path.startsWith('/admin/supplier-management/pricing')) return PriceTag;
  if (path.startsWith('/admin/supplier-management/settlement')) return Wallet;
  if (path.startsWith('/admin/supplier-management')) return OfficeBuilding;
  if (path.startsWith('/admin/notifications')) return Bell;
  if (path.startsWith('/admin/sys-config')) return Setting;
  if (path.startsWith('/admin/developer')) return Setting;
  if (path.startsWith('/admin/basic/service-areas')) return Location;
  if (path.startsWith('/admin/basic/quotes')) return PriceTag;
  if (path.startsWith('/admin/basic/suppliers')) return User;
  if (path.startsWith('/admin/basic/spec-types')) return Ticket;
  if (path.startsWith('/admin/basic/specs')) return Tickets;
  if (path.startsWith('/admin/basic')) return FolderOpened;
  if (path === '/admin') return House;
  return MenuIcon;
};

const menuLabelKeyByPath: Record<string, string> = {
  '/admin': 'admin.layout.overview',
  '/admin/supplier-coverage': 'admin.layout.dataBoard',
  '/admin/comments': 'admin.layout.comments',
  '/admin/marketing': 'admin.layout.marketing',
  '/admin/marketing/coupons': 'admin.layout.coupons',
  '/admin/marketing/campaigns': 'admin.layout.campaigns',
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
  '/admin/basic/suppliers': 'admin.layout.supplier',
  '/admin/basic/quotes': 'admin.layout.supplierQuotes',
  '/admin/basic/service-areas': 'admin.layout.serviceAreas',
  '/admin/notifications': 'admin.layout.notifications',
  '/admin/sys-config': 'admin.layout.sysConfig',
  '/admin/developer': 'admin.layout.developerTools',
  '/admin/developer/supplier-registration-whitelist': 'admin.layout.supplierRegistrationWhitelist',
  '/admin/developer/dev-config': 'admin.layout.devConfig',
  '/admin/supplier-management': 'admin.supplierPortal.workspaceTitle',
  '/admin/supplier-management/overview': 'admin.supplierPortal.workspaceTitle',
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

const resolveMenuLabel = (item: AdminMenuPermissionItem) => {
  const key = item.path ? menuLabelKeyByPath[item.path] : '';
  if (key) return t(key);
  return item.name || '';
};

const resolveSupplierBadge = (item: AdminMenuPermissionItem) => {
  if (!isSupplierPortal.value || isSidebarCollapsed.value) return '';
  if (
    item.path === '/admin/supplier-management/pricing' &&
    supplierShelfNoticeUnread.value
  ) {
    return t('admin.supplierPortal.shelfNoticeBadge');
  }
  const detail = session.details[String(session.me?.supplierId || '')];
  if (item.path !== '/admin/supplier-management/coverage-availability' || Number(detail?.status) !== 1) return '';
  return currentLocale.value === 'zh' ? '下一步' : 'Next Step';
};

loadAdminMenuPermissions().catch((error) => {
  console.error('Failed to load admin menu permissions:', error);
});

const passwordGatePending = ref(true);
const passwordGateRequired = ref(false);
const passwordGateSaving = ref(false);
const passwordGateForm = reactive({
  password: '',
  confirm: '',
});

const needsInitialPassword = (me: { mustChangePassword?: boolean | number } | null) =>
  me?.mustChangePassword === true || me?.mustChangePassword === 1;

const syncPasswordGate = async () => {
  try {
    const me = await useAdminSessionStore().currentUser(true);
    passwordGateRequired.value = needsInitialPassword(me);
  } catch {
    passwordGateRequired.value = false;
  } finally {
    passwordGatePending.value = false;
  }
};

const submitInitialPassword = async () => {
  const next = passwordGateForm.password.trim();
  if (next.length < 6) {
    ElMessage.warning(t('admin.login.passwordMin'));
    return;
  }
  if (next !== passwordGateForm.confirm.trim()) {
    ElMessage.warning(t('admin.login.passwordMismatch'));
    return;
  }
  passwordGateSaving.value = true;
  try {
    await setInitialAdminPassword({ newPassword: next, confirmPassword: passwordGateForm.confirm.trim() });
    passwordGateForm.password = '';
    passwordGateForm.confirm = '';
    passwordGateRequired.value = false;
    await useAdminSessionStore().currentUser(true);
    ElMessage.success(t('admin.passwordGate.saved'));
  } catch (error: any) {
    ElMessage.error(error?.message || t('admin.login.loginFailed'));
  } finally {
    passwordGateSaving.value = false;
  }
};

syncPasswordGate();
</script>

<style scoped>
.admin-page {
  --el-color-primary: var(--hx-midnight-900, #06182d);
  --el-color-primary-light-3: #465b70;
  --el-color-primary-light-5: #82909f;
  --el-color-primary-light-7: #bec6cd;
  --el-color-primary-light-8: #d9dee2;
  --el-color-primary-light-9: #f0f2f4;
  --el-color-primary-dark-2: #031121;
  min-height: 100vh;
  overflow: hidden;
  color: var(--hx-ink, #0a1d33);
  background: var(--hx-ivory-100, #f9f5ed);
}

.layout {
  height: 100vh;
  height: 100dvh;
  min-width: 0;
}

.sidebar {
  position: relative;
  z-index: 20;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #f9f5ed;
  border-right: 1px solid rgba(226, 194, 132, 0.16);
  background:
    radial-gradient(circle at 6% 0%, rgba(235, 196, 120, 0.18), transparent 25%),
    radial-gradient(circle at 105% 68%, rgba(35, 142, 157, 0.12), transparent 34%),
    linear-gradient(160deg, #0b2440 0%, #06182e 46%, #03101f 100%);
  box-shadow: 20px 0 60px rgba(4, 18, 35, 0.1);
  transition: width 0.28s cubic-bezier(0.2, 0.75, 0.25, 1);
}

.sidebar::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  opacity: 0.14;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.035) 1px, transparent 1px);
  background-size: 42px 42px;
  mask-image: linear-gradient(to bottom, #000, transparent 72%);
}

.brand {
  min-height: 91px;
  box-sizing: border-box;
  padding: 22px 20px 16px;
  display: flex;
  align-items: center;
  gap: 13px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.brand__mark {
  width: 46px;
  height: 46px;
  flex: 0 0 46px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 15px;
  background: linear-gradient(145deg, #fff 0%, #eee7db 100%);
  box-shadow:
    0 13px 30px rgba(0, 0, 0, 0.22),
    inset 0 1px 0 #fff;
}

.brand__mark img {
  width: 31px;
  height: 31px;
  object-fit: contain;
}

.brand__copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.brand__copy strong {
  color: #fffdf8;
  font-size: 24px;
  line-height: 1;
  font-weight: 600;
  letter-spacing: -0.025em;
}

.brand__copy small {
  max-width: 165px;
  overflow: hidden;
  color: rgba(240, 230, 213, 0.56);
  font-size: 10px;
  line-height: 1.2;
  font-weight: 650;
  letter-spacing: 0.12em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.navigation-label {
  padding: 22px 24px 8px;
  color: rgba(235, 214, 175, 0.68);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
}

.menu-search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 16px 8px;
  padding: 0 10px;
  height: 36px;
  border: 1px solid rgba(226, 194, 132, 0.22);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(242, 236, 225, 0.72);
}

.menu-search:focus-within {
  border-color: rgba(242, 207, 141, 0.7);
  background: rgba(255, 255, 255, 0.09);
}

.menu-search .el-icon {
  flex: none;
  font-size: 14px;
  color: rgba(232, 194, 122, 0.8);
}

.menu-search input {
  min-width: 0;
  flex: 1;
  border: 0;
  outline: 0;
  background: transparent;
  color: #fffdf8;
  font: inherit;
  font-size: 13px;
}

.menu-search input::placeholder {
  color: rgba(242, 236, 225, 0.42);
}

.menu-search input[type="search"]::-webkit-search-cancel-button,
.menu-search input[type="search"]::-webkit-search-decoration {
  appearance: none;
}

.menu-search__clear {
  flex: none;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
  color: #fffdf8;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.menu {
  min-height: 0;
  flex: 1;
  padding: 4px 12px 20px;
  overflow-x: hidden;
  overflow-y: auto;
  background: transparent;
  border-right: 0;
}

.admin-page :deep(.el-menu) {
  background: transparent;
  border-right: 0;
}

.admin-page :deep(.el-menu-item),
.admin-page :deep(.el-sub-menu__title) {
  position: relative;
  height: 46px;
  margin: 3px 0;
  padding-right: 14px;
  border-radius: 13px;
  color: rgba(242, 236, 225, 0.7);
  background: transparent;
  font-size: 13.5px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease;
}

.admin-page :deep(.el-menu-item .el-icon),
.admin-page :deep(.el-sub-menu__title .el-icon) {
  width: 20px;
  color: rgba(232, 194, 122, 0.72);
  font-size: 18px;
}

.admin-page :deep(.el-menu-item:hover),
.admin-page :deep(.el-sub-menu__title:hover) {
  color: #fff;
  background: rgba(255, 255, 255, 0.07);
}

.admin-page :deep(.el-menu-item.is-active) {
  color: #fff;
  background:
    linear-gradient(90deg, rgba(216, 176, 100, 0.2), rgba(255, 255, 255, 0.07));
  box-shadow:
    inset 0 0 0 1px rgba(234, 200, 136, 0.16),
    0 8px 22px rgba(0, 0, 0, 0.12);
  font-weight: 650;
}

.admin-page :deep(.el-menu-item.is-active::before) {
  content: "";
  position: absolute;
  left: 0;
  top: 12px;
  bottom: 12px;
  width: 3px;
  border-radius: 0 4px 4px 0;
  background: linear-gradient(to bottom, #f4d69d, #b98a3e);
  box-shadow: 0 0 14px rgba(232, 194, 122, 0.62);
}

.admin-page :deep(.el-menu-item.is-active .el-icon) {
  color: #f2cf8d;
}

.admin-page :deep(.el-sub-menu .el-menu-item) {
  min-width: 0;
  padding-left: 50px !important;
  color: rgba(242, 236, 225, 0.6);
  font-size: 12.5px;
}

.admin-page :deep(.el-menu--collapse) {
  width: auto;
}

.admin-page :deep(.el-menu--collapse > .el-menu-item),
.admin-page :deep(.el-menu--collapse > .el-sub-menu > .el-sub-menu__title) {
  justify-content: center;
  padding: 0 !important;
}

.admin-page :deep(.el-menu--collapse .el-icon) {
  margin: 0;
}

.menu-empty {
  flex: 1;
  margin: 12px;
  padding: 13px;
  color: rgba(255, 255, 255, 0.64);
  border: 1px dashed rgba(255, 255, 255, 0.22);
  border-radius: 12px;
  font-size: 12px;
  line-height: 1.55;
}

.sidebar-foot {
  min-height: 76px;
  margin: 0 12px 14px;
  padding: 14px 13px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 11px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 15px;
  background: rgba(255, 255, 255, 0.045);
  backdrop-filter: blur(12px);
}

.sidebar-foot__signal {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  display: grid;
  place-items: center;
  border-radius: 11px;
  background: rgba(62, 169, 132, 0.14);
}

.sidebar-foot__signal i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #63c69e;
  box-shadow: 0 0 0 5px rgba(99, 198, 158, 0.12), 0 0 15px rgba(99, 198, 158, 0.48);
  animation: status-pulse 2.6s ease-in-out infinite;
}

.sidebar-foot__copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.sidebar-foot__copy strong {
  overflow: hidden;
  color: rgba(255, 255, 255, 0.82);
  font-size: 11.5px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar-foot__copy small {
  color: rgba(255, 255, 255, 0.62);
  font-size: 10px;
}

.admin-page--collapsed .brand {
  justify-content: center;
  padding-inline: 0;
}

.admin-page--collapsed .sidebar-foot {
  justify-content: center;
  padding-inline: 0;
}

.workspace {
  min-width: 0;
}

.header {
  position: relative;
  z-index: 15;
  height: 80px;
  padding: 0 26px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  border-bottom: 1px solid rgba(171, 148, 112, 0.2);
  background: rgba(249, 247, 243, 0.88);
  box-shadow: 0 8px 28px rgba(31, 36, 42, 0.035);
  backdrop-filter: blur(18px) saturate(135%);
}

.header-leading,
.actions {
  display: flex;
  align-items: center;
}

.header-leading {
  flex: 1 1 0;
  min-width: 0;
  gap: 14px;
}

.sidebar-toggle {
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  padding: 0;
  display: grid;
  place-items: center;
  color: #33445a;
  border: 1px solid #ddd5c9;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(10, 28, 48, 0.04);
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.sidebar-toggle:hover {
  border-color: #baa274;
  box-shadow: 0 8px 20px rgba(10, 28, 48, 0.08);
  transform: translateY(-1px);
}

.page-heading {
  flex: 1 1 0;
  min-width: 0;
}

.page-heading__eyebrow {
  display: block;
  overflow: hidden;
  margin-bottom: 4px;
  color: #9b7b45;
  font-size: 9.5px;
  line-height: 1;
  font-weight: 760;
  letter-spacing: 0.15em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.breadcrumb {
  margin: 0;
  max-width: min(100%, 480px);
  overflow: hidden;
  color: #07182d;
  font-size: 24px;
  line-height: 1.1;
  font-weight: 600;
  letter-spacing: -0.025em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.actions {
  flex: none;
  gap: 9px;
}

.header-date {
  min-width: 104px;
  padding-right: 17px;
  margin-right: 4px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  border-right: 1px solid #ded7cc;
  text-align: right;
}

.header-date span {
  color: #9b8e7d;
  font-size: 9px;
  font-weight: 720;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.header-date strong {
  color: #334155;
  font-size: 11.5px;
  font-weight: 650;
}

.lang-switcher {
  width: 112px;
}

.actions :deep(.el-select__wrapper) {
  min-height: 40px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.74);
  box-shadow: 0 0 0 1px #ddd5c9 inset, 0 4px 14px rgba(10, 28, 48, 0.035);
}

.actions :deep(.el-select__wrapper.is-focused) {
  box-shadow: 0 0 0 1px #a88b56 inset, 0 0 0 3px rgba(186, 148, 78, 0.09);
}

.actions :deep(.el-button) {
  min-height: 40px;
  border-radius: 12px;
}

.header-icon-button {
  width: 40px;
  color: #33445a;
  border-color: #ddd5c9;
  background: rgba(255, 255, 255, 0.74);
}

.account-chip {
  height: 42px;
  padding: 0 11px 0 5px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 9px;
  border: 1px solid #ded7cc;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.66);
}

.account-chip__avatar {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  color: #f9f2e6;
  border-radius: 10px;
  background: linear-gradient(145deg, #183a5c, #07182d);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.17);
  font-size: 12px;
  font-weight: 760;
}

.account-chip__copy {
  max-width: 116px;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.account-chip__copy strong,
.account-chip__copy small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-chip__copy strong {
  color: #203247;
  font-size: 11.5px;
  font-weight: 700;
}

.account-chip__copy small {
  color: #8d8172;
  font-size: 9.5px;
}

.password-method { margin-bottom: 16px; }
.password-phone { display: flex; gap: 8px; width: 100%; }
.password-phone .el-select { width: 110px; }

.password-button,
.logout-button {
  padding: 0 14px;
  color: #5e5040;
  border-color: #d9d0c3;
  background: transparent;
}

.logout-button:hover {
  color: #fff;
  border-color: #7e3d45;
  background: #7e3d45;
}

.content {
  position: relative;
  min-width: 0;
  padding: 24px 26px 34px;
  overflow: auto;
  background:
    radial-gradient(circle at 98% 0%, rgba(215, 174, 96, 0.17), transparent 25%),
    radial-gradient(circle at 8% 100%, rgba(30, 111, 122, 0.07), transparent 28%),
    linear-gradient(135deg, #f3f0ea 0%, #ece7df 100%);
}

.content::before {
  content: "";
  position: fixed;
  right: -150px;
  top: 110px;
  width: 420px;
  height: 420px;
  border: 1px solid rgba(172, 137, 76, 0.08);
  border-radius: 50%;
  box-shadow: 0 0 0 54px rgba(172, 137, 76, 0.025), 0 0 0 108px rgba(172, 137, 76, 0.018);
  pointer-events: none;
}

.content:has(.admin-breadcrumb) {
  padding-top: 0;
}

.admin-route-enter-active,
.admin-route-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.admin-route-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.admin-route-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.admin-page--orders-h5 {
  max-width: 100%;
  overflow-x: hidden;
}

.admin-page--orders-h5 .layout,
.admin-page--orders-h5 .workspace {
  max-width: 100%;
  min-width: 0;
}

.admin-page--orders-h5 .header {
  height: 48px;
  min-width: 0;
  padding: 0 12px;
  gap: 8px;
}

.admin-page--orders-h5 .page-heading__eyebrow {
  display: none;
}

.staff-mobile-brand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  color: #0c2038;
  font-size: 15px;
  letter-spacing: -0.04em;
}

.staff-mobile-brand img {
  width: 25px;
  height: 25px;
  object-fit: contain;
}

.admin-page--orders-h5 .breadcrumb {
  max-width: min(100%, 124px);
  color: #07182d;
  font-family: inherit;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0;
}

.admin-page--orders-h5 .actions {
  flex: none;
  gap: 6px;
}

.admin-page--orders-h5 .lang-switcher {
  width: 80px;
}

.admin-page--orders-h5 .actions :deep(.el-select__wrapper),
.admin-page--orders-h5 .actions :deep(.el-button) {
  min-height: 34px;
}

.admin-page--orders-h5 .password-button,
.admin-page--orders-h5 .logout-button {
  width: 36px;
  padding: 0;
}

.admin-page--orders-h5 .password-button span,
.admin-page--orders-h5 .logout-button span {
  display: none;
}

.admin-page--orders-h5 .content {
  padding: 0;
  background: #f4f6f8;
}

.admin-page--orders-h5 .content::before {
  display: none;
}

.admin-page--supplier .page-heading {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

.admin-page--supplier .content {
  padding: 0;
}

.admin-page--supplier .content::before {
  display: none;
}

@keyframes status-pulse {
  0%, 100% { transform: scale(0.9); opacity: 0.76; }
  50% { transform: scale(1.08); opacity: 1; }
}

@media (max-width: 1340px) {
  .header-date {
    display: none;
  }

  .account-chip__copy {
    display: none;
  }

  .account-chip {
    width: 42px;
    padding: 4px;
  }

  .account-chip__avatar {
    width: 32px;
  }
}

@media (max-width: 980px) {
  .header {
    padding-inline: 16px;
  }

  .page-heading__eyebrow,
  .password-button span,
  .logout-button span {
    display: none;
  }

  .breadcrumb {
    max-width: min(100%, 220px);
    font-family: inherit;
    font-size: 17px;
    font-weight: 720;
  }

  .password-button,
  .logout-button {
    width: 40px;
    padding: 0;
  }

  .content {
    padding: 18px;
  }
}

@media (max-width: 760px) {
  .sidebar-toggle,
  .header-icon-button,
  .account-chip {
    display: none;
  }

  .header {
    gap: 10px;
  }

  .header-leading {
    gap: 8px;
  }

  .breadcrumb {
    max-width: min(100%, 150px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sidebar,
  .sidebar-toggle,
  .admin-page :deep(.el-menu-item),
  .admin-page :deep(.el-sub-menu__title),
  .admin-route-enter-active,
  .admin-route-leave-active {
    transition: none !important;
  }

  .sidebar-foot__signal i {
    animation: none;
  }
}
</style>

<style>
.password-gate__note {
  margin: 0 0 16px;
  color: #5c6b7a;
  line-height: 1.55;
}
.order-attention-notification {
  cursor: pointer;
}
.order-attention-notification .el-notification__content {
  white-space: pre-line;
}
</style>
