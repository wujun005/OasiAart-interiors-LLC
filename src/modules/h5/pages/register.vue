<template>
  <div class="auth-page auth-page--mobile">
    <main class="auth-main">
      <header class="auth-tools">
        <button class="auth-tool" type="button" @click="goBackOrLogin">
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
          <h1>{{ t('client.login.register.title') }}</h1>
          <p>
            {{ t('client.login.register.hasAccount') }}
            <button class="auth-link" type="button" @click="goLogin">
              {{ t('client.login.register.goLogin') }}
            </button>
          </p>
        </div>

        <form class="auth-form" @submit.prevent="submitRegister">
          <div class="auth-field">
            <label for="register-email">{{ t('client.login.register.emailLabel') }}</label>
            <div class="auth-input">
              <van-icon name="envelop-o" />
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
                <van-icon name="phone-o" />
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
            <small class="auth-note">{{ t('client.login.verification.phoneCodeRequirement') }}</small>
          </div>

          <div v-if="activeFallback" class="auth-note auth-note--action">
            <p role="status">
              {{ activeFallback.message || t('client.login.password.preferEmail') }}
              <template v-if="emailCodeSent">{{ t('client.login.verification.registerEmailCodeSent') }}</template>
            </p>
            <button v-if="!emailCodeSent" class="auth-link" type="button" @click="emailInput?.focus()">
              {{ t('client.login.verification.useEmailCode') }}
            </button>
          </div>

          <label class="auth-field">
            <span>{{ t('client.login.register.passwordLabel') }}</span>
            <div class="auth-input">
              <van-icon name="shield-o" />
              <input
                v-model="form.password"
                type="password"
                autocomplete="new-password"
                :placeholder="t('client.login.register.passwordPlaceholder')"
              />
            </div>
          </label>

          <label class="auth-field">
            <span>{{ t('client.login.verification.emailCodeLabel') }}</span>
            <div class="auth-code-row">
              <div class="auth-input">
                <van-icon name="chat-o" />
                <input
                  v-model.trim="form.code"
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
                @click="requestRegistrationCode"
              >
                {{ codeBtnText }}
              </button>
            </div>
            <small v-if="emailCodeSent && !activeFallback" class="auth-note" role="status">
              {{ t('client.login.verification.registerEmailCodeSent') }}
            </small>
          </label>

          <button class="auth-submit" type="submit" :disabled="submitting">
            {{ submitting ? t('client.login.register.submitting') : t('client.login.register.submit') }}
          </button>
        </form>

        <p class="auth-agreement">
          {{ t('client.login.register.agreementPrefix') }}
          <button type="button" @click="openTerms">{{ t('client.login.register.terms') }}</button>
          {{ t('client.login.register.agreementAnd') }}
          <button type="button" @click="openPrivacy">{{ t('client.login.register.privacy') }}</button>
        </p>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { showFailToast, showSuccessToast } from 'vant';
import { emailVerificationFallback, knownEmailVerificationFallback } from '@/modules/client/utils/verificationChannel';
import { sendRegisterCode, registerByEmailPhone } from '@/modules/client/api/login';
import EmailDomainSuggestions from '@/modules/client/components/EmailDomainSuggestions.vue';
import { trackCompleteRegistration } from '@/modules/client/utils/metaPixel';
import { localeShortLabel, nextClientLocale, setClientLocale } from '@/modules/client/locales';
import {
  openClientLegalPage,
  saveClientToken,
} from '@/modules/h5/utils/auth';
import { isAuthPhoneNumber, useAuthPhone } from '@/modules/client/utils/auth-phone';
import PhoneCountryPicker from '@/modules/client/components/PhoneCountryPicker.vue';

const languageIconUrl = new URL('@/assets/images/client/language-Icon.png', import.meta.url).href;

const { t, locale } = useI18n({ useScope: 'global' });
const router = useRouter();
const route = useRoute();

const form = reactive({
  phone: '',
  email: '',
  password: '',
  code: '',
});

const emailInput = ref<HTMLInputElement | null>(null);
const fallbackNotice = ref<{ phone: string; message: string } | null>(null);
const codeEmail = ref('');
const sendingCode = ref(false);
const codeCooldown = ref(0);
const submitting = ref(false);
let codeTimer: number | null = null;
let codeRequest = 0;
let submitRevision = 0;

