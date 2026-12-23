import type { FulfillmentProgress, OrderListRecord, PackageFulfillmentRecord, PackageOrderItemRecord } from '@/modules/client/api';

export const serviceStages = [0, 4, 3, 1, 2] as const;
export type ServiceStage = typeof serviceStages[number];

export function serviceStage(value: unknown): ServiceStage | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const code = String(value).trim();
  return serviceStages.find((stage) => String(stage) === code);
}

const serviceStageLabels = {
  0: { en: 'Not started', zh: '未开始', ar: 'لم تبدأ' },
  4: { en: 'Accepted', zh: '已接单', ar: 'تم القبول' },
  3: { en: 'On the way', zh: '已出发', ar: 'في الطريق' },
  1: { en: 'Arrived', zh: '已到达', ar: 'تم الوصول' },
  2: { en: 'Service completed', zh: '服务完成', ar: 'اكتملت الخدمة' },
};

export function customerServiceStageLabel(stage: ServiceStage, locale: string) {
  const language = locale.startsWith('ar') ? 'ar' : locale.startsWith('zh') ? 'zh' : 'en';
  return serviceStageLabels[stage][language];
}

export function customerPackageVisits(order: OrderListRecord | null) {
  const nested = order?.packageView?.fulfillmentList;
  const legacy = order?.fulfillmentList;
  const records = Array.isArray(nested) ? nested : Array.isArray(legacy) ? legacy : [];
  return records.filter((record) => record && typeof record === 'object' && !Array.isArray(record));
}

export function customerPackageExpired(validUntil: string | undefined, now = Date.now()) {
  const value = validUntil?.trim() ?? '';
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) return Date.parse(value) < now;
  const date = /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0];
  return date ? Date.parse(`${date}T23:59:59.999+04:00`) < now : false;
}

const quotaCount = (value: unknown) => {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined;
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0 ? count : undefined;
};

function serviceBalance(item: PackageOrderItemRecord, visitNumber?: number, packageBalance?: number) {
  const remaining = quotaCount(item.remainingTimes);
  if (remaining !== undefined) return remaining;
  const total = visitNumber ?? quotaCount(item.totalTimes) ?? quotaCount(item.redeemTimes);
  if (total === undefined) return undefined;
  const occupied = quotaCount(item.occupiedTimes);
  if (occupied !== undefined) return Math.max(0, total - occupied);
  if (packageBalance !== undefined) return packageBalance;
  // Older responses do not distinguish forfeited cancellations from unused credits.
  const completed = quotaCount(item.completedTimes);
  const cancelled = quotaCount(item.cancelledTimes);
  if (completed === undefined || cancelled === undefined) return undefined;
  return Math.max(0, total - completed - cancelled - (quotaCount(item.inProgressTimes) ?? 0));
}

const customerPackageItems = (order: OrderListRecord) => {
  const nested = order.packageView?.packageItems;
  const items = (Array.isArray(nested) ? nested : order.packageItems ?? []).filter(Boolean);
  const cancelled = quotaCount(order.packageView?.cancelledTimes ?? order.cancelledTimes);
  if (items.length === 1 && items[0].cancelledTimes == null && cancelled != null) {
    return [{ ...items[0], cancelledTimes: cancelled }];
  }
  return items;
};

/** New packages share one balance across all services. Old orders retain per-service quotas. */
export function customerPackageQuota(order: OrderListRecord | null) {
  if (!order) return undefined;
  const view = order.packageView ?? order;
  const visitNumber = quotaCount(view.packageSnapshot?.visitNumber) || quotaCount(order.packageSnapshot?.visitNumber)
    || quotaCount(view.visitNumber) || quotaCount(order.visitNumber);
  if (!visitNumber) return undefined;
  const remaining = quotaCount(view.remainingTimes ?? order.remainingTimes);
  if (remaining !== undefined) return { visitNumber, remainingTimes: Math.min(remaining, visitNumber) };
  const occupied = quotaCount(view.occupiedTimes ?? order.occupiedTimes);
  if (occupied !== undefined) return { visitNumber, remainingTimes: Math.max(visitNumber - occupied, 0) };
  const balances = customerPackageItems(order).map((item) => serviceBalance(item, visitNumber))
    .filter((value): value is number => value !== undefined);
  // The server uses the maximum occupied count, never the sum of the included services.
  const cancelled = quotaCount(view.cancelledTimes ?? order.cancelledTimes) ?? 0;
  const left = balances.length ? Math.max(0, Math.min(visitNumber, ...balances)) : cancelled >= visitNumber ? 0 : undefined;
  return { visitNumber, remainingTimes: left };
}

