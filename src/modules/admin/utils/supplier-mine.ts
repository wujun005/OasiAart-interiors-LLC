export type SupplierMineCountKey =
  | "newRequests"
  | "upcoming"
  | "inProgress"
  | "completed"

const COUNT_FIELDS: Record<SupplierMineCountKey, string> = {
  newRequests: "newOrderCount",
  upcoming: "upcomingOrderCount",
  inProgress: "inProgressOrderCount",
  completed: "completedOrderCount",
}

const countOf = (value: unknown) => {
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return value
  if (typeof value !== "string" || !value.trim()) return null
  const count = Number(value)
  return Number.isSafeInteger(count) && count >= 0 ? count : null
}

const positive = (value: unknown) => {
  const count = countOf(value)
  return count != null && count > 0 ? count : null
}

export type SchedulePinKind = "updated" | "cancelled" | "confirmed" | ""

/** Unread reschedules, cancelled visits, and newly dated package visits stay pinned until handled. */
export function schedulePinKind(row: {
  rescheduled?: unknown
  rescheduleRead?: unknown
  attentionKind?: unknown
  packageOrder?: unknown
  orderType?: unknown
  supplierStage?: unknown
  serviceDate?: unknown
  orderStatus?: unknown
} | null | undefined): SchedulePinKind {
  const stage = String(row?.supplierStage || "").toUpperCase()
  const unread = row?.rescheduled === true && row?.rescheduleRead !== true
  if (Number(row?.orderStatus) === 3) return ""
  if (unread && (row?.attentionKind === "cancel" || stage === "CANCELLED")) return "cancelled"
  if (stage === "CANCELLED") return ""
  if (unread) return "updated"
  if (
    isSupplierPackageOrder(row) &&
    stage === "NEW" &&
    String(row?.serviceDate || "").trim()
  ) {
    return "confirmed"
  }
  return ""
}

/** One cancelled visit stays a visit notice. A fully cancelled order is handled separately. */
export function supplierVisitNotice(
  row: {
    orderStatus?: unknown
    supplierStage?: unknown
    rescheduled?: unknown
    rescheduleRead?: unknown
    attentionKind?: unknown
    attentionSeq?: unknown
    seqNo?: unknown
  } | null | undefined,
  includeReadReschedule = false,
): { kind: "cancel" | "reschedule" | ""; seq: number | null } {
  const empty = { kind: "" as const, seq: null }
  if (!row || Number(row.orderStatus) === 3) return empty
  const stage = String(row.supplierStage || "").toUpperCase()
  const unread = row.rescheduled === true && row.rescheduleRead !== true
  const positive = (value: unknown) => {
    const seq = Number(value)
    return Number.isFinite(seq) && seq > 0 ? seq : null
  }
  if (row.attentionKind === "cancel" && (unread || stage === "CANCELLED") || stage === "CANCELLED") {
    return {
      kind: "cancel",
      seq: positive(row.attentionSeq) ?? (stage === "CANCELLED" ? positive(row.seqNo) : null),
    }
  }
  if (unread || (includeReadReschedule && row.rescheduled === true)) {
    return { kind: "reschedule", seq: null }
  }
  return empty
}

export type SupplierAppointmentVisit = {
  serviceDate?: unknown
  serviceTime?: unknown
  previousServiceDate?: unknown
  previousServiceTime?: unknown
}

export function supplierAppointmentTimes(visit: SupplierAppointmentVisit | null | undefined) {
  const appointment = (...parts: unknown[]) =>
    parts
      .map((part) => typeof part === "string" ? part.trim() : "")
      .filter((part) => part && part !== "—" && part !== "-")
      .join(", ")

  return {
    current: appointment(visit?.serviceDate, visit?.serviceTime),
    previous: appointment(visit?.previousServiceDate, visit?.previousServiceTime),
  }
}

export function supplierScheduleNotices(page: unknown) {
  const record = page && typeof page === "object" ? (page as Record<string, unknown>) : {}
  const list = record.scheduleNotices
  if (!Array.isArray(list)) return []
  return list
    .filter((item) => item && typeof item === "object")
    .slice(0, 8) as Array<Record<string, unknown>>
}

