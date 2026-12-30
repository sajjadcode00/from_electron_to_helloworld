export interface CodeGolfRecord {
  readonly instructions: number
  readonly cycles: number
}

export interface PersistedProgress {
  readonly version: 1
  readonly completedStageIds: readonly string[]
  readonly activeStageId: string | null
  readonly soundEnabled: boolean
  readonly missionsByStage: Readonly<Record<string, readonly string[]>>
  readonly codeGolfBest: CodeGolfRecord | null
  readonly cardUserName: string
}

const STORAGE_KEY = 'electron-to-hello-world:progress:v1'

const DEFAULT_PROGRESS: PersistedProgress = {
  version: 1,
  completedStageIds: [],
  activeStageId: null,
  soundEnabled: true,
  missionsByStage: {},
  codeGolfBest: null,
  cardUserName: '',
}

export function loadProgress(): PersistedProgress {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_PROGRESS
    }
    const raw = window.localStorage.getItem(STORAGE_KEY)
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
      soundEnabled?: unknown
      missionsByStage?: unknown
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
      soundEnabled:
        typeof record.soundEnabled === 'boolean' ? record.soundEnabled : true,
      missionsByStage,
      codeGolfBest,
      cardUserName:
        typeof record.cardUserName === 'string' ? record.cardUserName : '',
    }
  } catch {
    return DEFAULT_PROGRESS
  }
}

export function saveProgress(progress: PersistedProgress): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {
    // Ignore storage quota or private-mode restrictions in static client runtime.
  }
}

export function resetProgressStorage(): PersistedProgress {
  const current = loadProgress()
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors.
  }
  const next: PersistedProgress = {
    ...DEFAULT_PROGRESS,
    soundEnabled: current.soundEnabled,
  }
  saveProgress(next)
  return next
}

export function markStageCompletedInProgress(
  prev: PersistedProgress,
  stageId: string,
): PersistedProgress {
  if (prev.completedStageIds.includes(stageId)) {
    return prev
  }
  return {
    ...prev,
    completedStageIds: [...prev.completedStageIds, stageId],
  }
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
