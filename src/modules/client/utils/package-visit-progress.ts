import type { PackageFulfillmentRecord, PackageOrderItemRecord } from '@/modules/client/api';

export type PackageVisitState = 'completed' | 'scheduled' | 'partial' | 'pending' | 'available' | 'unavailable' | 'cancelled';

const count = (value: number | string | null | undefined): number | null => {
  if (value == null || (typeof value === 'string' && !value.trim())) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
};

const serviceId = (value: number | string | null | undefined) => String(value ?? '').trim();

/** Build customer-facing visit rounds from separately numbered service records. */
export function buildPackageVisitProgress(
  items: ReadonlyArray<PackageOrderItemRecord | null> | null | undefined,
  fulfillments: ReadonlyArray<PackageFulfillmentRecord | null> | null | undefined,
  canSchedule: boolean,
  shared?: { visitNumber: number; remainingTimes?: number },
) {
  const packageItems: ReadonlyArray<PackageOrderItemRecord | null> = Array.isArray(items) ? items : [];
  const history: ReadonlyArray<PackageFulfillmentRecord | null> = Array.isArray(fulfillments) ? fulfillments : [];
  const quotaKeys = new Set<string>();
  const quotas = packageItems.flatMap((item) => {
    if (!item) return [];
    const sku = serviceId(item.skuId);
    const spu = serviceId(item.spuId);
    const key = sku && Number(item.bindType) !== 1 ? `SKU${sku}` : spu ? `SPU${spu}` : '';
    if (key) quotaKeys.add(key);
    const total = shared?.visitNumber ?? count(item.totalTimes) ?? count(item.redeemTimes) ?? 0;
    if (!total) return [];
    const remaining = count(item.remainingTimes);
    const occupied = remaining == null ? count(item.occupiedTimes) : total - remaining;
    return [{ total, occupied, key }];
  });

  const byService = new Map<string, Array<{
    index: number;
    sequence: number;
    state: 'completed' | 'scheduled' | 'pending' | 'cancelled';
  }>>();
  history.forEach((visit, index) => {
    if (!visit) return;
    const ref = /-(SPU\d+|SKU\d+)-N(\d+)$/i.exec(visit.fulfillmentNo?.trim() ?? '');
    const sku = serviceId(visit.skuId);
    const spuKey = `SPU${serviceId(visit.spuId)}`;
    const skuKey = `SKU${sku}`;
    const useSku = quotaKeys.has(skuKey) || (sku !== '' && !quotaKeys.has(spuKey));
    const key = ref?.[1].toUpperCase() ?? (useSku ? skuKey : spuKey);
    const cancelled = Number(visit.scheduleStatus) === 2;
    const serviceStatus = Number(visit.serviceStatus);
    const state = cancelled
      ? 'cancelled'
      : serviceStatus === 2
        ? 'completed'
        : Number(visit.scheduleStatus) === 1 || [1, 3, 4].includes(serviceStatus)
          ? 'scheduled'
          : 'pending';
    const rows = byService.get(key) ?? [];
    const sequence = count(visit.seqNo) || count(ref?.[2]) || rows.length + 1;
    rows.push({ index, sequence, state });
    byService.set(key, rows);
  });

  const longestQuota = quotas.reduce((longest, quota) => Math.max(longest, quota.total), 0);
  const longestSequence = [...byService.values()].reduce(
    (longest, rows) => rows.reduce((max, row) => Math.max(max, row.sequence), longest),
    0,
  );
  let total = shared?.visitNumber || Math.max(longestQuota, longestSequence)
    || [...byService.values()].reduce((longest, rows) => Math.max(longest, rows.length), 0);
  const numberByFulfillment = new Map<number, number>();
  const visitsByNumber = new Map<number, PackageVisitState[]>();
  const sharedOccupied = shared?.remainingTimes != null ? total - shared.remainingTimes : null;
  for (const rows of byService.values()) {
    const ranked = [...rows].sort((left, right) => {
      if (left.sequence !== right.sequence) return left.sequence - right.sequence;
      if ((left.state === 'cancelled') !== (right.state === 'cancelled')) {
        return left.state === 'cancelled' ? -1 : 1;
      }
      return left.index - right.index;
    });
    const used = new Set<number>();
    // Admin cancellations can restore credit. Keep the cancelled record in
    // history, but don't let it displace a paid visit from the timeline.
    let surplus = sharedOccupied == null ? 0 : Math.max(0, ranked.length - sharedOccupied);
    const restored = new Set<number>();
    for (let i = ranked.length - 1; i >= 0 && surplus > 0; i--) {
      if (ranked[i].state === 'cancelled') {
        restored.add(ranked[i].index);
        surplus--;
      }
    }
    let skipped = 0;
    for (const row of ranked) {
      if (restored.has(row.index)) {
        skipped++;
        continue;
      }
      let number = Math.max(1, row.sequence - skipped);
      // Keep anomalous history visible, but never extend the purchased plan.
      if (shared && number > total) continue;
      if (used.has(number) && !shared) number = Math.max(...used) + 1;
      used.add(number);
      if (number > total) total = number;
      numberByFulfillment.set(row.index, number);
      const states = visitsByNumber.get(number) ?? [];
      states.push(row.state);
      visitsByNumber.set(number, states);
    }
  }

  const balances = sharedOccupied != null
    ? [{ limit: total, occupied: sharedOccupied }]
    : quotas.map(({ total: limit, occupied, key }) => ({
        limit,
        occupied: occupied == null ? null : Math.max(0, occupied, byService.get(key)?.length ?? 0),
      }));
  let completed = 0;
  let scheduled = 0;
  let available = 0;
  let next: number | null = null;
  let blocked = false;
  const rounds = Array.from({ length: total }, (_, index) => {
    const number = index + 1;
    const states = visitsByNumber.get(number) ?? [];
    const live = states.filter((value) => value !== 'cancelled');
    const cancelledOnly = states.length > 0 && live.length === 0;
    const open = !cancelledOnly && !(shared && live.length)
      && balances.some(({ limit, occupied }) => occupied != null && number > occupied && number <= limit);
    const reserved = balances.some(({ occupied, limit }) => occupied != null && number <= occupied && number <= limit);
    const waiting = live.some((value) => value === 'scheduled' || value === 'pending');
    if (!blocked && open && canSchedule && !waiting) {
      next ??= number;
      available += 1;
    }
    if (waiting) blocked = true;

    let state: PackageVisitState;
    if (cancelledOnly) state = 'cancelled';
    else if (live.length && open) state = 'partial';
    else if (live.length && live.every((value) => value === 'completed')) {
      state = 'completed';
      completed += 1;
    } else if (live.some((value) => value === 'scheduled' || value === 'completed')) {
      state = 'scheduled';
      scheduled += 1;
    } else if (live.length || (reserved && !open)) state = 'pending';
    else state = open && canSchedule ? 'available' : 'unavailable';

    return { number, state };
  });

  return { total, completed, scheduled, available, next, rounds, numberByFulfillment };
}
