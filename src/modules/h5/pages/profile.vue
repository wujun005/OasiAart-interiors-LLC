<template>
  <div class="h5-profile-page">
    <main class="h5-profile-main">
      <div class="h5-profile-banner">
        <AccountBanner :name="displayName">
          <span>{{ t('client.profile.subtitle') }}</span>
          <span v-if="displayPhone">{{ displayPhone }}</span>
          <span v-if="displayEmail">{{ displayEmail }}</span>
        </AccountBanner>
        <button v-if="!isLoggedIn" class="h5-profile-banner__sign-in" type="button" :aria-label="t('h5.profile.signIn')" @click="goLogin" />
      </div>

      <section class="h5-profile-card h5-profile-card--menu">
        <p class="h5-profile-menu-label">{{ t('h5.profile.groups.bookings') }}</p>
        <div class="h5-profile-item">
          <button class="h5-profile-row" type="button" @click="openAccountList('booking')">
            <span class="h5-profile-row__left">
              <van-icon name="orders-o" />
              <span>{{ t('h5.profile.menu.bookings') }}</span>
            </span>
            <van-icon class="h5-profile-row__arrow" name="arrow" />
          </button>
        </div>
        <div class="h5-profile-item">
          <button class="h5-profile-row" type="button" @click="openAccountList('package')">
            <span class="h5-profile-row__left">
              <van-icon name="gift-o" />
              <span>{{ t('h5.profile.menu.packages') }}</span>
            </span>
            <van-icon class="h5-profile-row__arrow" name="arrow" />
          </button>
        </div>
        <p class="h5-profile-menu-label">{{ t('h5.profile.groups.account') }}</p>
        <div class="h5-profile-item" :class="{ 'h5-profile-item--open': activeSection === 'addresses' }">
          <button class="h5-profile-row" type="button" @click="toggleSection('addresses')">
            <span class="h5-profile-row__left">
              <van-icon name="location-o" />
              <span>{{ t('h5.profile.menu.addresses') }}</span>
            </span>
            <van-icon class="h5-profile-row__arrow" name="arrow" />
          </button>
          <div v-if="activeSection === 'addresses'" class="h5-profile-panel">
            <button v-if="checkoutReturnPath" class="h5-profile-return-checkout" type="button" @click="router.push(checkoutReturnPath)">
              <span aria-hidden="true">←</span> {{ locale.startsWith('ar') ? 'العودة إلى الدفع' : locale === 'zh' ? '返回订单确认' : 'Back to checkout' }}
            </button>
            <SavedAddressManager />
          </div>
        </div>

        <div class="h5-profile-item" :class="{ 'h5-profile-item--open': activeSection === 'payments' }">
          <button class="h5-profile-row" type="button" @click="toggleSection('payments')">
            <span class="h5-profile-row__left">
              <van-icon name="balance-o" />
              <span>{{ t('h5.profile.menu.payments') }}</span>
            </span>
            <van-icon class="h5-profile-row__arrow" name="arrow" />
          </button>
          <div v-if="activeSection === 'payments'" class="h5-profile-panel">
            <SavedPaymentMethodManager />
          </div>
        </div>

        <p class="h5-profile-menu-label">{{ t('h5.profile.groups.settings') }}</p>
        <div class="h5-profile-item" :class="{ 'h5-profile-item--open': activeSection === 'personal' }">
          <button class="h5-profile-row" type="button" @click="toggleSection('personal')">
            <span class="h5-profile-row__left">
              <van-icon name="contact-o" />
              <span>{{ t('h5.profile.menu.personal') }}</span>
            </span>
            <van-icon class="h5-profile-row__arrow" name="arrow" />
          </button>
          <div v-if="activeSection === 'personal'" class="h5-profile-panel">
            <button class="h5-profile-edit-toggle" type="button" @click="profileEditing ? cancelProfileEdit() : startProfileEdit()">
              {{ t(profileEditing ? 'client.profile.personal.cancel' : 'client.profile.personal.edit') }}
            </button>
            <form v-if="profileEditing" class="h5-profile-edit-form" @submit.prevent="saveProfile">
              <label><span>{{ t('h5.profile.personal.name') }}</span><input v-model.trim="profileForm.name" type="text" autocomplete="name" /></label>
              <label><span>{{ t('h5.profile.personal.phone') }}</span><input v-model.trim="profileForm.phone" type="tel" autocomplete="tel" /></label>
              <label><span>{{ t('h5.profile.personal.email') }}</span><input v-model.trim="profileForm.email" type="email" autocomplete="email" /></label>
              <button type="submit" :disabled="profileSubmitting">
                {{ t(profileSubmitting ? 'client.profile.personal.saving' : 'client.profile.personal.save') }}
              </button>
            </form>
            <dl v-else class="h5-profile-details">
              <div>
                <dt>{{ t('h5.profile.personal.name') }}</dt>
                <dd>{{ profileName || t('h5.profile.notProvided') }}</dd>
              </div>
              <div>
                <dt>{{ t('h5.profile.personal.phone') }}</dt>
                <dd>{{ displayPhone || t('h5.profile.notProvided') }}</dd>
              </div>
              <div>
                <dt>{{ t('h5.profile.personal.email') }}</dt>
                <dd class="h5-profile-details__email" :title="displayEmail">
                  {{ displayEmail || t('h5.profile.notProvided') }}
                </dd>
              </div>
            </dl>
            <button class="h5-profile-inline-link" type="button" @click="goSecurity">
              <span>
                <strong>{{ t('h5.profile.personal.password') }}</strong>
                <small>••••••••</small>
              </span>
              <span class="h5-profile-inline-link__action">
                {{ t('h5.profile.personal.changePassword') }}
                <van-icon name="arrow" />
              </span>
            </button>
          </div>
        </div>

        <div class="h5-profile-item" :class="{ 'h5-profile-item--open': activeSection === 'notifications' }">
          <button class="h5-profile-row" type="button" @click="toggleSection('notifications')">
            <span class="h5-profile-row__left">
              <van-icon name="bell" />
              <span>{{ t('h5.profile.menu.notifications') }}</span>
            </span>
            <van-icon class="h5-profile-row__arrow" name="arrow" />
          </button>
          <div v-if="activeSection === 'notifications'" class="h5-profile-panel h5-profile-panel--settings">
            <p class="h5-profile-panel__hint">{{ t('client.profile.notifications.saveHint') }}</p>
            <label class="h5-profile-setting">
              <span>
                <strong>{{ t('h5.profile.notifications.bookingTitle') }}</strong>
                <small>{{ t('h5.profile.notifications.bookingDesc') }}</small>
              </span>
              <van-switch v-model="bookingNotifications" size="20px" active-color="var(--hourx-brand)" />
            </label>
            <label class="h5-profile-setting">
              <span>
                <strong>{{ t('h5.profile.notifications.offersTitle') }}</strong>
                <small>{{ t('h5.profile.notifications.offersDesc') }}</small>
              </span>
              <van-switch v-model="offerNotifications" size="20px" active-color="var(--hourx-brand)" />
            </label>
          </div>
        </div>

        <div class="h5-profile-item" :class="{ 'h5-profile-item--open': activeSection === 'support' }">
          <button class="h5-profile-row" type="button" @click="toggleSection('support')">
            <span class="h5-profile-row__left">
              <van-icon name="service-o" />
              <span>{{ t('h5.profile.menu.support') }}</span>
            </span>
            <van-icon class="h5-profile-row__arrow" name="arrow" />
          </button>
          <div v-if="activeSection === 'support'" class="h5-profile-panel h5-profile-panel--support">
            <h2>{{ t('client.profile.support.title') }}</h2>
            <p>{{ t('h5.profile.support.description') }}</p>
            <div class="h5-profile-faq">
              <strong>{{ t('h5.profile.support.faqTitle') }}</strong>
              <div class="h5-profile-faq__groups">
                <section v-for="(group, groupIndex) in faqGroups" :key="group.title">
                  <h4>{{ group.title }}</h4>
                  <details
                    v-for="(item, itemIndex) in group.items"
                    :key="item.question"
                    :open="groupIndex === 0 && itemIndex === 0"
                  >
                    <summary>{{ item.question }}</summary>
                    <p>
                      <template v-for="(part, partIndex) in item.answer" :key="partIndex">
                        <RouterLink v-if="part.to" :to="part.to">{{ part.text }}</RouterLink>
                        <a
                          v-else-if="part.href"
                          :href="part.href"
                          target="_blank"
                          rel="noopener noreferrer"
                        >{{ part.text }}</a>
                        <template v-else>{{ part.text }}</template>
                      </template>
                    </p>
                  </details>
                </section>
              </div>
            </div>
            <div class="h5-profile-support-actions">
              <a :href="supportLink" target="_blank" rel="noopener noreferrer">
                <van-icon name="chat-o" />
                <span>{{ t('h5.profile.support.whatsapp') }}</span>
              </a>
              <a :href="`mailto:${supportEmail}`">
                <van-icon name="envelop-o" />
                <span>{{ t('client.profile.support.email') }}</span>
              </a>
            </div>
          </div>
        </div>

        <div v-for="link in legalLinks" :key="link.href" class="h5-profile-item">
          <a class="h5-profile-row" :href="link.href">
            <span class="h5-profile-row__left">
              <van-icon :name="link.icon" aria-hidden="true" />
              <span>{{ t(link.label) }}</span>
            </span>
            <van-icon class="h5-profile-row__arrow" name="arrow" aria-hidden="true" />
          </a>
        </div>
        <div class="h5-profile-item">
          <button class="h5-profile-row" type="button" aria-haspopup="dialog" @click="languagePickerOpen = true">
            <span class="h5-profile-row__left">
              <img class="h5-profile-row__language-icon" :src="languageIconUrl" alt="" />
              <span>{{ t('h5.profile.menu.language') }}</span>
            </span>
            <span class="h5-profile-row__value">{{ localeLabel }}</span>
          </button>
        </div>
      </section>

      <button v-if="!isLoggedIn" class="h5-profile-signin" type="button" @click="goLogin">
        {{ t('h5.profile.signIn') }}
      </button>

      <section class="h5-profile-card h5-profile-card--partner">
        <div class="h5-profile-card__title">
          <img :src="joinIconUrl" alt="" />
          <span>{{ t('h5.profile.partner.title') }}</span>
        </div>
        <p class="h5-profile-card__desc">{{ t('h5.profile.partner.desc') }}</p>
        <button class="h5-profile-apply" type="button" @click="router.push({ name: 'h5-supplier-onboarding' })">
          {{ t('h5.profile.partner.apply') }}
        </button>
        <button class="h5-profile-mail" type="button" @click="openPartnerMail">
          <img :src="mailIconUrl" alt="" />
          <span>{{ partnerEmail }}</span>
        </button>
      </section>

      <button v-if="isLoggedIn" class="h5-profile-logout" type="button" @click="handleLogout">
        {{ t('h5.profile.logOut') }}
      </button>
    </main>

    <nav class="h5-profile-tabbar">
      <button class="h5-profile-tabbar__item" type="button" @click="router.push({ name: 'h5-home' })">
        <van-icon name="home-o" />
        <span>{{ t('client.header.nav.home') }}</span>
      </button>
      <button class="h5-profile-tabbar__item" type="button" @click="router.push({ name: 'h5-cart' })">
        <span class="h5-profile-tabbar__cart-icon">
          <van-icon name="cart-o" />
          <b v-if="cartCount">{{ cartCount > 99 ? '99+' : cartCount }}</b>
        </span>
        <span>{{ t('client.header.nav.cart') }}</span>
      </button>
      <button class="h5-profile-tabbar__item h5-profile-tabbar__item--active" type="button">
        <van-icon name="contact-o" />
        <span>{{ t('client.header.profile') }}</span>
      </button>
    </nav>
    <van-action-sheet
      v-model:show="languagePickerOpen"
      :title="t('h5.profile.menu.language')"
      :actions="languageActions"
      close-on-click-action
      @select="selectLocale"
    />
  </div>
