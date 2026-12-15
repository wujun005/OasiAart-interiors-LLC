<template>
  <div class="auth-page">
    <aside class="auth-side">
      <div class="auth-brand">
        <img :src="assetLogo" alt="HourX" />
      </div>

      <div>
        <span class="auth-kicker">{{ t('client.login.register.brand') }}</span>
        <h2 class="auth-headline">{{ t('client.login.register.heroTitle') }}</h2>
        <p class="auth-slogan">{{ t('client.login.register.heroSlogan') }}</p>
      </div>

      <div class="auth-features">
        <article v-for="item in leftFeatures" :key="item.key" class="auth-feature">
          <img :src="item.icon" alt="" />
          <strong>{{ t(item.titleKey) }}</strong>
          <span>{{ t(item.descKey) }}</span>
        </article>
      </div>
    </aside>

    <section class="auth-main">
      <div class="auth-tools">
        <button class="auth-tool" type="button" @click="goHome">
          {{ t('client.login.register.backHome') }}
        </button>

        <el-dropdown trigger="click" @command="handleLocaleCommand">
          <button class="auth-tool" type="button" :aria-label="localeLabel">
            <img :src="assetLocale" alt="" />
            <span>{{ localeShortLabel(locale) }}</span>
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="en">{{ t('client.header.languageEn') }}</el-dropdown-item>
              <el-dropdown-item command="zh">{{ t('client.header.languageZh') }}</el-dropdown-item>
              <el-dropdown-item command="ar">{{ t('client.header.languageAr') }}</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>

      <div class="auth-panel">
        <header class="auth-heading">
          <h1>{{ t('client.login.register.title') }}</h1>
          <p>
            {{ t('client.login.register.hasAccount') }}
            <button type="button" class="auth-link" @click="goLogin">
              {{ t('client.login.register.goLogin') }}
            </button>
          </p>
        </header>

        <form class="auth-form" @submit.prevent="submitRegister">
          <div class="auth-field">
            <label for="register-email">{{ t('client.login.register.emailLabel') }}</label>
            <div class="auth-input">
              <img :src="assetEmail" alt="" />
              <input
                id="register-email"
                ref="emailInput"
                v-model.trim="form.email"
                :disabled="submitting"
                type="email"
                autocomplete="email"
                :placeholder="t('client.login.register.emailPlaceholder')"
              />
            </div>
            <EmailDomainSuggestions :value="form.email" @select="selectEmailSuggestion" />
          </div>

          <div class="auth-field">
            <label for="register-phone">{{ t('client.login.verification.optionalPhone') }}</label>
            <div class="auth-account">
              <div class="auth-prefix">
                <PhoneCountryPicker
                  :model-value="phoneRegion"
                  :disabled="submitting"
                  @update:model-value="setPhoneRegion"
                />
              </div>
              <div class="auth-input">
                <img :src="assetPhone" alt="" />
                <input
                  id="register-phone"
                  v-model.trim="form.phone"
                  type="tel"
                  autocomplete="tel-national"
                  dir="ltr"
                  :disabled="submitting"
                  @paste="onPhonePaste"
                  @change="onPhoneChange"
                  :placeholder="t('client.login.register.phoneNumberPlaceholder')"
                />
              </div>
            </div>
          </div>

          <div v-if="channelMessage" class="auth-note auth-note--action" role="status">
            <strong>{{ t('client.login.verification.unavailableTitle') }}</strong>
            <p>{{ channelMessage }}</p>
            <span v-if="emailCodeSent">{{ t('client.login.verification.registerEmailCodeSent') }}</span>
            <button v-else class="auth-submit auth-note__action" type="button" @click="emailInput?.focus()">
              {{ t('client.login.verification.useEmailCode') }}
            </button>
          </div>
          <p v-else class="auth-note">{{ t('client.login.verification.phoneCodeRequirement') }}</p>

          <label class="auth-field">
            <span>{{ t('client.login.register.passwordLabel') }}</span>
            <div class="auth-input">
              <img :src="assetPassword" alt="" />
              <input
                v-model="form.password"
                :type="passwordInputType"
                autocomplete="new-password"
                :placeholder="t('client.login.register.passwordPlaceholder')"
              />
              <button
                class="auth-password-toggle"
                type="button"
                :aria-label="
                  showPassword
                    ? t('client.login.register.hidePassword')
                    : t('client.login.register.showPassword')
                "
                @click="showPassword = !showPassword"
              >
                <svg v-if="showPassword" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="M3 3L21 21M10.58 10.59A2 2 0 0 0 13.41 13.42M9.88 4.24A10.94 10.94 0 0 1 12 4C17 4 21 8 22 12A11.77 11.77 0 0 1 18.76 16.24M6.61 6.61C4.62 8.05 3.29 9.87 2 12C3 16 7 20 12 20C13.85 20 15.55 19.42 17.01 18.42"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <svg v-else viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="M2 12C3 8 7 4 12 4S21 8 22 12C21 16 17 20 12 20S3 16 2 12Z"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
            </div>
          </label>

          <label class="auth-field">
            <span>{{ t('client.login.register.confirmPasswordLabel') }}</span>
            <div class="auth-input">
              <img :src="assetPassword" alt="" />
              <input
                v-model="form.confirmPassword"
                :type="passwordInputType"
                autocomplete="new-password"
                :placeholder="t('client.login.register.confirmPasswordPlaceholder')"
              />
            </div>
          </label>

          <label class="auth-field">
            <span>{{ t('client.login.verification.emailCodeLabel') }}</span>
            <div class="auth-code-row">
              <div class="auth-input">
                <img :src="assetCode" alt="" />
                <input
                  ref="codeInput"
                  v-model.trim="form.smsCode"
                  type="text"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  maxlength="6"
                  :placeholder="t('client.login.register.codePlaceholder')"
                />
              </div>
              <button
                class="auth-code-btn"
                type="button"
                :disabled="sendingCode || codeCooldown > 0"
                @click="requestRegisterCode"
              >
                {{ codeBtnText }}
              </button>
            </div>
          </label>

          <button class="auth-submit" type="submit" :disabled="submitting">
            {{ submitting ? t('client.login.register.submitting') : t('client.login.register.submit') }}
          </button>
        </form>

        <p class="auth-agreement">
          {{ t('client.login.register.agreementPrefix') }}
          <RouterLink :to="{ name: 'legal-terms' }">
            {{ t('client.login.register.terms') }}
          </RouterLink>
          {{ t('client.login.register.agreementAnd') }}
          <RouterLink :to="{ name: 'legal-privacy' }">
            {{ t('client.login.register.privacy') }}
          </RouterLink>
        </p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import {
  register as sendRegisterCode,
  registerByEmailPhone,
} from '@/modules/client/api/login';
import { localeShortLabel, normalizeClientLocale, setClientLocale, type ClientLocale } from '@/modules/client/locales';
import EmailDomainSuggestions from '@/modules/client/components/EmailDomainSuggestions.vue';
import { emailVerificationFallback, knownEmailVerificationFallback } from '@/modules/client/utils/verificationChannel';
import { isAuthPhoneNumber, useAuthPhone } from '@/modules/client/utils/auth-phone';
import PhoneCountryPicker from '@/modules/client/components/PhoneCountryPicker.vue';
import {
  clearStoredAuthState,
  setClientAuthStorageValue,
} from '@/utils/auth-state';
import { trackCompleteRegistration } from '@/modules/client/utils/metaPixel';