/** List responses can omit fulfillmentList. Summaries never assign missing records to invented rounds. */
export function customerPackageUsage(order: OrderListRecord | null, shared = customerPackageQuota(order)) {
  const items = order ? customerPackageItems(order) : [];
  const explicit = quotaCount(order?.packageView?.cancelledTimes ?? order?.cancelledTimes);
  const cancelled = items.map((item) => quotaCount(item.cancelledTimes) ?? 0);
  const cancelledTimes = explicit ?? (shared ? Math.max(0, ...cancelled) : cancelled.reduce((sum, n) => sum + n, 0));
  const completed = items.map((item) => quotaCount(item.completedTimes));
  const completedTimes = (shared || items.length === 1) && completed.length > 0 && completed.every((n) => n !== undefined)
    ? Math.min(...completed) : undefined;
  const services = items.map((item) => ({
    ...item,
    remainingTimes: serviceBalance(item, shared?.visitNumber, shared?.remainingTimes),
  }));
  return { services, completedTimes, cancelledTimes };
}

export function customerPackageVisitBlocked(order: OrderListRecord | null) {
  if (!order) return false;
  const visits = customerPackageVisits(order);
  if (visits.some((visit) => Number(visit.scheduleStatus) === 1 && serviceStage(visit.serviceStatus) !== 2)) return true;
  const canFulfill = order.packageView?.canFulfill ?? order.canFulfill;
  if (canFulfill != null) return !canFulfill;
  return customerPackageItems(order).some((item) => (quotaCount(item.inProgressTimes) ?? 0) > 0);
}

export function packageHasRemainingVisit(order: OrderListRecord, shared = customerPackageQuota(order)) {
  if (shared?.remainingTimes !== undefined) return shared.remainingTimes > 0;
  const view = order.packageView ?? order;
  const items = customerPackageItems(order);
  const hasBalance = (item: PackageOrderItemRecord) => {
    const remaining = serviceBalance(item, shared?.visitNumber);
    if (remaining !== undefined) return remaining > 0;
    const total = shared?.visitNumber ?? quotaCount(item.totalTimes) ?? quotaCount(item.redeemTimes);
    return (total ?? 0) > 0;
  };
  if (items.length) return items.some(hasBalance);
  if (view.remainingTimes == null && view.redeemTimes == null && view.occupiedTimes == null) return true;
  return hasBalance(view);
}

export function packageNextVisitHint(locale: string) {
  if (locale.startsWith('zh')) return '本次上门完成或取消后，如有剩余次数，即可预约下一次。取消也会扣除一次。';
  if (locale.startsWith('ar')) return 'يمكنك حجز الزيارة التالية بعد إتمام الزيارة الحالية أو إلغائها إذا تبقت لديك زيارات. تُخصم الزيارة الملغاة من رصيد الباقة.';
  return 'If you have visits left, you can book the next one once this visit is completed or cancelled. Cancelled visits count towards your package total.';
}