</template>

<script setup lang="ts">
import AccountBanner from "@/modules/client/components/AccountBanner.vue"
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showFailToast, showSuccessToast } from 'vant';
import { getClientProfile, updateClientProfile, type ClientProfileRecord } from '@/modules/client/api';
import { setClientLocale } from '@/modules/client/locales';
import { CLIENT_LOCALES } from '@/modules/client/locales/supported';
import { useAuth } from '@/modules/h5/composables/useAuth';
import { useCart } from '@/modules/client/composables/useCart';
import SavedAddressManager from '@/modules/client/components/SavedAddressManager.vue';
import SavedPaymentMethodManager from '@/modules/client/components/SavedPaymentMethodManager.vue';
import { getFaqGroups } from '@/modules/client/data/faq';

type ProfileSection = 'personal' | 'addresses' | 'payments' | 'notifications' | 'support';

const joinIconUrl = new URL('@/assets/images/client/icon16.png', import.meta.url).href;
const mailIconUrl = new URL('@/assets/images/client/email.png', import.meta.url).href;
const languageIconUrl = new URL('@/assets/images/client/language-Icon.png', import.meta.url).href;
const supportLink = 'https://wa.me/971502100284/?text=Hi%2C+I%E2%80%99m+interested+in+HourX+services.+Could+you+please+help+me%3F';
const supportEmail = 'support@hourxportal.com';
const partnerEmail = 'partners@hourxportal.com';
const bookingNotificationKey = 'hourx-h5-booking-notifications';
const offerNotificationKey = 'hourx-h5-offer-notifications';
const localeLabels = { en: 'English', zh: '中文', ar: 'العربية' };