const email = computed(() => form.email.trim());
const phoneDraft = computed({ get: () => form.phone, set: (value: string) => { form.phone = value; } });
const { phoneRegion, setPhoneRegion, resolvedPhone: phone, onPhonePaste, onPhoneChange } = useAuthPhone(phoneDraft);
const activeFallback = computed(() => {
  const notice = fallbackNotice.value;
  return knownEmailVerificationFallback(phone.value, String(locale.value))
    ?? (notice?.phone === phone.value ? notice : null);
});
const emailCodeSent = computed(() => !!codeEmail.value && codeEmail.value === email.value);
const localeButtonText = computed(() => {
  if (locale.value === 'zh') return t('client.header.languageZh');
  if (locale.value === 'ar') return t('client.header.languageAr');
  return t('client.header.languageEn');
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

const toggleLocale = () => {
  const next = nextClientLocale(locale.value);
  locale.value = setClientLocale(next);
  localStorage.setItem('h5-locale', next);
};

const goBackOrLogin = () => {
  if (router.options.history.state.back) {
    router.back();
    return;
  }
  goLogin();
};

const goLogin = () => {
  router.push({ name: 'h5-login', query: { redirect: route.query.redirect } });
};

const openTerms = () => openClientLegalPage('/terms');
const openPrivacy = () => openClientLegalPage('/privacy');

const selectEmailSuggestion = (address: string) => {
  form.email = address;
  void nextTick(() => emailInput.value?.focus());
};

const stopCodeCountdown = () => {
  if (codeTimer !== null) window.clearInterval(codeTimer);
  codeTimer = null;
  codeCooldown.value = 0;
};

watch(email, () => {
  codeRequest++;
  submitRevision++;
  sendingCode.value = false;
  stopCodeCountdown();
  codeEmail.value = '';
  form.code = '';
}, { flush: 'sync' });

watch(phone, () => {
  submitRevision++;
  fallbackNotice.value = null;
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

const validateDestination = () => {
  if (!email.value) {
    showFailToast(t('client.login.register.emailRequired'));
    return false;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) {
    showFailToast(t('client.login.register.emailInvalid'));
    return false;
  }
  if (!phone.value) {
    showFailToast(t('client.login.verification.phoneRequired'));
    return false;
  }
  if (!isAuthPhoneNumber(phone.value)) {
    showFailToast(t('client.login.password.accountInvalid'));
    return false;
  }
  return true;
};

const requestRegistrationCode = async () => {
  if (submitting.value || sendingCode.value || codeCooldown.value > 0 || !validateDestination()) return;
  const destination = email.value;
  const phoneValue = phone.value;
  const request = ++codeRequest;
  const requestLocale = String(locale.value);
  const isCurrentRequest = () => request === codeRequest;
  const showEmailFallback = (result: unknown) => {
    const fallback = emailVerificationFallback(result, requestLocale, phoneValue);
    if (!fallback) return false;
    if (isCurrentRequest() && phoneValue === phone.value) {
      fallbackNotice.value = { phone: phoneValue, message: fallback.message };
    }
    return true;
  };
  sendingCode.value = true;
  try {
    const result = await sendRegisterCode({
      email: destination,
      phone: phoneValue && !activeFallback.value ? phoneValue : undefined,
    });
    showEmailFallback(result);
    if (!isCurrentRequest()) return;
    codeEmail.value = destination;
    startCodeCountdown();
  } catch (error: any) {
    if (!showEmailFallback(error) && isCurrentRequest() && phoneValue === phone.value) {
      showFailToast(error?.message || t('client.login.register.codeSendFailed'));
    }
  } finally {
    if (isCurrentRequest()) sendingCode.value = false;
  }
};

const validateForm = () => {
  if (!validateDestination()) return false;
  if (!form.password || form.password.length < 6) {
    showFailToast(t('client.login.register.passwordInvalid'));
    return false;
  }
  if (!/^\d{6}$/.test(form.code.trim())) {
    showFailToast(t('client.login.register.codeInvalid'));
    return false;
  }
  return true;
};

const resolveAfterRegister = async () => {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect.trim() : '';
  if (redirect.startsWith('/')) {
    await router.push(redirect);
    return;
  }
  await router.push({ name: 'h5-home' });
};

const submitRegister = async () => {
  if (submitting.value || !validateForm()) return;

  submitting.value = true;
  const revision = submitRevision;
  const fullPhone = phone.value;
  const emailValue = email.value;
  const code = form.code.trim();
  try {
    const result = await registerByEmailPhone({
      phone: fullPhone,
      email: emailValue,
      password: form.password,
      verifyCode: code,
    });
    if (revision !== submitRevision) return;
    if (!saveClientToken(result, emailValue, { email: emailValue, phone: fullPhone || undefined })) {
      throw new Error(t('client.login.register.failed'));
    }
    trackCompleteRegistration();
    showSuccessToast(t('client.login.register.success'));
    await resolveAfterRegister();
  } catch (error: any) {
    if (revision === submitRevision) showFailToast(error?.message || t('client.login.register.failed'));
  } finally {
    submitting.value = false;
  }
};

onBeforeUnmount(() => {
  codeRequest++;
  submitRevision++;
  stopCodeCountdown();
});
</script>

<style scoped lang="scss">
@use '../../client/style/auth';
</style>