/** Counts stay on the page payload and do not follow the selected tab. */
export function supplierMineCounts(page: unknown) {
  const record = page && typeof page === "object" ? (page as Record<string, unknown>) : {}
  const summary =
    record.summary && typeof record.summary === "object"
      ? (record.summary as Record<string, unknown>)
      : {}
  const counts: Partial<Record<SupplierMineCountKey, number>> = {}
  for (const key of Object.keys(COUNT_FIELDS) as SupplierMineCountKey[]) {
    const count = countOf(record[COUNT_FIELDS[key]]) ?? countOf(summary[key])
    if (count != null) counts[key] = count
  }
  return counts
}

export function isSupplierPackageOrder(row: { packageOrder?: unknown; orderType?: unknown } | null | undefined) {
  return row?.packageOrder === true || Number(row?.orderType) === 2
}

type SupplierCustomerContact = {
  contactPhone?: unknown
  customerPhoneTail?: unknown
  orderType?: unknown
  packageOrder?: unknown
  fulfillmentId?: unknown
  orderStatus?: unknown
  serviceStatus?: unknown
  supplierStage?: unknown
  scheduleStatus?: unknown
  declinedHistory?: unknown
  completeTime?: unknown
  cancelTime?: unknown
}

function canContactCustomer(row: SupplierCustomerContact | null | undefined): row is SupplierCustomerContact {
  return !!row && positive(row.orderStatus) === 1 && [3, 1].includes(positive(row.serviceStatus) ?? 0)
    && !row.completeTime && !row.cancelTime && !row.declinedHistory
    && (row.scheduleStatus == null || positive(row.scheduleStatus) === 1)
    && (!isSupplierPackageOrder(row) || positive(row.fulfillmentId) != null)
    && (row.supplierStage == null || String(row.supplierStage).trim().toUpperCase() === "IN_PROGRESS")
}

/** Only the selected visit's top-level phone is callable. contactPhones belongs to the supplier. */
export function supplierCustomerPhone(row: SupplierCustomerContact | null | undefined) {
  if (!canContactCustomer(row)) return ""
  const phone = String(row.contactPhone ?? "").replace(/[\s().-]/g, "")
  return /^\+?\d{7,15}$/.test(phone) ? phone : ""
}

export function supplierCustomerPhoneTail(row: SupplierCustomerContact | null | undefined) {
  if (!canContactCustomer(row)) return ""
  const tail = String(row.customerPhoneTail ?? "").trim()
  return /^\d{4}$/.test(tail) ? tail : ""
}

const MATERIAL_HOUR_QUOTE_MODE = 2

