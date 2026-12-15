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
          <h1>
            {{ t(isEmailCodeLogin ? 'client.login.verification.emailTitle'
              : isCodeLogin ? 'client.login.verification.whatsappTitle' : 'client.login.password.title') }}
          </h1>
          <p>
            {{ t('client.login.password.noAccount') }}
            <button type="button" class="auth-link" @click="goRegister">
              {{ t('client.login.password.goRegister') }}
            </button>
          </p>
        </header>

        <form class="auth-form" @submit.prevent="submitLogin">
          <div v-if="isCodeLogin" class="auth-method-tabs" role="group" :aria-label="t('client.login.verification.methodsLabel')">
            <button type="button" :aria-pressed="loginMode === 'whatsapp'" @click="chooseLoginMode('whatsapp')">
              <img :src="assetPhone" alt="" />
              {{ t('client.login.verification.whatsappTab') }}
            </button>
            <button type="button" :aria-pressed="isEmailCodeLogin" @click="chooseLoginMode('email')">
              <img :src="assetEmail" alt="" />
              {{ t('client.login.verification.emailTab') }}
            </button>
          </div>
          <div class="auth-field">
            <label for="login-account">
              {{ t(isEmailCodeLogin ? 'client.login.verification.emailLabel' : isCodeLogin ? 'client.login.register.phoneLabel' : 'client.login.password.accountLabel') }}
            </label>
            <div class="auth-account">
              <div v-if="!showEmailAccount" class="auth-prefix">
                <PhoneCountryPicker
                  :model-value="phoneRegion"
                  :disabled="submitting"
                  @update:model-value="setPhoneRegion"
                />
              </div>
              <div class="auth-input">
                <img :src="assetAccount" alt="" />
                <input
                  v-if="isEmailCodeLogin"
                  id="login-account"
                  ref="accountInput"
                  v-model.trim="form.email"
                  :disabled="submitting"
                  type="email"
                  autocomplete="email"
                  :placeholder="t('client.login.register.emailPlaceholder')"
                />
                <input
                  v-else-if="isCodeLogin"
                  id="login-account"
                  ref="accountInput"
                  v-model.trim="form.whatsappPhone"
                  type="tel"
                  autocomplete="tel-national"
                  dir="ltr"
                  :disabled="submitting"
                  @paste="onPhonePaste"
                  @change="onPhoneChange"
                  :placeholder="t('client.login.register.phoneNumberPlaceholder')"
                />
                <input
                  v-else
                  id="login-account"
                  ref="accountInput"
                  v-model.trim="form.account"
                  type="text"
                  autocomplete="username"
                  dir="ltr"
                  :disabled="submitting"
                  @paste="onPhonePaste"
                  @change="onPhoneChange"
                  :placeholder="t(showEmailAccount ? 'client.login.register.emailPlaceholder' : 'client.login.register.phoneNumberPlaceholder')"
                  :inputmode="showEmailAccount ? 'email' : 'tel'"
                />
              </div>
            </div>
            <EmailDomainSuggestions
              v-if="showEmailAccount"
              :value="isEmailCodeLogin ? form.email : form.account"
              @select="selectEmailSuggestion"
            />
          </div>

          <div v-if="emailLoginHint" class="auth-note auth-note--action" role="status">
            <strong>{{ t('client.login.verification.unavailableTitle') }}</strong>
            <p>{{ emailLoginHint }}</p>
            <button class="auth-submit auth-note__action" type="button" @click="chooseLoginMode('email')">
              {{ t('client.login.verification.useEmailCode') }}
            </button>
          </div>
          <p v-else-if="loginMode === 'whatsapp'" class="auth-note">{{ t('client.login.verification.phoneRequirement') }}</p>

          <div v-if="!isCodeLogin" class="auth-field">
            <div class="auth-field__header">
              <label for="login-password">{{ t('client.login.password.passwordLabel') }}</label>
              <span class="auth-forgot">
                <button type="button" @click="forgotPasswordVisible = true">
                  {{ t('client.login.password.forgotPassword') }}
                </button>
              </span>
            </div>
            <div class="auth-input">
              <svg class="form-item__leading-icon" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="5" y="10" width="14" height="10" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
              <input
                id="login-password"
                v-model="form.password"
                :type="passwordInputType"
                autocomplete="current-password"
                :placeholder="t('client.login.password.passwordPlaceholder')"
              />
              <button
                class="auth-password-toggle"
                type="button"
                :aria-label="
                  showPassword
                    ? t('client.login.password.hidePassword')
                    : t('client.login.password.showPassword')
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
          </div>

          <label v-else-if="!emailLoginHint" class="auth-field">
            <span>{{ t('client.login.password.codeLabel') }}</span>
            <div class="auth-code-row">
              <div class="auth-input">
                <img :src="assetCode" alt="" />
                <input
                  v-model.trim="form.code"
                  type="text"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  maxlength="8"
                  :placeholder="t('client.login.password.codeInputPlaceholder')"
                />
              </div>
              <button
                class="auth-code-btn"
                type="button"
                :disabled="sendingCode || codeCooldown > 0"
                @click="requestLoginCode"
              >
                {{ codeBtnText }}
              </button>
            </div>
          </label>

          <button v-if="!emailLoginHint" class="auth-submit" type="submit" :disabled="submitting">
            {{ submitting ? t('client.login.password.submitting') : t('client.login.password.submit') }}
          </button>

          <div v-if="!isCodeLogin" class="auth-divider" aria-hidden="true">
            <span>{{ t('client.login.password.separator') }}</span>
          </div>

          <div class="auth-alternate-methods">
            <button v-if="!isCodeLogin" class="auth-secondary" type="button" @click="chooseLoginMode('email')">
              {{ t('client.login.verification.useEmailCode') }}
            </button>
            <button v-if="!isCodeLogin" class="auth-secondary" type="button" @click="chooseLoginMode('whatsapp')">
              {{ t('client.login.verification.useWhatsAppCode') }}
            </button>
            <button v-if="isCodeLogin" class="auth-secondary" type="button" @click="chooseLoginMode('password')">
              {{ t('client.login.password.usePasswordLogin') }}
            </button>
          </div>
          <p v-if="loginMode !== 'whatsapp'" class="auth-note">{{ t('client.login.verification.phoneRequirement') }}</p>
        </form>

        <p class="auth-agreement">
          {{ t('client.login.password.agreementPrefix') }}
          <RouterLink :to="{ name: 'legal-terms' }">
            {{ t('client.login.password.terms') }}
          </RouterLink>
          {{ t('client.login.password.agreementAnd') }}
          <RouterLink :to="{ name: 'legal-privacy' }">
            {{ t('client.login.password.privacy') }}
          </RouterLink>
        </p>
      </div>
    </section>
    <ForgotPasswordDialog
      v-model="forgotPasswordVisible"
      :initial-account="resolvedLoginAccount"
      @success="chooseLoginMode('email')"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import {
  login as loginByPassword,
  loginByVerifyCode,
  sendCode,
} from '@/modules/client/api/login';
import { localeShortLabel, normalizeClientLocale, setClientLocale, type ClientLocale } from '@/modules/client/locales';
import EmailDomainSuggestions from '@/modules/client/components/EmailDomainSuggestions.vue';
import ForgotPasswordDialog from '@/modules/client/components/ForgotPasswordDialog.vue';
import { emailVerificationFallback, knownEmailVerificationFallback } from '@/modules/client/utils/verificationChannel';
import {
  clearStoredAuthState,
  setClientAuthStorageValue,
} from '@/utils/auth-state';
import { isEmailLoginAccount } from '@/utils/login-account';
import { isAuthPhoneNumber, useAuthPhone } from '@/modules/client/utils/auth-phone';
import PhoneCountryPicker from '@/modules/client/components/PhoneCountryPicker.vue';

