export const positiveVisitCount = (value: unknown) => {
  if (typeof value !== 'number' && typeof value !== 'string') return 0
  const count = Number(value)
  return Number.isSafeInteger(count) && count > 0 ? count : 0
}

const namedVisitTotal = (source?: { packageName?: unknown; nameI18n?: Record<string, unknown> | null } | null) => {
  const names = [
    source?.packageName,
    ...Object.values(source?.nameI18n || {}),
  ].filter((name): name is string => typeof name === 'string' && name.trim().length > 0)
  const totals = names.flatMap((name) => {
    if (/\beach\b/i.test(name) || name.includes('各')) return []
    const matches = [...name.matchAll(/(\d+)\s*(?:visits?|次上门|次)/gi)].map((match) => Number(match[1]))
    return matches.length === 1 ? [matches[0]] : []
  }).filter((count) => count > 0)
  return totals.length && totals.every((count) => count === totals[0]) ? totals[0] : 0
}

/**
 * Current catalogs provide the shared visitNumber. For legacy packages use
 * the longest included service, then the title if only the sum of service
 * redemptions is available.
 */
export function packageVisitCount(source?: {
  visitNumber?: unknown
  redeemTimes?: unknown
  packageName?: unknown
  nameI18n?: Record<string, unknown> | null
  items?: Array<{ redeemTimes?: unknown } | null> | null
} | null) {
  const visits = positiveVisitCount(source?.visitNumber)
  if (visits) return visits
  const itemCounts = (Array.isArray(source?.items) ? source.items : [])
    .map((item) => positiveVisitCount(item?.redeemTimes))
    .filter((count) => count > 0)
  if (itemCounts.length) return Math.max(...itemCounts)
  const stored = positiveVisitCount(source?.redeemTimes)
  const named = namedVisitTotal(source)
  if (named > 0 && stored > named) return named
  return stored || named
}
