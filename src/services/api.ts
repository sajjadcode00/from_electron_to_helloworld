import { compareLeaderboardEntries } from '../engine/scoring.ts'

export const SESSION_DURATION_MS = 48 * 60 * 60 * 1000 // 2 days (172,800,000 ms)

export interface AuthUser {
  readonly id: string
  readonly email: string
  readonly displayName: string
  readonly isGuest: boolean
}

export interface AuthSession {
  readonly token: string
  readonly user: AuthUser
  readonly createdAtMs: number
  readonly expiresAtMs: number
}

export interface StageSubmission {
  readonly stageId: string
  readonly stageOrder: number
  readonly score: number
  readonly elapsedSeconds: number
  readonly hintsUsed: number
  readonly mistakes: number
  readonly precisionBonus: boolean
  readonly codeGolfBest?: {
    readonly instructions: number
    readonly cycles: number
  } | null
  readonly completedAtMs: number
}

export interface LeaderboardEntry {
  readonly userId: string
  readonly displayName: string
  readonly maskedEmail: string
  readonly completedCount: number
  readonly totalScore: number
  readonly totalTimeSeconds: number
  readonly updatedAtMs: number
  readonly isCurrentUser?: boolean
}

export interface SessionLookupResult {
  readonly session: AuthSession | null
  readonly expired: boolean
}

export type SignInResult =
  | { readonly ok: true; readonly session: AuthSession }
  | { readonly ok: false; readonly errorFa: string }

export interface AuthService {
  getSession(nowMs?: number): Promise<SessionLookupResult>
  signInWithGmail(
    email: string,
    displayName?: string,
    password?: string,
    nowMs?: number,
  ): Promise<SignInResult>
  enterGuestMode(nowMs?: number): Promise<AuthSession>
  updateDisplayName(displayName: string, nowMs?: number): Promise<AuthSession | null>
  signOut(): Promise<void>
}

export interface LeaderboardService {
  readonly mode: 'local-mock' | 'remote-api'
  submitStageResult(
    session: AuthSession,
    submission: StageSubmission,
    nowMs?: number,
  ): Promise<void>
  getLeaderboard(currentUserId?: string): Promise<readonly LeaderboardEntry[]>
}

const SESSION_KEY = 'ethw:auth:session:v1'
const LEADERBOARD_KEY = 'ethw:leaderboard:v1'
const PROFILES_KEY = 'ethw:profiles:v1'

interface StoredUserRecord {
  readonly userId: string
  readonly displayName: string
  readonly maskedEmail: string
  readonly stageScores: Readonly<
    Record<string, { readonly score: number; readonly elapsedSeconds: number }>
  >
  readonly updatedAtMs: number
}

export function validateGmailAddress(
  raw: string,
): { readonly ok: true; readonly normalized: string } | { readonly ok: false; readonly errorFa: string } {
  const normalized = raw.trim().toLowerCase()
  if (!normalized) {
    return { ok: false, errorFa: 'لطفاً آدرس جیمیل خود را وارد کنید.' }
  }
  const basicEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!basicEmail.test(normalized)) {
    return { ok: false, errorFa: 'فرمت ایمیل معتبر نیست (مثال: name@gmail.com).' }
  }
  if (!normalized.endsWith('@gmail.com')) {
    return {
      ok: false,
      errorFa: 'لطفاً یک آدرس معتبر @gmail.com وارد کنید.',
    }
  }
  return { ok: true, normalized }
}

export function maskEmail(email: string): string {
  const parts = email.split('@')
  if (parts.length !== 2) {
    return '***'
  }
  const [local, domain] = parts
  const prefix = local.slice(0, Math.min(3, local.length))
  return `${prefix}***@${domain}`
}

function defaultDisplayNameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'مهندس'
  return local.slice(0, 24) || 'مهندس'
}

function safeReadStorage(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null
    }
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeWriteStorage(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return
    }
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

function safeRemoveStorage(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return
    }
    window.localStorage.removeItem(key)
  } catch {
    // Ignore storage errors.
  }
}

function readLeaderboardRecords(): Record<string, StoredUserRecord> {
  const raw = safeReadStorage(LEADERBOARD_KEY)
  if (!raw) {
    return {}
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {}
    }
    return parsed as Record<string, StoredUserRecord>
  } catch {
    return {}
  }
}

function readProfileNames(): Record<string, string> {
  const raw = safeReadStorage(PROFILES_KEY)
  if (!raw) {
    return {}
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {}
    }
    return parsed as Record<string, string>
  } catch {
    return {}
  }
}

export function isSessionExpired(
  session: AuthSession,
  nowMs = Date.now(),
): boolean {
  return nowMs >= session.expiresAtMs
}

/**
 * Local prototype adapter backed by `localStorage`.
 * Designed to be swapped cleanly with a real Node.js + SQLite HTTP adapter in Step 5D.
 */
export class LocalMockAdapter implements AuthService, LeaderboardService {
  readonly mode = 'local-mock' as const

