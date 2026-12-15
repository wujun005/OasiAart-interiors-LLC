<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="forgot-password-dialog__backdrop"
      @click.self="closeDialog"
    >
      <section
        class="forgot-password-dialog"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
      >
        <header class="forgot-password-dialog__header">
          <div>
            <span>HOURX HOME</span>
            <h2 :id="titleId">{{ copy.title }}</h2>
          </div>
          <button type="button" :aria-label="copy.close" @click="closeDialog">×</button>
        </header>

        <p class="forgot-password-dialog__intro">{{ copy.intro }}</p>

        <form class="forgot-password-dialog__form" @submit.prevent="submitReset">
          <div class="forgot-password-dialog__methods" role="group" :aria-label="t('client.login.verification.methodsLabel')">
            <button type="button" :aria-pressed="channel === 'email'" :disabled="submitting" @click="chooseChannel('email')">
              {{ t('client.login.verification.emailTab') }}
            </button>
            <button type="button" :aria-pressed="channel === 'phone'" :disabled="submitting" @click="chooseChannel('phone')">
              {{ t('client.login.verification.whatsappTab') }}
            </button>
          </div>
          <div class="forgot-password-dialog__account">
            <label :for="accountId">
              <span>{{ channel === 'email' ? t('client.login.verification.emailLabel') : t('client.login.register.phoneLabel') }}</span>
            </label>
            <div class="forgot-password-dialog__account-row">
              <PhoneCountryPicker
                v-if="channel === 'phone'"
                :model-value="phoneRegion"
                :disabled="submitting"
                @update:model-value="setPhoneRegion"
              />
              <input
                :id="accountId"
                ref="accountInput"
                v-model.trim="accountValue"
                :type="channel === 'email' ? 'email' : 'tel'"
                dir="ltr"
                :disabled="submitting"
                :autocomplete="channel === 'email' ? 'email' : 'tel-national'"
                :placeholder="channel === 'email' ? 'name@example.com' : t('client.login.register.phoneNumberPlaceholder')"
                @paste="channel === 'phone' && onPhonePaste($event)"
                @change="channel === 'phone' && onPhoneChange()"
              />
            </div>
          </div>
          <EmailDomainSuggestions
            v-if="channel === 'email'"
            :value="form.email"
            @select="selectEmailSuggestion"
          />
          <div v-if="emailHint" class="forgot-password-dialog__notice is-action" role="status">
            <strong>{{ t('client.login.verification.unavailableTitle') }}</strong>
            <p>{{ emailHint }}</p>
            <button type="button" @click="chooseChannel('email')">
              {{ t('client.login.verification.useEmailCode') }}
            </button>
          </div>
          <p v-else class="forgot-password-dialog__notice">
            {{ t('client.login.verification.phoneCodeRequirement') }}
          </p>

          <label v-if="!emailHint">
            <span>{{ copy.code }}</span>
            <div class="forgot-password-dialog__code-row">
              <input
                v-model.trim="form.verifyCode"
                type="text"
                dir="ltr"
                inputmode="numeric"
                autocomplete="one-time-code"
                maxlength="6"
                :placeholder="copy.codePlaceholder"
              />
              <button
                type="button"
                :disabled="sendingCode || countdown > 0"
                @click="requestCode"
              >
                {{ codeButtonText }}
              </button>
            </div>
          </label>

          <label>
            <span>{{ copy.newPassword }}</span>
            <input
              v-model="form.newPassword"
              type="password"
              dir="ltr"
              autocomplete="new-password"
              :placeholder="copy.newPasswordPlaceholder"
            />
          </label>

          <label>
            <span>{{ copy.confirmPassword }}</span>
            <input
              v-model="form.confirmPassword"
              type="password"
              dir="ltr"
              autocomplete="new-password"
              :placeholder="copy.confirmPasswordPlaceholder"
            />
          </label>

          <p v-if="statusMessage" class="forgot-password-dialog__status" role="status">
            {{ statusMessage }}
          </p>
          <p v-if="errorMessage" class="forgot-password-dialog__error" role="alert">
            {{ errorMessage }}
          </p>

          <div class="forgot-password-dialog__actions">
            <button type="button" class="is-secondary" @click="closeDialog">
              {{ copy.cancel }}
            </button>
            <button v-if="!emailHint" type="submit" class="is-primary" :disabled="submitting">
              {{ submitting ? copy.submitting : copy.submit }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import {
  resetPasswordByEmail,
  resetPasswordByPhone,
  sendCode,
} from "@/modules/client/api/login"
import EmailDomainSuggestions from "@/modules/client/components/EmailDomainSuggestions.vue"
import PhoneCountryPicker from "@/modules/client/components/PhoneCountryPicker.vue"
import { emailVerificationFallback, knownEmailVerificationFallback } from "@/modules/client/utils/verificationChannel"
import { isAuthPhoneNumber, useAuthPhone } from "@/modules/client/utils/auth-phone"

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    initialAccount?: string
  }>(),
  {
    initialAccount: "",
  },
)

