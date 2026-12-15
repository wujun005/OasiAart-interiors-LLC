import { pickContentText } from "@/modules/client/locales/supported"
import type { OrderListRecord, RefundReasonRecord } from "@/modules/client/api"
import { customerPackageState, customerServiceStageLabel, serviceStage } from "@/modules/client/utils/customer-fulfillment"

const customerOrderCopy = {
  unpaid: {
    en: ["Unpaid", "Complete payment so we can arrange your service."],
    zh: ["未支付", "请先完成付款，我们会为您安排服务。"],
    ar: ["غير مدفوع", "أكمل الدفع لكي نتمكن من ترتيب الخدمة."],
  },
  arranging: {
    en: ["Arranging service", "Payment received. We are arranging your service professional."],
    zh: ["正在安排服务", "已收到付款，正在为您安排服务人员。"],
    ar: ["جارٍ ترتيب الخدمة", "تم استلام دفعتك. نعمل على ترتيب مختص لتقديم الخدمة."],
  },
  awaiting_acceptance: {
    en: ["Arranging service", "We are still arranging your service. Our support team will assist you shortly."],
    zh: ["正在安排服务", "我们仍在为您安排服务，客服团队将尽快协助您。"],
    ar: ["جارٍ ترتيب الخدمة", "ما زلنا نرتب خدمتك. سيساعدك فريق الدعم قريبًا."],
  },
  confirmed: {
    en: ["Confirmed", "Your booking is confirmed."],
    zh: ["已确认", "您的预约已确认。"],
    ar: ["مؤكد", "تم تأكيد حجزك."],
  },
  unable_to_fulfil: {
    en: ["Unable to fulfil", "We are unable to fulfil your booking. Our support team will contact you regarding rescheduling or a refund."],
    zh: ["无法安排服务", "目前无法为您安排这次服务，客服团队将联系您处理改期或退款。"],
    ar: ["تعذر تنفيذ الحجز", "تعذر علينا تنفيذ حجزك. سيتواصل معك فريق الدعم بشأن إعادة الجدولة أو استرداد المبلغ."],
  },
  package_active: {
    en: ["Package in progress", "View your package visits for the latest progress."],
    zh: ["套餐进行中", "可在下方查看每次上门的进度。"],
    ar: ["الباقة قيد التنفيذ", "راجع زيارات الباقة لمعرفة آخر المستجدات."],
  },
  package_completed: {
    en: ["Package completed", "This package has ended. You can review your visit history below."],
    zh: ["套餐已完成", "套餐已结束，可在下方查看每次上门的记录。"],
    ar: ["اكتملت الباقة", "انتهت الباقة. يمكنك مراجعة سجل الزيارات أدناه."],
  },
  package_expired: {
    en: ["Package expired", "The booking period for this package has ended."],
    zh: ["套餐已过期", "该套餐的预约有效期已结束。"],
    ar: ["انتهت صلاحية الباقة", "انتهت فترة حجز زيارات هذه الباقة."],
  },
  completed: {
    en: ["Completed", "This service has been completed. Thank you for choosing HourX."],
    zh: ["已完成", "本次服务已完成，感谢您选择 HourX。"],
    ar: ["مكتمل", "اكتملت هذه الخدمة. شكرًا لاختيارك HourX."],
  },
  cancelled: {
    en: ["Cancelled", "This booking has been cancelled."],
    zh: ["已取消", "本次预订已取消。"],
    ar: ["ملغى", "تم إلغاء هذا الحجز."],
  },
  refunding: {
    en: ["Refund processing", "Your refund is being processed."],
    zh: ["退款中", "您的退款正在处理。"],
    ar: ["جارٍ الاسترداد", "جارٍ معالجة استرداد المبلغ."],
  },
  refunded: {
    en: ["Refund sent", "Your refund has been issued."],
    zh: ["已退款", "您的退款已发出。"],
    ar: ["تم الاسترداد", "تم إصدار مبلغ الاسترداد."],
  },
  refund_failed: {
    en: ["Refund unsuccessful", "The refund could not be completed. Please contact support."],
    zh: ["退款失败", "退款处理失败，请联系客服协助。"],
    ar: ["فشل الاسترداد", "تعذر إكمال الاسترداد. يرجى التواصل مع الدعم."],
  },
  refund_unknown: {
    en: ["Refund status", "Please contact support for an update on your refund."],
    zh: ["退款状态", "请联系客服查询退款进度。"],
    ar: ["حالة الاسترداد", "يرجى التواصل مع الدعم لمعرفة حالة الاسترداد."],
  },
  refund_not_issued: {
    en: ["No refund issued", "No refund was issued for this booking."],
    zh: ["未退款", "本次预约未发出退款。"],
    ar: ["لم يُصدر استرداد", "لم يتم إصدار استرداد لهذا الحجز."],
  },
} as const

