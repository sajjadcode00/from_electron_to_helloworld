import crypto from 'node:crypto'
import { Router, type RequestHandler } from 'express'
import type { DatabaseSync } from 'node:sqlite'
import { calculateStageScore } from '../../../src/engine/scoring.ts'
import type { ServerConfig } from '../config.ts'
import { getAppSettings } from '../db.ts'
import { sendError } from '../errors.ts'
import { requireAuthMiddleware } from '../middleware/auth.ts'
import { validateStageSubmission } from '../stageValidator.ts'

interface AttemptRow {
  readonly id: string
  readonly user_id: string
  readonly stage_id: number
  readonly started_at: number
  readonly paused_ms: number
  readonly hint_count: number
  readonly mistake_count: number
  readonly completed_at: number | null
  readonly status: 'active' | 'completed'
}

interface CompletionRow {
  readonly stage_id: number
  readonly best_score: number
  readonly best_time_seconds: number
  readonly hint_count: number
  readonly mistake_count: number
  readonly golf_instructions: number | null
  readonly golf_cycles: number | null
  readonly first_completed_at: number
  readonly updated_at: number
}

function parseStageId(raw: string | string[] | undefined): number | null {
  const str = Array.isArray(raw) ? raw[0] : raw
  if (!str) {
    return null
  }
  const n = Number(str)
  if (!Number.isInteger(n) || n < 1 || n > 8) {
    return null
  }
  return n
}

function findOrCreateActiveAttempt(
  db: DatabaseSync,
  userId: string,
  stageId: number,
  nowMs: number,
): AttemptRow {
  const existing = db
    .prepare(`
      SELECT * FROM stage_attempts
      WHERE user_id = ? AND stage_id = ? AND status = 'active'
      ORDER BY started_at DESC
      LIMIT 1
    `)
    .get(userId, stageId) as AttemptRow | undefined

  if (existing) {
    return existing
  }

  const id = crypto.randomUUID()
  db.prepare(`
    INSERT INTO stage_attempts (
      id, user_id, stage_id, started_at, paused_ms, hint_count, mistake_count, completed_at, status
    ) VALUES (?, ?, ?, ?, 0, 0, 0, NULL, 'active')
  `).run(id, userId, stageId, nowMs)

  return {
    id,
    user_id: userId,
    stage_id: stageId,
    started_at: nowMs,
    paused_ms: 0,
    hint_count: 0,
    mistake_count: 0,
    completed_at: null,
    status: 'active',
  }
}