const finiteNumber = (value: unknown) => {
  if (value == null || value === "") return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

/**
 * 普通订单，且服务报价方式是带材料/不带材料按人小时。
 * 套餐单、一口价、按人小时、按数量都不展示 ext 里的服务人数和服务时长。
 */
type MaterialHourOrder = {
  packageOrder?: unknown
  orderType?: unknown
  quoteMode?: unknown
  withMaterial?: unknown
  lines?: unknown
  staffCount?: unknown
  serviceHours?: unknown
}

const lineHasMaterialHourMode = (row: MaterialHourOrder) => {
  const lines = Array.isArray(row.lines) ? row.lines : []
  return lines.some((line) => {
    if (!line || typeof line !== "object") return false
    return Number((line as { quoteMode?: unknown }).quoteMode) === MATERIAL_HOUR_QUOTE_MODE
  })
}

export function showsMaterialHourWorkload(row: MaterialHourOrder | null | undefined) {
  if (!row || isSupplierPackageOrder(row)) return false
  const mode = finiteNumber(row.quoteMode)
  if (mode === MATERIAL_HOUR_QUOTE_MODE || lineHasMaterialHourMode(row)) return true
  // 平台订单详情目前不返回 quoteMode。withMaterial 只有「带材料/不带材料按人小时」会写成 true/false。
  return mode == null && typeof row.withMaterial === "boolean"
}

export function materialHourStaffCount(row: MaterialHourOrder | null | undefined) {
  if (!showsMaterialHourWorkload(row)) return null
  return finiteNumber(row?.staffCount)
}

export function materialHourServiceHours(row: MaterialHourOrder | null | undefined) {
  if (!showsMaterialHourWorkload(row)) return null
  return finiteNumber(row?.serviceHours)
}

/** Server order type: package visits are 2, ordinary bookings are 1. */
export function supplierOrderKind(row: { packageOrder?: unknown; orderType?: unknown } | null | undefined) {
  if (isSupplierPackageOrder(row)) return "package" as const
  if (row?.packageOrder === false || Number(row?.orderType) === 1) return "normal" as const
  return "" as const
}

/** Package visits carry seqNo (this visit) and totalTimes (this sub-service). */
export function packageVisitProgress(
  row: { packageOrder?: unknown; orderType?: unknown; seqNo?: unknown; totalTimes?: unknown } | null | undefined,
) {
  if (!isSupplierPackageOrder(row)) return null
  const seq = positive(row?.seqNo)
  const total = positive(row?.totalTimes)
  if (seq == null && total == null) return null
  return { seq, total }
}

/** Show visit instructions on the assigned, accepted in-progress visit only. */
export function activeSupplierPackageVisit(row: {
  packageOrder?: unknown
  orderType?: unknown
  fulfillmentId?: unknown
  orderStatus?: unknown
  serviceStatus?: unknown
  scheduleStatus?: unknown
  supplierStage?: unknown
  seqNo?: unknown
  totalTimes?: unknown
} | null | undefined) {
  if (!isSupplierPackageOrder(row) || positive(row?.fulfillmentId) == null
    || Number(row?.orderStatus) !== 1 || ![4, 3, 1].includes(Number(row?.serviceStatus))
    || Number(row?.scheduleStatus) === 2 || String(row?.supplierStage || "").toUpperCase() === "CANCELLED") {
    return null
  }
  const progress = packageVisitProgress(row)
  const seq = progress?.seq ?? null
  const total = progress?.total ?? null
  return {
    seq,
    total: total != null && (seq == null || total >= seq) ? total : null,
  }
}

const moneyAmount = (value: unknown) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (value == null) return null
  const text = String(value).trim()
  if (!text) return null
  const amount = Number(text)
  return Number.isFinite(amount) ? amount : null
}

export type SupplierQuoteRate = {
  key:
    | "admin.supplierOrders.rateWithMaterial"
    | "admin.supplierOrders.rateWithoutMaterial"
    | "admin.supplierOrders.rateStaffHour"
    | "admin.supplierOrders.rateQuantity"
  amount: number
}

/** Unit rates the assigned-order detail can show for the current quote mode. */
export function supplierQuoteRates(row: {
  quoteMode?: unknown
  unitPrice?: unknown
  unitPriceWithMaterial?: unknown
  unitPriceWithoutMaterial?: unknown
} | null | undefined): SupplierQuoteRate[] {
  const mode = Number(row?.quoteMode)
  const rates: SupplierQuoteRate[] = []
  const push = (key: SupplierQuoteRate["key"], value: unknown) => {
    const amount = moneyAmount(value)
    if (amount != null) rates.push({ key, amount })
  }
  if (mode === 2) {
    push("admin.supplierOrders.rateWithMaterial", row?.unitPriceWithMaterial)
    push("admin.supplierOrders.rateWithoutMaterial", row?.unitPriceWithoutMaterial)
  } else if (mode === 3) {
    push("admin.supplierOrders.rateStaffHour", row?.unitPrice)
  } else if (mode === 4) {
    push("admin.supplierOrders.rateQuantity", row?.unitPrice)
  }
  return rates
}

export function supplierSkuCode(row: { skuCode?: unknown } | null | undefined) {
  return String(row?.skuCode ?? "").trim()
}

