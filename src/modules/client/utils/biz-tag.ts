import { pickContentText } from "@/modules/client/locales/supported"

export type BizTag = {
  id?: number | string
  name?: string
  nameI18n?: Record<string, string>
}

export function bizTagLabel(tag: BizTag, locale: string) {
  return pickContentText(tag?.nameI18n, locale, tag?.name || "")
}

export function bizTagLabels(tags: unknown, locale: string) {
  if (!Array.isArray(tags)) return []
  const seen = new Set<string>()
  const labels: string[] = []
  for (const tag of tags) {
    if (!tag || typeof tag !== "object") continue
    const label = bizTagLabel(tag as BizTag, locale)
    if (!label || seen.has(label)) continue
    seen.add(label)
    labels.push(label)
  }
  return labels
}
