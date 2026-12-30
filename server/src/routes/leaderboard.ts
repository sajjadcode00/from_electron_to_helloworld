import { Router } from 'express'
import type { DatabaseSync } from 'node:sqlite'
import { compareLeaderboardEntries } from '../../../src/engine/scoring.ts'
import type { ServerConfig } from '../config.ts'
import type { MajorCode } from '../db.ts'
import { sendError } from '../errors.ts'
import { optionalAuthMiddleware } from '../middleware/auth.ts'
import { maskEmail } from '../security.ts'

interface AggregatedUserRow {
  readonly user_id: string
  readonly email: string
  readonly display_name: string
  readonly major: MajorCode | null
  readonly entry_year: number | null
  readonly completed_count: number
  readonly total_score: number
  readonly total_time_seconds: number
  readonly updated_at_ms: number
}

export interface FacultyComparisonRow {
  readonly major: MajorCode
  readonly labelFa: string
  readonly participantCount: number
  readonly activeParticipantCount: number
  readonly totalCompletedStages: number
  readonly averageScore: number
  readonly averageTimeSeconds: number
  readonly averageScorePerActivePlayer: number
}

function queryFacultyStats(db: DatabaseSync): readonly FacultyComparisonRow[] {
  const rows = db
    .prepare(`
      SELECT
        u.id AS user_id,
        u.major AS major,
        COUNT(c.stage_id) AS completed_count,
        COALESCE(SUM(c.best_score), 0) AS total_score,
        COALESCE(SUM(c.best_time_seconds), 0) AS total_time_seconds
      FROM users u
      LEFT JOIN stage_completions c ON c.user_id = u.id
      WHERE u.is_test = 0 AND u.role != 'admin' AND u.major IN ('ee', 'ce', 'other')
      GROUP BY u.id
    `)
    .all() as unknown as {
    readonly user_id: string
    readonly major: MajorCode
    readonly completed_count: number
    readonly total_score: number
    readonly total_time_seconds: number
  }[]

  const labels: Readonly<Record<MajorCode, string>> = {
    ee: 'مهندسی برق',
    ce: 'مهندسی کامپیوتر',
    other: 'سایر رشته‌ها',
  }

  return (['ee', 'ce', 'other'] as const).map((major) => {
    const group = rows.filter((r) => r.major === major)
    const active = group.filter((r) => r.completed_count > 0)
    const totalCompletedStages = group.reduce(
      (acc, r) => acc + r.completed_count,
      0,
    )
    const sumScore = group.reduce((acc, r) => acc + r.total_score, 0)
    const activeSumScore = active.reduce((acc, r) => acc + r.total_score, 0)
    const activeSumTime = active.reduce((acc, r) => acc + r.total_time_seconds, 0)

    return {
      major,
      labelFa: labels[major],
      participantCount: group.length,
      activeParticipantCount: active.length,
      totalCompletedStages,
      averageScore:
        group.length > 0 ? Math.round((sumScore / group.length) * 10) / 10 : 0,
      averageTimeSeconds:
        active.length > 0 ? Math.round(activeSumTime / active.length) : 0,
      averageScorePerActivePlayer:
        active.length > 0
          ? Math.round((activeSumScore / active.length) * 10) / 10
          : 0,
    }
  })
}

export function createLeaderboardRouter(deps: {
  readonly db: DatabaseSync
  readonly config: ServerConfig
  readonly nowProvider?: () => number
}): Router {
  const router = Router()
  const { db } = deps
  const optionalAuth = optionalAuthMiddleware(db, deps.nowProvider ?? Date.now)

  router.get('/', optionalAuth, (req, res) => {
    const rawMajor = typeof req.query.major === 'string' ? req.query.major : 'all'
    if (
      rawMajor !== 'all' &&
      rawMajor !== 'ee' &&
      rawMajor !== 'ce' &&
      rawMajor !== 'other'
    ) {
      sendError(res, 400, 'VALIDATION_ERROR', 'فیلتر رشته نامعتبر است.')
      return
    }

    const rawYear =
      typeof req.query.entryYear === 'string' ? req.query.entryYear : 'all'
    let parsedYear: number | null = null
    if (rawYear !== 'all') {
      const y = Number(rawYear)
      if (!Number.isInteger(y) || y < 1395 || y > 1410) {
        sendError(res, 400, 'VALIDATION_ERROR', 'فیلتر سال ورود نامعتبر است.')
        return
      }
      parsedYear = y
    }

    const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 50
    const limit =
      Number.isInteger(rawLimit) && rawLimit >= 1
        ? Math.min(100, rawLimit)
        : 50

    const whereClauses: string[] = ["u.is_test = 0", "u.role != 'admin'"]
    const params: (string | number)[] = []

    if (rawMajor !== 'all') {
      whereClauses.push('u.major = ?')
      params.push(rawMajor)
    }
    if (parsedYear !== null) {
      whereClauses.push('u.entry_year = ?')
      params.push(parsedYear)
    }

    const sql = `
      SELECT
        u.id AS user_id,
        u.email AS email,
        u.display_name AS display_name,
        u.major AS major,
        u.entry_year AS entry_year,
        COUNT(c.stage_id) AS completed_count,
        COALESCE(SUM(c.best_score), 0) AS total_score,
        COALESCE(SUM(c.best_time_seconds), 0) AS total_time_seconds,
        COALESCE(MAX(c.updated_at), u.updated_at) AS updated_at_ms
      FROM users u
      LEFT JOIN stage_completions c ON c.user_id = u.id
      WHERE ${whereClauses.join(' AND ')}
      GROUP BY u.id
    `

    const rows = db.prepare(sql).all(...params) as unknown as AggregatedUserRow[]
    const currentUserId = req.auth?.user.id

    const ranked = rows
      .map((row) => ({
        userId: row.user_id,
        displayName: row.display_name,
        maskedEmail: maskEmail(row.email),
        major: row.major,
        entryYear: row.entry_year,
        completedCount: row.completed_count,
        totalScore: row.total_score,
        totalTimeSeconds: row.total_time_seconds,
        updatedAtMs: row.updated_at_ms,
        isCurrentUser: currentUserId === row.user_id,
      }))
      .sort(compareLeaderboardEntries)
      .slice(0, limit)
      .map((entry, idx) => ({
        rank: idx + 1,
        ...entry,
      }))

    const faculties = queryFacultyStats(db)

    res.status(200).json({
      entries: ranked,
      faculties,
      filters: {
        major: rawMajor,
        entryYear: parsedYear ?? 'all',
        limit,
      },
    })
  })

  router.get('/faculties', (_req, res) => {
    res.status(200).json({
      faculties: queryFacultyStats(db),
    })
  })

  return router
}
