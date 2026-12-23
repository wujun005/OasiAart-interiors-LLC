import { getAvailableSelectTime } from '@/modules/client/api';

export interface PackageBookingTime {
  time: string;
  timeRange: number;
  available: boolean;
}

const normalizeTime = (time: string) => time.trim().replace(/[–—]/g, '-').replace(/\s+/g, '')
  .replace(/\b(\d):/g, '0$1:');
const isAvailable = (value: unknown) => value === true || value === 1 || value === '1';

export const dubaiCalendarDate = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dubai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

/** Last calendar day of a package, counting the start day. A 30-day package paid on 13 Dec ends on 11 Jan. */
export const packageValidityLastDate = (startDate: string, validDays: number) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate.trim());
  if (!match || !Number.isSafeInteger(validDays) || validDays < 1) return '';
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  date.setUTCDate(date.getUTCDate() + validDays - 1);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const packageDeadlineDate = (validUntil?: string) => {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(validUntil?.trim() ?? '');
  return match?.[1] ?? '';
};

/** Offer only slots available for every included service. Any failed lookup fails closed. */
export const loadPackageBookingTimes = async (
  spuIds: string[],
  serviceDate: string,
  orderNo?: string,
  packageId?: string,
  fulfillmentNo?: string,
): Promise<PackageBookingTime[]> => {
  const ids = [...new Set(spuIds)].sort();
  if (!ids.length || ids.some((id) => !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)))) {
    throw new Error('Invalid package services');
  }
  const purchasedOrderNo = orderNo?.trim() ?? '';
  const purchasedPackageId = packageId?.trim() ?? '';
  const visitNo = fulfillmentNo?.trim() ?? '';
  const results = await Promise.all(ids.map((spuId) => getAvailableSelectTime({
    spuId: Number(spuId),
    serviceTime: serviceDate,
    ...(purchasedOrderNo ? { orderNo: purchasedOrderNo } : {}),
    ...(purchasedPackageId ? { packageId: Number(purchasedPackageId) } : {}),
    ...(visitNo ? { fulfillmentNo: visitNo } : {}),
  })));
  const slots = results.map((rows) => {
    if (!Array.isArray(rows)) throw new Error('Unable to load package availability');
    const values = new Map<string, PackageBookingTime>();
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const time = typeof row.time === 'string' ? row.time.trim() : '';
      const timeRange = Number(row.timeRange);
      if (!time || !Number.isSafeInteger(timeRange) || timeRange <= 0) continue;
      const key = `${timeRange}:${normalizeTime(time)}`;
      // Some API versions return both spellings. Neither may override a closed slot.
      const flags = [row.avaiable, row.available].filter(flag => flag != null);
      const available = flags.length > 0 && flags.every(isAvailable);
      const previous = values.get(key);
      values.set(key, { time, timeRange, available: available && (previous?.available ?? true) });
    }
    return values;
  });
  return [...slots[0]!.entries()].filter(([key, slot]) => slot.available && slots.every((map) => map.get(key)?.available))
    .map(([, slot]) => slot);
};