export function createStagesRouter(deps: {
  readonly db: DatabaseSync
  readonly config: ServerConfig
  readonly submitLimiter: RequestHandler
  readonly nowProvider?: () => number
}): { readonly stagesRouter: Router; readonly progressRouter: Router } {
  const { db, config, submitLimiter } = deps
  const nowProvider = deps.nowProvider ?? Date.now
  const isProd = config.nodeEnv === 'production'
  const requireAuth = requireAuthMiddleware(db, isProd, nowProvider)

  const stagesRouter = Router()
  const progressRouter = Router()

  stagesRouter.use(requireAuth)
  stagesRouter.use((req, res, next) => {
    if (req.auth?.user.role === 'admin') {
      sendError(
        res,
        403,
        'FORBIDDEN',
        'حساب مدیریت فقط برای ادارهٔ سامانه است و امکان شرکت در مسابقه را ندارد.',
      )
      return
    }
    next()
  })
  progressRouter.use(requireAuth)

  stagesRouter.post('/:stageId/start', (req, res) => {
    const stageId = parseStageId(req.params.stageId)
    if (stageId === null) {
      sendError(res, 400, 'VALIDATION_ERROR', 'شمارهٔ مرحله باید بین ۱ تا ۸ باشد.')
      return
    }
    const now = nowProvider()
    const attempt = findOrCreateActiveAttempt(db, req.auth!.user.id, stageId, now)
    res.status(200).json({
      attemptId: attempt.id,
      stageId,
      startedAtMs: attempt.started_at,
      hintCount: attempt.hint_count,
      mistakeCount: attempt.mistake_count,
    })
  })

  stagesRouter.post('/:stageId/hint', submitLimiter, (req, res) => {
    const stageId = parseStageId(req.params.stageId)
    if (stageId === null) {
      sendError(res, 400, 'VALIDATION_ERROR', 'شمارهٔ مرحله باید بین ۱ تا ۸ باشد.')
      return
    }
    const now = nowProvider()
    const attempt = findOrCreateActiveAttempt(db, req.auth!.user.id, stageId, now)
    const nextHintCount = attempt.hint_count + 1

    db.prepare('UPDATE stage_attempts SET hint_count = ? WHERE id = ?').run(
      nextHintCount,
      attempt.id,
    )

    res.status(200).json({
      attemptId: attempt.id,
      stageId,
      hintCount: nextHintCount,
    })
  })

  stagesRouter.post('/:stageId/submit', submitLimiter, (req, res) => {
    const settings = getAppSettings(db)
    if (settings.status === 'paused') {
      sendError(
        res,
        403,
        'COMPETITION_PAUSED',
        'مسابقه موقتاً متوقف شده است؛ ثبت پاسخ جدید در حال حاضر امکان‌پذیر نیست.',
      )
      return
    }
    if (settings.status === 'ended') {
      sendError(
        res,
        403,
        'COMPETITION_ENDED',
        'زمان مسابقه به پایان رسیده است؛ جدول امتیازات همچنان قابل مشاهده است.',
      )
      return
    }

    const stageId = parseStageId(req.params.stageId)
    if (stageId === null) {
      sendError(res, 400, 'VALIDATION_ERROR', 'شمارهٔ مرحله باید بین ۱ تا ۸ باشد.')
      return
    }

    const now = nowProvider()
    const userId = req.auth!.user.id
    const attempt = findOrCreateActiveAttempt(db, userId, stageId, now)

    const validation = validateStageSubmission(stageId, req.body)
    if (!validation.ok) {
      const nextMistakes = attempt.mistake_count + 1
      db.prepare('UPDATE stage_attempts SET mistake_count = ? WHERE id = ?').run(
        nextMistakes,
        attempt.id,
      )
      res.status(422).json({
        error: validation.errorFa ?? 'پاسخ ارسالی صحیح نیست.',
        code: 'INVALID_SOLUTION',
        mistakeCount: nextMistakes,
      })
      return
    }

    const elapsedMs = Math.max(0, now - attempt.started_at - attempt.paused_ms)
    const elapsedSeconds = Math.max(0, Math.floor(elapsedMs / 1000))

    // Score is computed strictly on the server via `src/engine/scoring.ts`.
    const breakdown = calculateStageScore({
      stageOrder: stageId,
      elapsedSeconds,
      hintsUsed: attempt.hint_count,
      mistakes: attempt.mistake_count,
      precisionAchieved: validation.precisionAchieved,
      codeGolfBonus: validation.codeGolfBonus,
    })

    db.prepare(`
      UPDATE stage_attempts
      SET status = 'completed', completed_at = ?
      WHERE id = ?
    `).run(now, attempt.id)

    const existing = db
      .prepare(`
        SELECT * FROM stage_completions
        WHERE user_id = ? AND stage_id = ?
        LIMIT 1
      `)
      .get(userId, stageId) as CompletionRow | undefined

    let bestUpdated = false
    if (!existing) {
      bestUpdated = true
      db.prepare(`
        INSERT INTO stage_completions (
          id, user_id, stage_id, best_score, best_time_seconds, hint_count, mistake_count,
          golf_instructions, golf_cycles, first_completed_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        userId,
        stageId,
        breakdown.finalScore,
        elapsedSeconds,
        attempt.hint_count,
        attempt.mistake_count,
        validation.golfInstructions,
        validation.golfCycles,
        now,
        now,
      )
    } else {
      const isBetterScore =
        breakdown.finalScore > existing.best_score ||
        (breakdown.finalScore === existing.best_score &&
          elapsedSeconds < existing.best_time_seconds)

      const bestScore = isBetterScore ? breakdown.finalScore : existing.best_score
      const bestTimeSeconds = isBetterScore
        ? elapsedSeconds
        : existing.best_time_seconds
      const bestHintCount = isBetterScore ? attempt.hint_count : existing.hint_count
      const bestMistakeCount = isBetterScore
        ? attempt.mistake_count
        : existing.mistake_count

      let nextGolfInst = existing.golf_instructions
      let nextGolfCycles = existing.golf_cycles
      if (
        validation.golfInstructions !== null &&
        validation.golfCycles !== null &&
        (existing.golf_instructions === null ||
          validation.golfInstructions < existing.golf_instructions ||
          (validation.golfInstructions === existing.golf_instructions &&
            validation.golfCycles < (existing.golf_cycles ?? Infinity)))
      ) {
        nextGolfInst = validation.golfInstructions
        nextGolfCycles = validation.golfCycles
      }

      if (isBetterScore || nextGolfInst !== existing.golf_instructions) {
        bestUpdated = true
        db.prepare(`
          UPDATE stage_completions
          SET best_score = ?, best_time_seconds = ?, hint_count = ?, mistake_count = ?,
              golf_instructions = ?, golf_cycles = ?, updated_at = ?
          WHERE user_id = ? AND stage_id = ?
        `).run(
          bestScore,
          bestTimeSeconds,
          bestHintCount,
          bestMistakeCount,
          nextGolfInst,
          nextGolfCycles,
          now,
          userId,
          stageId,
        )
      }
    }

    res.status(200).json({
      ok: true,
      stageId,
      score: breakdown.finalScore,
      elapsedSeconds,
      hintsUsed: attempt.hint_count,
      mistakes: attempt.mistake_count,
      precisionAchieved: validation.precisionAchieved,
      codeGolfBonus: validation.codeGolfBonus,
      golfInstructions: validation.golfInstructions,
      golfCycles: validation.golfCycles,
      bestUpdated,
      breakdown,
    })
  })

  progressRouter.get('/me', (req, res) => {
    const rows = db
      .prepare(`
        SELECT stage_id, best_score, best_time_seconds, hint_count, mistake_count,
               golf_instructions, golf_cycles, first_completed_at, updated_at
        FROM stage_completions
        WHERE user_id = ?
        ORDER BY stage_id ASC
      `)
      .all(req.auth!.user.id) as unknown as CompletionRow[]

    const completions = rows.map((r) => ({
      stageId: r.stage_id,
      bestScore: r.best_score,
      bestTimeSeconds: r.best_time_seconds,
      hintCount: r.hint_count,
      mistakeCount: r.mistake_count,
      golfInstructions: r.golf_instructions,
      golfCycles: r.golf_cycles,
      firstCompletedAtMs: r.first_completed_at,
      updatedAtMs: r.updated_at,
    }))

    const totalScore = completions.reduce((acc, c) => acc + c.bestScore, 0)
    const totalTimeSeconds = completions.reduce(
      (acc, c) => acc + c.bestTimeSeconds,
      0,
    )

    res.status(200).json({
      completions,
      completedCount: completions.length,
      totalScore,
      totalTimeSeconds,
    })
  })

  return { stagesRouter, progressRouter }
}
