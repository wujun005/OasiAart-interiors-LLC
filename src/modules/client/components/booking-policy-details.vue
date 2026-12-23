<template>
  <section class="booking-policy-details" :class="{ 'is-compact': compact }">
    <header v-if="showIntro" class="booking-policy-details__intro">
      <h3>{{ copy.title }}</h3>
      <p v-if="!freeBooking">{{ copy.subtitle }}</p>
    </header>

    <div v-if="!freeBooking && includesPackage && !packageVisit" class="booking-policy-details__split">
      <div class="booking-policy-detail-rule">
        <svg class="booking-policy-detail-rule__icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 8h16v11H4zM8 8V6a4 4 0 0 1 8 0v2" />
        </svg>
        <strong>{{ copy.packagePurchaseLabel }}</strong>
        <span class="booking-policy-detail-rule__statuses">
          <span class="booking-policy-detail-rule__status is-danger">{{ copy.packageNoRefund }}</span>
        </span>
      </div>
      <p>{{ copy.mixedServiceScope }}</p>
    </div>

    <div v-if="!freeBooking && !packageVisit" class="booking-policy-details__rules">
      <div v-for="rule in rules" :key="rule.key" class="booking-policy-detail-rule">
        <svg class="booking-policy-detail-rule__icon" viewBox="0 0 24 24" aria-hidden="true">
          <template v-if="rule.icon === 'clock'">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7.5V12l3 2" />
          </template>
          <template v-else-if="rule.icon === 'alarm'">
            <circle cx="12" cy="13" r="7" />
            <path d="M12 9v4l2.5 1.5M7 4.5 4.5 7M17 4.5 19.5 7M9.5 3h5" />
          </template>
          <template v-else>
            <circle cx="12" cy="12" r="8.5" />
            <path d="m6 6 12 12" />
          </template>
        </svg>
        <strong>{{ rule.label }}</strong>
        <span class="booking-policy-detail-rule__statuses">
          <span
            v-for="status in rule.statuses"
            :key="status.text"
            class="booking-policy-detail-rule__status"
            :class="`is-${status.tone}`"
          >
            {{ status.text }}
          </span>
        </span>
      </div>
    </div>

    <div class="booking-policy-details__notice" :class="{ 'is-free': freeBooking }">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 11v5M12 8h.01" />
      </svg>
      <div>
        <template v-if="freeBooking">
          <p v-if="!packageVisit">{{ freePolicy.serviceChanges }}</p>
          <p v-if="packageVisit || includesPackage">{{ freePolicy.packageForfeit }}</p>
          <p>{{ copy.noticeReschedule }}</p>
        </template>
        <template v-else-if="packageVisit">
          <p>{{ copy.packageGuide }}</p>
          <p>{{ copy.packageForfeit }}</p>
        </template>
        <template v-else>
          <p>{{ copy.noticeFee }}</p>
          <p>{{ copy.noticeReschedule }}</p>
        </template>
      </div>
    </div>

    <div class="booking-policy-details__agreement">
      <label>
        <input type="checkbox" :checked="agreed" @change="updateAgreement" />
        <span class="booking-policy-details__checkbox" aria-hidden="true">
          <svg viewBox="0 0 16 16"><path d="m3 8 3 3 7-7" /></svg>
        </span>
        <span v-if="freeBooking">{{ copy.agreementLead }}</span>
        <span v-else>{{ packageVisit ? copy.packageAgree : includesPackage ? copy.mixedAgree : copy.agreementLead }}</span>
      </label>
      <button v-if="freeBooking || !packageVisit" type="button" @click="$emit('read-policy')">
        {{ freeBooking ? freePolicy.name : copy.policyName }}
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

withDefaults(defineProps<{
  agreed: boolean;
  freeBooking?: boolean;
  compact?: boolean;
  showIntro?: boolean;
  packageVisit?: boolean;
  includesPackage?: boolean;
}>(), {
  freeBooking: false,
  compact: false,
  showIntro: false,
  packageVisit: false,
  includesPackage: false,
});

const emit = defineEmits<{
  'update:agreed': [value: boolean];
  'read-policy': [];
}>();

const { locale } = useI18n({ useScope: 'global' });
const isZh = computed(() => String(locale.value).startsWith('zh'));
const isAr = computed(() => String(locale.value).startsWith('ar'));

