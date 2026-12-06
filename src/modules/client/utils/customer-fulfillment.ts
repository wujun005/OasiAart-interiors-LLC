import type { OrderListRecord, PackageFulfillmentRecord, SupplierFulfillmentProgress } from '@/modules/client/api';

export const serviceStages = [0, 4, 3, 1, 2] as const;
export type ServiceStage = typeof serviceStages[number];

export function serviceStage(value: unknown): ServiceStage | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const code = String(value).trim();
  return serviceStages.find((stage) => String(stage) === code);
}

export function customerPackageVisits(order: OrderListRecord | null) {
  const nested = order?.packageView?.fulfillmentList;
  const legacy = order?.fulfillmentList;
  const records = Array.isArray(nested) ? nested : Array.isArray(legacy) ? legacy : [];
  return records.filter((record) => record && typeof record === 'object' && !Array.isArray(record));
}

export function serviceHasStarted(progress: SupplierFulfillmentProgress) {
  const stage = serviceStage(progress.serviceStatus);
  return stage === 3 || stage === 1 || stage === 2
    || [progress.departTime, progress.arriveTime, progress.completeTime]
      .some((time) => typeof time === 'string' && time.trim() !== '');
}

export function packageVisitHasStarted(visit: PackageFulfillmentRecord) {
  return serviceHasStarted(visit)
    || (Array.isArray(visit.suppliers) && visit.suppliers.some((supplier) => supplier && serviceHasStarted(supplier)));
}