type CustomerOrderStatus = keyof typeof customerOrderCopy
const isPackageOrder = (order: OrderListRecord) =>
  order.packageOrder === true || Number(order.orderType) === 2 || order.packageId != null
  || order.packageView?.packageOrder === true || Number(order.packageView?.orderType) === 2 || order.packageView?.packageId != null

export function customerOrderStatusCopy(state: CustomerOrderStatus, locale: string) {
  const lang = locale.startsWith("ar") ? "ar" : locale.startsWith("zh") ? "zh" : "en"
  const [label, message] = customerOrderCopy[state][lang]
  return { state, label, message }
}

function customerOrderState(
  order: OrderListRecord,
  orderStatus: number | null,
): CustomerOrderStatus | null {
  switch (order.refundInfo?.status) {
    case "pending":
    case "issued": return "refunding"
    case "succeeded": return "refunded"
    case "failed": return "refund_failed"
    case "not_issued": return "refund_not_issued"
  }
  switch (orderStatus) {
    case 0: return "unpaid"
    case 1: {
      if (order.paymentStatus === 0 || order.paymentStatus === "0") return "unpaid"
      if (isPackageOrder(order)) return customerPackageState(order, orderStatus)
      switch (order.bookingFulfilmentStatus) {
        case "arranging":
        case "awaiting_acceptance":
        case "confirmed":
        case "unable_to_fulfil": return order.bookingFulfilmentStatus
      }
      const stage = serviceStage(order.supplierServiceStatus)
      if (stage !== undefined && stage !== 0) return "confirmed"
      if (stage === 0 || order.supplierAssigned === true) return "awaiting_acceptance"
      return "arranging"
    }
    case 2: return isPackageOrder(order) ? customerPackageState(order, orderStatus) : "completed"
    case 3: return "cancelled"
    case 4: return "refunding"
    case 5: return "refund_unknown"
    case 6: return "refund_failed"
    default: return null
  }
}

export function customerOrderStatus(
  order: OrderListRecord,
  orderStatus: number | null,
  locale: string,
) {
  const state = customerOrderState(order, orderStatus)
  if (!state) return null
  const status = customerOrderStatusCopy(state, locale)
  const hasServiceProgress = !isPackageOrder(order)
    && ["arranging", "awaiting_acceptance", "confirmed", "completed"].includes(state)
  const serviceStatus = hasServiceProgress ? serviceStage(order.supplierServiceStatus) : undefined
  const stage = serviceStatus !== undefined && state === "completed" ? 2 : serviceStatus
  return {
    ...status,
    stage,
    label: stage === undefined || stage === 0 ? status.label : customerServiceStageLabel(stage, locale),
  }
}

const otherArrangements = {
  en: "Made other arrangements",
  zh: "已另行安排",
  ar: "تم ترتيب الخدمة بطريقة أخرى",
}
const fallbackRefundReasons: RefundReasonRecord[] = [
  {
    code: "PLANS_CHANGED",
    nameI18n: { zh: "计划有变 / 不再需要", en: "Change of plans / no longer needed" },
    remarkRequired: false,
  },
  {
    code: "CHANGE_DATE_OR_TIME",
    nameI18n: { zh: "预约了错误的日期或时间", en: "Booked the wrong date or time" },
    remarkRequired: false,
  },
  { code: "SERVICE_PROVIDER_CONCERN", nameI18n: otherArrangements, remarkRequired: false },
  {
    code: "PRICE_CONCERN",
    nameI18n: { zh: "价格高于预期", en: "Price is higher than expected" },
    remarkRequired: false,
  },
  {
    code: "SERVICE_TIME_NO_LONGER_WORKS",
    nameI18n: { zh: "所选时间不再合适", en: "Selected time no longer works" },
    remarkRequired: false,
  },
  { code: "OTHER", nameI18n: { zh: "其他", en: "Other" }, remarkRequired: true },
]