  async getSession(nowMs = Date.now()): Promise<SessionLookupResult> {
    const raw = safeReadStorage(SESSION_KEY)
    if (!raw) {
      return { session: null, expired: false }
    }
    try {
      const parsed = JSON.parse(raw) as AuthSession
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.user ||
        typeof parsed.expiresAtMs !== 'number'
      ) {
        safeRemoveStorage(SESSION_KEY)
        return { session: null, expired: false }
      }
      if (isSessionExpired(parsed, nowMs)) {
        safeRemoveStorage(SESSION_KEY)
        return { session: null, expired: true }
      }
      return { session: parsed, expired: false }
    } catch {
      safeRemoveStorage(SESSION_KEY)
      return { session: null, expired: false }
    }
  }

  async signInWithGmail(
    email: string,
    displayName?: string,
    _password?: string,
    nowMs = Date.now(),
  ): Promise<SignInResult> {
    const validated = validateGmailAddress(email)
    if (!validated.ok) {
      return { ok: false, errorFa: validated.errorFa }
    }

    const normalized = validated.normalized
    const userId = `gmail:${normalized}`
    const profiles = readProfileNames()
    const trimmedName = displayName?.trim() ?? ''
    const resolvedName =
      trimmedName || profiles[userId] || defaultDisplayNameFromEmail(normalized)

    profiles[userId] = resolvedName
    safeWriteStorage(PROFILES_KEY, JSON.stringify(profiles))

    const session: AuthSession = {
      token: `local-mock-${nowMs}`,
      user: {
        id: userId,
        email: normalized,
        displayName: resolvedName,
        isGuest: false,
      },
      createdAtMs: nowMs,
      expiresAtMs: nowMs + SESSION_DURATION_MS,
    }

    // Never store password in localStorage; persist session timestamps only.
    safeWriteStorage(SESSION_KEY, JSON.stringify(session))

    // Ensure user has a record in local preview leaderboard so they see their rank.
    const records = readLeaderboardRecords()
    if (!records[userId]) {
      records[userId] = {
        userId,
        displayName: resolvedName,
        maskedEmail: maskEmail(normalized),
        stageScores: {},
        updatedAtMs: nowMs,
      }
      safeWriteStorage(LEADERBOARD_KEY, JSON.stringify(records))
    } else if (records[userId].displayName !== resolvedName) {
      records[userId] = {
        ...records[userId],
        displayName: resolvedName,
      }
      safeWriteStorage(LEADERBOARD_KEY, JSON.stringify(records))
    }

    return { ok: true, session }
  }

  async enterGuestMode(nowMs = Date.now()): Promise<AuthSession> {
    const session: AuthSession = {
      token: `guest-${nowMs}`,
      user: {
        id: 'guest',
        email: '',
        displayName: 'مهمان',
        isGuest: true,
      },
      createdAtMs: nowMs,
      expiresAtMs: nowMs + SESSION_DURATION_MS,
    }
    safeWriteStorage(SESSION_KEY, JSON.stringify(session))
    return session
  }

  async updateDisplayName(
    displayName: string,
    nowMs = Date.now(),
  ): Promise<AuthSession | null> {
    const { session } = await this.getSession(nowMs)
    if (!session || session.user.isGuest) {
      return null
    }
    const clean =
      displayName.trim().slice(0, 32) ||
      defaultDisplayNameFromEmail(session.user.email)

    const updatedSession: AuthSession = {
      ...session,
      user: {
        ...session.user,
        displayName: clean,
      },
    }
    safeWriteStorage(SESSION_KEY, JSON.stringify(updatedSession))

    const profiles = readProfileNames()
    profiles[session.user.id] = clean
    safeWriteStorage(PROFILES_KEY, JSON.stringify(profiles))

    const records = readLeaderboardRecords()
    if (records[session.user.id]) {
      records[session.user.id] = {
        ...records[session.user.id],
        displayName: clean,
      }
      safeWriteStorage(LEADERBOARD_KEY, JSON.stringify(records))
    }

    return updatedSession
  }

  async signOut(): Promise<void> {
    safeRemoveStorage(SESSION_KEY)
  }

  async submitStageResult(
    session: AuthSession,
    submission: StageSubmission,
    nowMs = Date.now(),
  ): Promise<void> {
    if (session.user.isGuest) {
      return
    }
    if (isSessionExpired(session, nowMs)) {
      safeRemoveStorage(SESSION_KEY)
      return
    }

    const records = readLeaderboardRecords()
    const existing = records[session.user.id] ?? {
      userId: session.user.id,
      displayName: session.user.displayName,
      maskedEmail: maskEmail(session.user.email),
      stageScores: {},
      updatedAtMs: submission.completedAtMs,
    }

    const prevStage = existing.stageScores[submission.stageId]
    const shouldReplace =
      !prevStage ||
      submission.score > prevStage.score ||
      (submission.score === prevStage.score &&
        submission.elapsedSeconds < prevStage.elapsedSeconds)

    const nextStageScores = shouldReplace
      ? {
          ...existing.stageScores,
          [submission.stageId]: {
            score: submission.score,
            elapsedSeconds: submission.elapsedSeconds,
          },
        }
      : existing.stageScores

    records[session.user.id] = {
      ...existing,
      displayName: session.user.displayName,
      maskedEmail: maskEmail(session.user.email),
      stageScores: nextStageScores,
      updatedAtMs: submission.completedAtMs,
    }

    safeWriteStorage(LEADERBOARD_KEY, JSON.stringify(records))
  }

  async getLeaderboard(
    currentUserId?: string,
  ): Promise<readonly LeaderboardEntry[]> {
    const records = readLeaderboardRecords()
    const entries: LeaderboardEntry[] = Object.values(records).map((rec) => {
      const stages = Object.values(rec.stageScores)
      const totalScore = stages.reduce((acc, s) => acc + s.score, 0)
      const totalTimeSeconds = stages.reduce(
        (acc, s) => acc + s.elapsedSeconds,
        0,
      )
      return {
        userId: rec.userId,
        displayName: rec.displayName,
        maskedEmail: rec.maskedEmail,
        completedCount: stages.length,
        totalScore,
        totalTimeSeconds,
        updatedAtMs: rec.updatedAtMs,
        isCurrentUser: currentUserId === rec.userId,
      }
    })

    return entries.sort(compareLeaderboardEntries)
  }
}

export const apiClient = new LocalMockAdapter()
