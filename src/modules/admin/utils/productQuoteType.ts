export type QuoteTypeOption = {
  code: number
  nameI18n: Record<string, string>
}

export const FALLBACK_QUOTE_TYPES: QuoteTypeOption[] = [
  { code: 1, nameI18n: { zh: '附加项和SKU都要报价', en: 'Quote both SKU and add-ons' } },
  { code: 2, nameI18n: { zh: '只对附加项报价', en: 'Quote add-ons only' } },
  { code: 3, nameI18n: { zh: '只对SKU报价', en: 'Quote SKU only' } },
]

const KNOWN_QUOTE_TYPES = FALLBACK_QUOTE_TYPES.map((item) => item.code)

export function normalizeQuoteType(value: unknown) {
  const code = Number(value)
  return KNOWN_QUOTE_TYPES.includes(code) ? code : 1
}

export function parseQuoteTypes(payload: unknown): QuoteTypeOption[] {
  const source = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { data?: unknown })?.data)
      ? (payload as { data: unknown[] }).data
      : []
  const seen = new Set<number>()
  const options: QuoteTypeOption[] = []
  for (const item of source) {
    if (!item || typeof item !== 'object') continue
    const record = item as { code?: unknown; nameI18n?: unknown }
    const code = Number(record.code)
    if (!Number.isInteger(code) || code <= 0 || seen.has(code)) continue
    seen.add(code)
    const nameI18n = record.nameI18n && typeof record.nameI18n === 'object'
      ? record.nameI18n as Record<string, string>
      : {}
    options.push({ code, nameI18n })
  }
  return options
}

export function mergeQuoteTypeOptions(options: QuoteTypeOption[]) {
  const byCode = new Map(FALLBACK_QUOTE_TYPES.map((item) => [item.code, {
    code: item.code,
    nameI18n: { ...item.nameI18n },
  }]))
  options.forEach((item) => byCode.set(item.code, item))
  return [...byCode.values()].sort((left, right) => left.code - right.code)
}

export function fallbackQuoteTypeLabel(
  code: unknown,
  locale: string,
  options: QuoteTypeOption[] = FALLBACK_QUOTE_TYPES,
) {
  const normalized = normalizeQuoteType(code)
  const option = options.find((item) => item.code === normalized) || FALLBACK_QUOTE_TYPES[0]
  const lang = String(locale || '')
  const preferred = lang.startsWith('en')
    ? [option.nameI18n.en, option.nameI18n.zh]
    : [option.nameI18n.zh, option.nameI18n.en]
  return preferred.find((text) => typeof text === 'string' && text.trim()) || String(normalized)
}

export function unwrapProductDetail(payload: unknown) {
  if (!payload || typeof payload !== 'object') return {}
  const record = payload as { data?: unknown; spu?: unknown }
  if (record.data && typeof record.data === 'object') return record.data as Record<string, unknown>
  return record as Record<string, unknown>
}

export function quoteTypeFromProductDetail(payload: unknown) {
  const detail = unwrapProductDetail(payload)
  const spu = detail.spu && typeof detail.spu === 'object'
    ? detail.spu as { quoteType?: unknown }
    : {}
  return {
    quoteType: normalizeQuoteType(spu.quoteType ?? detail.quoteType),
    quoteTypeI18n: (detail.quoteTypeI18n && typeof detail.quoteTypeI18n === 'object'
      ? detail.quoteTypeI18n
      : null) as Record<string, string> | null,
  }
}
