import http from '@/modules/admin/utils/request';
import { serviceCatalogQuery } from '@/modules/admin/utils/supplierServiceCatalog';
import type { QuoteCompareRow } from '@/modules/admin/utils/supplierQuoteCompare';

export function onboardingPage(payload: Record<string, unknown> = {}) {
  return http.post('/api/supplier/onboarding/page', payload);
}

export function onboardingDetail(id: number | string) {
  return http.get(`/api/supplier/onboarding/detail/${id}`);
}

export function onboardingSave(payload: Record<string, unknown>) {
  return http.post('/api/supplier/onboarding/addOrUpdate', payload);
}

export function onboardingMine() {
  return http.get('/api/supplier/onboarding/mine');
}

export function onboardingResubmit(payload: Record<string, unknown>) {
  return http.post('/api/supplier/onboarding/resubmit', payload);
}

export function onboardingChangeStatus(payload: Record<string, unknown>) {
  return http.post('/api/supplier/onboarding/changeStatus', payload);
}

export function platformSupplierQuotePage(payload: Record<string, unknown>) {
  return http.post('/api/platform/supplierQuote/page', payload);
}

export function platformSupplierQuoteServices(supplierId: number | string) {
  return http.get('/api/platform/supplierQuote/services', { params: { supplierId } });
}

export function platformSupplierQuoteSkus(
  supplierId: number | string,
  spuId: number | string,
  packageId?: number | string,
) {
  const params: Record<string, number | string> = { supplierId, spuId }
  if (Number(packageId) > 0) params.packageId = packageId as number | string
  return http.get('/api/platform/supplierQuote/skus', { params });
}

export function platformQuotePriceSnapshots(params: {
  supplierId: number | string;
  spuId?: number | string;
  skuId?: number | string;
  attachValueId?: number | string;
}) {
  return http.get('/api/platform/supplierQuote/priceSnapshots', { params });
}

const COMPARE_PAGE_SIZE = 500;

type QuoteComparePage = {
  list: QuoteCompareRow[];
  total: number;
  totalPages: number;
};

const compareRecord = (value: unknown) => (
  value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
);

const compareRows = (value: unknown) => (
  Array.isArray(value) ? value as QuoteCompareRow[] : null
);

const comparePage = (payload: unknown): QuoteComparePage | null => {
  const record = compareRecord(payload);
  if (!record) return null;
  const nested = compareRecord(record.data);
  const body = nested && (Array.isArray(nested.list) || 'total' in nested || 'totalPages' in nested)
    ? nested
    : record;
  const list = compareRows(body.list);
  if (!list) return null;
  const total = Number(body.total);
  const pageSize = Number(body.pageSize);
  const totalPages = Number(body.totalPages);
  const safeTotal = Number.isFinite(total) && total >= 0 ? total : list.length;
  const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : COMPARE_PAGE_SIZE;
  return {
    list,
    total: safeTotal,
    totalPages: Number.isFinite(totalPages) && totalPages >= 0
      ? totalPages
      : Math.ceil(safeTotal / safePageSize),
  };
};

const unwrapQuoteCompare = (payload: unknown): QuoteCompareRow[] | QuoteComparePage => {
  const rows = compareRows(payload) ?? compareRows(compareRecord(payload)?.data);
  if (rows) return rows;
  return comparePage(payload) ?? [];
};

export async function supplierQuoteCompare(params: { spuId?: number; packageId?: number }): Promise<QuoteCompareRow[]> {
  const loadPage = async (pageNum: number) => unwrapQuoteCompare(await http.get('/api/platform/supplierQuote/compare', {
    params: { ...params, pageNum, pageSize: COMPARE_PAGE_SIZE },
  }));
  const first = await loadPage(1);
  if (Array.isArray(first) || first.totalPages <= 1 || first.list.length >= first.total) {
    return Array.isArray(first) ? first : first.list;
  }
  const rows = [...first.list];
  for (let pageNum = 2; pageNum <= first.totalPages && rows.length < first.total; pageNum += 1) {
    const next = await loadPage(pageNum);
    const list = Array.isArray(next) ? next : next.list;
    if (!list.length) break;
    rows.push(...list);
  }
  return rows;
}