const freePolicy = computed(() => isAr.value ? {
  serviceChanges: 'راجع تفاصيل الحجز لمعرفة خيارات الإلغاء وتغيير الموعد. لا يمكن إلغاء الخدمة أو تغيير موعدها بعد بدئها.',
  packageForfeit: 'إذا ألغيت زيارة من الباقة، تُحتسب مستخدمة ولا يمكنك حجزها مجدداً. لا تتأثر الزيارات الأخرى.',
  name: 'سياسة الإلغاء وإعادة الجدولة',
} : isZh.value ? {
  serviceChanges: '可在预约详情中查看取消和改期选项。服务开始后无法取消或改期。',
  packageForfeit: '取消套餐上门后，该次服务视为已使用，不能重新预约。其他次数不受影响。',
  name: '取消与改期政策',
} : {
  serviceChanges: 'Check your booking for cancellation and rescheduling options. Once the service starts, you can no longer cancel or reschedule.',
  packageForfeit: 'A cancelled package visit counts as used and cannot be booked again. Your other visits are unaffected.',
  name: 'cancellation and rescheduling policy',
});

const copy = computed(() => isAr.value ? {
  title: 'قبل التأكيد',
  subtitle: 'هذا ما يحدث إذا تغيّرت خططك. إذا تداخلت نافذتا الساعتين والثلاث ساعات، تُطبَّق قاعدة الساعتين.',
  noticeFee: 'عند إلغاء العميل القابل للاسترداد، تُخصم رسوم معالجة 3.9% + 1 د.إ من المبلغ المدفوع. لا توجد رسوم إلغاء إضافية للمنصة. تُعرض الرسوم والاسترداد المتوقع قبل التأكيد، ولا يقل الاسترداد عن 0 د.إ.',
  noticeReschedule: 'تعتمد إعادة الجدولة المجانية على الأوقات المتاحة وتوفر الفريق. يسري الوقت الجديد فقط بعد تأكيد HourX.',
  agreementLead: 'لقد قرأت وأوافق على',
  policyName: 'سياسة الإلغاء وإعادة الجدولة والاسترداد',
  packageGuide: 'إذا لم يعد الوقت مناسباً، غيّر موعد هذه الزيارة.',
  packageForfeit: 'إلغاء هذه الزيارة يُسقطها. تُحتسب مستخدمة، ولا تُسترد، ولا يمكن حجزها مرة أخرى. الزيارات الأخرى لا تتأثر.',
  packageAgree: 'أفهم أنه يمكنني تغيير الموعد، وأن إلغاء هذه الزيارة يُسقطها.',
  packagePurchaseLabel: 'الباقة',
  packageNoRefund: 'لا استرداد بعد الشراء',
  mixedServiceScope: 'قواعد إعادة الجدولة والاسترداد أدناه تنطبق فقط على الخدمات العادية التي تُدفع مع الباقة.',
  mixedAgree: 'أفهم أن الباقة غير قابلة للاسترداد، وأن الخدمة العادية تخضع لـ',
} : isZh.value ? {
  title: '确认前请知悉',
  subtitle: '如果您的计划有变，以下规则将适用。2 小时与 3 小时时段重叠时，以 2 小时规则为准。',
  noticeFee: '符合退款的客户取消，按实付金额扣除 3.9% + AED 1 的支付处理费，不另收平台取消费。确认取消前会展示处理费和预计退款金额，退款不低于 AED 0。',
  noticeReschedule: '免费改期取决于可预约时段和人员安排。新服务时间经 HourX 确认后才生效。',
  agreementLead: '我已阅读并同意 HourX 的',
  policyName: '取消、改期与退款政策',
  packageGuide: '时间不合适，请直接改期。',
  packageForfeit: '如果取消这次上门，次数作废，视为已使用，不退回，也不退款，取消后不能再预约这一次。其他剩余次数不受影响。',
  packageAgree: '我已了解：可以改期；取消这次上门将作废。',
  packagePurchaseLabel: '套餐',
  packageNoRefund: '购买后不退款',
  mixedServiceScope: '下面的改期和退款规则只适用于一起结算的普通服务。',
  mixedAgree: '我已了解：套餐购买后不退款；普通服务适用',
} : {
  title: 'Before you confirm',
  subtitle: 'Here’s what happens if your plans change. If the two-hour and three-hour windows overlap, the two-hour rule applies.',
  noticeFee: 'A refundable customer cancellation deducts a 3.9% + AED 1 processing fee from the amount paid. There is no extra platform cancellation fee. The fee and estimated refund are shown before you confirm, and the refund cannot be below AED 0.',
  noticeReschedule: 'Free rescheduling depends on open time slots and staffing. A new time applies only after HourX confirms it.',
  agreementLead: 'I’ve read & agree to HourX’s',
  policyName: 'cancellation, rescheduling & refund policy',
  packageGuide: 'If the time no longer works, reschedule this visit.',
  packageForfeit: 'Cancelling this visit forfeits it. It counts as used, is not refunded, and cannot be booked again. Your other visits are not affected.',
  packageAgree: 'I understand I can reschedule, and cancelling this visit forfeits it.',
  packagePurchaseLabel: 'Package',
  packageNoRefund: 'No refund after purchase',
  mixedServiceScope: 'The reschedule and refund rules below apply only to the regular services checked out with the package.',
  mixedAgree: 'I understand the package is not refundable, and the regular service follows',
});

