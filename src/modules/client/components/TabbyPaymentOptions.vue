<template>
  <div v-if="available || active || feedback" class="tabby-options">
    <fieldset v-if="available && !active" :disabled="disabled">
      <legend>{{ copy.method }}</legend>
      <label>
        <input v-model="method" type="radio" name="booking-payment-method" value="card" />
        {{ copy.card }}
      </label>
      <label>
        <input v-model="method" type="radio" name="booking-payment-method" value="tabby" />
        {{ copy.tabby }}
        <img :src="tabbyBadge" alt="" width="46" height="18" />
      </label>
    </fieldset>
    <p v-if="checking || feedback" role="status">{{ checking ? copy.checking : feedback && copy[feedback] }}</p>
    <div v-if="active || ordersRoute" class="tabby-options__actions">
      <button v-if="active" type="button" :disabled="checking || disabled" @click="emit('check')">{{ copy.check }}</button>
      <button v-if="canResume" type="button" :disabled="checking || disabled" @click="emit('resume')">{{ copy.resume }}</button>
      <RouterLink v-if="ordersRoute" :to="{ name: ordersRoute }">{{ copy.orders }}</RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import tabbyBadge from '@/assets/images/client/payment_tabby.png'
import type { TabbyFeedback } from '@/modules/client/composables/useTabbyCheckout'
import { normalizeClientLocale } from '@/modules/client/locales/supported'

defineProps<{
  available: boolean
  active: boolean
  checking: boolean
  canResume: boolean
  disabled: boolean
  feedback: TabbyFeedback | null
  ordersRoute?: string
}>()

const method = defineModel<'card' | 'tabby'>({ required: true })
const emit = defineEmits<{ check: []; resume: [] }>()
const { locale } = useI18n({ useScope: 'global' })
const copy = computed(() => messages[normalizeClientLocale(locale.value)])

const messages = {
  en: {
    method: 'Payment method',
    card: 'Card or digital wallet',
    tabby: 'Pay later with Tabby',
    checking: 'Checking your Tabby payment…',
    check: 'Check payment status',
    resume: 'Continue with Tabby',
    orders: 'View my orders',
    pending: 'Your Tabby payment is still pending.',
    rejected: 'Tabby could not approve this payment. Please choose another payment method.',
    expired: 'Your Tabby session expired. Please choose another payment method.',
    not_started: 'No Tabby payment was started for this order.',
    unverified: 'We could not confirm your Tabby payment. Check the status again before paying.',
    unavailable: 'Tabby is unavailable for this payment. Please choose another payment method.',
    amount_changed: 'The Tabby total could not be matched to this checkout. Review your order before continuing.',
  },
  zh: {
    method: '付款方式',
    card: '银行卡或电子钱包',
    tabby: '使用 Tabby 先买后付',
    checking: '正在核实 Tabby 付款…',
    check: '查询付款状态',
    resume: '继续使用 Tabby 付款',
    orders: '查看我的订单',
    pending: 'Tabby 付款仍在处理中。',
    rejected: 'Tabby 未能批准这笔付款。请选择其他付款方式。',
    expired: 'Tabby 付款会话已过期。请选择其他付款方式。',
    not_started: '这笔订单尚未发起 Tabby 付款。',
    unverified: '暂时无法核实这笔 Tabby 付款。请先再次查询付款状态。',
    unavailable: '这笔订单暂时无法使用 Tabby。请选择其他付款方式。',
    amount_changed: 'Tabby 金额与当前结算金额无法核对。请先查看订单。',
  },
  ar: {
    method: 'طريقة الدفع',
    card: 'بطاقة أو محفظة رقمية',
    tabby: 'ادفع لاحقًا مع تابي',
    checking: 'جارٍ التحقق من دفعتك عبر تابي…',
    check: 'التحقق من حالة الدفع',
    resume: 'متابعة الدفع مع تابي',
    orders: 'عرض طلباتي',
    pending: 'دفعتك عبر تابي لا تزال قيد المعالجة.',
    rejected: 'تعذرت الموافقة على هذه الدفعة عبر تابي. يُرجى اختيار طريقة دفع أخرى.',
    expired: 'انتهت صلاحية جلسة الدفع عبر تابي. يُرجى اختيار طريقة دفع أخرى.',
    not_started: 'لم يتم بدء الدفع عبر تابي لهذا الطلب.',
    unverified: 'تعذر تأكيد دفعتك عبر تابي. تحقق من حالة الدفع مرة أخرى قبل الدفع.',
    unavailable: 'تابي غير متاحة لهذا الدفع. يُرجى اختيار طريقة دفع أخرى.',
    amount_changed: 'تعذرت مطابقة مبلغ تابي مع إجمالي الدفع. راجع طلبك قبل المتابعة.',
  },
}
</script>

<style scoped>
.tabby-options { display: grid; gap: 10px; margin-block: 12px; }
.tabby-options fieldset { min-inline-size: 0; margin: 0; padding: 0; border: 0; }
.tabby-options legend { margin-block-end: 5px; font-weight: 700; }
.tabby-options label { display: flex; align-items: center; gap: 8px; min-block-size: 40px; cursor: pointer; }
.tabby-options input { accent-color: var(--hourx-brand, #1769c2); }
.tabby-options img { object-fit: contain; margin-inline-start: auto; }
.tabby-options p { margin: 0; line-height: 1.45; }
.tabby-options__actions { display: flex; flex-wrap: wrap; gap: 10px; }
.tabby-options__actions button,
.tabby-options__actions a { border: 0; padding: 4px 0; background: none; color: var(--hourx-brand, #1769c2); font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
.tabby-options__actions button:disabled { opacity: .55; cursor: default; }
</style>