export type SupplierAttachLine = {
  id: string
  name: unknown
  nameI18n: unknown
  unit: unknown
  unitI18n: unknown
  quantity: number
  addedAfterPay: boolean
  source: string
  sourceI18n: unknown
  addonPaymentId: string
  quotePrice: number | null
}

/** Attach rows from the supplier order detail, including prices added after payment. */
export function supplierAttachLines(row: { attaches?: unknown } | null | undefined): SupplierAttachLine[] {
  const attaches = Array.isArray(row?.attaches) ? row.attaches : []
  return attaches.flatMap((item, index) => {
    if (!item || typeof item !== "object") return []
    const record = item as Record<string, unknown>
    const quantity = Number(record.quantity)
    return [{
      id: `${record.attachValueId ?? "attach"}-${index}`,
      name: record.name,
      nameI18n: record.nameI18n,
      unit: record.unit,
      unitI18n: record.unitI18n,
      quantity: Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 1,
      addedAfterPay: record.addedAfterPay === true || record.source === "ADDON",
      source: String(record.source ?? "").trim(),
      sourceI18n: record.sourceI18n,
      addonPaymentId: String(record.addonPaymentId ?? "").trim(),
      quotePrice: moneyAmount(record.quotePrice),
    }]
  })
}

export type SupplierSkuLine = {
  id: string
  spuName: unknown
  spuNameI18n: unknown
  specs: unknown
  specDescription: unknown
  skuId: string
  skuCode: string
  spuCode: string
  quantity: number | null
  quoteMode: unknown
  quoteModeI18n: unknown
  quotePrice: number | null
  quoteAmount: number | null
  staffCount: number | null
  serviceHours: number | null
  unitPrice: unknown
  unitPriceWithMaterial: unknown
  unitPriceWithoutMaterial: unknown
  supplierFulfillRemark: string
}

const wholeNumber = (value: unknown) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}

const hasReadableSpecs = (row: { specs?: unknown; specDescription?: unknown; skuCode?: unknown } | null | undefined) => {
  if (supplierSpecSummary(row)) return true
  const specs = Array.isArray(row?.specs) ? row.specs : []
  return specs.some((spec) => {
    if (!spec || typeof spec !== "object") return false
    return Object.values(spec as Record<string, unknown>).some((value) => {
      if (typeof value === "string" && value.trim()) return true
      if (!value || typeof value !== "object") return false
      return Object.values(value as Record<string, unknown>).some((item) => typeof item === "string" && item.trim())
    })
  })
}

const fulfillRemark = (value: unknown) => String(value ?? "").trim().slice(0, 512)

