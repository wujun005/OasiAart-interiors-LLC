<template>
  <div class="auth-page auth-page--mobile">
    <main class="auth-main">
      <header class="auth-tools">
        <button class="auth-tool" type="button" @click="goBackOrHome">
          <van-icon name="arrow-left" />
          {{ t('client.login.register.back') }}
        </button>
        <button class="auth-tool" type="button" :aria-label="localeButtonText" @click="toggleLocale">
          <img :src="languageIconUrl" alt="" />
          <span>{{ localeShortLabel(locale) }}</span>
        </button>
      </header>

      <section class="auth-panel">
        <div class="auth-heading">
          <h1>{{ t(loginMode === 'email' ? 'client.login.verification.emailTitle' :
            loginMode === 'phone' ? 'client.login.verification.whatsappTitle' : 'client.login.password.title') }}</h1>
          <p>
            {{ t('client.login.password.noAccount') }}
            <button class="auth-link" type="button" @click="goRegister">
              {{ t('client.login.password.goRegister') }}
            </button>
          </p>
        </div>

        <form class="auth-form" @submit.prevent="submitLogin">
          <div class="auth-channels" role="group" :aria-label="t('client.login.verification.methodsLabel')">
            <button
              class="auth-channel"
              type="button"
              :aria-pressed="loginMode === 'phone'"
              @click="selectLoginMode('phone')"
            >
              {{ t('client.login.verification.whatsappTab') }}
            </button>
            <button
              class="auth-channel"
              type="button"
              :aria-pressed="loginMode === 'email'"
              @click="selectLoginMode('email')"
            >
              {{ t('client.login.verification.emailTab') }}
            </button>
          </div>
          <div class="auth-field">
            <label for="login-account">
              {{ t(loginMode === 'email' ? 'client.login.verification.emailLabel' :
                loginMode === 'phone' ? 'client.login.register.phoneLabel' : 'client.login.password.accountLabel') }}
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
                <van-icon name="contact-o" />
                <input
                  id="login-account"
                  ref="accountInput"
                  v-model.trim="account"
                  dir="ltr"
                  :disabled="submitting"
                  @paste="onPhonePaste"
                  @change="onPhoneChange"
                  :type="loginMode === 'email' ? 'email' : loginMode === 'phone' ? 'tel' : 'text'"
                  :autocomplete="loginMode === 'email' ? 'email' : loginMode === 'phone' ? 'tel-national' : 'username'"
                  :placeholder="t(showEmailAccount ? 'client.login.register.emailPlaceholder' : 'client.login.register.phoneNumberPlaceholder')"
                  :inputmode="showEmailAccount ? 'email' : 'tel'"
                  aria-describedby="login-channel-note"
                />
              </div>
            </div>
            <EmailDomainSuggestions v-if="showEmailAccount" :value="account" @select="selectEmailSuggestion" />
          </div>

          <div v-if="activeFallback" id="login-channel-note" class="auth-note auth-note--action auth-unavailable">
            <div role="status">
              <strong>{{ t('client.login.verification.unavailableTitle') }}</strong>
              <p>{{ activeFallback.message || t('client.login.password.preferEmail') }}</p>
            </div>
            <button class="auth-submit" type="button" @click="selectLoginMode('email')">
              {{ t('client.login.verification.useEmailCode') }}
            </button>
          </div>
          <p v-else id="login-channel-note" class="auth-note">{{ t('client.login.verification.phoneRequirement') }}</p>

          <div v-if="!activeFallback && !isCodeLogin" class="auth-field">
            <div class="auth-field__header">
              <label for="login-password">{{ t('client.login.password.passwordLabel') }}</label>
              <span class="auth-forgot">
                <button type="button" @click="forgotPasswordVisible = true">
                  {{ t('client.login.password.forgotPassword') }}
                </button>
              </span>
            </div>
            <div class="auth-input">
              <van-icon name="lock" />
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
                <van-icon :name="showPassword ? 'closed-eye' : 'eye-o'" />
              </button>
            </div>
          </div>

          <label v-else-if="!activeFallback" class="auth-field">
            <span>{{ t(loginMode === 'email' ? 'client.login.verification.emailCodeLabel' : 'client.login.password.codeLabel') }}</span>
            <div class="auth-code-row">
              <div class="auth-input">
                <van-icon name="chat-o" />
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
                :disabled="!isCodeDestinationValid || !!activeFallback || sendingCode || codeCooldown > 0"
                @click="requestLoginCode"
              >
                {{ codeBtnText }}
              </button>
            </div>
            <small v-if="codeSentHint" class="auth-note" role="status">{{ codeSentHint }}</small>
          </label>

          <button v-if="!activeFallback" class="auth-submit" type="submit" :disabled="submitting">
            {{ submitting ? t('client.login.password.submitting') : t('client.login.password.submit') }}
          </button>

          <div v-if="isCodeLogin" class="auth-divider" aria-hidden="true">
            <span>{{ t('client.login.password.separator') }}</span>
          </div>

          <button
            v-if="isCodeLogin"
            class="auth-secondary"
            type="button"
            @click="selectLoginMode('password')"
          >
            {{ t('client.login.password.usePasswordLogin') }}
          </button>
        </form>

        <p class="auth-agreement">
          {{ t('client.login.password.agreementPrefix') }}
          <button type="button" @click="openTerms">{{ t('client.login.password.terms') }}</button>
          {{ t('client.login.password.agreementAnd') }}
          <button type="button" @click="openPrivacy">{{ t('client.login.password.privacy') }}</button>
        </p>
      </section>
    </main>
    <ForgotPasswordDialog
      v-model="forgotPasswordVisible"
      :initial-account="resolvedLoginAccount"
      @success="selectLoginMode('email')"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { showFailToast, showSuccessToast } from 'vant';