type PolicyStatus = { text: string; tone: 'success' | 'danger' };

const rules = computed(() => isAr.value ? [
  {
    key: 'within-three-hours',
    icon: 'clock',
    label: 'خلال 3 ساعات قبل بدء الخدمة',
    statuses: [
      { text: 'إعادة جدولة مجانية', tone: 'success' },
      { text: 'استرداد*', tone: 'success' },
    ] as PolicyStatus[],
  },
  {
    key: 'within-two-hours',
    icon: 'alarm',
    label: 'خلال ساعتين قبل بدء الخدمة',
    statuses: [
      { text: 'إعادة جدولة مجانية', tone: 'success' },
      { text: 'بلا استرداد', tone: 'danger' },
    ] as PolicyStatus[],
  },
  {
    key: 'service-started',
    icon: 'blocked',
    label: 'بدأت الخدمة',
    statuses: [{ text: 'بلا استرداد', tone: 'danger' }] as PolicyStatus[],
  },
] : isZh.value ? [
  {
    key: 'within-three-hours',
    icon: 'clock',
    label: '服务开始前 3 小时内',
    statuses: [
      { text: '免费改期', tone: 'success' },
      { text: '可退款*', tone: 'success' },
    ] as PolicyStatus[],
  },
  {
    key: 'within-two-hours',
    icon: 'alarm',
    label: '服务开始前 2 小时内',
    statuses: [
      { text: '免费改期', tone: 'success' },
      { text: '不退款', tone: 'danger' },
    ] as PolicyStatus[],
  },
  {
    key: 'service-started',
    icon: 'blocked',
    label: '服务已经开始',
    statuses: [{ text: '不退款', tone: 'danger' }] as PolicyStatus[],
  },
] : [
  {
    key: 'within-three-hours',
    icon: 'clock',
    label: 'Within 3 hours before the service starts',
    statuses: [
      { text: 'Free reschedule', tone: 'success' },
      { text: 'Refund*', tone: 'success' },
    ] as PolicyStatus[],
  },
  {
    key: 'within-two-hours',
    icon: 'alarm',
    label: 'Within 2 hours before the service starts',
    statuses: [
      { text: 'Free reschedule', tone: 'success' },
      { text: 'No refund', tone: 'danger' },
    ] as PolicyStatus[],
  },
  {
    key: 'service-started',
    icon: 'blocked',
    label: 'Service has already started',
    statuses: [{ text: 'No refund', tone: 'danger' }] as PolicyStatus[],
  },
]);

const updateAgreement = (event: Event) => {
  emit('update:agreed', (event.target as HTMLInputElement).checked);
};
</script>