const { t, locale } = useI18n({ useScope: 'global' });
const faqGroups = computed(() => getFaqGroups(String(locale.value)));
const router = useRouter();
const route = useRoute();
const legalLinks = [
  { href: '/terms', icon: 'description', label: 'client.footer.terms' },
  { href: '/privacy', icon: 'shield-o', label: 'client.footer.privacy' },
  { href: router.resolve({ name: 'h5-account-deletion' }).href, icon: 'delete-o', label: 'client.footer.dataDeletion' },
];
const { cartCount } = useCart();
const { isLoggedIn, userInfo, clearAuth, checkLoginStatus } = useAuth();
const activeSection = ref<ProfileSection | ''>('');
const languagePickerOpen = ref(false);
const profileData = ref<ClientProfileRecord | null>(null);
const profileEditing = ref(false);
const profileSubmitting = ref(false);
const profileForm = ref({ name: '', phone: '', email: '' });
const bookingNotifications = ref(true);
const offerNotifications = ref(false);

const maskPhone = (value?: string) => {
  const text = String(value || '').trim();
  if (!text) return '';
  const digits = text.replace(/[^\d+]/g, '');
  if (digits.length <= 7) return text;
  return digits.replace(/(\+?\d{3})\d+(\d{4})$/, '$1****$2');
};

