export interface CodeGolfRecord {
  readonly instructions: number
  readonly cycles: number
}

export interface StageCompletionRecord {
  readonly stageOrder: number
  readonly score: number
  readonly elapsedSeconds: number
  readonly hintsUsed: number
  readonly mistakes: number
  readonly precisionBonus: boolean
  readonly completedAtMs: number
}

export interface PersistedProgress {
  readonly version: 1
  readonly completedStageIds: readonly string[]
  readonly activeStageId: string | null
  readonly missionsByStage: Readonly<Record<string, readonly string[]>>
  readonly stageRecords: Readonly<Record<string, StageCompletionRecord>>
  readonly codeGolfBest: CodeGolfRecord | null
  readonly cardUserName: string
}

const SOUND_KEY = 'ethw:sound:v1'
const GUEST_KEY = 'ethw:progress:guest:v1'

function progressKeyForUser(userId: string | null): string {
  if (!userId || userId === 'guest') {
    return GUEST_KEY
  }
  return `ethw:progress:user:${userId}:v1`
}

const DEFAULT_PROGRESS: PersistedProgress = {
  version: 1,
  completedStageIds: [],
  activeStageId: null,
  missionsByStage: {},
  stageRecords: {},
  codeGolfBest: null,
  cardUserName: '',
}

export function loadSoundPreference(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return true
    }
    const raw = window.localStorage.getItem(SOUND_KEY)
    return raw === null ? true : raw === 'true'
  } catch {
    return true
  }
}

export function saveSoundPreference(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return
    }
    window.localStorage.setItem(SOUND_KEY, enabled ? 'true' : 'false')
  } catch {
    // Ignore storage errors.
  }
}

export function loadProgressForUser(userId: string | null): PersistedProgress {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_PROGRESS
    }
    const raw = window.localStorage.getItem(progressKeyForUser(userId))
    if (!raw) {
      return DEFAULT_PROGRESS
    }
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_PROGRESS
    }
    const record = parsed as {
      completedStageIds?: unknown
      activeStageId?: unknown
      missionsByStage?: unknown
      stageRecords?: unknown
      codeGolfBest?: unknown
      cardUserName?: unknown
    }

    const completedStageIds = Array.isArray(record.completedStageIds)
      ? Array.from(
          new Set(
            record.completedStageIds.filter(
              (id): id is string => typeof id === 'string',
            ),
          ),
        )
      : []

    const missionsByStage: Record<string, readonly string[]> = {}
    if (
      typeof record.missionsByStage === 'object' &&
      record.missionsByStage !== null &&
      !Array.isArray(record.missionsByStage)
    ) {
      for (const [stageId, list] of Object.entries(
        record.missionsByStage as Record<string, unknown>,
      )) {
        if (Array.isArray(list)) {
          missionsByStage[stageId] = Array.from(
            new Set(list.filter((m): m is string => typeof m === 'string')),
          )
        }
      }
    }

    const stageRecords: Record<string, StageCompletionRecord> = {}
    if (
      typeof record.stageRecords === 'object' &&
      record.stageRecords !== null &&
      !Array.isArray(record.stageRecords)
    ) {
      for (const [stageId, entry] of Object.entries(
        record.stageRecords as Record<string, unknown>,
      )) {
        if (typeof entry === 'object' && entry !== null) {
          const r = entry as Partial<StageCompletionRecord>
          if (
            typeof r.stageOrder === 'number' &&
            typeof r.score === 'number' &&
            typeof r.elapsedSeconds === 'number'
          ) {
            stageRecords[stageId] = {
              stageOrder: r.stageOrder,
              score: r.score,
              elapsedSeconds: r.elapsedSeconds,
              hintsUsed: typeof r.hintsUsed === 'number' ? r.hintsUsed : 0,
              mistakes: typeof r.mistakes === 'number' ? r.mistakes : 0,
              precisionBonus: Boolean(r.precisionBonus),
              completedAtMs:
                typeof r.completedAtMs === 'number' ? r.completedAtMs : 0,
            }
          }
        }
      }
    }

    let codeGolfBest: CodeGolfRecord | null = null
    if (
      typeof record.codeGolfBest === 'object' &&
      record.codeGolfBest !== null &&
      !Array.isArray(record.codeGolfBest)
    ) {
      const golf = record.codeGolfBest as {
        instructions?: unknown
        cycles?: unknown
      }
      if (
        typeof golf.instructions === 'number' &&
        typeof golf.cycles === 'number' &&
        Number.isFinite(golf.instructions) &&
        Number.isFinite(golf.cycles)
      ) {
        codeGolfBest = {
          instructions: golf.instructions,
          cycles: golf.cycles,
        }
      }
    }

    return {
      version: 1,
      completedStageIds,
      activeStageId:
        typeof record.activeStageId === 'string' ? record.activeStageId : null,
      missionsByStage,
      stageRecords,
      codeGolfBest,
      cardUserName:
        typeof record.cardUserName === 'string' ? record.cardUserName : '',
    }
  } catch {
    return DEFAULT_PROGRESS
  }
}