export function customerCancellationReasonOptions(reasons: RefundReasonRecord[], locale: string) {
  const available = reasons.length ? reasons : fallbackRefundReasons
  return available.map(({ code, nameI18n, remarkRequired }) => ({
    value: code,
    label: pickContentText(code === "SERVICE_PROVIDER_CONCERN" ? otherArrangements : nameI18n, locale, code),
    remarkRequired,
  }))
}

type LocalizedText = Record<string, string> | undefined

const normalizeNamePart = (value: unknown) => {
  const normalized = String(value || "").trim()
  return normalized === "-" ? "" : normalized
}

export const formatContactName = (firstName?: string, lastName?: string) => {
  const first = normalizeNamePart(firstName)
  const last = normalizeNamePart(lastName)
  if (first && last && first.localeCompare(last, undefined, { sensitivity: "accent" }) === 0) {
    return first
  }
  return [first, last].filter(Boolean).join(" ")
}

export const splitContactName = (fullName: string) => {
  const value = normalizeNamePart(fullName).replace(/\s+/g, " ")
  const separatorIndex = value.lastIndexOf(" ")
  return {
    firstName: separatorIndex < 0 ? value : value.slice(0, separatorIndex),
    lastName: separatorIndex < 0 ? "" : value.slice(separatorIndex + 1),
  }
}

export type LocalizedSpecSelection = {
  specTypeName?: string
  specTypeNameI18n?: LocalizedText
  specValueName?: string
  specValueNameI18n?: LocalizedText
}

export type LocalizedAttachSelection = {
  attachTypeName?: string
  attachTypeNameI18n?: LocalizedText
  attachValueName?: string
  attachValueNameI18n?: LocalizedText
  unit?: string
  unitI18n?: LocalizedText
  quantity?: number | string
  source?: string
  sourceI18n?: LocalizedText
  addedAfterPay?: boolean
  unitPriceWithoutTax?: number | string | null
  unitPriceWithTax?: number | string | null
  amountWithoutTax?: number | string | null
  amountWithTax?: number | string | null
  taxAmount?: number | string | null
  attachValueId?: number | string
}

const pickLocalizedText = (
  values: LocalizedText,
  fallback: string,
  locale: string,
) => pickContentText(values, locale, fallback)

const scrubSpecUnits = (value: string) =>
  value
    .replace(/(\d+)\s*(?:居室|卧室|臥室|房间|房間)/g, (_, count) =>
      `${count} Bedroom${Number(count) === 1 ? "" : "s"}`,
    )
    .replace(/(\d+)\s*台/g, (_, count) =>
      `${count} Unit${Number(count) === 1 ? "" : "s"}`,
    )
    .replace(/(\d+)\s*(?:小时|小時)/g, (_, count) =>
      `${count} Hour${Number(count) === 1 ? "" : "s"}`,
    )
    .replace(/(\d+)\s*分钟/g, (_, count) => `${count} min`)
    .replace(/(\d+)\s*(?:人|位|technicians?|people|persons?)/gi, (_, count) =>
      `${count} Person${Number(count) === 1 ? "" : "s"}`,
    )
    .replace(/单身的|单身/g, "Single")

const normalizeEnglishType = (value: string) => {
  const trimmed = value.trim()
  const normalized = trimmed.toLowerCase()
  const labels: Record<string, string> = {
    房型: "Unit Types",
    户型: "Unit Types",
    家具配置: "Furnished / Unfurnished",
    家具: "Furnished / Unfurnished",
    数量: "Per Unit",
    服务数量: "Per Unit",
    服务时长: "Duration",
    时长: "Duration",
    服务人数: "Number of People",
    人数: "Number of People",
  }
  if (labels[trimmed]) return labels[trimmed]
  if (normalized === "unit type") return "Unit Types"
  return scrubSpecUnits(trimmed)
}

