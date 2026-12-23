export const ACCEPT_STATUS_CODES = [0, 1, 2, 3, 4, 5, 6, 7] as const

export type OrderListTag = {
  code: string
  name: string
}

const finiteInt = (value: unknown): number | null => {
  if (value == null || value === '') return null
  const number = Number(value)
  return Number.isSafeInteger(number) ? number : null
}

export const parseAcceptStatus = (value: unknown): number | null => {
  const status = finiteInt(value)
  return status != null && status >= 0 && status <= 7 ? status : null
}

export const parsePackageTimes = (value: unknown): number | null => {
  const times = finiteInt(value)
  return times != null && times >= 0 ? times : null
}

export const parseOrderTags = (
  raw: unknown,
  nameOf: (map: Record<string, string> | undefined, fallback: string) => string,
): OrderListTag[] | null => {
  if (!Array.isArray(raw)) return null
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as { code?: unknown; name?: unknown; nameI18n?: Record<string, string> }
    const code = String(row.code || '').trim()
    if (!code) return []
    const fallback = String(row.name || '').trim() || code
    return [{ code, name: nameOf(row.nameI18n, fallback) }]
  })
}

export const orderTagsForDisplay = (
  tags: OrderListTag[] | null,
  urgent: boolean,
  urgentLabel: string,
): OrderListTag[] => {
  if (tags) return tags
  return urgent ? [{ code: 'URGENT', name: urgentLabel }] : []
}

export const hasUrgentTag = (tags: OrderListTag[]) => tags.some((tag) => tag.code === 'URGENT')

export const packageVisitLabel = (
  total: number | null,
  current: number | null,
  labels: { both: (current: number, total: number) => string; totalOnly: (total: number) => string },
) => {
  if (total == null) return ''
  if (current == null || current <= 0) return labels.totalOnly(total)
  return labels.both(current, total)
}