export function saveProgressForUser(
  userId: string | null,
  progress: PersistedProgress,
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return
    }
    window.localStorage.setItem(
      progressKeyForUser(userId),
      JSON.stringify(progress),
    )
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function resetProgressForUser(userId: string | null): PersistedProgress {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(progressKeyForUser(userId))
    }
  } catch {
    // Ignore storage errors.
  }
  saveProgressForUser(userId, DEFAULT_PROGRESS)
  return DEFAULT_PROGRESS
}

export function mergeGuestStage1IntoUser(userId: string): PersistedProgress {
  const guest = loadProgressForUser('guest')
  const user = loadProgressForUser(userId)

  const guestHasStage1 = guest.completedStageIds.includes('stage-01')
  if (!guestHasStage1 && (guest.missionsByStage['stage-01']?.length ?? 0) === 0) {
    return user
  }

  const nextCompleted = guestHasStage1
    ? Array.from(new Set([...user.completedStageIds, 'stage-01']))
    : user.completedStageIds

  const guestMissions = guest.missionsByStage['stage-01'] ?? []
  const userMissions = user.missionsByStage['stage-01'] ?? []
  const mergedMissions = Array.from(new Set([...userMissions, ...guestMissions]))

  const guestRec = guest.stageRecords['stage-01']
  const userRec = user.stageRecords['stage-01']
  let nextStage1Rec = userRec
  if (
    guestRec &&
    (!userRec ||
      guestRec.score > userRec.score ||
      (guestRec.score === userRec.score &&
        guestRec.elapsedSeconds < userRec.elapsedSeconds))
  ) {
    nextStage1Rec = guestRec
  }

  const merged: PersistedProgress = {
    ...user,
    completedStageIds: nextCompleted,
    missionsByStage: {
      ...user.missionsByStage,
      'stage-01': mergedMissions,
    },
    stageRecords: nextStage1Rec
      ? { ...user.stageRecords, 'stage-01': nextStage1Rec }
      : user.stageRecords,
  }

  saveProgressForUser(userId, merged)
  return merged
}

export function markMissionCompletedInProgress(
  prev: PersistedProgress,
  stageId: string,
  missionId: string,
): PersistedProgress {
  const existing = prev.missionsByStage[stageId] ?? []
  if (existing.includes(missionId)) {
    return prev
  }
  return {
    ...prev,
    missionsByStage: {
      ...prev.missionsByStage,
      [stageId]: [...existing, missionId],
    },
  }
}

export function recordStageCompletionInProgress(
  prev: PersistedProgress,
  stageId: string,
  record: StageCompletionRecord,
): PersistedProgress {
  const nextCompleted = prev.completedStageIds.includes(stageId)
    ? prev.completedStageIds
    : [...prev.completedStageIds, stageId]

  const existing = prev.stageRecords[stageId]
  const isBetter =
    !existing ||
    record.score > existing.score ||
    (record.score === existing.score &&
      record.elapsedSeconds < existing.elapsedSeconds)

  return {
    ...prev,
    completedStageIds: nextCompleted,
    stageRecords: isBetter
      ? { ...prev.stageRecords, [stageId]: record }
      : prev.stageRecords,
  }
}

export function updateBestCodeGolfInProgress(
  prev: PersistedProgress,
  candidate: CodeGolfRecord,
): PersistedProgress {
  const current = prev.codeGolfBest
  const isBetter =
    !current ||
    candidate.instructions < current.instructions ||
    (candidate.instructions === current.instructions &&
      candidate.cycles < current.cycles)
  if (!isBetter) {
    return prev
  }
  return {
    ...prev,
    codeGolfBest: candidate,
  }
}

export function computeProgressTotals(progress: PersistedProgress): {
  readonly totalScore: number
  readonly totalTimeSeconds: number
  readonly completedCount: number
} {
  const records = Object.values(progress.stageRecords)
  return {
    totalScore: records.reduce((sum, r) => sum + r.score, 0),
    totalTimeSeconds: records.reduce((sum, r) => sum + r.elapsedSeconds, 0),
    completedCount: progress.completedStageIds.length,
  }
}
