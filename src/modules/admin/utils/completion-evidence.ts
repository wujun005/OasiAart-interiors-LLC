export type CompletionEvidenceGroup = {
  area: string
  photoUrls: string[]
  videoUrls: string[]
}

export const completionEvidenceLimits = {
  minGroups: 2,
  maxGroups: 10,
  maxFiles: 20,
  maxAreaLength: 100,
}

export const emptyCompletionEvidenceGroup = (): CompletionEvidenceGroup => ({
  area: "",
  photoUrls: [],
  videoUrls: [],
})

export function completionEvidencePayload(
  groups: CompletionEvidenceGroup[],
  requiresVideo: boolean,
): CompletionEvidenceGroup[] | null {
  const { minGroups, maxGroups, maxFiles, maxAreaLength } = completionEvidenceLimits
  if (groups.length < minGroups || groups.length > maxGroups) return null
  const areas = groups.map((group) => group.area.trim())
  if (areas.some((area) => !area || area.length > maxAreaLength)) return null
  if (new Set(areas.map((area) => area.replace(/\s+/g, " ").toLowerCase())).size !== areas.length) return null
  if (groups.some(({ photoUrls, videoUrls }) => requiresVideo
    ? photoUrls.length === 0
    : photoUrls.length + videoUrls.length === 0)) return null
  if (requiresVideo && !groups.some((group) => group.videoUrls.length > 0)) return null
  const files = groups.flatMap(({ photoUrls, videoUrls }) => [...photoUrls, ...videoUrls])
  if (files.length > maxFiles || new Set(files).size !== files.length) return null
  // areas is mapped one-to-one from this same list and validated above.
  return groups.map((group, index) => ({ ...group, area: areas[index]! }))
}

const evidenceUrls = (value: unknown): string[] => {
  if (!Array.isArray(value)) return []
  const urls = value
    .filter((item): item is string => typeof item === 'string')
    .map((url) => url.trim())
    .filter((url) => /^(?:https?:\/\/|\/(?!\/))/i.test(url))
  return [...new Set(urls)]
}

export function visibleCompletionEvidence(
  groups: unknown,
  media: unknown,
  legacyPhotos: unknown,
): CompletionEvidenceGroup[] {
  const makeSection = (value: unknown, label: boolean): CompletionEvidenceGroup[] => {
    if (value == null || typeof value !== 'object') return []
    const { area, photoUrls, videoUrls } = value as Record<string, unknown>
    const photos = evidenceUrls(photoUrls)
    const videos = evidenceUrls(videoUrls)
    if (!photos.length && !videos.length) return []
    return [{ area: label && typeof area === 'string' ? area.trim() : '', photoUrls: photos, videoUrls: videos }]
  }
  const flat = makeSection(media, false)
  if (flat.length) return flat
  const named = (Array.isArray(groups) ? groups : []).flatMap((group) => makeSection(group, true))
  if (named.length) return named
  return makeSection({ photoUrls: legacyPhotos }, false)
}