import { login as loginByPassword, loginByVerifyCode, sendCode } from '@/modules/client/api/login';
import EmailDomainSuggestions from '@/modules/client/components/EmailDomainSuggestions.vue';
import ForgotPasswordDialog from '@/modules/client/components/ForgotPasswordDialog.vue';
import { localeShortLabel, nextClientLocale, setClientLocale } from '@/modules/client/locales';
import { emailVerificationFallback, knownEmailVerificationFallback } from '@/modules/client/utils/verificationChannel';
import { openClientLegalPage, saveClientToken } from '@/modules/h5/utils/auth';
import { isEmailLoginAccount } from '@/utils/login-account';
import { isAuthPhoneNumber, useAuthPhone } from '@/modules/client/utils/auth-phone';
import PhoneCountryPicker from '@/modules/client/components/PhoneCountryPicker.vue';

type LoginMode = 'email' | 'phone' | 'password';

const languageIconUrl = new URL('@/assets/images/client/language-Icon.png', import.meta.url).href;

const { t, locale } = useI18n({ useScope: 'global' });
const router = useRouter();
const route = useRoute();

const form = reactive({
  email: '',
  phone: '',
  passwordAccount: '',
  password: '',
  code: '',
});

const loginMode = ref<LoginMode>('phone');
const accountInput = ref<HTMLInputElement | null>(null);
const forgotPasswordVisible = ref(false);
const fallbackNotice = ref<{ phone: string; message: string } | null>(null);
const sendingCode = ref(false);
const codeCooldown = ref(0);
const codeSentDestination = ref('');
const submitting = ref(false);
const showPassword = ref(false);
let codeTimer: number | null = null;
let codeRequest = 0;

const isCodeLogin = computed(() => loginMode.value !== 'password');
const accountKey = computed(() => loginMode.value === 'password' ? 'passwordAccount' : loginMode.value);
const account = computed({
  get: () => form[accountKey.value],
  set: (value: string) => { form[accountKey.value] = value; },
});
const showEmailAccount = computed(() => loginMode.value === 'email'
  || (loginMode.value === 'password' && isEmailLoginAccount(account.value)));
