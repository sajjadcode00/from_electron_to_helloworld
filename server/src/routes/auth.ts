import crypto from 'node:crypto'
import { Router, type RequestHandler } from 'express'
import type { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
import type { ServerConfig } from '../config.ts'
import { recordAuditLog, type DbUserRow } from '../db.ts'
import { sendError } from '../errors.ts'
import {
  clearSessionCookie,
  extractSessionToken,
  requireAuthMiddleware,
  setSessionCookie,
} from '../middleware/auth.ts'
import {
  SESSION_DURATION_MS,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  validateEmailAddress,
  verifyPassword,
} from '../security.ts'

const majorSchema = z.enum(['ee', 'ce', 'other']).nullable().optional()
const entryYearSchema = z.number().int().min(1395).max(1410).nullable().optional()

const registerSchema = z.object({
  email: z.string().min(1).max(254),
  password: z.string().min(8, 'رمز عبور باید حداقل ۸ کاراکتر باشد.').max(128),
  displayName: z.string().trim().min(1).max(40).optional(),
  major: majorSchema,
  entryYear: entryYearSchema,
})

const loginSchema = z.object({
  email: z.string().min(1).max(254),
  password: z.string().min(1).max(128),
})

const profilePatchSchema = z.object({
  displayName: z.string().trim().min(1).max(40).optional(),
  major: majorSchema,
  entryYear: entryYearSchema,
})

function defaultDisplayName(email: string): string {
  const local = email.split('@')[0] ?? 'مهندس'
  return local.slice(0, 32) || 'مهندس'
}

function serializeUser(row: {
  readonly id: string
  readonly email: string
  readonly display_name: string
  readonly major: DbUserRow['major']
  readonly entry_year: number | null
  readonly role: DbUserRow['role']
  readonly is_test: number
}) {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    major: row.major,
    entryYear: row.entry_year,
    role: row.role,
    isTest: row.is_test === 1,
  }
}

