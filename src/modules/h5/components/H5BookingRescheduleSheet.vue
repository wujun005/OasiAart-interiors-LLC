<template>
  <van-popup
    :show="view !== null"
    position="bottom"
    round
    teleport="body"
    :close-on-click-overlay="!submitting"
    class="h5-booking-sheet"
    @update:show="(visible: boolean) => !visible && !submitting && emit('close')"
  >
    <section class="h5-booking-sheet__content" role="dialog" aria-modal="true" :aria-label="heading">
      <header>
        <h2>{{ heading }}</h2>
        <button type="button" class="h5-booking-sheet__close" :aria-label="copy.close" :disabled="submitting" @click="emit('close')">
          <van-icon name="cross" aria-hidden="true" />
        </button>
      </header>

      <div v-if="view === 'manage'" class="h5-booking-sheet__menu">
        <button v-if="allowReschedule" type="button" @click="emit('open-reschedule')">
          {{ copy.reschedule }}
          <van-icon name="arrow" aria-hidden="true" />
        </button>
        <button v-if="allowCancel" type="button" @click="emit('open-refund')">
          {{ copy.refund }}
          <van-icon name="arrow" aria-hidden="true" />
        </button>
      </div>

      <template v-else-if="view === 'reschedule'">
        <p v-if="guidance" class="h5-booking-sheet__guidance">{{ guidance }}</p>
        <div ref="dateTrack" class="h5-booking-sheet__dates" role="group" :aria-label="copy.date">
          <button
            v-for="day in dateChips"
            :key="day.key"
            type="button"
            class="h5-booking-sheet__chip"
            :aria-label="day.label"
            :aria-pressed="day.key === date"
            :disabled="submitting"
            @click="emit('change-date', day.key)"
          >
            {{ day.shortLabel }}
          </button>
        </div>
        <details class="h5-booking-sheet__other-date" :key="view">
          <summary>{{ copy.otherDate }}</summary>
          <input type="date" :aria-label="copy.date" :value="date" :min="minimumDate" :max="maximumDate || undefined" :disabled="submitting" @change="setOtherDate" />
        </details>

        <p v-if="loading" class="h5-booking-sheet__status" role="status">{{ copy.loading }}</p>
        <div v-else-if="failed" class="h5-booking-sheet__status" role="status">
          {{ copy.failed }}
          <button type="button" @click="emit('retry')">{{ copy.retry }}</button>
        </div>
        <p v-else-if="!availableSlots.length" class="h5-booking-sheet__status" role="status">{{ copy.noSlots }}</p>
        <div v-else class="h5-booking-sheet__times" role="group" :aria-label="copy.time">
          <button
            v-for="slot in availableSlots"
            :key="slot.timeRange"
            type="button"
            class="h5-booking-sheet__chip"
            :aria-pressed="slot.timeRange === timeRange"
            :disabled="submitting"
            @click="emit('change-time', slot.timeRange)"
          >
            {{ slot.time }}
          </button>
        </div>

        <button type="button" class="h5-booking-sheet__submit" :disabled="submitting || loading || failed || !date || timeRange === null" @click="emit('submit')">
          {{ submitting ? copy.submitting : copy.reschedule }}
        </button>
      </template>
    </section>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue"

const props = withDefaults(defineProps<{
  view: "manage" | "reschedule" | null
  locale: string
  visitLabel?: string
  guidance?: string
  date?: string
  minimumDate: string
  maximumDate?: string
  timeRange?: number | null
  slots?: { time: string; timeRange: number; available: boolean; isCurrent: boolean }[]
  loading?: boolean
  failed?: boolean
  submitting?: boolean
  allowReschedule?: boolean
  allowCancel?: boolean
}>(), { visitLabel: "", date: "", maximumDate: "", timeRange: null, slots: () => [], allowReschedule: true, allowCancel: true })

const emit = defineEmits<{
  close: []
  "open-reschedule": []
  "open-refund": []
  "change-date": [date: string]
  "change-time": [range: number]
  retry: []
  submit: []
}>()