export function platformSupplierQuoteReview(payload: Record<string, unknown>) {
  return http.post('/api/platform/supplierQuote/review', payload);
}

export type ReviewNoticeItem = {
  kind?: string
  bizId?: number
  supplierId?: number
  spuId?: number
  supplierNo?: string
  supplierName?: string
  title?: string
  titleEn?: string
  status?: number
  submitTime?: string
  reviewTime?: string
  reviewerName?: string
}

export async function platformReviewNoticeCount() {
  const raw = await http.get('/api/platform/reviewNotice/count') as {
    pendingCount?: number
    data?: { pendingCount?: number }
  }
  const body = raw && typeof raw === 'object' && raw.data && !Array.isArray(raw.data) ? raw.data : raw
  const count = Number(body?.pendingCount)
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

export async function platformReviewNotice() {
  const raw = await http.get('/api/platform/reviewNotice') as {
    pending?: ReviewNoticeItem[]
    records?: ReviewNoticeItem[]
    data?: { pending?: ReviewNoticeItem[]; records?: ReviewNoticeItem[] }
  }
  const board = raw && typeof raw === 'object' && raw.data && !Array.isArray(raw.data) ? raw.data : raw
  return {
    pending: Array.isArray(board?.pending) ? board.pending : [],
    records: Array.isArray(board?.records) ? board.records : [],
  }
}

export function serviceCatalog(supplierId?: number | string, packageService = false) {
  return http.get('/api/supplier/tools/services', {
    params: serviceCatalogQuery(supplierId, packageService),
  });
}

export function supplierShelfNotices(supplierId: number | string) {
  return http.get('/api/supplier/tools/services/shelfNotices', {
    params: { supplierId },
  });
}

export function acknowledgeSupplierShelfNotices(payload: { supplierId: number }) {
  return http.post('/api/supplier/tools/services/shelfNotices/ack', payload);
}

export function addSupplierServices(payload: {
  supplierId: number;
  services: Array<{ categoryId: number; items: Array<{ spuId: number }> }>;
}) {
  return http.post('/api/supplier/tools/services/add', payload);
}

export function removeSupplierService(payload: { supplierId: number; spuId: number }) {
  return http.post('/api/supplier/tools/services/remove', payload);
}

export function saveServiceContacts(payload: {
  supplierId: number;
  services: Array<{ spuId: number; workerCount?: number; contactPhones: string[] }>;
}) {
  return http.post('/api/supplier/tools/services/contacts', payload);
}

export function saveCategoryContacts(payload: {
  supplierId: number;
  categories: Array<{ categoryId: number; contactName: string; contactPhones: string[] }>;
}) {
  return http.post('/api/supplier/tools/categories/contacts', payload);
}

export function quoteList(supplierId: number | string) {
  return http.get('/api/supplier/tools/quotes', { params: { supplierId } });
}

export function saveQuoteDraft(payload: Record<string, unknown>) {
  return http.post('/api/supplier/tools/quotes/draft', payload);
}

export function supplierPackages(supplierId: number | string) {
  return http.get('/api/supplier/tools/packages', { params: { supplierId } });
}

export function unimportedSupplierPackages(supplierId: number | string) {
  return http.get('/api/supplier/tools/packages/unimported', { params: { supplierId } });
}

export function supplierPackageShelfNotices(supplierId: number | string) {
  return http.get('/api/supplier/tools/packages/shelfNotices', { params: { supplierId } });
}

export function acknowledgeSupplierPackageShelfNotices(supplierId: number) {
  return http.post('/api/supplier/tools/packages/shelfNotices/ack', { supplierId });
}

export function saveSupplierPackages(payload: {
  supplierId: number;
  packages: Array<{ categoryId: number; items: Array<{ packageId: number }> }>;
}) {
  return http.post('/api/supplier/tools/packages/save', payload);
}

export function supplierQuoteShowOptionPrice(spuId: number | string) {
  return http.get('/api/supplier/tools/quotes/showOptionPrice', { params: { spuId } });
}

export function supplierPackageQuotes(supplierId: number | string) {
  return http.get('/api/supplier/tools/packages/quotes', { params: { supplierId } });
}

export function savePackageQuoteDraft(payload: Record<string, unknown>) {
  return http.post('/api/supplier/tools/packages/quotes/draft', payload);
}

/** 勾选的服务 ID。空字符串表示不限制，由后端导出全部已加入的服务。 */
export function quoteSpuIdsParam(spuIds?: Array<number | string> | null) {
  const ids: number[] = [];
  const seen = new Set<number>();
  for (const value of spuIds ?? []) {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0 || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids.join(',');
}

export function exportQuoteSheet(spuIds?: Array<number | string> | null) {
  const spuIdText = quoteSpuIdsParam(spuIds);
  return http.get('/api/supplier/tools/quotes/export', {
    params: spuIdText ? { spuIds: spuIdText } : {},
    responseType: 'blob',
  });
}

export function importQuoteSheet(file: File) {
  const body = new FormData();
  body.append('file', file);
  return http.post('/api/supplier/tools/quotes/import', body);
}

export function submitQuote(payload: Record<string, unknown>) {
  return http.post('/api/supplier/tools/quotes/submit', payload);
}

export function applyQuotePriceChange(payload: { supplierId: number; spuId: number; reason: string }) {
  return http.post('/api/supplier/tools/quotes/priceChange/apply', payload);
}

export function reviewQuotePriceChange(payload: { supplierId: number; spuId: number; status: 2 | 3; rejectReason?: string }) {
  return http.post('/api/platform/supplierQuote/priceChange/review', payload);
}

export function exportPlatformQuoteSheet(supplierId: number, spuIds?: Array<number | string> | null) {
  const spuIdText = quoteSpuIdsParam(spuIds);
  return http.get('/api/platform/supplierQuote/quotes/export', {
    params: {
      supplierId,
      ...(spuIdText ? { spuIds: spuIdText } : {}),
    },
    responseType: 'blob',
  });
}

export function importPlatformQuoteSheet(supplierId: number, file: File) {
  const body = new FormData();
  body.append('supplierId', String(supplierId));
  body.append('file', file);
  return http.post('/api/platform/supplierQuote/quotes/import', body);
}

export interface SupplierQuoteImportLog {
  id?: number | string;
  supplierId?: number | string;
  supplierNo?: string;
  supplierName?: string;
  operatorId?: number | string;
  operatorName?: string;
  operatorType?: string;
  importBy?: string;
  importByI18n?: Record<string, string>;
  fileName?: string;
  fileUrl?: string;
  serviceCount?: number | string;
  skuCount?: number | string;
  skippedCount?: number | string;
  messages?: string[];
  error?: string;
  /** Already formatted in Dubai time by the server. */
  operateTime?: string;
  contentI18n?: Record<string, string>;
}

export async function listPlatformQuoteImports(supplierId: number): Promise<SupplierQuoteImportLog[]> {
  if (!Number.isSafeInteger(supplierId) || supplierId <= 0) throw new Error('Invalid supplier');
  const raw: unknown = await http.get('/api/platform/supplierQuote/quotes/imports', { params: { supplierId } });
  const envelope = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : null;
  const failedCode = envelope && 'code' in envelope && ![0, 200, '0', '200'].includes(envelope.code as number | string);
  if (envelope?.success === false || failedCode) {
    throw new Error(typeof envelope.message === 'string' && envelope.message.trim()
      ? envelope.message : 'Unable to load quote import history');
  }
  const rows = Array.isArray(raw) ? raw : envelope?.data;
  if (!Array.isArray(rows) || rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row))) {
    throw new Error('Invalid quote import history response');
  }
  return rows as SupplierQuoteImportLog[];
}