const emit = defineEmits<{
  (event: "update:modelValue", value: boolean): void
  (event: "success"): void
}>()

const { t, locale } = useI18n({ useScope: "global" })
const titleId = `forgot-password-title-${Math.random().toString(36).slice(2)}`
const accountId = `${titleId}-account`
const channel = ref<"email" | "phone">("email")
const accountInput = ref<HTMLInputElement | null>(null)
const form = reactive({
  email: "",
  phone: "",
  verifyCode: "",
  newPassword: "",
  confirmPassword: "",
})
const sendingCode = ref(false)
const submitting = ref(false)
const countdown = ref(0)
const statusMessage = ref("")
const errorMessage = ref("")
const latestFallbackMessage = ref("")
let countdownTimer: number | null = null
let codeRequest = 0

const accountValue = computed({
  get: () => form[channel.value],
  set: (value: string) => { form[channel.value] = value },
})
const phoneDraft = computed({ get: () => form.phone, set: (value: string) => { form.phone = value } })
const { phoneRegion, setPhoneRegion, resolvedPhone, onPhonePaste, onPhoneChange, prefillPhone } = useAuthPhone(phoneDraft)
const normalizedAccount = computed(() => channel.value === "email" ? form.email.trim().toLowerCase() : resolvedPhone.value)
const emailHint = computed(() => {
  if (channel.value !== "phone") return ""
  if (latestFallbackMessage.value) return latestFallbackMessage.value
  const known = knownEmailVerificationFallback(normalizedAccount.value, String(locale.value))
  return known ? known.message || t("client.login.password.preferEmail") : ""
})