const isEmailAccount = (value?: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
const isPhoneAccount = (value?: string) => {
  const text = String(value || '').trim();
  return /^\+?[\d\s()-]+$/.test(text) && text.replace(/\D/g, '').length >= 7;
};

const profileName = computed(() => {
  const username = String(profileData.value?.name || userInfo.value.username || '').trim();
  return username && !isEmailAccount(username) && !isPhoneAccount(username)
    ? username
    : '';
});
const displayName = computed(() => isLoggedIn.value
  ? profileName.value || t('h5.profile.defaultName')
  : t('h5.profile.guest'));
const displayPhone = computed(() => {
  const storedPhone = String(profileData.value?.phone || userInfo.value.phone || '').trim();
  const username = String(userInfo.value.username || '').trim();
  return maskPhone(storedPhone || (isPhoneAccount(username) ? username : ''));
});
const displayEmail = computed(() => {
  const storedEmail = String(profileData.value?.email || userInfo.value.email || '').trim();
  const username = String(userInfo.value.username || '').trim();
  return storedEmail || (isEmailAccount(username) ? username : '');
});
const localeLabel = computed(() => {
  if (locale.value === 'zh') return t('client.header.languageZh');
  if (locale.value === 'ar') return t('client.header.languageAr');
  return t('client.header.languageEn');
});
const languageActions = computed(() => CLIENT_LOCALES.map(code => ({
  name: localeLabels[code],
  className: code === locale.value ? 'h5-profile-language--active' : '',
})));
const checkoutReturnPath = computed(() => {
  const value = Array.isArray(route.query.returnTo) ? route.query.returnTo[0] : route.query.returnTo;
  return typeof value === 'string' && value.startsWith('/orders/confirm') ? value : '';
});

const loadProfile = async () => {
  try { profileData.value = await getClientProfile(); } catch (error) { console.error('load profile failed:', error); }
};
const startProfileEdit = () => {
  profileForm.value = {
    name: profileData.value?.name || profileName.value,
    phone: profileData.value?.phone || String(userInfo.value.phone || ''),
    email: profileData.value?.email || displayEmail.value,
  };
  profileEditing.value = true;
};
const cancelProfileEdit = () => { profileEditing.value = false; };
const saveProfile = async () => {
  const payload = { ...profileForm.value };
  if (!payload.name && !payload.phone && !payload.email) {
    showFailToast(locale.value.startsWith('ar') ? 'يرجى تعبئة حقل واحد على الأقل في الملف' : locale.value === 'zh' ? '请至少填写一项个人信息' : 'Please provide at least one profile field');
    return;
  }
  profileSubmitting.value = true;
  try {
    profileData.value = await updateClientProfile(payload);
    profileEditing.value = false;
    showSuccessToast(locale.value.startsWith('ar') ? 'تم تحديث الملف' : locale.value === 'zh' ? '个人信息已更新' : 'Profile updated');
  } catch (error: any) {
    showFailToast(error?.message || (locale.value.startsWith('ar') ? 'فشل تحديث الملف' : locale.value === 'zh' ? '个人信息更新失败' : 'Failed to update profile'));
  } finally { profileSubmitting.value = false; }
};

const openAccountList = (kind: 'booking' | 'package') => {
  router.push({ name: 'h5-orders', query: { kind } });
};

const goLogin = () => {
  router.push({
    name: 'h5-login',
    query: { redirect: route.fullPath },
  });
};

const ensureLogin = async () => {
  checkLoginStatus();
  if (isLoggedIn.value) return true;
  await router.replace({
    name: 'h5-login',
    query: { redirect: route.fullPath },
  });
  return false;
};

const toggleSection = async (section: ProfileSection) => {
  if (!isLoggedIn.value && (section === 'personal' || section === 'addresses' || section === 'payments')) {
    goLogin();
    return;
  }
  activeSection.value = activeSection.value === section ? '' : section;
};

const goSecurity = () => router.push({ name: 'h5-profile-security' });
const openPartnerMail = () => {
  window.location.href = `mailto:${partnerEmail}`;
};
const selectLocale = (_action: unknown, index: number) => {
  const selectedLocale = CLIENT_LOCALES[index];
  if (selectedLocale) locale.value = setClientLocale(selectedLocale);
};

const handleLogout = async () => {
  try {
    await showConfirmDialog({
      title: t('h5.profile.logoutConfirm.title'),
      message: t('h5.profile.logoutConfirm.message'),
      confirmButtonText: t('h5.profile.logoutConfirm.confirm'),
      cancelButtonText: t('h5.profile.logoutConfirm.cancel'),
    });
  } catch {
    return;
  }
  clearAuth();
  showSuccessToast(t('h5.profile.logoutSuccess'));
  await router.replace({ name: 'h5-home' });
};

watch(
  () => route.query.section,
  (value) => {
    const section = Array.isArray(value) ? value[0] : value;
    if (section === 'personal' || section === 'addresses' || section === 'payments' || section === 'notifications' || section === 'support') {
      activeSection.value = section;
    }
  },
  { immediate: true },
);

watch(bookingNotifications, (value) => localStorage.setItem(bookingNotificationKey, String(value)));
watch(offerNotifications, (value) => localStorage.setItem(offerNotificationKey, String(value)));

onMounted(async () => {
  checkLoginStatus();
  if (!isLoggedIn.value) return;
  bookingNotifications.value = localStorage.getItem(bookingNotificationKey) !== 'false';
  offerNotifications.value = localStorage.getItem(offerNotificationKey) === 'true';
  await loadProfile();
});
</script>

<style scoped lang="scss">
.h5-profile-page {
  min-height: 100vh;
  background: var(--hourx-client-canvas);
  padding-bottom: calc(76px + env(safe-area-inset-bottom));
}

.h5-profile-return-checkout {
  margin: 0 0 14px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #1769c2;
  font-size: 12px;
  font-weight: 800;
}

.h5-profile-main {
  max-width: 393px;
  margin: 0 auto;
  min-height: calc(100vh - 56px);
  padding: 20px 0;
}

.h5-profile-banner {
  position: relative;
  margin: 0 16px;
}

.h5-profile-banner__sign-in {
  position: absolute;
  inset: 0;
  width: 100%;
  border: 0;
  border-radius: 16px;
  background: transparent;
}

.h5-profile-banner__sign-in:focus-visible {
  outline: 2px solid #2e6195;
  outline-offset: 3px;
}

:global(.h5-profile-language--active) {
  background: #f1eee8;
  color: var(--hourx-client-text);
  font-weight: 700;
}

.h5-profile-menu-label {
  margin: 0;
  padding: 12px 16px 4px;
  color: var(--hourx-client-muted);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.h5-profile-card {
  margin: 12px 16px 0;
  border: 1px solid var(--hourx-client-border);
  border-radius: 16px;
  background: #fff;
  overflow: hidden;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.025);
}

.h5-profile-item + .h5-profile-item {
  border-top: 1px solid #f1f4f7;
}

.h5-profile-row {
  width: 100%;
  min-height: 50px;
  border: 0;
  background: transparent;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  text-align: start;
}

.h5-profile-row__left {
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--hourx-client-text);
  font-size: var(--hourx-client-size-action);
  font-weight: 600;
}

