import { computed, onScopeDispose, ref, watch, type Ref } from 'vue';
import { getClientOrderDetailById, packageDetail } from '@/modules/client/api';
import {
  dubaiCalendarDate, loadPackageBookingTimes, packageDeadlineDate, packageValidityLastDate,
  type PackageBookingTime,
} from '@/modules/client/utils/package-booking-times';

const LOOKAHEAD_DAYS = 7;
export const SAME_DAY_LEAD_HOURS = 2;

const startTime = (label: string) => {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)(?:\s*[-–—]|$)/.exec(label);
  return match ? `${match[1]!.padStart(2, '0')}:${match[2]}` : '';
};

const canBook = (date: string, time: string, now: Date, today = dubaiCalendarDate(now)) => {
  if (!time) return false;
  return date > today || (date === today &&
    Date.parse(`${date}T${time}:00+04:00`) >= now.getTime() + SAME_DAY_LEAD_HOURS * 3_600_000);
};

/** PC and H5 share the same first-visit and single-service picker. */
export function useCheckoutSchedule(
  form: { serviceDate: string; timeRange: string },
  query: (key: string) => string,
  isPackage: Readonly<Ref<boolean>>,
  packageSpuIds: Readonly<Ref<string[]>>,
  packageValidation: Readonly<Ref<string>>,
) {
  const minServiceDate = ref(dubaiCalendarDate());
  const packageLastDate = ref('');
  const loadingWindow = ref(false);
  const availableTimeRecords = ref<PackageBookingTime[]>([]);
  const isTimeOptionsLoading = ref(false);
  const timeLoadFailed = ref(false);
  const loadedKey = ref('');
  let sequence = 0;
  let preferred: { date: string; range: string; time: string } | undefined;

  watch([isPackage, () => query('orderId'), () => query('packageId')], async ([enabled, orderId, packageId], _, cleanup) => {
    let current = true;
    cleanup(() => { current = false; });
    packageLastDate.value = '';
    loadingWindow.value = enabled;
    if (!enabled) return;
    try {
      const detail = orderId ? await getClientOrderDetailById(orderId) : null;
      const card = !orderId && packageId ? await packageDetail(packageId) : null;
      if (!current) return;
      const snapshot = detail?.packageSnapshot as { validDays?: number } | undefined;
      packageLastDate.value = packageDeadlineDate(detail?.validUntil)
        || packageValidityLastDate(dubaiCalendarDate(), Number(snapshot?.validDays ?? card?.validDays));
    } catch {
      // The availability API also enforces validity using the order and package identifiers.
    } finally {
      if (current) loadingWindow.value = false;
    }
  }, { immediate: true });

  const ids = computed(() => isPackage.value ? packageSpuIds.value : [query('spuId')].filter(Boolean));
  const context = computed(() => {
    if (loadingWindow.value || packageValidation.value || !ids.value.length) return '';
    return JSON.stringify([query('mode'), query('orderId'), query('cartItemId'), query('orderNo'),
      query('packageId'), ids.value, packageLastDate.value]);
  });
  const requestKey = computed(() => `${context.value}:${form.serviceDate}`);
  const selectableTimeOptions = computed(() => loadedKey.value !== requestKey.value ? [] :
    availableTimeRecords.value.map(slot => ({ ...slot, timeRange: String(slot.timeRange) })));

  // A slow address response must never replace a date the customer has picked.
  const restoreSchedule = (date: string, range: string, time: string) => {
    if (form.serviceDate || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < dubaiCalendarDate()) return;
    preferred = { date, range, time };
    form.serviceDate = date;
  };

  const buildServiceDateTime = () => {
    if (isTimeOptionsLoading.value || !context.value || loadedKey.value !== requestKey.value) return;
    const selected = selectableTimeOptions.value.find(slot => slot.timeRange === form.timeRange);
    const time = startTime(selected?.time ?? '');
    if (canBook(form.serviceDate, time, new Date())) return `${form.serviceDate} ${time}`;
  };

  const fetchAvailableTimes = async (force = false) => {
    if (!force && (isTimeOptionsLoading.value || buildServiceDateTime())) return;
    const key = requestKey.value;
    const request = ++sequence;
    const current = () => request === sequence && key === requestKey.value;
    const requestedDate = form.serviceDate;
    const existingRange = loadedKey.value === key ? form.timeRange : '';
    loadedKey.value = '';
    availableTimeRecords.value = [];
    form.timeRange = '';
    timeLoadFailed.value = false;
    isTimeOptionsLoading.value = false;
    if (!context.value || !requestedDate) return;

    const today = dubaiCalendarDate();
    minServiceDate.value = today;
    const until = packageLastDate.value;
    const first = requestedDate < today || (until && requestedDate > until) ? today : requestedDate;
    const preset = preferred;
    preferred = undefined;
    isTimeOptionsLoading.value = true;
    try {
      // Work in Dubai calendar days. One lookup per day, intersecting all included services.
      for (let offset = 0; offset <= LOOKAHEAD_DAYS; offset++) {
        const date = packageValidityLastDate(first, offset + 1);
        if (!date || (until && date > until)) break;
        const records = await loadPackageBookingTimes(ids.value, date,
          isPackage.value ? query('orderNo') : '', isPackage.value ? query('packageId') : '');
        if (!current()) return;
        const now = new Date();
        const currentDay = dubaiCalendarDate(now);
        const slots = records.filter(slot => canBook(date, startTime(slot.time), now, currentDay))
          .sort((a, b) => startTime(a.time).localeCompare(startTime(b.time)));
        if (!slots.length) continue;

        const selected = date === requestedDate && slots.find(slot => {
          if (String(slot.timeRange) === existingRange) return true;
          if (!preset || preset.date !== date) return false;
          return preset.range ? String(slot.timeRange) === preset.range : startTime(slot.time) === startTime(preset.time);
        });
        availableTimeRecords.value = slots;
        form.serviceDate = date;
        form.timeRange = String((selected || slots[0]!).timeRange);
        loadedKey.value = requestKey.value;
        return;
      }
    } catch {
      if (current()) timeLoadFailed.value = true;
    } finally {
      if (request === sequence) {
        if (!loadedKey.value) {
          availableTimeRecords.value = [];
          form.timeRange = '';
        }
        isTimeOptionsLoading.value = false;
      }
    }
  };

  // A fresh suggestion may be displayed after a race, but only the explicitly
  // confirmed date, range and start time may go into the pending submission.
  const recheckServiceSlot = async () => {
    const key = requestKey.value;
    const range = form.timeRange;
    const time = buildServiceDateTime();
    if (!time) return false;
    const expected = sequence + 1;
    await fetchAvailableTimes(true);
    return sequence === expected && requestKey.value === key && form.timeRange === range && buildServiceDateTime() === time;
  };

  watch(requestKey, key => {
    // Committing the search result changes the date as well. Do not load it twice.
    if (loadedKey.value !== key) void fetchAvailableTimes(true);
  });
  onScopeDispose(() => { sequence++; });

  return {
    minServiceDate, packageLastDate, availableTimeRecords, selectableTimeOptions,
    isTimeOptionsLoading, timeLoadFailed, fetchAvailableTimes, restoreSchedule, buildServiceDateTime, recheckServiceSlot,
  };
}
