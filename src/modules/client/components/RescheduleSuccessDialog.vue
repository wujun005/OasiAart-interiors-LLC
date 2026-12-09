<template>
  <dialog
    ref="dialog"
    class="reschedule-success"
    :dir="locale.startsWith('ar') ? 'rtl' : undefined"
    :aria-labelledby="titleId"
    :aria-describedby="scheduleId"
    @cancel.prevent="emit('dismiss')"
  >
    <span class="reschedule-success__icon" aria-hidden="true">✓</span>
    <h2 :id="titleId">{{ copy.title }}</h2>
    <p v-if="appointment.visitLabel" class="reschedule-success__visit">{{ appointment.visitLabel }}</p>
    <div class="reschedule-success__schedule">
      <span>{{ copy.schedule }}</span>
      <strong :id="scheduleId">{{ schedule }}</strong>
    </div>
    <button class="reschedule-success__view" type="button" autofocus @click="emit('view')">
      {{ copy.view }}
    </button>
    <button class="reschedule-success__dismiss" type="button" @click="emit('dismiss')">
      {{ copy.dismiss }}
    </button>
  </dialog>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useId } from 'vue'
import { formatServiceSchedule, rescheduledSlotText, type RescheduledAppointment } from '@/modules/client/utils/order-date-time'

const props = defineProps<{ appointment: RescheduledAppointment; locale: string }>()
const emit = defineEmits<{ view: []; dismiss: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()
const scheduleId = useId()
const copy = computed(() => props.locale.startsWith('zh')
  ? { title: '改期成功', schedule: '新的上门时间', view: '查看更新后的预约', dismiss: '关闭' }
  : props.locale.startsWith('ar')
    ? { title: 'تم تغيير موعد الحجز', schedule: 'الموعد الجديد', view: 'عرض الحجز المحدّث', dismiss: 'إغلاق' }
    : { title: 'Booking rescheduled', schedule: 'New appointment', view: 'View updated booking', dismiss: 'Close' },
)
const schedule = computed(() => formatServiceSchedule(rescheduledSlotText(props.appointment), props.locale, ''))

onMounted(() => {
  if (dialog.value && typeof dialog.value.showModal === 'function') dialog.value.showModal()
  else if (dialog.value) dialog.value.open = true
})
</script>

<style scoped lang="scss">
.reschedule-success {
  box-sizing: border-box;
  width: min(26rem, calc(100% - 2rem));
  max-height: calc(100% - 2rem);
  padding: 1.5rem;
  border: 1px solid var(--hourx-client-border);
  border-radius: 1.25rem;
  background: #fff;
  color: var(--hourx-client-text);
  text-align: center;
  box-shadow: 0 18px 72px rgba(6, 24, 47, 0.24);
}
.reschedule-success::backdrop { background: rgba(6, 24, 47, 0.56); }
.reschedule-success__icon {
  display: grid;
  width: 3rem;
  height: 3rem;
  margin-inline: auto;
  place-items: center;
  border-radius: 50%;
  background: #e5f2ec;
  color: #147055;
  font-size: 1.5rem;
  font-weight: 800;
}
.reschedule-success h2 { margin: 0.875rem 0 0; font-size: 1.5rem; line-height: 1.25; }
.reschedule-success__visit { margin: 0.375rem 0 0; color: var(--hourx-client-muted); }
.reschedule-success__schedule {
  display: grid;
  gap: 0.375rem;
  margin: 1rem 0;
  padding: 0.875rem;
  border-radius: 0.75rem;
  background: var(--hourx-client-canvas);
}
.reschedule-success__schedule span { color: var(--hourx-client-muted); font-size: 0.875rem; }
.reschedule-success__schedule strong { overflow-wrap: anywhere; }
.reschedule-success button {
  width: 100%;
  min-height: 2.75rem;
  padding: 0.625rem;
  border: 0;
  border-radius: 0.75rem;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.reschedule-success__view { background: var(--hourx-client-text); color: #fff; }
.reschedule-success__dismiss { margin-block-start: 0.25rem; background: transparent; color: var(--hourx-client-text); }
</style>