const copy = computed(() =>
  locale.value.startsWith("ar")
    ? {
        title: "نسيت كلمة المرور",
        intro: "استخدم البريد الإلكتروني المرتبط بحسابك لاستلام رمز وإعادة تعيين كلمة المرور.",
        code: "رمز التحقق",
        codePlaceholder: "أدخل الرمز المكوّن من 6 أرقام",
        newPassword: "كلمة المرور الجديدة",
        newPasswordPlaceholder: "6 أحرف على الأقل",
        confirmPassword: "تأكيد كلمة المرور الجديدة",
        confirmPasswordPlaceholder: "أدخل كلمة المرور الجديدة مرة أخرى",
        getCode: "إرسال الرمز",
        sendingCode: "جارٍ الإرسال…",
        resendIn: (seconds: number) => `إعادة الإرسال خلال ${seconds} ث`,
        codeSent: "تم إرسال رمز التحقق. يرجى مراجعة رسائلك.",
        invalidAccount: "أدخل عنوان بريد إلكتروني صالحًا أو اختر الدولة وأدخل رقم هاتف صالحًا.",
        invalidCode: "أدخل رمز التحقق المكوّن من 6 أرقام.",
        passwordRequired: "يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.",
        passwordMismatch: "كلمتا المرور الجديدتان غير متطابقتين.",
        failed: "تعذر إعادة تعيين كلمة المرور. يرجى المحاولة مرة أخرى.",
        cancel: "إلغاء",
        submit: "إعادة تعيين كلمة المرور",
        submitting: "جارٍ إعادة التعيين…",
        close: "إغلاق",
      }
    : locale.value === "zh"
    ? {
        title: "忘记密码",
        intro: "建议使用账户绑定的邮箱接收验证码，再设置新密码。",
        code: "验证码",
        codePlaceholder: "请输入 6 位验证码",
        newPassword: "新密码",
        newPasswordPlaceholder: "至少 6 个字符",
        confirmPassword: "确认新密码",
        confirmPasswordPlaceholder: "请再次输入新密码",
        getCode: "获取验证码",
        sendingCode: "发送中…",
        resendIn: (seconds: number) => `${seconds} 秒后重发`,
        codeSent: "验证码已发送，请注意查收。",
        invalidAccount: "请输入有效的邮箱，或选择国家或地区后输入有效手机号。",
        invalidCode: "请输入 6 位数字验证码。",
        passwordRequired: "新密码至少需要 6 个字符。",
        passwordMismatch: "两次输入的新密码不一致。",
        failed: "密码重置失败，请稍后重试。",
        cancel: "取消",
        submit: "重置密码",
        submitting: "重置中…",
        close: "关闭",
      }
    : {
        title: "Forgot password",
        intro: "Use the email address on your account to receive a code and reset your password.",
        code: "Verification code",
        codePlaceholder: "Enter the 6-digit code",
        newPassword: "New password",
        newPasswordPlaceholder: "At least 6 characters",
        confirmPassword: "Confirm new password",
        confirmPasswordPlaceholder: "Enter the new password again",
        getCode: "Send code",
        sendingCode: "Sending…",
        resendIn: (seconds: number) => `Resend in ${seconds}s`,
        codeSent: "Verification code sent. Please check your messages.",
        invalidAccount: "Enter a valid email address or select a country and enter a valid phone number.",
        invalidCode: "Enter the 6-digit verification code.",
        passwordRequired: "The new password must contain at least 6 characters.",
        passwordMismatch: "The new passwords do not match.",
        failed: "Unable to reset the password. Please try again.",
        cancel: "Cancel",
        submit: "Reset password",
        submitting: "Resetting…",
        close: "Close",
      },
)

const codeButtonText = computed(() => {
  if (sendingCode.value) return copy.value.sendingCode
  if (countdown.value > 0) return copy.value.resendIn(countdown.value)
  return copy.value.getCode
})

const isValidAccount = (value: string) =>
  channel.value === "email"
    ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    : isAuthPhoneNumber(value)

const stopCountdown = () => {
  if (countdownTimer !== null) {
    window.clearInterval(countdownTimer)
    countdownTimer = null
  }
  countdown.value = 0
}

const startCountdown = () => {
  stopCountdown()
  countdown.value = 60
  countdownTimer = window.setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      stopCountdown()
    }
  }, 1000)
}

const resetVerification = () => {
  codeRequest += 1
  sendingCode.value = false
  form.verifyCode = ""
  statusMessage.value = ""
  errorMessage.value = ""
  latestFallbackMessage.value = ""
  stopCountdown()
}

const prefillAccount = (value: string) => {
  if (value.includes("@")) form.email = value.trim()
  else prefillPhone(value)
}

const resetState = () => {
  channel.value = "email"
  form.email = ""
  prefillPhone("")
  prefillAccount(props.initialAccount)
  form.newPassword = ""
  form.confirmPassword = ""
  resetVerification()
}

const chooseChannel = (value: "email" | "phone") => {
  channel.value = value
  void nextTick(() => accountInput.value?.focus())
}

const selectEmailSuggestion = (address: string) => {
  form.email = address
  void nextTick(() => accountInput.value?.focus())
}

const closeDialog = () => {
  if (submitting.value) return
  emit("update:modelValue", false)
}