export function serviceAreaList(payload: Record<string, unknown> = { status: 1 }) {
  return http.post('/api/platform/serviceArea/list', payload);
}

export function serviceCommunityPage(payload: Record<string, unknown>) {
  return http.post('/api/platform/serviceArea/community/page', payload);
}

export function supplierOrderPage(payload: Record<string, unknown>) {
  return http.post('/api/orderHeader/supplier/page', payload);
}

export function supplierAssignedOrders(payload: Record<string, unknown> = {}) {
  return http.post('/api/orderHeader/supplier/mine', payload);
}

export function supplierAssignedOrderDetail(orderId: number, fulfillmentId?: number) {
  return http.get('/api/orderHeader/supplier/detail', {
    params: {
      orderId,
      ...(fulfillmentId ? { fulfillmentId } : {}),
    },
  });
}

export function supplierEventPage(payload: Record<string, unknown> = {}) {
  return http.post('/api/supplier/event/page', payload);
}

export function supplierEventSave(payload: Record<string, unknown>) {
  return http.post('/api/supplier/event/save', payload);
}

export function supplierEventDelete(id: number) {
  return http.post('/api/supplier/event/delete', { id });
}

export function supplierChangeAcceptDispatch(payload: { id: number; acceptDispatch: 0 | 1 }) {
  return http.post('/api/supplier/changeAcceptDispatch', payload);
}

