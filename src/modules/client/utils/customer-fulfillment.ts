import type { FulfillmentProgress, OrderListRecord, PackageFulfillmentRecord } from '@/modules/client/api';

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

export function customerPackageState(order: OrderListRecord, orderStatus: 1 | 2) {
  const view = order.packageView ?? order;
  const items = (Array.isArray(view.packageItems) ? view.packageItems : order.packageItems ?? []).filter(Boolean);
  const quota = items.map((item) => {
    const total = quotaCount(item.totalTimes) ?? quotaCount(item.redeemTimes);
    const occupied = quotaCount(item.occupiedTimes);
    return {
      total,
      completed: quotaCount(item.completedTimes),
      pending: quotaCount(item.inProgressTimes) ?? 0,
      unused: quotaCount(item.remainingTimes) ?? (total !== undefined && occupied !== undefined ? total - occupied : 0),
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
  const remaining = quotaCount(view.remainingTimes ?? order.remainingTimes);
  const storedTotal = quotaCount(view.redeemTimes ?? order.redeemTimes);
  const occupied = quotaCount(view.occupiedTimes ?? order.occupiedTimes);
  const unused = (view.canFulfill ?? order.canFulfill) === true || (remaining ?? 0) > 0
    || (remaining === undefined && storedTotal !== undefined && occupied !== undefined && occupied < storedTotal)
    || quota.some((item) => item.unused > 0);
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

export function packageVisitHasStarted(visit: PackageFulfillmentRecord) {
  return serviceHasStarted(visit)
    || (Array.isArray(visit.suppliers) && visit.suppliers.some((supplier) => supplier && serviceHasStarted(supplier)));
}