const requestCode = async () => {
  if (submitting.value || sendingCode.value || countdown.value > 0 || emailHint.value) return
  const account = normalizedAccount.value
  errorMessage.value = ""
  statusMessage.value = ""
  if (!isValidAccount(account)) {
    errorMessage.value = copy.value.invalidAccount
    return
  }
  const isEmail = channel.value === "email"
  const request = ++codeRequest
  const requestLocale = String(locale.value)
  const showFallback = (result: unknown) => {
    if (isEmail) return false
    const fallback = emailVerificationFallback(result, requestLocale, account)
    if (!fallback) return false
    if (request === codeRequest) {
      form.verifyCode = ""
      stopCountdown()
      latestFallbackMessage.value = fallback.message || t("client.login.password.preferEmail")
    }
    return true
  }
  sendingCode.value = true
  try {
    const result = await sendCode({ phoneOrEmail: account })
    if (showFallback(result) || request !== codeRequest) return
    statusMessage.value = isEmail ? t("client.login.verification.emailCodeSent") : copy.value.codeSent
    startCountdown()
  } catch (error: any) {
    if (showFallback(error) || request !== codeRequest) return
    errorMessage.value = error?.message || copy.value.failed
  } finally {
    if (request === codeRequest) sendingCode.value = false
  }
}

const submitReset = async () => {
  if (submitting.value || emailHint.value) return
  const account = normalizedAccount.value
  const verifyCode = form.verifyCode.trim()
  const newPassword = form.newPassword
  errorMessage.value = ""
  statusMessage.value = ""
  if (!isValidAccount(account)) {
    errorMessage.value = copy.value.invalidAccount
    return
  }
  if (!/^\d{6}$/.test(verifyCode)) {
    errorMessage.value = copy.value.invalidCode
    return
  }
  if (newPassword.length < 6) {
    errorMessage.value = copy.value.passwordRequired
    return
  }
  if (newPassword !== form.confirmPassword) {
    errorMessage.value = copy.value.passwordMismatch
    return
  }

  submitting.value = true
  const revision = codeRequest
  try {
    if (channel.value === "email") {
      await resetPasswordByEmail({ email: account, verifyCode, newPassword })
    } else {
      await resetPasswordByPhone({ phone: account, verifyCode, newPassword })
    }
    if (revision !== codeRequest) return
    emit("update:modelValue", false)
    emit("success")
  } catch (error: any) {
    if (revision === codeRequest) errorMessage.value = error?.message || copy.value.failed
  } finally {
    submitting.value = false
  }
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) resetState()
    else resetVerification()
  },
  { immediate: true },
)

watch(
  () => props.initialAccount,
  (value) => {
    if (props.modelValue && !form.verifyCode && !form.newPassword) {
      prefillAccount(value)
    }
  },
)

watch([channel, normalizedAccount], resetVerification, { flush: "sync" })
onBeforeUnmount(resetVerification)
</script>

<style scoped>
.forgot-password-dialog__backdrop {
  position: fixed;
  inset: 0;
  z-index: 5000;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(5, 21, 43, 0.52);
  backdrop-filter: blur(4px);
}

.forgot-password-dialog {
  width: min(100%, 480px);
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  box-sizing: border-box;
  padding: 24px;
  border-radius: 20px;
  background: #fff;
  color: #05152b;
  box-shadow: 0 24px 64px rgba(5, 21, 43, 0.24);
}

.forgot-password-dialog__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
}

.forgot-password-dialog__header span {
  color: #1769c2;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.16em;
}

.forgot-password-dialog__header h2 {
  margin: 5px 0 0;
  font-size: 24px;
}

.forgot-password-dialog__header > button {
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  border: 0;
  border-radius: 11px;
  background: #f1f5f9;
  color: #64748b;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
}

.forgot-password-dialog__intro {
  margin: 14px 0 20px;
  color: #64748b;
  font-size: 13px;
  line-height: 1.55;
}