.h5-profile-row__left :deep(.van-icon) {
  width: 20px;
  color: var(--hourx-brand);
  font-size: 19px;
  text-align: center;
}

.h5-profile-row__language-icon {
  width: 20px;
  height: 20px;
  flex: none;
  object-fit: contain;
}

.h5-profile-row__arrow {
  color: #a9b2bf;
  font-size: 14px;
  transition: transform 0.2s ease;
}

:dir(rtl) .h5-profile-row__arrow {
  scale: -1 1;
}

.h5-profile-item--open .h5-profile-row {
  background: #f1eee8;
}

.h5-profile-item--open .h5-profile-row__arrow {
  transform: rotate(90deg);
}

.h5-profile-row__value {
  color: #7a8797;
  font-size: 12px;
  font-weight: 600;
}

.h5-profile-panel {
  padding: 12px 16px 16px;
  background: #fff;
}

.h5-profile-details {
  margin: 0;
}

.h5-profile-details > div {
  min-height: 38px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border-bottom: 1px solid #eef2f6;
}

.h5-profile-details dt {
  color: var(--hourx-client-muted);
  font-size: var(--hourx-client-size-label);
}

.h5-profile-details dd {
  min-width: 0;
  max-width: 62%;
  margin: 0;
  color: var(--hourx-client-text);
  font: 600 var(--hourx-client-size-body)/1.3 var(--hourx-client-font-family);
  text-align: end;
}