export function customerPackageState(order: OrderListRecord, orderStatus: 1 | 2) {
  const view = order.packageView ?? order;
  const shared = customerPackageQuota(order);
  const items = customerPackageItems(order);
  const quota = items.map((item) => {
    const total = shared?.visitNumber ?? quotaCount(item.totalTimes) ?? quotaCount(item.redeemTimes);
    return {
      total,
      completed: quotaCount(item.completedTimes),
      pending: quotaCount(item.inProgressTimes) ?? 0,
      unused: serviceBalance(item, shared?.visitNumber),
    };
  });
  const history = customerPackageVisits(order);
  const visits = history.map((visit) => ({
    ref: visit.fulfillmentNo,
    stage: serviceStage(visit.serviceStatus),
    schedule: quotaCount(visit.scheduleStatus),
  })).filter(({ schedule }) => schedule !== 2);
  const quotaPending = quota.some((item) => item.pending > 0);
  const pending = quotaPending || visits.some(({ stage, schedule }) =>
    stage !== 2 && (stage !== undefined || schedule === 0 || schedule === 1),
  );
  const booked = visits.some(({ stage, schedule }) =>
    stage !== 2 && (schedule === 1 || (schedule === undefined && (stage === 1 || stage === 3 || stage === 4))),
  ) || (!history.length && orderStatus === 1 && quotaPending);
  const remaining = shared?.remainingTimes ?? quotaCount(view.remainingTimes ?? order.remainingTimes);
  const storedTotal = shared?.visitNumber ?? quotaCount(view.redeemTimes ?? order.redeemTimes);
  const occupied = quotaCount(view.occupiedTimes ?? order.occupiedTimes);
  const unused = (view.canFulfill ?? order.canFulfill) === true || (remaining ?? 0) > 0
    || (remaining === undefined && storedTotal !== undefined && occupied !== undefined && occupied < storedTotal)
    || (shared?.remainingTimes === undefined && quota.some((item) => (item.unused ?? 0) > 0));
  // Cancelled visits consume quota but are not included in completedTimes.
  const exhausted = remaining === 0
    || (storedTotal !== undefined && storedTotal > 0 && occupied !== undefined && occupied >= storedTotal)
    || (quota.length > 0 && quota.every((item) => item.unused === 0));
  if (orderStatus === 2 && exhausted && !pending && !unused) return 'package_completed';
  const total = quota.length && quota.every((item) => (item.total ?? 0) > 0)
    ? quota.reduce((sum, item) => sum + (item.total ?? 0), 0)
    : storedTotal ?? 0;
  // Count all included services here. The visible visit timeline groups services that share a trip.
  const completedVisits = new Set(visits.flatMap(({ ref, stage }, index) =>
    stage === 2 ? [ref?.trim() || index] : [],
  )).size;
  const allCompleted = quota.length > 0 && quota.every((item) =>
    item.total !== undefined && item.total > 0 && item.completed !== undefined && item.completed >= item.total,
  ) || total > 0 && completedVisits >= total;
  const incomplete = quota.some((item) => item.completed !== undefined && item.total !== undefined && item.completed < item.total)
    || (!allCompleted && total > completedVisits && completedVisits > 0);
  if (!pending && !unused && !incomplete && allCompleted) return 'package_completed';
  if (customerPackageExpired(view.validUntil ?? order.validUntil)) return booked ? 'package_active' : 'package_expired';
  if (!pending && !unused && !incomplete && orderStatus === 2) return 'package_completed';
  return 'package_active';
}

export function customerOrderServiceProgress(order: OrderListRecord | null): FulfillmentProgress {
  return {
    serviceStatus: order?.supplierServiceStatus,
    serviceStarted: order?.serviceStarted,
    departTime: order?.supplierDepartTime,
    arriveTime: order?.supplierArriveTime,
    completeTime: order?.supplierCompleteTime,
  };
}

export function serviceHasStarted(progress: FulfillmentProgress) {
  const stage = serviceStage(progress.serviceStatus);
  return progress.serviceStarted === true || stage === 3 || stage === 1 || stage === 2
    || [progress.departTime, progress.arriveTime, progress.completeTime]
      .some((time) => typeof time === 'string' && time.trim() !== '');
}

export function packageVisitEnRouteOrArrived(visit: PackageFulfillmentRecord) {
  const started = (progress: FulfillmentProgress | null | undefined) => {
    const stage = serviceStage(progress?.serviceStatus);
    return stage === 3 || stage === 1
      || (typeof progress?.departTime === 'string' && progress.departTime.trim() !== '')
      || (typeof progress?.arriveTime === 'string' && progress.arriveTime.trim() !== '');
  };
  if (serviceStage(visit.serviceStatus) === 2) return false;
  return started(visit) || (Array.isArray(visit.suppliers) && visit.suppliers.some((supplier) => started(supplier)));
}