const assetLogo = '/assets/images/client/hourx-mark.svg';
const assetFeature1 = new URL('@/assets/images/client/Icon.png', import.meta.url).href;
const assetFeature2 = new URL('@/assets/images/client/Icon (1).png', import.meta.url).href;
const assetFeature3 = new URL('@/assets/images/client/Icon (2).png', import.meta.url).href;
const assetPhone = new URL('@/assets/images/client/Icon (6).png', import.meta.url).href;
const assetEmail = new URL('@/assets/images/client/Icon (7).png', import.meta.url).href;
const assetPassword = new URL('@/assets/images/client/Icon (4).png', import.meta.url).href;
const assetCode = new URL('@/assets/images/client/Icon (5).png', import.meta.url).href;
const assetLocale = new URL('@/assets/images/client/Icon (8).png', import.meta.url).href;

const { t, locale } = useI18n({ useScope: 'global' });
const router = useRouter();

const form = reactive({
  phone: '',
  email: '',
  password: '',
  confirmPassword: '',
  smsCode: '',
});

const sendingCode = ref(false);
const codeCooldown = ref(0);
const submitting = ref(false);
const showPassword = ref(false);
const emailInput = ref<HTMLInputElement | null>(null);
const codeInput = ref<HTMLInputElement | null>(null);
const emailCodeSent = ref(false);
const lastPhoneFallback = ref<{ phone: string; message: string }>();
let codeTimer: number | null = null;
let codeRequest = 0;
let submitRevision = 0;