.h5-profile-details__email {
  overflow-wrap: anywhere;
  white-space: normal;
}

.h5-profile-inline-link {
  width: 100%;
  min-height: 46px;
  padding: 8px 0 0;
  border: 0;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  text-align: start;
}

.h5-profile-inline-link > span:first-child {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.h5-profile-inline-link strong {
  color: #273548;
  font-size: 12px;
}

.h5-profile-inline-link small {
  color: #9aa5b3;
  font-size: 11px;
  letter-spacing: 0.08em;
}

.h5-profile-inline-link__action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--hourx-brand);
  font: 600 var(--hourx-client-size-action)/1 var(--hourx-client-font-family);
}

.h5-profile-empty,
.h5-profile-panel__note {
  margin: 10px 0 0;
  color: #7a8797;
  font-size: 12px;
  line-height: 1.55;
}

.h5-profile-panel__note {
  margin-top: 4px;
  color: #a0a9b5;
  font-size: 11px;
}

.h5-profile-empty--error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.h5-profile-empty--error button {
  border: 0;
  background: transparent;
  color: var(--hourx-brand);
  font-size: 12px;
  font-weight: 700;
}

.h5-profile-address {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--hourx-brand-soft);
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.h5-profile-address strong {
  color: #273548;
  font-size: 12px;
  line-height: 1.45;
}