export function createAuthRouter(deps: {
  readonly db: DatabaseSync
  readonly config: ServerConfig
  readonly authLimiter: RequestHandler
  readonly nowProvider?: () => number
}): Router {
  const router = Router()
  const { db, config, authLimiter } = deps
  const nowProvider = deps.nowProvider ?? Date.now
  const isProd = config.nodeEnv === 'production'
  const requireAuth = requireAuthMiddleware(db, isProd, nowProvider)

  router.post('/register', authLimiter, async (req, res, next) => {
    try {
      const parsed = registerSchema.safeParse(req.body)
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0]
        sendError(
          res,
          400,
          'VALIDATION_ERROR',
          firstIssue?.message.includes('۸')
            ? firstIssue.message
            : 'اطلاعات ثبت‌نام نامعتبر است (رمز عبور حداقل ۸ کاراکتر).',
        )
        return
      }

      const emailCheck = validateEmailAddress(
        parsed.data.email,
        config.allowNonGmail,
      )
      if (!emailCheck.ok) {
        sendError(res, 400, 'VALIDATION_ERROR', emailCheck.errorFa)
        return
      }

      const existing = db
        .prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
        .get(emailCheck.email) as { readonly id: string } | undefined

      if (existing) {
        sendError(
          res,
          409,
          'CONFLICT',
          'این ایمیل قبلاً ثبت شده است؛ لطفاً وارد شوید.',
        )
        return
      }

      const now = nowProvider()
      const userId = crypto.randomUUID()
      const displayName =
        parsed.data.displayName?.trim() || defaultDisplayName(emailCheck.email)
      const passwordHash = await hashPassword(parsed.data.password)

      db.prepare(`
        INSERT INTO users (
          id, email, password_hash, display_name, major, entry_year, role, is_test, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'user', 0, ?, ?)
      `).run(
        userId,
        emailCheck.email,
        passwordHash,
        displayName,
        parsed.data.major ?? null,
        parsed.data.entryYear ?? null,
        now,
        now,
      )

      const rawToken = generateSessionToken()
      const tokenHash = hashSessionToken(rawToken)
      const sessionId = crypto.randomUUID()
      const expiresAt = now + SESSION_DURATION_MS

      db.prepare(`
        INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, revoked_at)
        VALUES (?, ?, ?, ?, ?, NULL)
      `).run(sessionId, userId, tokenHash, now, expiresAt)

      recordAuditLog(db, {
        userId,
        action: 'auth.register',
        targetType: 'user',
        targetId: userId,
        ip: req.ip ?? null,
        nowMs: now,
      })

      setSessionCookie(res, rawToken, isProd)
      res.status(201).json({
        user: {
          id: userId,
          email: emailCheck.email,
          displayName,
          major: parsed.data.major ?? null,
          entryYear: parsed.data.entryYear ?? null,
          role: 'user' as const,
          isTest: false,
        },
        session: {
          createdAtMs: now,
          expiresAtMs: expiresAt,
        },
      })
    } catch (err) {
      next(err)
    }
  })

  router.post('/login', authLimiter, async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body)
      if (!parsed.success) {
        sendError(
          res,
          400,
          'VALIDATION_ERROR',
          'لطفاً ایمیل و رمز عبور خود را وارد کنید.',
        )
        return
      }

      const emailCheck = validateEmailAddress(
        parsed.data.email,
        config.allowNonGmail,
      )
      if (!emailCheck.ok) {
        sendError(res, 400, 'VALIDATION_ERROR', emailCheck.errorFa)
        return
      }

      const userRow = db
        .prepare('SELECT * FROM users WHERE email = ? LIMIT 1')
        .get(emailCheck.email) as DbUserRow | undefined

      if (!userRow) {
        recordAuditLog(db, {
          action: 'auth.login_failed',
          meta: { email: emailCheck.email, reason: 'unknown_email' },
          ip: req.ip ?? null,
          nowMs: nowProvider(),
        })
        sendError(
          res,
          401,
          'INVALID_CREDENTIALS',
          'ایمیل یا رمز عبور نادرست است.',
        )
        return
      }

      const validPassword = await verifyPassword(
        parsed.data.password,
        userRow.password_hash,
      )
      if (!validPassword) {
        recordAuditLog(db, {
          userId: userRow.id,
          action: 'auth.login_failed',
          targetType: 'user',
          targetId: userRow.id,
          meta: { email: emailCheck.email, reason: 'wrong_password' },
          ip: req.ip ?? null,
          nowMs: nowProvider(),
        })
        sendError(
          res,
          401,
          'INVALID_CREDENTIALS',
          'ایمیل یا رمز عبور نادرست است.',
        )
        return
      }

      const now = nowProvider()
      const rawToken = generateSessionToken()
      const tokenHash = hashSessionToken(rawToken)
      const sessionId = crypto.randomUUID()
      const expiresAt = now + SESSION_DURATION_MS

      db.prepare(`
        INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, revoked_at)
        VALUES (?, ?, ?, ?, ?, NULL)
      `).run(sessionId, userRow.id, tokenHash, now, expiresAt)

      recordAuditLog(db, {
        userId: userRow.id,
        action: 'auth.login',
        targetType: 'session',
        targetId: sessionId,
        ip: req.ip ?? null,
        nowMs: now,
      })

      setSessionCookie(res, rawToken, isProd)
      res.status(200).json({
        user: serializeUser(userRow),
        session: {
          createdAtMs: now,
          expiresAtMs: expiresAt,
        },
      })
    } catch (err) {
      next(err)
    }
  })

  router.post('/logout', (req, res) => {
    const rawToken = extractSessionToken(req)
    const now = nowProvider()
    if (rawToken) {
      const tokenHash = hashSessionToken(rawToken)
      const row = db
        .prepare('SELECT id, user_id FROM sessions WHERE token_hash = ? LIMIT 1')
        .get(tokenHash) as { readonly id: string; readonly user_id: string } | undefined

      if (row) {
        db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(
          now,
          row.id,
        )
        recordAuditLog(db, {
          userId: row.user_id,
          action: 'auth.logout',
          targetType: 'session',
          targetId: row.id,
          ip: req.ip ?? null,
          nowMs: now,
        })
      }
    }
    clearSessionCookie(res, isProd)
    res.status(200).json({ ok: true })
  })

  router.get('/me', requireAuth, (req, res) => {
    res.status(200).json({
      user: req.auth!.user,
      session: {
        createdAtMs: req.auth!.createdAtMs,
        expiresAtMs: req.auth!.expiresAtMs,
      },
    })
  })

  router.patch('/profile', requireAuth, (req, res) => {
    const parsed = profilePatchSchema.safeParse(req.body)
    if (!parsed.success) {
      sendError(res, 400, 'VALIDATION_ERROR', 'اطلاعات پروفایل نامعتبر است.')
      return
    }

    const currentUser = req.auth!.user
    const nextDisplayName =
      parsed.data.displayName !== undefined
        ? parsed.data.displayName.trim()
        : currentUser.displayName
    const nextMajor =
      parsed.data.major !== undefined ? parsed.data.major : currentUser.major
    const nextEntryYear =
      parsed.data.entryYear !== undefined
        ? parsed.data.entryYear
        : currentUser.entryYear

    const now = nowProvider()
    db.prepare(`
      UPDATE users
      SET display_name = ?, major = ?, entry_year = ?, updated_at = ?
      WHERE id = ?
    `).run(nextDisplayName, nextMajor, nextEntryYear, now, currentUser.id)

    recordAuditLog(db, {
      userId: currentUser.id,
      action: 'auth.profile_update',
      targetType: 'user',
      targetId: currentUser.id,
      ip: req.ip ?? null,
      nowMs: now,
    })

    res.status(200).json({
      user: {
        ...currentUser,
        displayName: nextDisplayName,
        major: nextMajor,
        entryYear: nextEntryYear,
      },
    })
  })

  return router
}