/** Operational settings are independent of the immutable onboarding review snapshot. */
export function supplierOperationsMine() {
  return http.get('/api/supplier/operations/mine');
}

export function supplierCoverageSave(payload: { supplierId: number; areaIds: number[]; communityIds: number[] }) {
  return http.post('/api/supplier/operations/coverage/save', payload);
}

export function supplierChangeAcceptOrder(payload: { supplierId: number; spuId: number; acceptOrder: 0 | 1 }) {
  return http.post('/api/supplier/tools/services/changeAcceptOrder', payload);
}

export function supplierAccept(payload: { orderId: number; fulfillmentId?: number }) {
  return http.post('/api/orderHeader/supplier/accept', payload);
}

export function supplierReject(payload: { orderId: number; fulfillmentId?: number; rejectReason?: string }) {
  return http.post('/api/orderHeader/supplier/reject', payload);
}

export function assignOrderStaff(payload: { orderId: number; fulfillmentId?: number; staffUserIds: number[] }) {
  return http.post('/api/orderHeader/supplier/assignStaff', payload);
}

export function supplierDepart(payload: { orderId: number; fulfillmentId?: number }) {
  return http.post('/api/orderHeader/supplier/depart', payload);
}

export function supplierArrive(payload: { orderId: number; fulfillmentId?: number; photos?: string[]; remark?: string | null }) {
  return http.post('/api/orderHeader/supplier/arrive', payload);
}

export function supplierComplete(payload: {
  orderId: number
  fulfillmentId?: number
  completionEvidenceGroups: import('@/modules/admin/utils/completion-evidence').CompletionEvidenceGroup[]
  remark?: string | null
}) {
  return http.post('/api/orderHeader/supplier/complete', payload);
}

export function uploadCompletionEvidence(ids: { orderId: number; fulfillmentId?: number }, file: File) {
  const form = new FormData();
  form.append('orderId', String(ids.orderId));
  if (ids.fulfillmentId != null) form.append('fulfillmentId', String(ids.fulfillmentId));
  form.append('file', file);
  return http.post('/api/orderHeader/supplier/completionEvidence/upload', form, { timeout: 120_000 });
}

export function uploadFile(file: File, onProgress?: (percent: number) => void) {
  const formData = new FormData();
  formData.append('file', file);
  return http.post('/api/file/upload', formData, {
    timeout: 120_000,
    onUploadProgress: (event) => {
      if (!onProgress) return;
      const total = event.total || 0;
      onProgress(total > 0 ? Math.min(99, Math.round((event.loaded / total) * 100)) : 0);
    },
  });
}

export function supplierStaffPage(payload: { pageNum?: number; pageSize?: number; keyword?: string; supplierId?: number } = {}) {
  return http.post('/api/supplier/staff/page', payload);
}

export function saveSupplierStaff(payload: {
  id?: number;
  name: string;
  phone: string;
  email?: string;
  categoryIds?: number[];
}) {
  return http.post('/api/supplier/staff/save', payload);
}

export function updateSupplierStaffState(payload: { id: number; acceptJobs?: boolean; suspended?: boolean }) {
  return http.post('/api/supplier/staff/state', payload);
}

export function deleteSupplierStaff(ids: number[]) {
  return http.post('/api/supplier/staff/delete', { ids });
}

export function exportSupplierStaff() {
  return http.get('/api/supplier/staff/export', { responseType: 'blob' });
}

export function downloadSupplierStaffTemplate() {
  return http.get('/api/supplier/staff/template', { responseType: 'blob' });
}

export function importSupplierStaff(file: File) {
  const body = new FormData();
  body.append('file', file);
  return http.post('/api/supplier/staff/import', body);
}