.h5-profile-address span {
  color: #7a8797;
  font-size: 11px;
}

.h5-profile-panel--settings {
  padding-top: 2px;
}

.h5-profile-panel--support h2,
.h5-profile-faq > strong {
  margin: 0;
  color: var(--hourx-client-text);
  font: 600 1.0625rem/1.3 var(--hourx-client-font-family);
}

.h5-profile-panel--support > p,
.h5-profile-panel__hint {
  margin: 4px 0 8px;
  color: var(--hourx-client-muted);
  font: 400 0.8125rem/1.55 var(--hourx-client-font-family);
}

.h5-profile-support-actions {
  margin-top: 10px;
  display: grid;
  gap: 8px;
}

.h5-profile-faq {
  margin-top: 12px;
  padding: 11px;
  border-radius: 9px;
  background: var(--hourx-client-canvas);
}

.h5-profile-faq__groups {
  max-height: 420px;
  margin-top: 8px;
  padding-right: 3px;
  overflow-y: auto;
}

.h5-profile-faq__groups section + section {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #dfe7ef;
}

.h5-profile-faq h4 {
  margin: 0 0 4px;
  color: var(--hourx-client-text);
  font: 600 var(--hourx-client-size-label)/1 var(--hourx-client-font-family);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.h5-profile-faq details {
  border-bottom: 1px solid #edf1f5;
}

.h5-profile-faq details:last-child {
  border-bottom: 0;
}

.h5-profile-faq summary {
  padding: 9px 16px 9px 0;
  color: var(--hourx-client-text);
  font: 600 var(--hourx-client-size-action)/1.4 var(--hourx-client-font-family);
  cursor: pointer;
}

.h5-profile-faq details p {
  margin: 0 0 9px;
  color: var(--hourx-client-muted);
  font: 400 var(--hourx-client-size-action)/1.55 var(--hourx-client-font-family);
}

.h5-profile-faq details p a {
  color: #1769c2;
  font-weight: 700;
}

.h5-profile-support-actions a {
  min-height: 38px;
  padding: 0 11px;
  border: 1px solid #dcebf5;
  border-radius: 9px;
  background: var(--hourx-brand-soft);
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--hourx-brand);
  font: 600 var(--hourx-client-size-action)/1 var(--hourx-client-font-family);
  text-decoration: none;
}

.h5-profile-support-actions :deep(.van-icon) {
  font-size: 17px;
}