const normalizeChineseType = (value: string) => {
  const normalized = value.trim().toLowerCase()
  const labels: Record<string, string> = {
    "unit types": "房型",
    "unit type": "房型",
    "furnished / unfurnished": "家具配置",
    "furnished/unfurnished": "家具配置",
    "per unit": "数量",
    duration: "服务时长",
    "number of people": "服务人数",
  }
  return labels[normalized] || value.trim()
}

const normalizeEnglishValue = (value: string) => {
  const trimmed = value.trim()
  if (/^(不带家具|无家具|無家具|无家私|無家私)$/.test(trimmed)) {
    return "Unfurnished"
  }
  if (/^(带家具|有家具|帶家具|有家私)$/.test(trimmed)) return "Furnished"

  return scrubSpecUnits(trimmed)
}

const hasChineseText = (value: string) => /[\u4e00-\u9fff]/.test(value)

const typeRepeatsValue = (typeName: string, valueName: string) => {
  const type = typeName.trim().toLowerCase()
  const value = valueName.trim().toLowerCase()
  if (!type) return true
  return type === value || value.startsWith(`${type}:`) || value.startsWith(`${type} `)
}

const normalizeChineseValue = (value: string) => {
  const trimmed = value.trim()
  if (/^unfurnished$/i.test(trimmed)) return "不带家具"
  if (/^furnished$/i.test(trimmed)) return "带家具"

  return trimmed
    .replace(/(\d+)\s*bedrooms?/gi, "$1 居室")
    .replace(/(\d+)\s*units?/gi, "$1 台")
    .replace(/(\d+)\s*hours?/gi, "$1 小时")
    .replace(/(\d+)\s*(?:technicians?|people|persons?)/gi, "$1 人")
}

export const localizeOrderText = (
  values: LocalizedText,
  fallback: string | undefined,
  locale: string,
  kind: "type" | "value" = "value",
) => {
  const raw = pickLocalizedText(values, String(fallback || "").trim(), locale)
  if (!raw) return ""
  if (locale.startsWith("zh")) {
    return kind === "type" ? normalizeChineseType(raw) : normalizeChineseValue(raw)
  }
  return kind === "type" ? normalizeEnglishType(raw) : normalizeEnglishValue(raw)
}

export const formatOrderSpecs = (
  selections: LocalizedSpecSelection[] | undefined,
  locale: string,
) =>
  (Array.isArray(selections) ? selections : [])
    .map((selection) => {
      const typeName = localizeOrderText(
        selection.specTypeNameI18n,
        selection.specTypeName,
        locale,
        "type",
      )
      const valueName = localizeOrderText(
        selection.specValueNameI18n,
        selection.specValueName,
        locale,
      )
      if (!valueName) return ""
      const chinesePage = String(locale || "").toLowerCase().startsWith("zh")
      if (
        !chinesePage &&
        (!typeName ||
          typeRepeatsValue(typeName, valueName) ||
          (hasChineseText(typeName) && !hasChineseText(valueName)))
      ) {
        return valueName
      }
      return typeName ? `${typeName}: ${valueName}` : valueName
    })
    .filter(Boolean)
    .join(" · ")

export type OrderSummaryAttachLine = {
  id: string
  label: string
  quantity: number
  amount?: number
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value)

const asLocalizedText = (value: unknown): LocalizedText => {
  if (!isRecord(value)) return undefined
  const entries = Object.entries(value).filter(
    ([, text]) => typeof text === "string" && text.trim(),
  )
  if (!entries.length) return undefined
  return Object.fromEntries(entries.map(([key, text]) => [key, String(text).trim()]))
}

const roundOrderMoney = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100