/** Ordinary orders can have several SKUs. A package visit uses its selected SKU. */
export function supplierSkuLines(row: {
  lines?: unknown
  packageOrder?: unknown
  orderType?: unknown
  fulfillmentId?: unknown
  skuId?: unknown
  skuCode?: unknown
  spuCode?: unknown
  spuName?: unknown
  spuNameI18n?: unknown
  specs?: unknown
  specDescription?: unknown
  quantity?: unknown
  quoteMode?: unknown
  quoteModeI18n?: unknown
  quotePrice?: unknown
  quoteAmount?: unknown
  staffCount?: unknown
  serviceHours?: unknown
  unitPrice?: unknown
  unitPriceWithMaterial?: unknown
  unitPriceWithoutMaterial?: unknown
  supplierFulfillRemark?: unknown
} | null | undefined): SupplierSkuLine[] {
  const lines = Array.isArray(row?.lines) ? row.lines.filter((item) => item && typeof item === "object") : []
  const root = row?.skuId || row?.skuCode || row?.spuCode || row?.spuName ? [row] : []
  const visitSku = String(row?.skuId ?? "").trim()
  const packageVisit = isSupplierPackageOrder(row) && (visitSku !== "" || positive(row?.fulfillmentId) != null)
  const match = packageVisit && visitSku ? lines.find((line) => String(line.skuId ?? "").trim() === visitSku) : null
  let source = lines.length ? lines : root
  if (packageVisit) source = match ? [match] : root
  const mapped = source.map((item, index) => {
    const record = item as Record<string, unknown>
    return {
      id: `${record.skuId ?? record.skuCode ?? "sku"}-${index}`,
      spuName: record.spuName,
      spuNameI18n: record.spuNameI18n,
      specs: record.specs,
      specDescription: record.specDescription,
      skuId: String(record.skuId ?? "").trim(),
      skuCode: String(record.skuCode ?? "").trim(),
      spuCode: String(record.spuCode ?? "").trim(),
      quantity: wholeNumber(record.quantity),
      quoteMode: record.quoteMode,
      quoteModeI18n: record.quoteModeI18n,
      quotePrice: moneyAmount(record.quotePrice),
      quoteAmount: moneyAmount(record.quoteAmount),
      staffCount: wholeNumber(record.staffCount),
      serviceHours: wholeNumber(record.serviceHours),
      unitPrice: record.unitPrice,
      unitPriceWithMaterial: record.unitPriceWithMaterial,
      unitPriceWithoutMaterial: record.unitPriceWithoutMaterial,
      supplierFulfillRemark: fulfillRemark(record.supplierFulfillRemark),
    }
  })
  if (!packageVisit || !mapped.length) return mapped
  const [line] = mapped
  return [{
    ...line,
    spuName: row?.spuName || line.spuName,
    spuNameI18n: row?.spuNameI18n ?? line.spuNameI18n,
    quantity: positive(row?.quantity) ?? line.quantity,
    ...(hasReadableSpecs(row) ? { specs: row?.specs, specDescription: row?.specDescription } : {}),
    supplierFulfillRemark: fulfillRemark(row?.supplierFulfillRemark) || line.supplierFulfillRemark,
  }]
}

/** Notes the platform wrote on the SKUs in this visit. Package visits use the visit SKU. */
export function supplierFulfillRemarks(row: {
  lines?: unknown
  fulfillmentId?: unknown
  skuId?: unknown
  packageOrder?: unknown
  orderType?: unknown
  supplierFulfillRemark?: unknown
} | null | undefined) {
  const notes: string[] = []
  const push = (value: unknown) => {
    const text = fulfillRemark(value)
    if (text && !notes.includes(text)) notes.push(text)
  }
  if (isSupplierPackageOrder(row)) {
    push(row?.supplierFulfillRemark)
    if (notes.length) return notes
  }
  supplierSkuLines(row).forEach((line) => push(line.supplierFulfillRemark))
  if (!notes.length) push(row?.supplierFulfillRemark)
  return notes
}

export type SupplierOrderGroup = {
  key: string
  source: "INITIAL" | "ADDON"
  sourceI18n: unknown
  addonPaymentId: string
  skus: SupplierSkuLine[]
  attaches: SupplierAttachLine[]
}

const addonAttach = (item: SupplierAttachLine) => item.source === "ADDON" || item.addedAfterPay

/** Original order first, then each paid add-on order on its own. */
export function supplierOrderGroups(row: Parameters<typeof supplierSkuLines>[0] & { attaches?: unknown } | null | undefined): SupplierOrderGroup[] {
  const skus = supplierSkuLines(row)
  const attaches = supplierAttachLines(row)
  const groups: SupplierOrderGroup[] = []
  const initialAttaches = attaches.filter((item) => !addonAttach(item))
  if (skus.length || initialAttaches.length) {
    groups.push({
      key: "INITIAL",
      source: "INITIAL",
      sourceI18n: initialAttaches.find((item) => item.sourceI18n)?.sourceI18n,
      addonPaymentId: "",
      skus,
      attaches: initialAttaches,
    })
  }
  const addonGroups = new Map<string, SupplierOrderGroup>()
  attaches.forEach((item, index) => {
    if (!addonAttach(item)) return
    const key = item.addonPaymentId ? `ADDON-${item.addonPaymentId}` : `ADDON-${item.id}-${index}`
    const current = addonGroups.get(key)
    if (current) {
      current.attaches.push(item)
      return
    }
    addonGroups.set(key, {
      key,
      source: "ADDON",
      sourceI18n: item.sourceI18n,
      addonPaymentId: item.addonPaymentId,
      skus: [],
      attaches: [item],
    })
  })
  groups.push(...addonGroups.values())
  return groups
}