const assetLogo = '/assets/images/client/hourx-mark.svg';
const assetFeature1 = new URL('@/assets/images/client/icon.png', import.meta.url).href;
const assetFeature2 = new URL('@/assets/images/client/Icon (1).png', import.meta.url).href;
const assetFeature3 = new URL('@/assets/images/client/Icon (2).png', import.meta.url).href;
const assetAccount = new URL('@/assets/images/client/Icon (3).png', import.meta.url).href;
const assetEmail = new URL('@/assets/images/client/Icon (7).png', import.meta.url).href;
const assetPhone = new URL('@/assets/images/client/Icon (6).png', import.meta.url).href;
const assetCode = new URL('@/assets/images/client/Icon (5).png', import.meta.url).href;
const assetLocale = new URL('@/assets/images/client/Icon (8).png', import.meta.url).href;

const { t, locale } = useI18n({ useScope: 'global' });
const route = useRoute();
const router = useRouter();

type LoginMode = 'email' | 'whatsapp' | 'password';

const form = reactive({
  account: '',
  email: '',
  whatsappPhone: '',
  password: '',
  code: '',
});
const loginMode = ref<LoginMode>('whatsapp');
const accountInput = ref<HTMLInputElement | null>(null);
const forgotPasswordVisible = ref(false);
const sendingCode = ref(false);
const codeCooldown = ref(0);
const submitting = ref(false);
const showPassword = ref(false);
let codeTimer: number | null = null;
let codeRequest = 0;

