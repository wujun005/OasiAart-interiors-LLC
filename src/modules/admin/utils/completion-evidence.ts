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
  return groups.map((group, index) => ({ ...group, area: areas[index] }))
}