const { phoneRegion, setPhoneRegion, resolvedPhone, onPhonePaste, onPhoneChange } = useAuthPhone(account);
const resolvedLoginAccount = computed(() => showEmailAccount.value ? account.value.trim() : resolvedPhone.value);
const activeFallback = computed(() => {
  if (loginMode.value !== 'phone') return null;
  const phone = resolvedLoginAccount.value;
  const notice = fallbackNotice.value;
  return knownEmailVerificationFallback(phone, String(locale.value))
    ?? (notice?.phone === phone ? notice : null);
});
const isCodeDestinationValid = computed(() => {
  const value = resolvedLoginAccount.value;
  if (loginMode.value === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  return isAuthPhoneNumber(value);
});
const passwordInputType = computed(() => (showPassword.value ? 'text' : 'password'));
const localeButtonText = computed(() => {
  if (locale.value === 'zh') return t('client.header.languageZh');
  if (locale.value === 'ar') return t('client.header.languageAr');
  return t('client.header.languageEn');
});
const codeBtnText = computed(() => {
  if (codeCooldown.value > 0) {
    return t('client.login.password.resendIn', { seconds: codeCooldown.value });
  }
  if (sendingCode.value) {
    return t('client.login.password.sendingCode');
  }
  return t('client.login.password.getCode');
});
const maskCodeDestination = (value: string) => {
  if (value.includes('@')) {
    const [name = '', domain = ''] = value.split('@');
    return `${name.slice(0, 2)}${name.length > 2 ? '***' : ''}@${domain}`;
  }
  const digits = value.replace(/\D/g, '');
  if (digits.length <= 6) return value;
  return `${value.trim().startsWith('+') ? '+' : ''}${digits.slice(0, 3)}****${digits.slice(-4)}`;
};
const codeSentHint = computed(() => {
  const current = resolvedLoginAccount.value;
  if (!codeSentDestination.value || current !== codeSentDestination.value) return '';
  if (loginMode.value === 'email') return t('client.login.verification.emailCodeSent');
  return t('client.login.password.codeSentTo', {
    destination: maskCodeDestination(codeSentDestination.value),
  });
});

const toggleLocale = () => {
  const next = nextClientLocale(locale.value);
  locale.value = setClientLocale(next);
  localStorage.setItem('h5-locale', next);
};

const goBackOrHome = () => {
  if (router.options.history.state.back) {
    router.back();
    return;
  }
  router.push({ name: 'h5-home' });
};

const goRegister = () => {
  router.push({ name: 'h5-register', query: { redirect: route.query.redirect } });
};

const selectLoginMode = (mode: LoginMode) => {
  if (loginMode.value !== mode) {
    if (mode === 'password' && !form.passwordAccount) form.passwordAccount = account.value;
    if (mode === 'email' && !form.email && isEmailLoginAccount(form.passwordAccount)) {
      form.email = form.passwordAccount;
    }
    loginMode.value = mode;
    form.password = '';
    showPassword.value = false;
  }
  void nextTick(() => accountInput.value?.focus());
};

const selectEmailSuggestion = (address: string) => {
  account.value = address;
  void nextTick(() => accountInput.value?.focus());
};

const openTerms = () => openClientLegalPage('/terms');
const openPrivacy = () => openClientLegalPage('/privacy');

const stopCodeCountdown = () => {
  if (codeTimer !== null) window.clearInterval(codeTimer);
  codeTimer = null;
  codeCooldown.value = 0;
};

const resetLoginCode = () => {
  stopCodeCountdown();
  form.code = '';
  codeSentDestination.value = '';
};

watch([loginMode, resolvedLoginAccount], () => {
  codeRequest++;
  sendingCode.value = false;
  resetLoginCode();
}, { flush: 'sync' });

const startCodeCountdown = () => {
  stopCodeCountdown();
  codeCooldown.value = 60;
  codeTimer = window.setInterval(() => {
    if (codeCooldown.value <= 1) {
      stopCodeCountdown();
      return;
    }
    codeCooldown.value -= 1;
  }, 1000);
};

const requestLoginCode = async () => {
  const mode = loginMode.value;
  const accountValue = resolvedLoginAccount.value;
  if (submitting.value || !isCodeLogin.value || sendingCode.value || codeCooldown.value > 0 || activeFallback.value) return;
  if (!isCodeDestinationValid.value) {
    showFailToast(t('client.login.password.accountInvalid'));
    return;
  }
  const request = ++codeRequest;
  const requestLocale = String(locale.value);
  const isCurrentRequest = () => request === codeRequest;
  const showEmailFallback = (result: unknown) => {
    if (mode !== 'phone') return false;
    const fallback = emailVerificationFallback(result, requestLocale, accountValue);
    if (!fallback) return false;
    if (isCurrentRequest()) {
      fallbackNotice.value = { phone: accountValue, message: fallback.message };
      resetLoginCode();
    }
    return true;
  };
  sendingCode.value = true;
  try {
    const result = await sendCode({ phoneOrEmail: accountValue });
    if (showEmailFallback(result) || !isCurrentRequest()) return;
    codeSentDestination.value = accountValue;
    startCodeCountdown();
  } catch (error: any) {
    if (showEmailFallback(error) || !isCurrentRequest()) return;
    showFailToast(error?.message || t('client.login.password.codeSendFailed'));
  } finally {
    if (isCurrentRequest()) sendingCode.value = false;
  }
};

const validatePasswordLogin = () => {
  if (!account.value.trim()) {
    showFailToast(t('client.login.password.accountRequired'));
    return false;
  }
  if (!form.password.trim()) {
    showFailToast(t('client.login.password.passwordRequired'));
    return false;
  }
  return true;
};

const validateCodeLogin = () => {
  if (activeFallback.value) return false;
  if (!isCodeDestinationValid.value) {
    showFailToast(t('client.login.password.accountInvalid'));
    return false;
  }
  if (!/^\d{4,8}$/.test(form.code.trim())) {
    showFailToast(t('client.login.password.codeInvalid'));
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
  await router.push({ name: 'h5-home' });
};

const submitLogin = async () => {
  if (submitting.value) return;
  const codeLogin = isCodeLogin.value;
  const valid = codeLogin ? validateCodeLogin() : validatePasswordLogin();
  if (!valid) {
    return;
  }

  submitting.value = true;
  const revision = codeRequest;
  const accountValue = resolvedLoginAccount.value;
  try {
    if (codeLogin) {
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
      showSuccessToast(t('client.login.password.codeLoginSuccess'));
      await resolveAfterLogin();
      return;
    }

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
    showSuccessToast(t('client.login.password.success'));
    await resolveAfterLogin();
  } catch (error: any) {
    if (revision !== codeRequest) return;
    showFailToast(
      error?.message || (codeLogin ? t('client.login.password.codeLoginFailed') : t('client.login.password.failed')),
    );
  } finally {
    submitting.value = false;
  }
};

onBeforeUnmount(() => {
  codeRequest++;
  stopCodeCountdown();
});
</script>

<style scoped lang="scss">
@use '../../client/style/auth';

.auth-channels {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: var(--hourx-client-canvas, #f5f3ee);
}

.auth-channel {
  min-height: 44px;
  padding: 6px 8px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--hourx-client-ink, #0b1c2d);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.auth-channel[aria-pressed='true'] {
  border-color: #091b2c;
  background: #091b2c;
  color: #fff;
}

.auth-unavailable {
  display: grid;
  gap: .75rem;
  border-color: #e2cfaa;
  background: #fbf4e5;
}

.auth-unavailable strong {
  display: block;
  margin-bottom: .25rem;
  font-size: .9375rem;
}

.auth-unavailable p {
  margin: 0;
}
</style>