const localeLabel = computed(() => {
  const current = normalizeClientLocale(locale.value);
  if (current === 'zh') return t('client.header.languageZh');
  if (current === 'ar') return t('client.header.languageAr');
  return t('client.header.languageEn');
});
const isCodeLogin = computed(() => loginMode.value !== 'password');
const isEmailCodeLogin = computed(() => loginMode.value === 'email');
const latestFallbackMessage = ref('');
const showEmailAccount = computed(() => isEmailCodeLogin.value
  || (loginMode.value === 'password' && isEmailLoginAccount(form.account)));
const phoneDraft = computed({
  get: () => loginMode.value === 'whatsapp' ? form.whatsappPhone : form.account,
  set: (value: string) => {
    if (loginMode.value === 'whatsapp') form.whatsappPhone = value;
    else form.account = value;
  },
});
const { phoneRegion, setPhoneRegion, resolvedPhone, onPhonePaste, onPhoneChange } = useAuthPhone(phoneDraft);
const resolvedLoginAccount = computed(() => isEmailCodeLogin.value
  ? form.email.trim()
  : resolvedPhone.value);
const emailLoginHint = computed(() => {
  if (loginMode.value !== 'whatsapp') return '';
  if (latestFallbackMessage.value) return latestFallbackMessage.value;
  const known = knownEmailVerificationFallback(resolvedLoginAccount.value, String(locale.value));
  return known ? known.message || t('client.login.password.preferEmail') : '';
});
const passwordInputType = computed(() => (showPassword.value ? 'text' : 'password'));
const codeBtnText = computed(() => {
  if (codeCooldown.value > 0) {
    return t('client.login.password.resendIn', { seconds: codeCooldown.value });
  }
  if (sendingCode.value) {
    return t('client.login.password.sendingCode');
  }
  return t('client.login.password.getCode');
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

const handleLocaleCommand = (value: string | number | object) => {
  locale.value = setClientLocale(String(value)) as ClientLocale;
};

const goHome = () => {
  router.push('/');
};

const goRegister = () => {
  router.push('/register');
};

const chooseLoginMode = (mode: LoginMode) => {
  if (mode === 'email' && !form.email && isEmailLoginAccount(form.account)) {
    form.email = form.account;
  }
  if (mode === 'whatsapp' && !form.whatsappPhone && !isEmailLoginAccount(form.account)) {
    form.whatsappPhone = form.account;
  }
  if (mode === 'password' && !form.account) {
    form.account = isEmailCodeLogin.value ? form.email : form.whatsappPhone;
  }
  if (mode !== 'password') {
    form.password = '';
    showPassword.value = false;
  }
  loginMode.value = mode;
  void nextTick(() => accountInput.value?.focus());
};

const selectEmailSuggestion = (address: string) => {
  if (isEmailCodeLogin.value) form.email = address;
  else if (loginMode.value === 'password') form.account = address;
  void nextTick(() => accountInput.value?.focus());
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

const validatePasswordLogin = () => {
  if (!form.account.trim()) {
    ElMessage.warning(t('client.login.password.accountRequired'));
    return false;
  }
  if (!form.password.trim()) {
    ElMessage.warning(t('client.login.password.passwordRequired'));
    return false;
  }
  return true;
};

const validateCodeAccount = (account: string) => {
  const valid = isEmailCodeLogin.value
    ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account)
    : isAuthPhoneNumber(account);
  if (!valid) {
    ElMessage.warning(t('client.login.password.accountInvalid'));
    return false;
  }
  return !emailLoginHint.value;
};

const validateCodeLogin = () => {
  if (!validateCodeAccount(resolvedLoginAccount.value)) return false;
  if (!/^\d{4,8}$/.test(form.code.trim())) {
    ElMessage.warning(t('client.login.password.codeInvalid'));
    return false;
  }
  return true;
};

const resolveAfterLogin = async () => {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect.trim() : '';
  if (redirect.startsWith('/')) {
    await router.push(redirect);
    return;
  }
  await router.push('/');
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

watch([loginMode, resolvedLoginAccount], () => {
  codeRequest += 1;
  sendingCode.value = false;
  form.code = '';
  latestFallbackMessage.value = '';
  clearCodeCountdown();
}, { flush: 'sync' });

const requestLoginCode = async () => {
  if (submitting.value || sendingCode.value || codeCooldown.value > 0 || !isCodeLogin.value) return;
  const accountValue = resolvedLoginAccount.value;
  if (!validateCodeAccount(accountValue)) return;
  const isEmail = isEmailCodeLogin.value;
  const request = ++codeRequest;
  const requestLocale = String(locale.value);
  const showFallback = (result: unknown) => {
    if (isEmail) return false;
    const fallback = emailVerificationFallback(result, requestLocale, accountValue);
    if (!fallback) return false;
    if (request === codeRequest) {
      clearCodeCountdown();
      form.code = '';
      latestFallbackMessage.value = fallback.message || t('client.login.password.preferEmail');
    }
    return true;
  };
  sendingCode.value = true;
  try {
    const result = await sendCode({ phoneOrEmail: accountValue });
    if (showFallback(result) || request !== codeRequest) return;
    ElMessage.success(t(isEmail ? 'client.login.verification.emailCodeSent' : 'client.login.password.codeSent'));
    startCodeCountdown();
  } catch (error: any) {
    if (showFallback(error) || request !== codeRequest) return;
    ElMessage.error(error?.message || t('client.login.password.codeSendFailed'));
  } finally {
    if (request === codeRequest) sendingCode.value = false;
  }
};

const submitLogin = async () => {
  if (submitting.value) return;
  const valid = isCodeLogin.value ? validateCodeLogin() : validatePasswordLogin();
  if (!valid) return;

  submitting.value = true;
  const revision = codeRequest;
  const accountValue = resolvedLoginAccount.value;
  try {
    if (!isCodeLogin.value) {
      const result = await loginByPassword({
        account: accountValue,
        username: accountValue,
        phoneOrEmail: accountValue,
        password: form.password,
      });
      if (revision !== codeRequest) return;
      if (!saveClientToken(result, accountValue)) {
        throw new Error(t('client.login.password.failed'));
      }
      ElMessage.success(t('client.login.password.success'));
      await resolveAfterLogin();
      return;
    }

    const codeValue = form.code.trim();
    const result = await loginByVerifyCode({
      account: accountValue,
      phoneOrEmail: accountValue,
      code: codeValue,
      verifyCode: codeValue,
    });
    if (revision !== codeRequest) return;
    if (!saveClientToken(result, accountValue)) {
      throw new Error(t('client.login.password.codeLoginFailed'));
    }
    ElMessage.success(t('client.login.password.codeLoginSuccess'));
    await resolveAfterLogin();
  } catch (error: any) {
    if (revision !== codeRequest) return;
    ElMessage.error(
      error?.message
        || (isCodeLogin.value
          ? t('client.login.password.codeLoginFailed')
          : t('client.login.password.failed')),
    );
  } finally {
    submitting.value = false;
  }
};

onBeforeUnmount(() => {
  codeRequest += 1;
  clearCodeCountdown();
});
</script>

<style scoped lang="scss">
@use '../style/auth';
</style>