export const readOrderSummaryAttachLines = (
  value: unknown,
  locale: string,
): OrderSummaryAttachLine[] => {
  if (!Array.isArray(value)) return []
  return value.flatMap((item, index) => {
    if (!isRecord(item)) return []
    const label = localizeOrderText(
      asLocalizedText(item.labelI18n) || asLocalizedText(item.attachValueNameI18n),
      String(item.label ?? item.attachValueName ?? "").trim(),
      locale,
    )
    if (!label) return []
    const unit = localizeOrderText(
      asLocalizedText(item.unitI18n),
      String(item.unit ?? "").trim(),
      locale,
    )
    const quantity = Math.max(0, Number(item.quantity ?? 1) || 0)
    if (quantity <= 0) return []
    const amountValue = Number(item.amount)
    const hasAmount =
      item.amount !== undefined &&
      item.amount !== null &&
      item.amount !== "" &&
      Number.isFinite(amountValue)
    return [{
      id: String(item.id ?? item.attachValueId ?? `${label}-${index}`),
      label: unit ? `${label} / ${unit}` : label,
      quantity,
      ...(hasAmount ? { amount: roundOrderMoney(amountValue) } : {}),
    }]
  })
}

export const orderLineSourceLabel = (
  item: {
    source?: unknown
    sourceI18n?: LocalizedText
    addedAfterPay?: unknown
  } | null | undefined,
  locale: string,
) => {
  const fromMap = localizeOrderText(item?.sourceI18n, "", locale)
  if (fromMap) return fromMap
  const addon = item?.source === "ADDON" || item?.addedAfterPay === true
  const initial = item?.source === "INITIAL"
  if (!addon && !initial) return ""
  const language = String(locale || "").toLowerCase()
  if (addon) {
    return language.startsWith("ar") ? "أُضيف بعد الدفع" : language.startsWith("zh") ? "支付后追加" : "Added after payment"
  }
  return language.startsWith("ar") ? "الطلب الأول" : language.startsWith("zh") ? "首次下单" : "Initial order"
}

const optionalOrderMoney = (value: unknown) => {
  if (value === undefined || value === null || value === "") return null
  const amount = Number(value)
  return Number.isFinite(amount) ? roundOrderMoney(amount) : null
}

export type PurchasedAttachLine = {
  id: string
  label: string
  typeName: string
  quantity: number
  unit: string
  source: string
  addon: boolean
  unitPriceWithoutTax: number | null
  unitPriceWithTax: number | null
  amountWithoutTax: number | null
  amountWithTax: number | null
  taxAmount: number | null
}

export const readPurchasedAttachLines = (
  selections: LocalizedAttachSelection[] | undefined,
  locale: string,
): PurchasedAttachLine[] =>
  (Array.isArray(selections) ? selections : []).flatMap((selection, index) => {
    const label = localizeOrderText(
      selection.attachValueNameI18n,
      selection.attachValueName,
      locale,
    )
    if (!label) return []
    const quantity = Math.max(0, Number(selection.quantity ?? 0) || 0)
    const source = orderLineSourceLabel(selection, locale)
    return [{
      id: `${selection.attachValueId ?? label}-${index}`,
      label,
      typeName: localizeOrderText(
        selection.attachTypeNameI18n,
        selection.attachTypeName,
        locale,
      ),
      quantity,
      unit: localizeOrderText(selection.unitI18n, selection.unit, locale),
      source,
      addon: selection.source === "ADDON" || selection.addedAfterPay === true,
      unitPriceWithoutTax: optionalOrderMoney(selection.unitPriceWithoutTax),
      unitPriceWithTax: optionalOrderMoney(selection.unitPriceWithTax),
      amountWithoutTax: optionalOrderMoney(selection.amountWithoutTax),
      amountWithTax: optionalOrderMoney(selection.amountWithTax),
      taxAmount: optionalOrderMoney(selection.taxAmount),
    }]
  })

const formatAttachMoney = (amount: number | null) =>
  amount == null ? "" : `AED ${amount.toFixed(2)}`

export const formatOrderAddOns = (
  selections: LocalizedAttachSelection[] | undefined,
  locale: string,
) =>
  readPurchasedAttachLines(selections, locale)
    .map((line) => {
      const labeled = line.unit ? `${line.label} / ${line.unit}` : line.label
      const base = line.quantity > 1 ? `${labeled} × ${line.quantity}` : labeled
      const named = !line.source
        ? base
        : String(locale || "").toLowerCase().startsWith("zh")
          ? `${base}（${line.source}）`
          : `${base} (${line.source})`
      const amount = formatAttachMoney(line.amountWithTax ?? line.amountWithoutTax)
      return amount ? `${named} · ${amount}` : named
    })
    .filter(Boolean)
    .join(" · ")