const specPart = (value: unknown) => {
  const text = String(value ?? "").trim()
  if (!text || text === "—") return ""
  return text
}

/** Camel-case catalog keys such as ApolloHomeSize are not labels a supplier can read. */
const internalSpecCode = (value: string) =>
  /^[A-Za-z][A-Za-z0-9]*$/.test(value) && /[a-z]/.test(value) && /[A-Z]/.test(value.slice(1))

const readableSpecPart = (value: unknown) => {
  const text = specPart(value)
  return internalSpecCode(text) ? "" : text
}

/** Supplier-facing spec text: keep the chosen values, and drop internal type codes. */
export function supplierSpecSummary(
  row: { specs?: unknown; specDescription?: unknown; skuCode?: unknown } | null | undefined,
  label: (i18n: unknown, plain: unknown) => unknown = (_i18n, plain) => plain,
) {
  const specs = Array.isArray(row?.specs) ? row.specs : []
  const lines = specs.flatMap((spec) => {
    if (!spec || typeof spec !== "object") return []
    const record = spec as Record<string, unknown>
    const text = [
      readableSpecPart(label(record.typeNameI18n, record.typeName)),
      readableSpecPart(label(record.valueNameI18n, record.valueName)),
    ].filter(Boolean).join(": ")
    return text ? [text] : []
  })
  if (lines.length) return lines.join("; ")
  const description = specPart(row?.specDescription)
  const skuCode = specPart(row?.skuCode)
  if (!description || description === skuCode) return ""
  if (/^[0-9a-f]{8}-[0-9a-f-]{13,}$/i.test(description)) return ""
  return description
    .split(/\s*;\s*/)
    .map((part) => {
      const index = part.indexOf(":")
      if (index <= 0) return readableSpecPart(part)
      const typeName = part.slice(0, index).trim()
      const valueName = part.slice(index + 1).trim()
      if (internalSpecCode(typeName)) return readableSpecPart(valueName)
      return [readableSpecPart(typeName), readableSpecPart(valueName)].filter(Boolean).join(": ")
    })
    .filter(Boolean)
    .join("; ")
}

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

/** What the supplier receives for one SKU line. */
export function supplierLineEarning(row: { quoteAmount?: unknown; quotePrice?: unknown } | null | undefined) {
  const amount = moneyAmount(row?.quoteAmount)
  if (amount != null) return amount
  return moneyAmount(row?.quotePrice)
}

/** What the supplier receives for one add-on, including its quantity. */
export function supplierAttachEarning(row: { quotePrice?: unknown; quantity?: unknown } | null | undefined) {
  const unit = moneyAmount(row?.quotePrice)
  if (unit == null) return null
  const quantity = Number(row?.quantity)
  const count = Number.isFinite(quantity) && quantity > 0 ? quantity : 1
  return roundMoney(unit * count)
}

type SupplierSettlementOrder = NonNullable<Parameters<typeof supplierOrderGroups>[0]> & {
  supplierSettlementAmount?: unknown
  settlementAmount?: unknown
  settlementItems?: unknown
  settlementVisits?: Array<{ fulfillmentId?: unknown; amountWithTax?: unknown } | null>
  packageDetail?: {
    fulfillmentList?: Array<{ id?: unknown; settlementAmountWithTax?: unknown; settlementItems?: unknown } | null>
  } | null
}

function settlementVisit(row: SupplierSettlementOrder) {
  const id = positive(row.fulfillmentId)
  const visits = row.packageDetail?.fulfillmentList
  if (id == null || !Array.isArray(visits)) return undefined
  return visits.find((visit) => positive(visit?.id) === id)
}

export function supplierHasSettlement(row: SupplierSettlementOrder | null | undefined) {
  return !!row && (isSupplierPackageOrder(row)
    || Object.prototype.hasOwnProperty.call(row, "supplierSettlementAmount")
    || Object.prototype.hasOwnProperty.call(row, "settlementAmount")
    || (Array.isArray(row.settlementItems) && row.settlementItems.length > 0))
}

