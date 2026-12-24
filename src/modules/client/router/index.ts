import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router';
import ProfilePage from '@/modules/client/pages/profile.vue';
import { clearStoredAuthState, getStoredAuthSnapshot } from '@/utils/auth-state';
import { trackPageView } from '@/modules/client/utils/metaPixel';
import { preparePaymentReturn } from '@/modules/client/utils/payment-return';

const routes: RouteRecordRaw[] = [
  // C端：/index 开头
  {
    path: '/',
    component: () => import('@/modules/client/pages/index.vue'),
    children: [],
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/modules/client/pages/login.vue'),
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/modules/client/pages/register.vue'),
  },
  {
    path: '/services',
    name: 'all-services',
    component: () => import('@/modules/client/pages/service-list.vue'),
  },
  {
    path: '/services/daily-cleaning',
    name: 'service-list',
    component: () => import('@/modules/client/pages/service-list.vue'),
  },
  {
    path: '/services/search',
    name: 'service-search',
    component: () => import('@/modules/client/pages/service-list.vue'),
  },
  {
    path: '/services/detail/:spuId',
    name: 'product-detail',
    component: () => import('@/modules/client/pages/product-detail.vue'),
  },
  {
    path: '/campaigns/:id',
    name: 'campaign-services',
    component: () => import('@/modules/client/pages/campaign-services.vue'),
  },
  {
    path: '/packages',
    name: 'packages',
    component: () => import('@/modules/client/pages/packages.vue'),
  },
  {
    path: '/packages/:id',
    name: 'package-detail',
    component: () => import('@/modules/client/pages/package-detail.vue'),
  },
  {
    path: '/orders/confirm',
    name: 'order-confirm',
    component: () => import('@/modules/client/pages/order-confirm.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders/success',
    name: 'booking-success',
    component: () => import('@/modules/client/pages/booking-success.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders/addons',
    name: 'order-addons',
    component: () => import('@/modules/client/pages/order-addons.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders',
    name: 'order-list',
    component: () => import('@/modules/client/pages/order-list.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/orders/:orderNo',
    name: 'order-detail',
    component: () => import('@/modules/client/pages/order-detail.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/cart',
    name: 'cart',
    component: () => import('@/modules/client/pages/cart.vue'),
  },
  {
    path: '/join-us',
    name: 'join-us',
    component: () => import('@/modules/client/pages/join-us.vue'),
  },
  {
    path: '/join-us/apply',
    name: 'supplier-onboarding',
    component: () => import('@/modules/client/pages/supplier-onboarding.vue'),
  },
  {
    path: '/faq',
    name: 'faq',
    component: () => import('@/modules/client/pages/faq.vue'),
  },
  {
    path: '/terms',
    name: 'legal-terms',
    component: () => import('@/modules/client/pages/terms.vue'),
  },
  {
    path: '/privacy',
    name: 'legal-privacy',
    component: () => import('@/modules/client/pages/privacy.vue'),
  },
  {
    path: '/data-deletion',
    name: 'legal-data-deletion',
    component: () => import('@/modules/client/pages/data-deletion.vue'),
  },
  {
    path: '/profile',
    name: 'profile',
    component: ProfilePage,
  },
  ...(import.meta.env.VITE_MARK_PAID_TEST === 'true'
    ? [
        {
          path: '/dev/mark-paid',
          name: 'mark-paid-test',
          component: () => import('@/modules/client/pages/mark-paid-test.vue'),
        },
      ]
    : []),
];

preparePaymentReturn(false);
export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to) {
    if (to.hash) {
      return {
        el: to.hash,
        top: 96,
      };
    }
    return { top: 0, left: 0 };
  },
});

router.beforeEach((to) => {
  if (!to.meta?.requiresAuth) {
    return true;
  }

  const snapshot = getStoredAuthSnapshot();
  if (snapshot.isExpired) {
    clearStoredAuthState();
  }
  if (snapshot.isLoggedIn) {
    return true;
  }

  return {
    name: 'login',
    query: { redirect: to.fullPath },
  };
});

router.afterEach(() => {
  trackPageView();
});

export default router;