const localeLabel = computed(() => {
  const current = normalizeClientLocale(locale.value);
  if (current === 'zh') return t('client.header.languageZh');
  if (current === 'ar') return t('client.header.languageAr');
  return t('client.header.languageEn');
});

const leftFeatures = [
  {
    key: 'professional',
    icon: assetFeature1,
    titleKey: 'client.login.register.featureProfessionalTitle',
    descKey: 'client.login.register.featureProfessionalDesc',
  },
  {
    key: 'quick',
    icon: assetFeature2,
    titleKey: 'client.login.register.featureQuickTitle',
    descKey: 'client.login.register.featureQuickDesc',
  },
  {
    key: 'reliable',
    icon: assetFeature3,
    titleKey: 'client.login.register.featureReliableTitle',
    descKey: 'client.login.register.featureReliableDesc',
  },
];

const passwordInputType = computed(() => (showPassword.value ? 'text' : 'password'));

const phoneDraft = computed({ get: () => form.phone, set: (value: string) => { form.phone = value; } });
const { phoneRegion, setPhoneRegion, resolvedPhone: fullPhone, onPhonePaste, onPhoneChange } = useAuthPhone(phoneDraft);
const channelMessage = computed(() => {
  const phone = fullPhone.value;
  const last = lastPhoneFallback.value;
  const fallback = last?.phone === phone ? last : knownEmailVerificationFallback(phone, String(locale.value));
  return fallback ? fallback.message || t('client.login.password.preferEmail') : '';
});

const codeBtnText = computed(() => {
  if (codeCooldown.value > 0) {
    return t('client.login.register.resendIn', { seconds: codeCooldown.value });
  }
  if (sendingCode.value) {
    return t('client.login.register.sendingCode');
  }
  return t('client.login.register.getCode');
});

const handleLocaleCommand = (value: string | number | object) => {
  locale.value = setClientLocale(String(value)) as ClientLocale;
};

const goHome = () => {
  router.push('/');
};

const goLogin = () => {
  router.push('/login');
};

const selectEmailSuggestion = (address: string) => {
  form.email = address;
  void nextTick(() => emailInput.value?.focus());
};

const clearCodeCountdown = () => {
  if (codeTimer !== null) {
    window.clearInterval(codeTimer);
    codeTimer = null;
  }
  codeCooldown.value = 0;
};

const startCodeCountdown = () => {
  clearCodeCountdown();
  codeCooldown.value = 60;
  codeTimer = window.setInterval(() => {
    codeCooldown.value -= 1;
    if (codeCooldown.value <= 0) clearCodeCountdown();
  }, 1000);
};

watch(() => form.email.trim(), () => {
  codeRequest += 1;
  submitRevision += 1;
  sendingCode.value = false;
  form.smsCode = '';
  emailCodeSent.value = false;
  clearCodeCountdown();
}, { flush: 'sync' });

watch(fullPhone, () => {
  submitRevision += 1;
  lastPhoneFallback.value = undefined;
}, { flush: 'sync' });

const validateContact = () => {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    ElMessage.warning(t(form.email ? 'client.login.register.emailInvalid' : 'client.login.register.emailRequired'));
    emailInput.value?.focus();
    return false;
  }
  if (!fullPhone.value) {
    ElMessage.warning(t('client.login.verification.phoneRequired'));
    return false;
  }
  if (!isAuthPhoneNumber(fullPhone.value)) {
    ElMessage.warning(t('client.login.password.accountInvalid'));
    return false;
  }
  return true;
};

