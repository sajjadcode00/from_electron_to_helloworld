import type { NextFunction, Request, Response } from 'express'
import type { DatabaseSync } from 'node:sqlite'
import type { DbUserRow } from '../db.ts'
import { sendError } from '../errors.ts'
import {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
  hashSessionToken,
} from '../security.ts'

export interface AuthenticatedContext {
  readonly sessionId: string
  readonly user: {
    readonly id: string
    readonly email: string
    readonly displayName: string
    readonly googleName: string | null
    readonly avatarUrl: string | null
    readonly authProvider: DbUserRow['auth_provider']
    readonly onboardingCompleted: boolean
    readonly major: DbUserRow['major']
    readonly entryYear: number | null
    readonly role: DbUserRow['role']
    readonly isTest: boolean
  }
  readonly createdAtMs: number
  readonly expiresAtMs: number
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedContext
    }
  }
}

export function extractSessionToken(req: Request): string | null {
  const rawCookie = req.headers.cookie
  if (rawCookie) {
    const pairs = rawCookie.split(';')
    for (const pair of pairs) {
      const idx = pair.indexOf('=')
      if (idx === -1) {
        continue
      }
      const key = pair.slice(0, idx).trim()
      if (key === SESSION_COOKIE_NAME) {
        try {
          const val = decodeURIComponent(pair.slice(idx + 1).trim())
          if (val) {
            return val
          }
        } catch {
          return null
        }
      }
    }
  }
  const authHeader = req.headers.authorization
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim()
    return token || null
  }
  return null
}

export function setSessionCookie(
  res: Response,
  rawToken: string,
  isProduction: boolean,
): void {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: SESSION_DURATION_MS,
    path: '/',
  })
}

export function clearSessionCookie(res: Response, isProduction: boolean): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    path: '/',
  })
}

interface JoinedSessionRow {
  readonly session_id: string
  readonly created_at: number
  readonly expires_at: number
  readonly revoked_at: number | null
  readonly id: string
  readonly email: string
  readonly display_name: string
  readonly google_name: string | null
  readonly avatar_url: string | null
  readonly auth_provider: DbUserRow['auth_provider']
  readonly onboarding_completed: number
  readonly major: DbUserRow['major']
  readonly entry_year: number | null
  readonly role: DbUserRow['role']
  readonly is_test: number
}

function lookupSession(
  db: DatabaseSync,
  rawToken: string,
): JoinedSessionRow | undefined {
  const tokenHash = hashSessionToken(rawToken)
  const stmt = db.prepare(`
    SELECT
      s.id AS session_id,
      s.created_at,
      s.expires_at,
      s.revoked_at,
      u.id,
      u.email,
      u.display_name,
      u.google_name,
      u.avatar_url,
      u.auth_provider,
      u.onboarding_completed,
      u.major,
      u.entry_year,
      u.role,
      u.is_test
    FROM sessions s
    INNER JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
    LIMIT 1
  `)
  return stmt.get(tokenHash) as JoinedSessionRow | undefined
}

export function optionalAuthMiddleware(
  db: DatabaseSync,
  nowProvider: () => number = Date.now,
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const token = extractSessionToken(req)
    if (!token) {
      next()
      return
    }
    const row = lookupSession(db, token)
    const now = nowProvider()
    if (row && row.revoked_at === null && row.expires_at > now) {
      req.auth = {
        sessionId: row.session_id,
        user: {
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
        },
        createdAtMs: row.created_at,
        expiresAtMs: row.expires_at,
      }
    }
    next()
  }
}

export function requireAuthMiddleware(
  db: DatabaseSync,
  isProduction: boolean,
  nowProvider: () => number = Date.now,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const token = extractSessionToken(req)
    if (!token) {
      sendError(res, 401, 'UNAUTHORIZED', 'لطفاً وارد حساب کاربری خود شوید.')
      return
    }

    const row = lookupSession(db, token)
    if (!row || row.revoked_at !== null) {
      clearSessionCookie(res, isProduction)
      sendError(res, 401, 'UNAUTHORIZED', 'نشست نامعتبر است؛ لطفاً دوباره وارد شوید.')
      return
    }

    if (row.expires_at <= nowProvider()) {
      clearSessionCookie(res, isProduction)
      sendError(
        res,
        401,
        'SESSION_EXPIRED',
        'نشست شما منقضی شده است؛ لطفاً دوباره وارد شوید.',
      )
      return
    }

    req.auth = {
      sessionId: row.session_id,
      user: {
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
      },
      createdAtMs: row.created_at,
      expiresAtMs: row.expires_at,
    }
    next()
  }
}

export function requireAdminMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.auth) {
    sendError(res, 401, 'UNAUTHORIZED', 'لطفاً وارد حساب کاربری خود شوید.')
    return
  }
  if (req.auth.user.role !== 'admin') {
    sendError(res, 403, 'FORBIDDEN', 'دسترسی محدود به مدیر سیستم است.')
    return
  }
  next()
}
