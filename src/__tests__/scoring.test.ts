import { describe, expect, it } from 'vitest'
import {
  STAGE_BASE_SCORES,
  calculateStageScore,
  compareLeaderboardEntries,
  createStageTimer,
  formatDurationMmSs,
  getElapsedSeconds,
  pauseTimer,
  startOrResumeTimer,
} from '../engine/scoring.ts'

describe('Scoring & Active Timer Engine', () => {
  it('tracks active elapsed seconds while excluding paused durations', () => {
    let timer = createStageTimer()
    timer = startOrResumeTimer(timer, 10_000)
    expect(getElapsedSeconds(timer, 25_000)).toBe(15)

    // Pause at t=25s; idle gap until t=125s must be ignored
    timer = pauseTimer(timer, 25_000)
    expect(getElapsedSeconds(timer, 125_000)).toBe(15)

    // Resume at t=125s and check at t=140s -> 15 + 15 = 30s
    timer = startOrResumeTimer(timer, 125_000)
    expect(getElapsedSeconds(timer, 140_000)).toBe(30)
  })

  it('formats durations as mm:ss deterministically', () => {
    expect(formatDurationMmSs(0)).toBe('00:00')
    expect(formatDurationMmSs(65)).toBe('01:05')
    expect(formatDurationMmSs(600)).toBe('10:00')
  })

  it('computes scaled scores with precision, speed, Code Golf, and penalties with floor', () => {
    const perfectStage1 = calculateStageScore({
      stageOrder: 1,
      elapsedSeconds: 30,
      hintsUsed: 0,
      mistakes: 1, // within 1-mistake grace threshold
      precisionAchieved: true,
    })
    expect(perfectStage1.baseScore).toBe(STAGE_BASE_SCORES[1])
    expect(perfectStage1.mistakePenalty).toBe(0)
    expect(perfectStage1.precisionBonus).toBe(15)
    expect(perfectStage1.speedBonus).toBe(20)
    expect(perfectStage1.finalScore).toBe(135)

    const stage8Golf = calculateStageScore({
      stageOrder: 8,
      elapsedSeconds: 45,
      hintsUsed: 0,
      mistakes: 0,
      precisionAchieved: true,
      codeGolfBonus: true,
    })
    expect(stage8Golf.baseScore).toBe(300)
    expect(stage8Golf.golfBonus).toBe(75)
    expect(stage8Golf.finalScore).toBe(300 + 45 + 75 + 20)

    // Heavy penalties cannot drive a solved stage below its positive floor
    const heavyPenalty = calculateStageScore({
      stageOrder: 1,
      elapsedSeconds: 500,
      hintsUsed: 10,
      mistakes: 10,
      precisionAchieved: false,
    })
    expect(heavyPenalty.finalScore).toBe(35)
  })

  it('ranks leaderboard by highest totalScore DESC, tie-broken by shortest totalTimeSeconds ASC', () => {
    const entries = [
      {
        userId: 'u1',
        totalScore: 500,
        totalTimeSeconds: 200,
        completedCount: 4,
        updatedAtMs: 10,
      },
      {
        userId: 'u2',
        totalScore: 650,
        totalTimeSeconds: 300,
        completedCount: 5,
        updatedAtMs: 20,
      },
      {
        userId: 'u3',
        totalScore: 650,
        totalTimeSeconds: 180,
        completedCount: 5,
        updatedAtMs: 30,
      },
    ]

    const sorted = [...entries].sort(compareLeaderboardEntries)
    expect(sorted.map((e) => e.userId)).toEqual(['u3', 'u2', 'u1'])
  })
})