<style scoped lang="scss">
.booking-policy-details__intro { margin-bottom: 15px; }
.booking-policy-details__intro h3 { margin: 0; color: #090909; font-size: 20px; line-height: 1.25; font-weight: 800; }
.booking-policy-details__intro p { margin: 4px 0 0; color: #565656; font-size: 13px; line-height: 1.45; }
.booking-policy-details__rules { border-top: 1px solid transparent; }
.booking-policy-details__split p { margin: 8px 0 4px; color: #565656; font-size: 12px; line-height: 1.45; }
.booking-policy-detail-rule { min-height: 69px; display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 12px; border-bottom: 1px solid #e5e5e2; }
.booking-policy-detail-rule__icon { width: 23px; height: 23px; overflow: visible; fill: none; stroke: #5b5b57; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.7; }
.booking-policy-detail-rule strong { color: #262626; font-size: 16px; line-height: 1.35; font-weight: 650; }
.booking-policy-detail-rule__statuses { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.booking-policy-detail-rule__status { min-height: 32px; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; padding: 5px 14px; border-radius: 999px; font-size: 14px; line-height: 1; font-weight: 700; white-space: nowrap; }
.booking-policy-detail-rule__status.is-success { background: #dff6df; color: #18803a; }
.booking-policy-detail-rule__status.is-danger { background: #ffe1e3; color: #a82f3a; }
.booking-policy-details__notice { display: flex; align-items: flex-start; gap: 10px; margin-top: 24px; padding: 14px 16px; border: 1px solid #e1e1de; border-radius: 18px; color: #484844; }
.booking-policy-details__notice > svg { width: 18px; height: 18px; flex: 0 0 auto; margin-top: 1px; fill: none; stroke: #777771; stroke-linecap: round; stroke-width: 1.7; }
.booking-policy-details__notice p { margin: 0; font-size: 13px; line-height: 1.45; }
.booking-policy-details__notice p + p { margin-top: 6px; }
.booking-policy-details__notice.is-free + .booking-policy-details__agreement { margin-top: 12px; }
.booking-policy-details__agreement { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 4px; margin-bottom: 17px; color: #3d3d3b; font-size: 13px; line-height: 22px; }
.booking-policy-details__agreement label { display: inline-flex; align-items: flex-start; gap: 9px; cursor: pointer; }
.booking-policy-details__agreement input { position: absolute; width: 1px; height: 1px; overflow: hidden; opacity: 0; }
.booking-policy-details__checkbox { width: 21px; height: 21px; flex: 0 0 auto; display: grid; place-items: center; box-sizing: border-box; border: 2px solid #242424; border-radius: 3px; background: #fff; transition: background .15s ease; }
.booking-policy-details__checkbox svg { width: 16px; height: 16px; fill: none; stroke: #fff; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2.4; opacity: 0; }
.booking-policy-details__agreement input:checked + .booking-policy-details__checkbox { background: #0a0a0a; }
.booking-policy-details__agreement input:checked + .booking-policy-details__checkbox svg { opacity: 1; }
.booking-policy-details__agreement input:focus-visible + .booking-policy-details__checkbox { outline: 3px solid rgb(27 86 137 / 24%); outline-offset: 2px; }
.booking-policy-details__agreement button { padding: 0; border: 0; background: transparent; color: #30302e; font: inherit; font-weight: 700; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }

.booking-policy-details.is-compact .booking-policy-detail-rule { min-height: 52px; grid-template-columns: 22px minmax(0, 1fr) auto; gap: 9px; }
.booking-policy-details.is-compact .booking-policy-detail-rule__icon { width: 19px; height: 19px; }
.booking-policy-details.is-compact .booking-policy-detail-rule strong { font-size: 13px; }
.booking-policy-details.is-compact .booking-policy-detail-rule__status { min-height: 27px; padding: 4px 10px; font-size: 11px; }
.booking-policy-details.is-compact .booking-policy-details__notice { margin-top: 15px; padding: 11px 12px; border-radius: 13px; }
.booking-policy-details.is-compact .booking-policy-details__notice p { font-size: 11px; }
.booking-policy-details.is-compact .booking-policy-details__agreement { margin-bottom: 0; font-size: 11px; line-height: 19px; }
.booking-policy-details.is-compact .booking-policy-details__checkbox { width: 19px; height: 19px; }

@media (max-width: 600px) {
  .booking-policy-detail-rule { min-height: 58px; grid-template-columns: 23px minmax(0, 1fr); gap: 8px 9px; }
  .booking-policy-detail-rule__icon { width: 20px; height: 20px; }
  .booking-policy-detail-rule strong { font-size: 13px; }
  .booking-policy-detail-rule__statuses { grid-column: 2; justify-content: flex-start; }
  .booking-policy-detail-rule__status { min-height: 28px; padding: 4px 10px; font-size: 12px; }
  .booking-policy-details__notice { margin-top: 18px; padding: 12px 13px; }
  .booking-policy-details__notice p, .booking-policy-details__agreement { font-size: 12px; }
}
</style>
