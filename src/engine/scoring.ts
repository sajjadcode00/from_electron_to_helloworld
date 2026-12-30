/**
 * Pure TypeScript deterministic scoring and active-timer engine.
 * Zero React, DOM, or storage imports.
 */

export const STAGE_BASE_SCORES: Readonly<Record<number, number>> = {
  1: 100,
  2: 125,
  3: 160,
  4: 185,
  5: 215,
  6: 240,
  7: 270,
  8: 300,
}

export const HINT_PENALTY_POINTS = 15
export const MISTAKE_GRACE_COUNT = 1
export const MISTAKE_PENALTY_POINTS = 10
export const CODE_GOLF_BONUS_POINTS = 75

export interface StageTimerState {
  readonly startedAtMs: number | null
  readonly accumulatedMs: number
  readonly isPaused: boolean
}

export interface StageScoreInput {
  readonly stageOrder: number
  readonly elapsedSeconds: number
  readonly hintsUsed: number
  readonly mistakes: number
  readonly precisionAchieved: boolean
  readonly codeGolfBonus?: boolean
}

export interface StageScoreBreakdown {
  readonly stageOrder: number
  readonly baseScore: number
  readonly precisionBonus: number
  readonly golfBonus: number
  readonly speedBonus: number
  readonly hintPenalty: number
  readonly mistakePenalty: number
  readonly finalScore: number
  readonly elapsedSeconds: number
}

export interface LeaderboardRankable {
  readonly userId: string
  readonly totalScore: number
  readonly totalTimeSeconds: number
  readonly completedCount: number
  readonly updatedAtMs: number
}

export function createStageTimer(initialAccumulatedMs = 0): StageTimerState {
  return {
    startedAtMs: null,
    accumulatedMs: Math.max(0, initialAccumulatedMs),
    isPaused: true,
  }
}

export function startOrResumeTimer(
  timer: StageTimerState,
  nowMs: number,
): StageTimerState {
  if (!timer.isPaused && timer.startedAtMs !== null) {
    return timer
  }
  return {
    startedAtMs: nowMs,
    accumulatedMs: timer.accumulatedMs,
    isPaused: false,
  }
}

export function pauseTimer(
  timer: StageTimerState,
  nowMs: number,
): StageTimerState {
  if (timer.isPaused || timer.startedAtMs === null) {
    return {
      ...timer,
      startedAtMs: null,
      isPaused: true,
    }
  }
  const delta = Math.max(0, nowMs - timer.startedAtMs)
  return {
    startedAtMs: null,
    accumulatedMs: timer.accumulatedMs + delta,
    isPaused: true,
  }
}

export function getElapsedMs(timer: StageTimerState, nowMs: number): number {
  if (timer.isPaused || timer.startedAtMs === null) {
    return timer.accumulatedMs
  }
  return timer.accumulatedMs + Math.max(0, nowMs - timer.startedAtMs)
}

export function getElapsedSeconds(
  timer: StageTimerState,
  nowMs: number,
): number {
  return Math.floor(getElapsedMs(timer, nowMs) / 1000)
}

export function formatDurationMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

/**
 * Computes a deterministic score for completing a stage.
 * Guarantees a positive floor (`max(25, round(base * 0.35))`) even if hints/mistakes accumulate.
 */
export function calculateStageScore(
  input: StageScoreInput,
): StageScoreBreakdown {
  const baseScore = STAGE_BASE_SCORES[input.stageOrder] ?? 100
  const safeSeconds = Math.max(0, Math.floor(input.elapsedSeconds))
  const safeHints = Math.max(0, Math.floor(input.hintsUsed))
  const safeMistakes = Math.max(0, Math.floor(input.mistakes))

  const hintPenalty = safeHints * HINT_PENALTY_POINTS
  const penalizedMistakes = Math.max(0, safeMistakes - MISTAKE_GRACE_COUNT)
  const mistakePenalty = penalizedMistakes * MISTAKE_PENALTY_POINTS

  const precisionBonus =
    safeHints === 0 || input.precisionAchieved
      ? Math.round(baseScore * 0.15)
      : 0

  const golfBonus =
    input.stageOrder === 8 && input.codeGolfBonus ? CODE_GOLF_BONUS_POINTS : 0

  const speedBonus = safeSeconds <= 60 ? 20 : safeSeconds <= 150 ? 10 : 0

  const minFloor = Math.max(25, Math.round(baseScore * 0.35))
  const rawScore =
    baseScore +
    precisionBonus +
    golfBonus +
    speedBonus -
    hintPenalty -
    mistakePenalty

  return {
    stageOrder: input.stageOrder,
    baseScore,
    precisionBonus,
    golfBonus,
    speedBonus,
    hintPenalty,
    mistakePenalty,
    finalScore: Math.max(minFloor, rawScore),
    elapsedSeconds: safeSeconds,
  }
}

/**
 * Deterministic leaderboard comparator:
 * 1. Highest `totalScore` DESC
 * 2. Shortest `totalTimeSeconds` ASC (tie-breaker)
 * 3. Highest `completedCount` DESC, then earliest `updatedAtMs` ASC
 */
export function compareLeaderboardEntries<T extends LeaderboardRankable>(
  a: T,
  b: T,
): number {
  if (b.totalScore !== a.totalScore) {
    return b.totalScore - a.totalScore
  }
  if (a.totalTimeSeconds !== b.totalTimeSeconds) {
    return a.totalTimeSeconds - b.totalTimeSeconds
  }
  if (b.completedCount !== a.completedCount) {
    return b.completedCount - a.completedCount
  }
  return a.updatedAtMs - b.updatedAtMs
}