export function packageVisitHasStarted(visit: PackageFulfillmentRecord) {
  return serviceHasStarted(visit)
    || (Array.isArray(visit.suppliers) && visit.suppliers.some((supplier) => supplier && serviceHasStarted(supplier)));
}

const rescheduleWindowMs = 2 * 60 * 60 * 1000;

/** Last instant at which the customer can change this visit, in epoch milliseconds. */
export function packageVisitRescheduleCutoff(visit: PackageFulfillmentRecord): number | null {
  const display = visit.serviceDateTime || visit.serviceTimeDisplay || '';
  const day = /\d{4}-\d{2}-\d{2}/.exec(visit.serviceDate || display)?.[0];
  if (!day) return null;
  const slot = dubaiVisitStart(day, Number(visit.timeRange));
  if (slot) return slot.getTime() - rescheduleWindowMs;

  // Older details sometimes include only the Dubai date and a formatted time range.
  const clock = /(\d{1,2}):([0-5]\d)\s*(am|pm)?/i.exec(display);
  if (!clock) return null;
  const hour = Number(clock[1]);
  const period = clock[3]?.toLowerCase();
  if (period ? hour < 1 || hour > 12 : hour > 23) return null;
  const hour24 = period ? hour % 12 + (period === 'pm' ? 12 : 0) : hour;
  const start = Date.parse(day + 'T' + String(hour24).padStart(2, '0') + ':' + clock[2] + ':00+04:00');
  return Number.isFinite(start) ? start - rescheduleWindowMs : null;
}

export function packageVisitRescheduleBlock(visit: PackageFulfillmentRecord, now = Date.now()) {
  if (Number(visit.scheduleStatus) !== 1 || packageVisitHasStarted(visit)) return 'inactive';
  // Legacy rescheduled is a display flag. Prefer explicit eligibility when available.
  if (visit.rescheduleUsed ?? (visit.canReschedule !== true && visit.rescheduled === true)) return 'used';
  const cutoff = packageVisitRescheduleCutoff(visit);
  if (cutoff !== null && now > cutoff) return 'tooLate';
  if (visit.canReschedule === false) return 'unavailable';
  return null;
}

/** 距上门开始不足 2 小时。正好 2 小时不算以内，时间解析不了按以内。时区 Asia/Dubai。 */
export function packageVisitWithinTwoHours(serviceDate: string, timeRange: number, now = new Date()) {
  const start = dubaiVisitStart(serviceDate, timeRange);
  if (!start) return true;
  return start.getTime() < now.getTime() + rescheduleWindowMs;
}

/** 新的上门时间是否在至少指定小时之后。正好到达这个时点算满足。 */
export function packageSlotMeetsLead(serviceDate: string, timeRange: number, hours: number, now = new Date()) {
  const start = dubaiVisitStart(serviceDate, timeRange);
  if (!start) return false;
  return start.getTime() >= now.getTime() + hours * 60 * 60 * 1000;
}

function dubaiVisitStart(serviceDate: string, timeRange: number) {
  const date = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(serviceDate || "").trim());
  const clock = visitRangeStart(timeRange);
  if (!date || !clock) return null;
  return new Date(Date.UTC(
    Number(date[1]),
    Number(date[2]) - 1,
    Number(date[3]),
    clock[0] - 4,
    clock[1],
  ));
}

function visitRangeStart(code: number): [number, number] | null {
  const legacy: Record<number, [number, number]> = {
    1: [9, 0],
    2: [11, 0],
    3: [13, 0],
    4: [15, 0],
    5: [17, 0],
    6: [19, 0],
  };
  if (legacy[code]) return legacy[code];
  if (!Number.isInteger(code) || code < 7 || code > 29) return null;
  const offset = code - 7;
  return [9 + Math.floor(offset / 2), offset % 2 === 0 ? 0 : 30];
}