/** Package root items cover all visits. Only the selected fulfillment's split belongs here. */
export function supplierSettlementLines(
  row: SupplierSettlementOrder | null | undefined,
  localize: (translations: unknown, plain: unknown) => string,
) {
  if (!row) return []
  const isPackage = isSupplierPackageOrder(row)
  const items = isPackage ? settlementVisit(row)?.settlementItems : row.settlementItems
  if (!Array.isArray(items) || !items.length) return []
  const attaches = Array.isArray(row.attaches) ? row.attaches : []
  const skus = supplierSkuLines(row)
  return items.flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const attach = item.lineType === "attach" && item.attachValueId != null
      ? attaches.find((entry) => String(entry?.attachValueId) === String(item.attachValueId))
      : undefined
    const sku = item.lineType === "sku"
      ? skus.find((entry) => entry.skuId === String(item.skuId)) ?? (skus.length === 1 ? skus[0] : undefined)
      : undefined
    const name = localize(item.nameI18n ?? attach?.nameI18n ?? sku?.spuNameI18n,
      item.name || attach?.name || sku?.spuName)
    const unit = localize(item.unitI18n ?? attach?.unitI18n, item.unit || attach?.unit)
    const count = positive(item.quantity) ?? positive(attach?.quantity)
    // The amount already includes the quantity. Older payloads may only include the tax-specific fields.
    const amount = isPackage
      ? moneyAmount(item.amountWithTax ?? item.amount ?? item.amountWithoutTax)
      : moneyAmount(item.amount ?? item.amountWithoutTax ?? item.amountWithTax)
    return [{
      name: name === "—" ? "" : name,
      quantity: count == null ? "" : unit && unit !== "—" ? `${count} ${unit}` : String(count),
      amount,
    }]
  })
}

/** Show the assigned visit's stored settlement for packages and the full supplier settlement otherwise. */
export function supplierOrderEarning(row: SupplierSettlementOrder | null | undefined) {
  if (!row) return null
  if (isSupplierPackageOrder(row)) {
    // The top-level amount may cover the whole package or reflect today's quote.
    const fulfillmentId = positive(row.fulfillmentId)
    if (fulfillmentId == null) return null
    const share = Array.isArray(row.settlementVisits)
      ? row.settlementVisits.find((visit) => positive(visit?.fulfillmentId) === fulfillmentId)
      : undefined
    if (share && Object.prototype.hasOwnProperty.call(share, "amountWithTax")) return moneyAmount(share.amountWithTax)
    return moneyAmount(settlementVisit(row)?.settlementAmountWithTax)
  }

  // The current API sends explicit null when the full amount is unavailable.
  if (Object.prototype.hasOwnProperty.call(row, "supplierSettlementAmount")) return moneyAmount(row.supplierSettlementAmount)
  if (Object.prototype.hasOwnProperty.call(row, "settlementAmount")) return moneyAmount(row.settlementAmount)
  if (Array.isArray(row.settlementItems) && row.settlementItems.length) {
    let cents = 0
    for (const item of row.settlementItems) {
      const amount = moneyAmount(item?.amount ?? item?.amountWithoutTax ?? item?.amountWithTax)
      if (amount == null) return null
      cents += Math.round(amount * 100)
    }
    return cents / 100
  }

  // Older order responses only carried the original and add-on quotes.
  const groups = supplierOrderGroups(row)
  let cents = 0
  let found = false
  groups.forEach((group) => {
    group.skus.forEach((sku) => {
      const amount = supplierLineEarning(sku)
      if (amount == null) return
      cents += Math.round(amount * 100)
      found = true
    })
    group.attaches.forEach((item) => {
      const amount = supplierAttachEarning(item)
      if (amount == null) return
      cents += Math.round(amount * 100)
      found = true
    })
  })
  if (found) return cents / 100
  return supplierLineEarning(row)
}