.h5-profile-setting {
  min-height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.h5-profile-setting + .h5-profile-setting {
  border-top: 1px solid #eef2f6;
}

.h5-profile-setting > span {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.h5-profile-setting strong {
  color: var(--hourx-client-text);
  font: 600 var(--hourx-client-size-body)/1.3 var(--hourx-client-font-family);
}

.h5-profile-setting small {
  color: var(--hourx-client-muted);
  font: 400 0.8125rem/1.55 var(--hourx-client-font-family);
}

.h5-profile-card--partner {
  padding: 16px;
}

.h5-profile-card__title {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  color: rgba(15, 23, 42, 0.9);
  font-size: 14px;
  font-weight: 750;
}

.h5-profile-card__title img {
  width: 20px;
  height: 20px;
}

.h5-profile-card__desc {
  margin: 12px 0 0;
  color: rgba(15, 23, 42, 0.6);
  font-size: 12px;
  line-height: 1.6;
}

.h5-profile-mail {
  max-width: 100%;
  margin-top: 12px;
  min-height: 34px;
  border: 0;
  border-radius: 8px;
  background: var(--hourx-brand-soft);
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--hourx-brand);
  font-size: 12px;
  font-weight: 700;
}

.h5-profile-mail img {
  width: 16px;
  height: 16px;
}

.h5-profile-signin,
.h5-profile-apply {
  width: calc(100% - 32px);
  height: 46px;
  margin: 14px 16px 0;
  border: 0;
  border-radius: 12px;
  background: #05152b;
  color: #fff;
  font: inherit;
  font-size: 15px;
  font-weight: 800;
}

.h5-profile-apply {
  width: 100%;
  margin: 14px 0 0;
}

.h5-profile-logout {
  display: block;
  margin: 18px auto 0;
  padding: 7px 12px;
  border: 0;
  background: transparent;
  color: #dc4040;
  font-size: 13px;
  font-weight: 650;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.h5-profile-tabbar {
  position: fixed;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: min(100%, 393px);
  height: calc(56px + env(safe-area-inset-bottom));
  padding: 1px 24px env(safe-area-inset-bottom);
  border-top: 1px solid #f3f4f6;
  background: #fff;
  box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.05);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.h5-profile-tabbar__item {
  width: 64px;
  min-height: 44px;
  border: 0;
  background: transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: #99a1af;
  font-size: 10px;
  font-weight: 500;
}

.h5-profile-tabbar__item :deep(.van-icon) {
  font-size: 24px;
}

.h5-profile-tabbar__cart-icon {
  position: relative;
  display: inline-flex;
}

.h5-profile-tabbar__cart-icon b {
  position: absolute;
  top: -8px;
  right: -12px;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border: 2px solid #fff;
  border-radius: 999px;
  background: #ef4444;
  color: #fff;
  font-size: 8px;
  font-weight: 900;
  line-height: 13px;
}

.h5-profile-tabbar__item--active {
  color: var(--hourx-brand);
}
.h5-profile-edit-toggle { display: block; margin: 0 0 12px auto; border: 0; background: transparent; color: var(--hourx-client-text); font: 600 var(--hourx-client-size-action)/1 var(--hourx-client-font-family); }
.h5-profile-edit-form { display: grid; gap: 12px; margin-bottom: 16px; }
.h5-profile-edit-form label { display: grid; gap: 6px; color: var(--hourx-client-text); font: 600 0.8125rem/1 var(--hourx-client-font-family); }
.h5-profile-edit-form input { width: 100%; height: 42px; box-sizing: border-box; border: 1px solid #dbe3ec; border-radius: 11px; background: #fff; padding: 0 12px; color: var(--hourx-client-text); font: 400 var(--hourx-client-size-body)/1.55 var(--hourx-client-font-family); }
.h5-profile-edit-form > button { min-height: 44px; border: 0; border-radius: 12px; background: var(--hourx-brand); color: #fff; font: 600 var(--hourx-client-size-action)/1 var(--hourx-client-font-family); }
.h5-profile-edit-form > button:disabled { opacity: .55; }
</style>