const text = {
  en: { manage: "Manage Booking", reschedule: "Reschedule", refund: "Request refund", close: "Close", date: "New service date", otherDate: "Choose another date", time: "Available time slots", loading: "Loading time slots…", failed: "Could not load time slots.", noSlots: "No time slots available.", retry: "Try again", submitting: "Submitting…" },
  zh: { manage: "管理预订", reschedule: "改期", refund: "申请退款", close: "关闭", date: "新的服务日期", otherDate: "选择其他日期", time: "可选时段", loading: "正在加载可选时段…", failed: "无法加载可选时段。", noSlots: "没有可选时段。", retry: "重试", submitting: "提交中…" },
  ar: { manage: "إدارة الحجز", reschedule: "تغيير الموعد", refund: "طلب استرداد", close: "إغلاق", date: "تاريخ الخدمة الجديد", otherDate: "اختر تاريخاً آخر", time: "المواعيد المتاحة", loading: "جارٍ تحميل المواعيد…", failed: "تعذّر تحميل المواعيد.", noSlots: "لا توجد مواعيد متاحة.", retry: "إعادة المحاولة", submitting: "جارٍ الإرسال…" },
}
const language = computed(() => props.locale.startsWith("zh") ? "zh" : props.locale.startsWith("ar") ? "ar" : "en")
const copy = computed(() => text[language.value])
const heading = computed(() => props.view === "manage" ? copy.value.manage : [copy.value.reschedule, props.visitLabel].filter(Boolean).join(" "))
const dateTrack = ref<HTMLElement>()
const dateChips = computed(() => {
  const start = new Date(`${props.minimumDate}T00:00:00Z`)
  if (Number.isNaN(start.getTime())) return []
  const dates = Array.from({ length: 14 }, (_, index) => {
    const day = new Date(start)
    day.setUTCDate(day.getUTCDate() + index)
    return day.toISOString().slice(0, 10)
  }).filter((key) => !props.maximumDate || key <= props.maximumDate)
  const last = dates.at(-1)
  if (props.date && last && props.date > last && (!props.maximumDate || props.date <= props.maximumDate)) {
    dates.push(props.date)
  }
  const short = new Intl.DateTimeFormat(language.value === "en" ? "en-US" : language.value, { month: "numeric", day: "numeric", timeZone: "UTC" })
  const full = new Intl.DateTimeFormat(language.value, { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })
  return dates.map((key) => {
    const day = new Date(`${key}T00:00:00Z`)
    return { key, shortLabel: short.format(day), label: full.format(day) }
  })
})
const availableSlots = computed(() => Array.from(new Map(props.slots
  .filter((slot) => slot.available && !slot.isCurrent)
  .map((slot) => [slot.timeRange, slot])).values()))

watch([dateTrack, () => props.view, () => props.date], () => {
  const selected = dateTrack.value?.querySelector('[aria-pressed="true"]')
  selected?.scrollIntoView({ block: "nearest", inline: "nearest" })
}, { flush: "post" })

const setOtherDate = (event: Event) => {
  const field = event.target as HTMLInputElement
  if (field.value && field.checkValidity()) emit("change-date", field.value)
}
</script>

<style scoped lang="scss">
@use "@/modules/client/style/booking-schedule" as schedule;

.h5-booking-sheet {
  max-height: min(70dvh, calc(100dvh - env(safe-area-inset-top)));
  overscroll-behavior: contain;
}
.h5-booking-sheet__content {
  max-width: 32rem;
  margin-inline: auto;
  padding: 1rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom));
  color: var(--hourx-client-text);
}
.h5-booking-sheet__content header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}
.h5-booking-sheet__content h2 {
  margin: 0;
  font: 750 1.375rem/1.2 var(--hourx-client-heading-font, sans-serif);
  overflow-wrap: anywhere;
}
.h5-booking-sheet__content button { font-family: inherit; }
.h5-booking-sheet__guidance {
  margin: 0 0 0.875rem;
  color: #475569;
  font-size: 0.8125rem;
  line-height: 1.5;
}
.h5-booking-sheet__close {
  display: grid;
  place-items: center;
  flex: none;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #f4f2ee;
  color: inherit;
}
.h5-booking-sheet__menu { display: grid; }
.h5-booking-sheet__menu button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 3rem;
  padding: 0.5rem 0;
  border: 0;
  border-bottom: 1px solid var(--hourx-client-border);
  background: transparent;
  color: inherit;
  text-align: start;
}
.h5-booking-sheet__dates,
.h5-booking-sheet__times { display: flex; gap: 0.5rem; }
.h5-booking-sheet__dates { overflow-x: auto; overscroll-behavior-x: contain; padding-block: 0.125rem; }
.h5-booking-sheet__times { flex-wrap: wrap; margin-top: 0.75rem; }
.h5-booking-sheet__chip {
  flex: none;
  max-width: 100%;
  min-height: 2.75rem;
  padding: 0.375rem 0.75rem;
  border: 1px solid var(--hourx-client-border);
  border-radius: 0.5rem;
  background: #fff;
  color: inherit;
  overflow-wrap: anywhere;
}
.h5-booking-sheet__chip[aria-pressed="true"] {
  border-color: var(--hourx-client-text);
  background: #efece6;
  font-weight: 700;
}
.h5-booking-sheet__other-date summary {
  padding-block: 0.625rem;
  color: var(--hourx-client-muted);
  font-size: 0.8125rem;
  cursor: pointer;
}
.h5-booking-sheet__other-date input {
  @include schedule.control;
}
.h5-booking-sheet__other-date input::-webkit-date-and-time-value { text-align: start; }
.h5-booking-sheet__status { margin: 0.75rem 0 0; color: var(--hourx-client-muted); }
.h5-booking-sheet__status button { border: 0; background: none; color: inherit; text-decoration: underline; }
.h5-booking-sheet__submit {
  @include schedule.primary-action;
  width: 100%;
  margin-top: 1rem;
  border: 0;
  border-radius: 0.625rem;
  background: var(--hourx-client-text);
  color: white;
  font-weight: 700;
}
.h5-booking-sheet__submit:disabled { opacity: 0.45; }
</style>