.forgot-password-dialog__notice {
  margin: 0;
  padding: .75rem;
  border-radius: .625rem;
  background: #f6f3ee;
  color: #394251;
  font-size: .875rem;
  line-height: 1.5;
}

.forgot-password-dialog__notice p {
  margin: 0;
}

.forgot-password-dialog__notice.is-action {
  display: grid;
  gap: .5rem;
  border: 1px solid #e9dec8;
  background: #f8f2e8;
  color: #0b1c30;
}

.forgot-password-dialog__notice.is-action strong {
  font-size: 1rem;
}

.forgot-password-dialog__methods {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .125rem;
  padding: .1875rem;
  border: 1px solid #e3dccf;
  border-radius: .75rem;
  background: #f6f3ee;
}

.forgot-password-dialog__notice button,
.forgot-password-dialog__methods button {
  min-height: 2.75rem;
  padding: .375rem .5rem;
  border: 0;
  border-radius: .5625rem;
  background: transparent;
  color: #0b1c30;
  font-size: .875rem;
  font-weight: 600;
  cursor: pointer;
}

.forgot-password-dialog__notice button,
.forgot-password-dialog__methods button[aria-pressed="true"] {
  background: #0b1c30;
  color: #fff;
}
.forgot-password-dialog__form,
.forgot-password-dialog__form label {
  display: flex;
  flex-direction: column;
}

.forgot-password-dialog__form {
  gap: 15px;
}

.forgot-password-dialog__form label {
  gap: 7px;
}

.forgot-password-dialog__account {
  display: grid;
  gap: 7px;
}

.forgot-password-dialog__account-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.forgot-password-dialog__account-row input {
  min-width: 0;
}

.forgot-password-dialog__form label > span {
  color: #334155;
  font-size: 13px;
  font-weight: 800;
}

.forgot-password-dialog__form input {
  width: 100%;
  min-height: 46px;
  box-sizing: border-box;
  border: 1px solid #dbe3ee;
  border-radius: 11px;
  background: #f8fafc;
  padding: 0 13px;
  color: #05152b;
  font: inherit;
  outline: 0;
}

.forgot-password-dialog__form input:focus {
  border-color: #1769c2;
  box-shadow: 0 0 0 3px rgba(23, 105, 194, 0.1);
}

.forgot-password-dialog__code-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
}

.forgot-password-dialog__code-row button {
  min-width: 118px;
  border: 1px solid #1769c2;
  border-radius: 11px;
  background: #fff;
  color: #1769c2;
  padding: 0 12px;
  font-weight: 800;
  cursor: pointer;
}

.forgot-password-dialog__code-row button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.forgot-password-dialog__status,
.forgot-password-dialog__error {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
}

.forgot-password-dialog__status {
  color: #27704d;
}

.forgot-password-dialog__error {
  color: #b42318;
}

.forgot-password-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}

.forgot-password-dialog__actions button {
  min-height: 44px;
  padding: 0 18px;
  border-radius: 11px;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.forgot-password-dialog__actions .is-secondary {
  border: 1px solid #dbe3ee;
  background: #fff;
  color: #475569;
}

.forgot-password-dialog__actions .is-primary {
  border: 1px solid #1769c2;
  background: #1769c2;
  color: #fff;
}

.forgot-password-dialog__actions button:disabled {
  cursor: wait;
  opacity: 0.65;
}

@media (max-width: 560px) {
  .forgot-password-dialog__backdrop {
    align-items: end;
    padding: 0;
  }

  .forgot-password-dialog {
    width: 100%;
    max-height: 92vh;
    padding: 22px 18px max(22px, env(safe-area-inset-bottom));
    border-radius: 22px 22px 0 0;
  }

  .forgot-password-dialog__code-row {
    grid-template-columns: minmax(0, 1fr) 112px;
  }

  .forgot-password-dialog__code-row button {
    min-width: 0;
    font-size: 12px;
  }

  .forgot-password-dialog__actions {
    flex-direction: column-reverse;
  }

  .forgot-password-dialog__actions button {
    width: 100%;
  }
}
</style>
