import { Router } from 'express'
import type { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
import {
  compareLeaderboardEntries,
  formatDurationMmSs,
} from '../../../src/engine/scoring.ts'
import type { ServerConfig } from '../config.ts'
import {
  getAppSettings,
  recordAuditLog,
  updateAppSettings,
  type MajorCode,
} from '../db.ts'
import { sendError } from '../errors.ts'
import {
  requireAdminMiddleware,
  requireAuthMiddleware,
} from '../middleware/auth.ts'
import { escapeCsvCell } from '../security.ts'

const testFlagSchema = z.object({
  isTest: z.boolean(),
})

const cleanupSchema = z.object({
  confirm: z.literal('DELETE_TEST_USERS'),
})

const settingsPatchSchema = z.object({
  status: z.enum(['open', 'paused', 'ended']).optional(),
  notice: z.string().trim().max(240).optional(),
})

const resetProgressSchema = z.object({
  stageId: z.number().int().min(1).max(8).nullable().optional(),
})

interface AdminUserAggRow {
  readonly id: string
  readonly email: string
  readonly display_name: string
  readonly major: MajorCode | null
  readonly entry_year: number | null
  readonly role: 'user' | 'admin'
  readonly is_test: number
  readonly created_at: number
  readonly updated_at: number
  readonly completed_count: number
  readonly total_score: number
  readonly total_time_seconds: number
  readonly golf_instructions: number | null
}

export function createAdminRouter(deps: {
  readonly db: DatabaseSync
  readonly config: ServerConfig
  readonly nowProvider?: () => number
}): Router {
  const router = Router()
  const { db, config } = deps
  const nowProvider = deps.nowProvider ?? Date.now
  const isProd = config.nodeEnv === 'production'

  router.use(requireAuthMiddleware(db, isProd, nowProvider))
  router.use(requireAdminMiddleware)

  router.get('/stats', (req, res) => {
    const includeTest = req.query.includeTest === 'true'
    const baseUserWhere = includeTest
      ? "u.role != 'admin'"
      : "u.role != 'admin' AND u.is_test = 0"
    const joinStudentFilter = includeTest
      ? "u.role != 'admin'"
      : "u.role != 'admin' AND u.is_test = 0"

    const totalUsersRow = db
      .prepare(`SELECT COUNT(*) AS count FROM users u WHERE ${baseUserWhere}`)
      .get() as { readonly count: number }

    const testUsersRow = db
      .prepare(
        "SELECT COUNT(*) AS count FROM users WHERE role != 'admin' AND is_test = 1",
      )
      .get() as { readonly count: number }

    const activeUsersRow = db
      .prepare(`
        SELECT COUNT(DISTINCT a.user_id) AS count
        FROM stage_attempts a
        INNER JOIN users u ON u.id = a.user_id
        WHERE ${joinStudentFilter}
      `)
      .get() as { readonly count: number }

    const totalCompletionsRow = db
      .prepare(`
        SELECT COUNT(*) AS count
        FROM stage_completions c
        INNER JOIN users u ON u.id = c.user_id
        WHERE ${joinStudentFilter}
      `)
      .get() as { readonly count: number }

    const perStudentTotals = db
      .prepare(`
        SELECT
          COUNT(c.stage_id) AS completed_count,
          COALESCE(SUM(c.best_score), 0) AS total_score
        FROM users u
        LEFT JOIN stage_completions c ON c.user_id = u.id
        WHERE ${baseUserWhere}
        GROUP BY u.id
      `)
      .all() as unknown as {
      readonly completed_count: number
      readonly total_score: number
    }[]

    const eightOfEightCount = perStudentTotals.filter(
      (s) => s.completed_count === 8,
    ).length
    const averageScore =
      perStudentTotals.length > 0
        ? Math.round(
            (perStudentTotals.reduce((acc, s) => acc + s.total_score, 0) /
              perStudentTotals.length) *
              10,
          ) / 10
        : 0

    const funnelRows = db
      .prepare(`
        SELECT
          c.stage_id AS stage_id,
          COUNT(*) AS completion_count,
          AVG(c.best_time_seconds) AS avg_time_seconds,
          AVG(c.hint_count) AS avg_hints
        FROM stage_completions c
        INNER JOIN users u ON u.id = c.user_id
        WHERE ${joinStudentFilter}
        GROUP BY c.stage_id
      `)
      .all() as unknown as {
      readonly stage_id: number
      readonly completion_count: number
      readonly avg_time_seconds: number | null
      readonly avg_hints: number | null
    }[]

    const funnelMap = new Map(funnelRows.map((r) => [r.stage_id, r]))
    const stageFunnel = Array.from({ length: 8 }, (_, idx) => {
      const stageId = idx + 1
      const row = funnelMap.get(stageId)
      return {
        stageId,
        completionCount: row?.completion_count ?? 0,
        averageSolveTimeSeconds:
          row?.avg_time_seconds !== null && row?.avg_time_seconds !== undefined
            ? Math.round(row.avg_time_seconds)
            : 0,
        averageHints:
          row?.avg_hints !== null && row?.avg_hints !== undefined
            ? Math.round(row.avg_hints * 100) / 100
            : 0,
      }
    })

    const majorRows = db
      .prepare(`
        SELECT COALESCE(u.major, 'unspecified') AS major_key, COUNT(*) AS count
        FROM users u
        WHERE ${baseUserWhere}
        GROUP BY major_key
      `)
      .all() as unknown as { readonly major_key: string; readonly count: number }[]

    const majorDistribution: Record<string, number> = {
      ee: 0,
      ce: 0,
      other: 0,
      unspecified: 0,
    }
    for (const row of majorRows) {
      majorDistribution[row.major_key] = row.count
    }

    const settings = getAppSettings(db)

    res.status(200).json({
      includeTest,
      totalUsers: totalUsersRow.count,
      testUsersCount: testUsersRow.count,
      activeUsers: activeUsersRow.count,
      totalCompletions: totalCompletionsRow.count,
      eightOfEightCount,
      averageScore,
      competitionStatus: settings.status,
      competitionNotice: settings.notice,
      stageFunnel,
      majorDistribution,
    })
  })

  router.get('/settings', (_req, res) => {
    res.status(200).json(getAppSettings(db))
  })

  router.patch('/settings', (req, res) => {
    const parsed = settingsPatchSchema.safeParse(req.body)
    if (!parsed.success) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'تنظیمات مسابقه نامعتبر است (متن اعلان حداکثر ۲۴۰ کاراکتر).',
      )
      return
    }
    const now = nowProvider()
    const updated = updateAppSettings(db, parsed.data, now)
    recordAuditLog(db, {
      userId: req.auth!.user.id,
      action: 'admin.update_settings',
      targetType: 'app_settings',
      meta: { status: updated.status, noticeLength: updated.notice.length },
      ip: req.ip ?? null,
      nowMs: now,
    })
    res.status(200).json(updated)
  })

  router.get('/users', (req, res) => {
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : ''
    const major =
      typeof req.query.major === 'string' ? req.query.major : 'all'
    const onlyTest = req.query.onlyTest === 'true'
    const rawPage = typeof req.query.page === 'string' ? Number(req.query.page) : 1
    const rawPageSize =
      typeof req.query.pageSize === 'string' ? Number(req.query.pageSize) : 25

    const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1
    const pageSize =
      Number.isInteger(rawPageSize) && rawPageSize >= 1
        ? Math.min(100, rawPageSize)
        : 25
    const offset = (page - 1) * pageSize

    const where: string[] = ["u.role != 'admin'"]
    const params: (string | number)[] = []

    if (onlyTest) {
      where.push('u.is_test = 1')
    }
    if (major === 'ee' || major === 'ce' || major === 'other') {
      where.push('u.major = ?')
      params.push(major)
    } else if (major === 'unspecified') {
      where.push('u.major IS NULL')
    }
    if (search) {
      where.push('(u.email LIKE ? OR u.display_name LIKE ?)')
      const pattern = `%${search}%`
      params.push(pattern, pattern)
    }

    const whereSql = where.join(' AND ')
    const totalRow = db
      .prepare(`SELECT COUNT(*) AS count FROM users u WHERE ${whereSql}`)
      .get(...params) as { readonly count: number }

    const rows = db
      .prepare(`
        SELECT
          u.id,
          u.email,
          u.display_name,
          u.major,
          u.entry_year,
          u.role,
          u.is_test,
          u.created_at,
          u.updated_at,
          COUNT(c.stage_id) AS completed_count,
          COALESCE(SUM(c.best_score), 0) AS total_score,
          COALESCE(SUM(c.best_time_seconds), 0) AS total_time_seconds,
          MAX(CASE WHEN c.stage_id = 8 THEN c.golf_instructions ELSE NULL END) AS golf_instructions
        FROM users u
        LEFT JOIN stage_completions c ON c.user_id = u.id
        WHERE ${whereSql}
        GROUP BY u.id
        ORDER BY total_score DESC, total_time_seconds ASC, u.created_at DESC
        LIMIT ? OFFSET ?
      `)
      .all(...params, pageSize, offset) as unknown as AdminUserAggRow[]

    res.status(200).json({
      page,
      pageSize,
      total: totalRow.count,
      users: rows.map((u) => ({
        id: u.id,
        email: u.email,
        displayName: u.display_name,
        major: u.major,
        entryYear: u.entry_year,
        role: u.role,
        isTest: u.is_test === 1,
        completedCount: u.completed_count,
        totalScore: u.total_score,
        totalTimeSeconds: u.total_time_seconds,
        golfInstructions: u.golf_instructions,
        createdAtMs: u.created_at,
      })),
    })
  })

  router.get('/users/:id', (req, res) => {
    const targetId = String(req.params.id ?? '')
    const user = db
      .prepare(`
        SELECT id, email, display_name, major, entry_year, role, is_test, created_at, updated_at
        FROM users
        WHERE id = ? AND role != 'admin'
        LIMIT 1
      `)
      .get(targetId) as
      | {
          readonly id: string
          readonly email: string
          readonly display_name: string
          readonly major: MajorCode | null
          readonly entry_year: number | null
          readonly role: 'user' | 'admin'
          readonly is_test: number
          readonly created_at: number
          readonly updated_at: number
        }
      | undefined

    if (!user) {
      sendError(res, 404, 'NOT_FOUND', 'کاربر مورد نظر یافت نشد.')
      return
    }

    const now = nowProvider()
    const sessionRow = db
      .prepare(`
        SELECT COUNT(*) AS count
        FROM sessions
        WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
      `)
      .get(targetId, now) as { readonly count: number }

    const completions = db
      .prepare(`
        SELECT stage_id, best_score, best_time_seconds, hint_count, mistake_count,
               golf_instructions, golf_cycles, updated_at
        FROM stage_completions
        WHERE user_id = ?
        ORDER BY stage_id ASC
      `)
      .all(targetId) as unknown as {
      readonly stage_id: number
      readonly best_score: number
      readonly best_time_seconds: number
      readonly hint_count: number
      readonly mistake_count: number
      readonly golf_instructions: number | null
      readonly golf_cycles: number | null
      readonly updated_at: number
    }[]

    res.status(200).json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        major: user.major,
        entryYear: user.entry_year,
        role: user.role,
        isTest: user.is_test === 1,
        createdAtMs: user.created_at,
        updatedAtMs: user.updated_at,
      },
      activeSessionCount: sessionRow.count,
      completions: completions.map((c) => ({
        stageId: c.stage_id,
        bestScore: c.best_score,
        bestTimeSeconds: c.best_time_seconds,
        hintCount: c.hint_count,
        mistakeCount: c.mistake_count,
        golfInstructions: c.golf_instructions,
        golfCycles: c.golf_cycles,
        updatedAtMs: c.updated_at,
      })),
    })
  })

  router.post('/users/:id/reset-progress', (req, res) => {
    const parsed = resetProgressSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      sendError(res, 400, 'VALIDATION_ERROR', 'شمارهٔ مرحله نامعتبر است.')
      return
    }
    const targetId = String(req.params.id ?? '')
    const existing = db
      .prepare("SELECT id, email FROM users WHERE id = ? AND role != 'admin' LIMIT 1")
      .get(targetId) as { readonly id: string; readonly email: string } | undefined

    if (!existing) {
      sendError(res, 404, 'NOT_FOUND', 'کاربر مورد نظر یافت نشد.')
      return
    }

    const stageId = parsed.data.stageId ?? null
    if (stageId !== null) {
      db.prepare(
        'DELETE FROM stage_completions WHERE user_id = ? AND stage_id = ?',
      ).run(targetId, stageId)
      db.prepare(
        'DELETE FROM stage_attempts WHERE user_id = ? AND stage_id = ?',
      ).run(targetId, stageId)
    } else {
      db.prepare('DELETE FROM stage_completions WHERE user_id = ?').run(
        targetId,
      )
      db.prepare('DELETE FROM stage_attempts WHERE user_id = ?').run(targetId)
    }

    recordAuditLog(db, {
      userId: req.auth!.user.id,
      action: 'admin.reset_progress',
      targetType: 'user',
      targetId,
      meta: { targetEmail: existing.email, stageId: stageId ?? 'all' },
      ip: req.ip ?? null,
      nowMs: nowProvider(),
    })

    res.status(200).json({ ok: true, userId: targetId, stageId })
  })

  router.post('/users/:id/revoke-sessions', (req, res) => {
    const targetId = String(req.params.id ?? '')
    const existing = db
      .prepare("SELECT id, email FROM users WHERE id = ? AND role != 'admin' LIMIT 1")
      .get(targetId) as { readonly id: string; readonly email: string } | undefined

    if (!existing) {
      sendError(res, 404, 'NOT_FOUND', 'کاربر مورد نظر یافت نشد.')
      return
    }

    const now = nowProvider()
    const result = db
      .prepare(
        'UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL',
      )
      .run(now, targetId)

    const revokedCount = Number(result.changes)
    recordAuditLog(db, {
      userId: req.auth!.user.id,
      action: 'admin.revoke_sessions',
      targetType: 'user',
      targetId,
      meta: { targetEmail: existing.email, revokedCount },
      ip: req.ip ?? null,
      nowMs: now,
    })

    res.status(200).json({ ok: true, userId: targetId, revokedCount })
  })

  router.patch('/users/:id/test-flag', (req, res) => {
    const parsed = testFlagSchema.safeParse(req.body)
    if (!parsed.success) {
      sendError(res, 400, 'VALIDATION_ERROR', 'مقدار isTest باید بولین باشد.')
      return
    }
    const targetId = String(req.params.id ?? '')
    const existing = db
      .prepare("SELECT id FROM users WHERE id = ? AND role != 'admin' LIMIT 1")
      .get(targetId) as { readonly id: string } | undefined

    if (!existing) {
      sendError(res, 404, 'NOT_FOUND', 'کاربر مورد نظر یافت نشد.')
      return
    }

    const now = nowProvider()
    db.prepare('UPDATE users SET is_test = ?, updated_at = ? WHERE id = ?').run(
      parsed.data.isTest ? 1 : 0,
      now,
      targetId,
    )

    recordAuditLog(db, {
      userId: req.auth!.user.id,
      action: 'admin.set_test_flag',
      targetType: 'user',
      targetId,
      meta: { isTest: parsed.data.isTest },
      ip: req.ip ?? null,
      nowMs: now,
    })

    res.status(200).json({
      ok: true,
      id: targetId,
      isTest: parsed.data.isTest,
    })
  })

  router.delete('/users/:id', (req, res) => {
    const targetId = String(req.params.id ?? '')
    if (targetId === req.auth!.user.id) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'نمی‌توانید حساب مدیر فعال خودتان را حذف کنید.',
      )
      return
    }

    const existing = db
      .prepare("SELECT id, email FROM users WHERE id = ? AND role != 'admin' LIMIT 1")
      .get(targetId) as { readonly id: string; readonly email: string } | undefined

    if (!existing) {
      sendError(res, 404, 'NOT_FOUND', 'کاربر مورد نظر یافت نشد.')
      return
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(targetId)

    recordAuditLog(db, {
      userId: req.auth!.user.id,
      action: 'admin.delete_user',
      targetType: 'user',
      targetId,
      meta: { deletedEmail: existing.email },
      ip: req.ip ?? null,
      nowMs: nowProvider(),
    })

    res.status(200).json({ ok: true, deletedId: targetId })
  })

  router.post('/cleanup-test-users', (req, res) => {
    const parsed = cleanupSchema.safeParse(req.body)
    if (!parsed.success) {
      sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'برای حذف حساب‌های تستی، عبارت تأیید DELETE_TEST_USERS الزامی است.',
      )
      return
    }

    const result = db
      .prepare("DELETE FROM users WHERE is_test = 1 AND role != 'admin' AND id != ?")
      .run(req.auth!.user.id)

    const deletedCount = Number(result.changes)
    recordAuditLog(db, {
      userId: req.auth!.user.id,
      action: 'admin.cleanup_test_users',
      meta: { deletedCount },
      ip: req.ip ?? null,
      nowMs: nowProvider(),
    })

    res.status(200).json({ ok: true, deletedCount })
  })

  router.get('/audit-logs', (req, res) => {
    const rawLimit =
      typeof req.query.limit === 'string' ? Number(req.query.limit) : 50
    const limit =
      Number.isInteger(rawLimit) && rawLimit >= 1
        ? Math.min(100, rawLimit)
        : 50

    const rows = db
      .prepare(`
        SELECT
          l.id,
          l.user_id,
          u.email AS actor_email,
          l.action,
          l.target_type,
          l.target_id,
          l.meta_json,
          l.ip,
          l.created_at
        FROM audit_logs l
        LEFT JOIN users u ON u.id = l.user_id
        ORDER BY l.created_at DESC
        LIMIT ?
      `)
      .all(limit) as unknown as {
      readonly id: string
      readonly user_id: string | null
      readonly actor_email: string | null
      readonly action: string
      readonly target_type: string | null
      readonly target_id: string | null
      readonly meta_json: string | null
      readonly ip: string | null
      readonly created_at: number
    }[]

    res.status(200).json({
      logs: rows.map((r) => {
        let meta: Record<string, unknown> | null = null
        if (r.meta_json) {
          try {
            meta = JSON.parse(r.meta_json) as Record<string, unknown>
          } catch {
            meta = null
          }
        }
        return {
          id: r.id,
          userId: r.user_id,
          actorEmail: r.actor_email,
          action: r.action,
          targetType: r.target_type,
          targetId: r.target_id,
          meta,
          ip: r.ip,
          createdAtMs: r.created_at,
        }
      }),
    })
  })

  router.get('/export.csv', (req, res) => {
    const includeTest = req.query.includeTest === 'true'
    const whereSql = includeTest
      ? "u.role != 'admin'"
      : "u.role != 'admin' AND u.is_test = 0"

    const rows = db
      .prepare(`
        SELECT
          u.id,
          u.email,
          u.display_name,
          u.major,
          u.entry_year,
          u.role,
          u.is_test,
          u.created_at,
          u.updated_at,
          COUNT(c.stage_id) AS completed_count,
          COALESCE(SUM(c.best_score), 0) AS total_score,
          COALESCE(SUM(c.best_time_seconds), 0) AS total_time_seconds,
          MAX(CASE WHEN c.stage_id = 8 THEN c.golf_instructions ELSE NULL END) AS golf_instructions
        FROM users u
        LEFT JOIN stage_completions c ON c.user_id = u.id
        WHERE ${whereSql}
        GROUP BY u.id
      `)
      .all() as unknown as AdminUserAggRow[]

    const ranked = rows
      .map((r) => ({
        ...r,
        userId: r.id,
        totalScore: r.total_score,
        totalTimeSeconds: r.total_time_seconds,
        completedCount: r.completed_count,
        updatedAtMs: r.updated_at,
      }))
      .sort(compareLeaderboardEntries)

    const headers = [
      'Rank',
      'Display Name',
      'Email',
      'Major',
      'Entry Year',
      'Completed Stages',
      'Total Score',
      'Total Time (mm:ss)',
      'Total Time (sec)',
      'Golf Instructions',
      'Test Flag',
      'Registered At',
    ]

    const lines = [headers.map((h) => escapeCsvCell(h)).join(',')]
    ranked.forEach((row, index) => {
      const cells = [
        index + 1,
        row.display_name,
        row.email,
        row.major ?? '',
        row.entry_year ?? '',
        row.completed_count,
        row.total_score,
        formatDurationMmSs(row.total_time_seconds),
        row.total_time_seconds,
        row.golf_instructions ?? '',
        row.is_test === 1 ? 'YES' : 'NO',
        new Date(row.created_at).toISOString(),
      ]
      lines.push(cells.map((cell) => escapeCsvCell(cell)).join(','))
    })

    recordAuditLog(db, {
      userId: req.auth!.user.id,
      action: 'admin.export_csv',
      meta: { rowCount: ranked.length, includeTest },
      ip: req.ip ?? null,
      nowMs: nowProvider(),
    })

    const csvBody = `\uFEFF${lines.join('\r\n')}`
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="ieee-asmu-leaderboard.csv"',
    )
    res.status(200).send(csvBody)
  })

  return router
}