const requestRegisterCode = async () => {
  if (submitting.value || sendingCode.value || codeCooldown.value > 0 || !validateContact()) return;
  const email = form.email.trim();
  const requestedPhone = fullPhone.value;
  const phone = channelMessage.value ? '' : requestedPhone;
  const request = ++codeRequest;
  const requestLocale = String(locale.value);
  const handleFallback = (result: unknown) => {
    const fallback = emailVerificationFallback(result, requestLocale, phone);
    if (fallback && request === codeRequest && phone === fullPhone.value) {
      lastPhoneFallback.value = { phone, message: fallback.message };
    }
    return fallback;
  };
  sendingCode.value = true;
  try {
    const result = await sendRegisterCode({ email, phone: phone || undefined });
    const fallback = handleFallback(result);
    if (request !== codeRequest) return;
    emailCodeSent.value = true;
    if ((!fallback || requestedPhone !== fullPhone.value) && !channelMessage.value) {
      ElMessage.success(t('client.login.verification.emailCodeSent'));
    }
    startCodeCountdown();
    void nextTick(() => codeInput.value?.focus());
  } catch (error: any) {
    const fallback = handleFallback(error);
    if (request !== codeRequest || fallback || requestedPhone !== fullPhone.value) return;
    ElMessage.error(error?.message || t('client.login.register.codeSendFailed'));
  } finally {
    if (request === codeRequest) sendingCode.value = false;
  }
};

const validateForm = () => {
  if (!validateContact()) return false;
  if (!form.password || form.password.length < 6) {
    ElMessage.warning(t('client.login.register.passwordInvalid'));
    return false;
  }
  if (!form.confirmPassword) {
    ElMessage.warning(t('client.login.register.confirmPasswordRequired'));
    return false;
  }
  if (form.password !== form.confirmPassword) {
    ElMessage.warning(t('client.login.register.passwordMismatch'));
    return false;
  }
  if (!/^\d{6}$/.test(form.smsCode.trim())) {
    ElMessage.warning(t('client.login.register.codeInvalid'));
    return false;
  }
  return true;
};

const saveClientToken = (raw: any, account?: string) => {
  const payload = raw?.data ?? raw ?? {};
  const token = payload?.token || payload?.accessToken;
  if (!token) {
    return false;
  }
  clearStoredAuthState();
  setClientAuthStorageValue('token', token);
  if (payload?.tokenType) {
    setClientAuthStorageValue('tokenType', payload.tokenType);
  }
  if (payload?.expiresIn !== undefined && payload?.expiresIn !== null) {
    const expiresAt = Date.now() + Number(payload.expiresIn);
    setClientAuthStorageValue('expiresAt', expiresAt);
  }
  if (payload?.userId !== undefined && payload?.userId !== null) {
    setClientAuthStorageValue('userId', payload.userId);
  }
  if (payload?.username) {
    setClientAuthStorageValue('username', payload.username);
  }
  if (payload?.userType) {
    setClientAuthStorageValue('userType', payload.userType);
  }
  const resolvedAccount = account?.trim() || payload?.username || '';
  if (resolvedAccount) {
    setClientAuthStorageValue('account', resolvedAccount);
  }
  return true;
};

const submitRegister = async () => {
  if (submitting.value || !validateForm()) return;
  submitting.value = true;
  const revision = submitRevision;
  try {
    const payload = {
      phone: fullPhone.value,
      email: form.email.trim(),
      password: form.password,
      code: form.smsCode.trim(),
      smsCode: form.smsCode.trim(),
      verifyCode: form.smsCode.trim(),
    };
    const result = await registerByEmailPhone(payload);
    if (revision !== submitRevision) return;
    if (!saveClientToken(result, payload.email)) {
      throw new Error(t('client.login.register.failed'));
    }
    trackCompleteRegistration();
    ElMessage.success(t('client.login.register.success'));
    router.push('/');
  } catch (error: any) {
    if (revision === submitRevision) ElMessage.error(error?.message || t('client.login.register.failed'));
  } finally {
    submitting.value = false;
  }
};

onBeforeUnmount(() => {
  codeRequest += 1;
  submitRevision += 1;
  clearCodeCountdown();
});
</script>

<style scoped lang="scss">
@use '../style/auth';
</style>
