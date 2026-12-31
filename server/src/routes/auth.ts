import crypto from 'node:crypto'
import { Router, type RequestHandler } from 'express'
import type { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
import type { ServerConfig } from '../config.ts'
import {
  purgeExpiredOauthStates,
  recordAuditLog,
  type DbUserRow,
} from '../db.ts'
import { sendError } from '../errors.ts'
import {
  createGoogleOAuthClient,
  type GoogleOAuthClient,
} from '../googleAuth.ts'
import { writeLog } from '../logger.ts'
import {
  clearSessionCookie,
  extractSessionToken,
  requireAuthMiddleware,
  setSessionCookie,
} from '../middleware/auth.ts'
import {
  OAUTH_STATE_TTL_MS,
  SESSION_DURATION_MS,
  computePkceChallenge,
  generateOauthState,
  generatePkceVerifier,
  generateSessionToken,
  hashSessionToken,
  sanitizeReturnTo,
  validateEmailAddress,
  verifyPassword,
} from '../security.ts'

const majorSchema = z.enum(['ee', 'ce', 'other']).nullable().optional()
const entryYearSchema = z.number().int().min(1395).max(1410).nullable().optional()

const loginSchema = z.object({
  email: z.string().min(1).max(254),
  password: z.string().min(1).max(128),
})

const profilePatchSchema = z.object({
  displayName: z.string().trim().max(40).optional(),
  major: majorSchema,
  entryYear: entryYearSchema,
  markOnboardingComplete: z.boolean().optional(),
})

function defaultDisplayName(email: string): string {
  const local = email.split('@')[0] ?? 'مهندس'
  return local.slice(0, 32) || 'مهندس'
}

function serializeUser(row: DbUserRow) {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    googleName: row.google_name,
    avatarUrl: row.avatar_url,
    authProvider: row.auth_provider,
    onboardingCompleted: row.onboarding_completed === 1,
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
  readonly googleOAuthClient?: GoogleOAuthClient
  readonly silentLogger?: boolean
}): Router {
  const router = Router()
  const { db, config, authLimiter, silentLogger = false } = deps
  const nowProvider = deps.nowProvider ?? Date.now
  const googleClient = deps.googleOAuthClient ?? createGoogleOAuthClient()
  const isProd = config.nodeEnv === 'production'
  const requireAuth = requireAuthMiddleware(db, isProd, nowProvider)

  const createSessionForUser = (
    userId: string,
    now: number,
  ): { readonly rawToken: string; readonly sessionId: string; readonly expiresAt: number } => {
    const rawToken = generateSessionToken()
    const tokenHash = hashSessionToken(rawToken)
    const sessionId = crypto.randomUUID()
    const expiresAt = now + SESSION_DURATION_MS

    db.prepare(`
      INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, revoked_at)
      VALUES (?, ?, ?, ?, ?, NULL)
    `).run(sessionId, userId, tokenHash, now, expiresAt)

    return { rawToken, sessionId, expiresAt }
  }

  router.get('/google/start', authLimiter, (req, res) => {
    if (!config.googleClientId || !config.googleClientSecret) {
      sendError(
        res,
        503,
        'GOOGLE_NOT_CONFIGURED',
        'ورود با حساب Google هنوز روی این سرور پیکربندی نشده است.',
      )
      return
    }

    const now = nowProvider()
    purgeExpiredOauthStates(db, now)

    const rawState = generateOauthState()
    const stateHash = hashSessionToken(rawState)
    const codeVerifier = generatePkceVerifier()
    const codeChallenge = computePkceChallenge(codeVerifier)
    const returnTo = sanitizeReturnTo(req.query.returnTo)
    const expiresAt = now + OAUTH_STATE_TTL_MS

    db.prepare(`
      INSERT INTO oauth_states (state_hash, code_verifier, return_to, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(stateHash, codeVerifier, returnTo, now, expiresAt)

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    authUrl.searchParams.set('client_id', config.googleClientId)
    authUrl.searchParams.set('redirect_uri', config.googleRedirectUri)
    authUrl.searchParams.set('response_type', 'code')
    authUrl.searchParams.set('scope', 'openid email profile')
    authUrl.searchParams.set('state', rawState)
    authUrl.searchParams.set('code_challenge', codeChallenge)
    authUrl.searchParams.set('code_challenge_method', 'S256')
    authUrl.searchParams.set('access_type', 'online')
    authUrl.searchParams.set('prompt', 'select_account')

    res.redirect(302, authUrl.toString())
  })

  router.get('/google/callback', authLimiter, async (req, res) => {
    const redirectAuthError = (code: string) => {
      res.redirect(302, `${config.appPublicUrl}/?auth_error=${code}`)
    }

    if (typeof req.query.error === 'string' && req.query.error.length > 0) {
      redirectAuthError('cancelled')
      return
    }

    if (!config.googleClientId || !config.googleClientSecret) {
      redirectAuthError('google_unreachable')
      return
    }

    const rawState =
      typeof req.query.state === 'string' ? req.query.state.trim() : ''
    const rawCode =
      typeof req.query.code === 'string' ? req.query.code.trim() : ''

    if (!rawState || !rawCode) {
      redirectAuthError('invalid_state')
      return
    }

    const now = nowProvider()
    const stateHash = hashSessionToken(rawState)
    const oauthRow = db
      .prepare(
        'SELECT state_hash, code_verifier, return_to, expires_at FROM oauth_states WHERE state_hash = ? LIMIT 1',
      )
      .get(stateHash) as
      | {
          readonly state_hash: string
          readonly code_verifier: string
          readonly return_to: string
          readonly expires_at: number
        }
      | undefined

    // Always consume single-use state immediately to prevent replay
    db.prepare('DELETE FROM oauth_states WHERE state_hash = ?').run(stateHash)

    if (!oauthRow || oauthRow.expires_at <= now) {
      redirectAuthError('invalid_state')
      return
    }

    let identity
    try {
      identity = await googleClient.exchangeAndVerify({
        code: rawCode,
        codeVerifier: oauthRow.code_verifier,
        redirectUri: config.googleRedirectUri,
        clientId: config.googleClientId,
        clientSecret: config.googleClientSecret,
      })
    } catch (err) {
      if (!silentLogger) {
        writeLog({
          level: 'warn',
          message: 'google_oauth_callback_failed',
          errorCode: err instanceof Error ? err.name : 'GOOGLE_ERROR',
        })
      }
      redirectAuthError('google_unreachable')
      return
    }

    if (!identity.emailVerified) {
      redirectAuthError('email_unverified')
      return
    }

    const email = identity.email.trim().toLowerCase()
    if (!config.allowNonGmail && !email.endsWith('@gmail.com')) {
      redirectAuthError('gmail_only')
      return
    }

    const emailCheck = validateEmailAddress(email, config.allowNonGmail)
    if (!emailCheck.ok) {
      redirectAuthError('gmail_only')
      return
    }

    const isConfiguredAdmin = Boolean(
      config.adminEmail && email === config.adminEmail.trim().toLowerCase(),
    )

    const bySub = db
      .prepare('SELECT * FROM users WHERE google_sub = ? LIMIT 1')
      .get(identity.sub) as DbUserRow | undefined
    const existing =
      bySub ??
      (db
        .prepare('SELECT * FROM users WHERE email = ? LIMIT 1')
        .get(email) as DbUserRow | undefined)

    const googleNameClean = identity.name?.trim().slice(0, 80) || null
    const avatarClean = identity.picture?.trim().slice(0, 500) || null

    let userId: string

    if (existing) {
      userId = existing.id
      const nextRole = isConfiguredAdmin ? 'admin' : existing.role
      const nextDisplayName =
        existing.display_name.trim() ||
        googleNameClean?.slice(0, 40) ||
        defaultDisplayName(email)
      const nextOnboardingCompleted =
        nextRole === 'admin' ? 1 : existing.onboarding_completed

      db.prepare(`
        UPDATE users
        SET
          google_sub = ?,
          google_name = COALESCE(?, google_name),
          avatar_url = COALESCE(?, avatar_url),
          auth_provider = 'google',
          display_name = ?,
          role = ?,
          onboarding_completed = ?,
          updated_at = ?
        WHERE id = ?
      `).run(
        identity.sub,
        googleNameClean,
        avatarClean,
        nextDisplayName,
        nextRole,
        nextOnboardingCompleted,
        now,
        existing.id,
      )

      if (nextRole === 'admin') {
        db.prepare('DELETE FROM stage_attempts WHERE user_id = ?').run(
          existing.id,
        )
        db.prepare('DELETE FROM stage_completions WHERE user_id = ?').run(
          existing.id,
        )
      }
    } else {
      userId = crypto.randomUUID()
      const initialDisplayName =
        googleNameClean?.slice(0, 40) || defaultDisplayName(email)
      const initialRole = isConfiguredAdmin ? 'admin' : 'user'
      const initialOnboarding = initialRole === 'admin' ? 1 : 0

      db.prepare(`
        INSERT INTO users (
          id,
          email,
          password_hash,
          google_sub,
          google_name,
          avatar_url,
          auth_provider,
          onboarding_completed,
          display_name,
          major,
          entry_year,
          role,
          is_test,
          created_at,
          updated_at
        ) VALUES (?, ?, NULL, ?, ?, ?, 'google', ?, ?, NULL, NULL, ?, 0, ?, ?)
      `).run(
        userId,
        email,
        identity.sub,
        googleNameClean,
        avatarClean,
        initialOnboarding,
        initialDisplayName,
        initialRole,
        now,
        now,
      )
    }

    const { rawToken, sessionId } = createSessionForUser(userId, now)
    recordAuditLog(db, {
      userId,
      action: 'auth.google_login',
      targetType: 'session',
      targetId: sessionId,
      ip: req.ip ?? null,
      nowMs: now,
    })

    setSessionCookie(res, rawToken, isProd)
    const safeReturnTo = sanitizeReturnTo(oauthRow.return_to)
    res.redirect(302, `${config.appPublicUrl}${safeReturnTo}`)
  })

  router.post('/register', authLimiter, (_req, res) => {
    sendError(
      res,
      410,
      'GONE',
      'ثبت‌نام با رمز عبور غیرفعال است؛ لطفاً از طریق ورود با حساب Google اقدام کنید.',
    )
  })

  // Admin fallback password login only (disabled when ENABLE_ADMIN_PASSWORD_LOGIN=false)
  router.post('/login', authLimiter, async (req, res, next) => {
    try {
      if (!config.enableAdminPasswordLogin) {
        sendError(
          res,
          403,
          'FORBIDDEN',
          'ورود با رمز عبور غیرفعال است؛ لطفاً با حساب Google وارد شوید.',
        )
        return
      }

      const parsed = loginSchema.safeParse(req.body)
      if (!parsed.success) {
        sendError(
          res,
          400,
          'VALIDATION_ERROR',
          'لطفاً ایمیل و رمز عبور مدیر را وارد کنید.',
        )
        return
      }

      const emailCheck = validateEmailAddress(parsed.data.email, true)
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

      if (userRow.role !== 'admin') {
        recordAuditLog(db, {
          userId: userRow.id,
          action: 'auth.login_failed',
          targetType: 'user',
          targetId: userRow.id,
          meta: { email: emailCheck.email, reason: 'student_password_blocked' },
          ip: req.ip ?? null,
          nowMs: nowProvider(),
        })
        sendError(
          res,
          403,
          'FORBIDDEN',
          'ورود با رمز عبور فقط برای مدیر سامانه است؛ دانشجویان لطفاً با Google وارد شوند.',
        )
        return
      }

      if (!userRow.password_hash) {
        sendError(
          res,
          401,
          'INVALID_CREDENTIALS',
          'برای این حساب رمز عبور تنظیم نشده است؛ با Google وارد شوید.',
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
      const { rawToken, sessionId, expiresAt } = createSessionForUser(
        userRow.id,
        now,
      )

      recordAuditLog(db, {
        userId: userRow.id,
        action: 'auth.admin_login',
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
        .get(tokenHash) as
        | { readonly id: string; readonly user_id: string }
        | undefined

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
    const fallbackName =
      currentUser.googleName?.trim().slice(0, 40) ||
      defaultDisplayName(currentUser.email)

    const nextDisplayName =
      parsed.data.displayName !== undefined
        ? parsed.data.displayName.trim() || fallbackName
        : currentUser.displayName
    const nextMajor =
      parsed.data.major !== undefined ? parsed.data.major : currentUser.major
    const nextEntryYear =
      parsed.data.entryYear !== undefined
        ? parsed.data.entryYear
        : currentUser.entryYear
    const nextOnboarding =
      parsed.data.markOnboardingComplete === true
        ? true
        : currentUser.onboardingCompleted

    const now = nowProvider()
    db.prepare(`
      UPDATE users
      SET
        display_name = ?,
        major = ?,
        entry_year = ?,
        onboarding_completed = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      nextDisplayName,
      nextMajor,
      nextEntryYear,
      nextOnboarding ? 1 : 0,
      now,
      currentUser.id,
    )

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
        onboardingCompleted: nextOnboarding,
      },
    })
  })

  return router
}
