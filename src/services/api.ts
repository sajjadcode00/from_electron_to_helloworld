import { compareLeaderboardEntries } from '../engine/scoring.ts'

export const SESSION_DURATION_MS = 48 * 60 * 60 * 1000 // 2 days (172,800,000 ms)

export type MajorCode = 'ee' | 'ce' | 'other'
export type UserRole = 'user' | 'admin'

export interface AuthUser {
  readonly id: string
  readonly email: string
  readonly displayName: string
  readonly googleName?: string | null
  readonly avatarUrl?: string | null
  readonly authProvider?: 'google' | 'admin_password'
  readonly onboardingCompleted?: boolean
  readonly major?: MajorCode | null
  readonly entryYear?: number | null
  readonly role?: UserRole
  readonly isTest?: boolean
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

export interface StageSubmitOutcome {
  readonly ok: boolean
  readonly score?: number
  readonly elapsedSeconds?: number
  readonly hintsUsed?: number
  readonly mistakes?: number
  readonly precisionBonus?: boolean
  readonly golfInstructions?: number | null
  readonly golfCycles?: number | null
  readonly errorFa?: string
  readonly code?: string
  readonly retryable?: boolean
  readonly expired?: boolean
}

export interface LeaderboardEntry {
  readonly rank?: number
  readonly userId: string
  readonly displayName: string
  readonly maskedEmail: string
  readonly major?: MajorCode | null
  readonly entryYear?: number | null
  readonly completedCount: number
  readonly totalScore: number
  readonly totalTimeSeconds: number
  readonly updatedAtMs: number
  readonly isCurrentUser?: boolean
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

export interface LeaderboardFilters {
  readonly major?: 'all' | MajorCode
  readonly entryYear?: 'all' | number
  readonly limit?: number
}

export interface LeaderboardResponse {
  readonly entries: readonly LeaderboardEntry[]
  readonly faculties: readonly FacultyComparisonRow[]
}

export interface ServerProgressItem {
  readonly stageId: number
  readonly bestScore: number
  readonly bestTimeSeconds: number
  readonly hintCount: number
  readonly mistakeCount: number
  readonly golfInstructions: number | null
  readonly golfCycles: number | null
  readonly firstCompletedAtMs: number
  readonly updatedAtMs: number
}

export interface ServerProgressResponse {
  readonly completions: readonly ServerProgressItem[]
  readonly completedCount: number
  readonly totalScore: number
  readonly totalTimeSeconds: number
}

export type CompetitionStatus = 'open' | 'paused' | 'ended'

export interface PublicConfigResponse {
  readonly status: CompetitionStatus
  readonly notice: string
  readonly googleAuthEnabled: boolean
  readonly adminPasswordLoginEnabled: boolean
  readonly allowNonGmail: boolean
}

export interface AdminStatsResponse {
  readonly includeTest: boolean
  readonly totalUsers: number
  readonly testUsersCount: number
  readonly activeUsers: number
  readonly totalCompletions: number
  readonly eightOfEightCount: number
  readonly averageScore: number
  readonly competitionStatus: CompetitionStatus
  readonly competitionNotice: string
  readonly stageFunnel: readonly {
    readonly stageId: number
    readonly completionCount: number
    readonly averageSolveTimeSeconds: number
    readonly averageHints: number
  }[]
  readonly majorDistribution: Readonly<Record<string, number>>
}

export interface AdminUserDetailResponse {
  readonly user: {
    readonly id: string
    readonly email: string
    readonly displayName: string
    readonly major: MajorCode | null
    readonly entryYear: number | null
    readonly role: UserRole
    readonly isTest: boolean
    readonly createdAtMs: number
    readonly updatedAtMs: number
  }
  readonly activeSessionCount: number
  readonly completions: readonly {
    readonly stageId: number
    readonly bestScore: number
    readonly bestTimeSeconds: number
    readonly hintCount: number
    readonly mistakeCount: number
    readonly golfInstructions: number | null
    readonly golfCycles: number | null
    readonly updatedAtMs: number
  }[]
}

export interface AdminAuditLogRow {
  readonly id: string
  readonly userId: string | null
  readonly actorEmail: string | null
  readonly action: string
  readonly targetType: string | null
  readonly targetId: string | null
  readonly meta: Readonly<Record<string, unknown>> | null
  readonly ip: string | null
  readonly createdAtMs: number
}

export interface AdminUserRow {
  readonly id: string
  readonly email: string
  readonly displayName: string
  readonly major: MajorCode | null
  readonly entryYear: number | null
  readonly role: UserRole
  readonly isTest: boolean
  readonly completedCount: number
  readonly totalScore: number
  readonly totalTimeSeconds: number
  readonly golfInstructions: number | null
  readonly createdAtMs: number
}

export interface AdminUsersResponse {
  readonly page: number
  readonly pageSize: number
  readonly total: number
  readonly users: readonly AdminUserRow[]
}

export interface SessionLookupResult {
  readonly session: AuthSession | null
  readonly expired: boolean
  readonly networkErrorFa?: string
}

export type SignInResult =
  | { readonly ok: true; readonly session: AuthSession }
  | {
      readonly ok: false
      readonly errorFa: string
      readonly retryable?: boolean
    }

export interface RegisterPayload {
  readonly email: string
  readonly password: string
  readonly displayName?: string
  readonly major?: MajorCode | null
  readonly entryYear?: number | null
}

export interface ProfileUpdatePayload {
  readonly displayName?: string
  readonly major?: MajorCode | null
  readonly entryYear?: number | null
  readonly markOnboardingComplete?: boolean
}

export interface AuthService {
  readonly mode: 'local-mock' | 'remote-api'
  getSession(nowMs?: number): Promise<SessionLookupResult>
  getGoogleAuthStartUrl(returnTo?: string): string
  loginWithGmail(email: string, password: string): Promise<SignInResult>
  registerWithGmail(payload: RegisterPayload): Promise<SignInResult>
  signInWithGmail(
    email: string,
    displayName?: string,
    password?: string,
    nowMs?: number,
  ): Promise<SignInResult>
  enterGuestMode(nowMs?: number): Promise<AuthSession>
  updateProfile(payload: ProfileUpdatePayload): Promise<AuthSession | null>
  updateDisplayName(displayName: string, nowMs?: number): Promise<AuthSession | null>
  signOut(): Promise<void>
}

export interface LeaderboardService {
  readonly mode: 'local-mock' | 'remote-api'
  startStage(stageOrder: number): Promise<void>
  recordHint(stageOrder: number): Promise<void>
  submitStageSolution(
    stageOrder: number,
    solutionPayload: unknown,
  ): Promise<StageSubmitOutcome>
  submitStageResult(
    session: AuthSession,
    submission: StageSubmission,
    nowMs?: number,
  ): Promise<void>
  getMyProgress(): Promise<ServerProgressResponse | null>
  getPublicConfig(): Promise<PublicConfigResponse>
  getLeaderboard(
    currentUserId?: string,
    filters?: LeaderboardFilters,
  ): Promise<readonly LeaderboardEntry[]>
  getLeaderboardWithFaculties(
    currentUserId?: string,
    filters?: LeaderboardFilters,
  ): Promise<LeaderboardResponse>
}

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly retryable: boolean
  readonly expired: boolean

  constructor(
    messageFa: string,
    options?: {
      readonly status?: number
      readonly code?: string
      readonly retryable?: boolean
      readonly expired?: boolean
    },
  ) {
    super(messageFa)
    this.name = 'ApiClientError'
    this.status = options?.status ?? 0
    this.code = options?.code ?? 'NETWORK_ERROR'
    this.retryable = options?.retryable ?? false
    this.expired = options?.expired ?? false
  }
}

export function translateHttpFailure(
  status: number,
  body?: { readonly error?: unknown; readonly code?: unknown } | null,
): ApiClientError {
  const code = typeof body?.code === 'string' ? body.code : ''
  const serverMsg =
    typeof body?.error === 'string' && body.error.trim().length > 0
      ? body.error.trim()
      : null

  if (status === 429 || code === 'RATE_LIMITED') {
    return new ApiClientError(
      serverMsg ??
        'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
      { status: 429, code: 'RATE_LIMITED', retryable: true },
    )
  }

  if (status === 401) {
    const expired = code === 'SESSION_EXPIRED'
    return new ApiClientError(
      serverMsg ??
        (expired
          ? 'نشست شما پس از ۲ روز منقضی شد. لطفاً دوباره وارد شوید.'
          : 'نشست کاربری معتبر نیست؛ لطفاً دوباره وارد شوید.'),
      {
        status: 401,
        code: expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED',
        expired,
      },
    )
  }

  if (status === 403) {
    return new ApiClientError(
      serverMsg ?? 'شما دسترسی لازم برای این بخش را ندارید.',
      { status: 403, code: 'FORBIDDEN' },
    )
  }

  if (status >= 500) {
    return new ApiClientError(
      'سرور موقتاً در دسترس نیست؛ لطفاً لحظاتی بعد دوباره تلاش کنید.',
      { status, code: 'SERVER_UNAVAILABLE', retryable: true },
    )
  }

  return new ApiClientError(
    serverMsg ?? 'درخواست با خطا مواجه شد؛ لطفاً دوباره بررسی کنید.',
    { status, code: code || 'REQUEST_FAILED', retryable: false },
  )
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
  const keepCount = local.length <= 2 ? 1 : Math.min(3, local.length)
  return `${local.slice(0, keepCount)}***@${domain}`
}

function defaultDisplayNameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'مهندس'
  return local.slice(0, 24) || 'مهندس'
}

const SESSION_KEY = 'ethw:auth:session:v1'
const LEADERBOARD_KEY = 'ethw:leaderboard:v1'
const PROFILES_KEY = 'ethw:profiles:v1'

interface StoredUserRecord {
  readonly userId: string
  readonly displayName: string
  readonly maskedEmail: string
  readonly major?: MajorCode | null
  readonly entryYear?: number | null
  readonly stageScores: Readonly<
    Record<string, { readonly score: number; readonly elapsedSeconds: number }>
  >
  readonly updatedAtMs: number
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

function readProfileMap(): Record<
  string,
  {
    readonly displayName: string
    readonly major?: MajorCode | null
    readonly entryYear?: number | null
  }
> {
  const raw = safeReadStorage(PROFILES_KEY)
  if (!raw) {
    return {}
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {}
    }
    const out: Record<
      string,
      {
        readonly displayName: string
        readonly major?: MajorCode | null
        readonly entryYear?: number | null
      }
    > = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string') {
        out[k] = { displayName: v }
      } else if (typeof v === 'object' && v !== null) {
        const obj = v as {
          displayName?: unknown
          major?: unknown
          entryYear?: unknown
        }
        out[k] = {
          displayName: typeof obj.displayName === 'string' ? obj.displayName : '',
          major:
            obj.major === 'ee' || obj.major === 'ce' || obj.major === 'other'
              ? obj.major
              : null,
          entryYear: typeof obj.entryYear === 'number' ? obj.entryYear : null,
        }
      }
    }
    return out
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

function buildEmptyFaculties(): readonly FacultyComparisonRow[] {
  return [
    {
      major: 'ee',
      labelFa: 'مهندسی برق',
      participantCount: 0,
      activeParticipantCount: 0,
      totalCompletedStages: 0,
      averageScore: 0,
      averageTimeSeconds: 0,
      averageScorePerActivePlayer: 0,
    },
    {
      major: 'ce',
      labelFa: 'مهندسی کامپیوتر',
      participantCount: 0,
      activeParticipantCount: 0,
      totalCompletedStages: 0,
      averageScore: 0,
      averageTimeSeconds: 0,
      averageScorePerActivePlayer: 0,
    },
    {
      major: 'other',
      labelFa: 'سایر رشته‌ها',
      participantCount: 0,
      activeParticipantCount: 0,
      totalCompletedStages: 0,
      averageScore: 0,
      averageTimeSeconds: 0,
      averageScorePerActivePlayer: 0,
    },
  ]
}

/**
 * Local fallback adapter backed by `localStorage`.
 * Enabled only when `VITE_USE_MOCK_API=true` (or directly in unit tests).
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

  async loginWithGmail(email: string, password: string): Promise<SignInResult> {
    return this.signInWithGmail(email, undefined, password)
  }

  async registerWithGmail(payload: RegisterPayload): Promise<SignInResult> {
    const res = await this.signInWithGmail(
      payload.email,
      payload.displayName,
      payload.password,
    )
    if (!res.ok) {
      return res
    }
    const updated = await this.updateProfile({
      displayName: payload.displayName,
      major: payload.major ?? null,
      entryYear: payload.entryYear ?? null,
    })
    return { ok: true, session: updated ?? res.session }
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
    const profiles = readProfileMap()
    const existingProfile = profiles[userId]
    const trimmedName = displayName?.trim() ?? ''
    const resolvedName =
      trimmedName ||
      existingProfile?.displayName ||
      defaultDisplayNameFromEmail(normalized)

    profiles[userId] = {
      displayName: resolvedName,
      major: existingProfile?.major ?? null,
      entryYear: existingProfile?.entryYear ?? null,
    }
    safeWriteStorage(PROFILES_KEY, JSON.stringify(profiles))

    const session: AuthSession = {
      token: `local-mock-${nowMs}`,
      user: {
        id: userId,
        email: normalized,
        displayName: resolvedName,
        major: existingProfile?.major ?? null,
        entryYear: existingProfile?.entryYear ?? null,
        role: 'user',
        isGuest: false,
      },
      createdAtMs: nowMs,
      expiresAtMs: nowMs + SESSION_DURATION_MS,
    }

    safeWriteStorage(SESSION_KEY, JSON.stringify(session))

    const records = readLeaderboardRecords()
    if (!records[userId]) {
      records[userId] = {
        userId,
        displayName: resolvedName,
        maskedEmail: maskEmail(normalized),
        major: session.user.major ?? null,
        entryYear: session.user.entryYear ?? null,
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

  async updateProfile(payload: ProfileUpdatePayload): Promise<AuthSession | null> {
    const { session } = await this.getSession()
    if (!session || session.user.isGuest) {
      return null
    }
    const cleanName =
      payload.displayName !== undefined
        ? payload.displayName.trim().slice(0, 32) ||
          defaultDisplayNameFromEmail(session.user.email)
        : session.user.displayName
    const nextMajor =
      payload.major !== undefined ? payload.major : session.user.major ?? null
    const nextYear =
      payload.entryYear !== undefined
        ? payload.entryYear
        : session.user.entryYear ?? null

    const updatedSession: AuthSession = {
      ...session,
      user: {
        ...session.user,
        displayName: cleanName,
        major: nextMajor,
        entryYear: nextYear,
        onboardingCompleted:
          payload.markOnboardingComplete === true
            ? true
            : session.user.onboardingCompleted,
      },
    }
    safeWriteStorage(SESSION_KEY, JSON.stringify(updatedSession))

    const profiles = readProfileMap()
    profiles[session.user.id] = {
      displayName: cleanName,
      major: nextMajor,
      entryYear: nextYear,
    }
    safeWriteStorage(PROFILES_KEY, JSON.stringify(profiles))

    const records = readLeaderboardRecords()
    if (records[session.user.id]) {
      records[session.user.id] = {
        ...records[session.user.id],
        displayName: cleanName,
        major: nextMajor,
        entryYear: nextYear,
      }
      safeWriteStorage(LEADERBOARD_KEY, JSON.stringify(records))
    }

    return updatedSession
  }

  async updateDisplayName(
    displayName: string,
    _nowMs = Date.now(),
  ): Promise<AuthSession | null> {
    return this.updateProfile({ displayName })
  }

  async signOut(): Promise<void> {
    safeRemoveStorage(SESSION_KEY)
  }

  async startStage(_stageOrder: number): Promise<void> {
    // Local mock tracks time client-side.
  }

  async recordHint(_stageOrder: number): Promise<void> {
    // Local mock tracks hints client-side.
  }

  async submitStageSolution(
    stageOrder: number,
    _solutionPayload: unknown,
  ): Promise<StageSubmitOutcome> {
    return { ok: true, score: stageOrder * 100 }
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
      major: session.user.major ?? null,
      entryYear: session.user.entryYear ?? null,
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
      major: session.user.major ?? null,
      entryYear: session.user.entryYear ?? null,
      stageScores: nextStageScores,
      updatedAtMs: submission.completedAtMs,
    }

    safeWriteStorage(LEADERBOARD_KEY, JSON.stringify(records))
  }

  async getMyProgress(): Promise<ServerProgressResponse | null> {
    return null
  }

  getGoogleAuthStartUrl(_returnTo = '/'): string {
    return '#local-mock-google-auth'
  }

  async getPublicConfig(): Promise<PublicConfigResponse> {
    return {
      status: 'open',
      notice: '',
      googleAuthEnabled: false,
      adminPasswordLoginEnabled: true,
      allowNonGmail: false,
    }
  }

  async getLeaderboard(
    currentUserId?: string,
    filters?: LeaderboardFilters,
  ): Promise<readonly LeaderboardEntry[]> {
    const res = await this.getLeaderboardWithFaculties(currentUserId, filters)
    return res.entries
  }

  async getLeaderboardWithFaculties(
    currentUserId?: string,
    filters?: LeaderboardFilters,
  ): Promise<LeaderboardResponse> {
    const records = readLeaderboardRecords()
    const allEntries: LeaderboardEntry[] = Object.values(records).map((rec) => {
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
        major: rec.major ?? null,
        entryYear: rec.entryYear ?? null,
        completedCount: stages.length,
        totalScore,
        totalTimeSeconds,
        updatedAtMs: rec.updatedAtMs,
        isCurrentUser: currentUserId === rec.userId,
      }
    })

    const filtered = allEntries
      .filter((e) => {
        if (filters?.major && filters.major !== 'all' && e.major !== filters.major) {
          return false
        }
        if (
          filters?.entryYear &&
          filters.entryYear !== 'all' &&
          e.entryYear !== filters.entryYear
        ) {
          return false
        }
        return true
      })
      .sort(compareLeaderboardEntries)

    const faculties = buildEmptyFaculties().map((base) => {
      const group = allEntries.filter((e) => e.major === base.major)
      const active = group.filter((e) => e.completedCount > 0)
      const totalCompletedStages = group.reduce(
        (acc, e) => acc + e.completedCount,
        0,
      )
      const sumScore = group.reduce((acc, e) => acc + e.totalScore, 0)
      const activeTime = active.reduce((acc, e) => acc + e.totalTimeSeconds, 0)
      const activeScore = active.reduce((acc, e) => acc + e.totalScore, 0)
      return {
        ...base,
        participantCount: group.length,
        activeParticipantCount: active.length,
        totalCompletedStages,
        averageScore:
          group.length > 0 ? Math.round((sumScore / group.length) * 10) / 10 : 0,
        averageTimeSeconds:
          active.length > 0 ? Math.round(activeTime / active.length) : 0,
        averageScorePerActivePlayer:
          active.length > 0
            ? Math.round((activeScore / active.length) * 10) / 10
            : 0,
      }
    })

    return { entries: filtered, faculties }
  }
}

const GUEST_MODE_KEY = 'ethw:guest_mode:v1'
const REQUEST_TIMEOUT_MS = 10_000

/**
 * Real HTTP client adapter communicating with the Node.js + SQLite backend (`server/`).
 */
export class HttpApiAdapter implements AuthService, LeaderboardService {
  readonly mode = 'remote-api' as const
  private readonly baseUrl: string

  constructor(baseUrl?: string) {
    const envBase =
      baseUrl ??
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
        ? String(import.meta.env.VITE_API_BASE_URL)
        : '/api')
    const trimmed = envBase.trim().replace(/\/+$/, '')
    this.baseUrl = trimmed || '/api'
  }

  private async requestJson<T>(
    path: string,
    init?: RequestInit,
  ): Promise<T> {
    const controller = new AbortController()
    const timer = globalThis.setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT_MS,
    )

    let response: Response
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        credentials: 'include',
        headers: {
          ...(init?.body !== undefined
            ? { 'Content-Type': 'application/json' }
            : {}),
          ...init?.headers,
        },
        signal: controller.signal,
      })
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError'
      throw new ApiClientError(
        isTimeout
          ? 'پاسخ‌گویی سرور بیش از حد طول کشید؛ لطفاً دوباره تلاش کنید.'
          : 'ارتباط با سرور برقرار نشد؛ لطفاً اتصال اینترنت یا وضعیت سرور را بررسی کنید.',
        { status: 0, code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR', retryable: true },
      )
    } finally {
      globalThis.clearTimeout(timer)
    }

    let parsedBody: unknown = null
    const contentType = response.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      try {
        parsedBody = await response.json()
      } catch {
        parsedBody = null
      }
    }

    if (!response.ok) {
      throw translateHttpFailure(
        response.status,
        parsedBody as { error?: unknown; code?: unknown } | null,
      )
    }

    return parsedBody as T
  }

  getGoogleAuthStartUrl(returnTo = '/'): string {
    const cleanReturnTo =
      returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/'
    return `${this.baseUrl}/auth/google/start?returnTo=${encodeURIComponent(cleanReturnTo)}`
  }

  async getSession(nowMs = Date.now()): Promise<SessionLookupResult> {
    try {
      const data = await this.requestJson<{
        readonly user: {
          readonly id: string
          readonly email: string
          readonly displayName: string
          readonly googleName?: string | null
          readonly avatarUrl?: string | null
          readonly authProvider?: 'google' | 'admin_password'
          readonly onboardingCompleted?: boolean
          readonly major?: MajorCode | null
          readonly entryYear?: number | null
          readonly role?: UserRole
          readonly isTest?: boolean
        }
        readonly session: {
          readonly createdAtMs: number
          readonly expiresAtMs: number
        }
      }>('/auth/me', { method: 'GET' })

      safeRemoveStorage(GUEST_MODE_KEY)
      return {
        session: {
          token: 'cookie-session',
          user: { ...data.user, isGuest: false },
          createdAtMs: data.session.createdAtMs,
          expiresAtMs: data.session.expiresAtMs,
        },
        expired: false,
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 401) {
          if (err.expired) {
            return { session: null, expired: true }
          }
          // Not authenticated on server -> check if user explicitly chose guest mode
          if (safeReadStorage(GUEST_MODE_KEY) === 'true') {
            return {
              session: {
                token: 'guest-local',
                user: {
                  id: 'guest',
                  email: '',
                  displayName: 'مهمان',
                  isGuest: true,
                },
                createdAtMs: nowMs,
                expiresAtMs: nowMs + SESSION_DURATION_MS,
              },
              expired: false,
            }
          }
          return { session: null, expired: false }
        }
        return {
          session:
            safeReadStorage(GUEST_MODE_KEY) === 'true'
              ? {
                  token: 'guest-local',
                  user: {
                    id: 'guest',
                    email: '',
                    displayName: 'مهمان',
                    isGuest: true,
                  },
                  createdAtMs: nowMs,
                  expiresAtMs: nowMs + SESSION_DURATION_MS,
                }
              : null,
          expired: false,
          networkErrorFa: err.message,
        }
      }
      return {
        session: null,
        expired: false,
        networkErrorFa: 'ارتباط با سرور برقرار نشد.',
      }
    }
  }

  async loginWithGmail(email: string, password: string): Promise<SignInResult> {
    try {
      const data = await this.requestJson<{
        readonly user: {
          readonly id: string
          readonly email: string
          readonly displayName: string
          readonly major?: MajorCode | null
          readonly entryYear?: number | null
          readonly role?: UserRole
          readonly isTest?: boolean
        }
        readonly session: {
          readonly createdAtMs: number
          readonly expiresAtMs: number
        }
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })

      safeRemoveStorage(GUEST_MODE_KEY)
      return {
        ok: true,
        session: {
          token: 'cookie-session',
          user: { ...data.user, isGuest: false },
          createdAtMs: data.session.createdAtMs,
          expiresAtMs: data.session.expiresAtMs,
        },
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        return { ok: false, errorFa: err.message, retryable: err.retryable }
      }
      return { ok: false, errorFa: 'ورود به حساب با خطا مواجه شد.', retryable: true }
    }
  }

  async registerWithGmail(_payload: RegisterPayload): Promise<SignInResult> {
    return {
      ok: false,
      errorFa: 'ثبت‌نام با رمز عبور غیرفعال است؛ لطفاً با حساب Google وارد شوید.',
    }
  }

  async signInWithGmail(
    email: string,
    _displayName?: string,
    password = '',
  ): Promise<SignInResult> {
    return this.loginWithGmail(email, password)
  }

  async enterGuestMode(nowMs = Date.now()): Promise<AuthSession> {
    safeWriteStorage(GUEST_MODE_KEY, 'true')
    return {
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
  }

  async updateProfile(payload: ProfileUpdatePayload): Promise<AuthSession | null> {
    const data = await this.requestJson<{
      readonly user: {
        readonly id: string
        readonly email: string
        readonly displayName: string
        readonly googleName?: string | null
        readonly avatarUrl?: string | null
        readonly authProvider?: 'google' | 'admin_password'
        readonly onboardingCompleted?: boolean
        readonly major?: MajorCode | null
        readonly entryYear?: number | null
        readonly role?: UserRole
        readonly isTest?: boolean
      }
    }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })

    const me = await this.getSession()
    if (me.session) {
      return {
        ...me.session,
        user: { ...data.user, isGuest: false },
      }
    }
    return null
  }

  async updateDisplayName(displayName: string): Promise<AuthSession | null> {
    return this.updateProfile({ displayName })
  }

  async signOut(): Promise<void> {
    safeRemoveStorage(GUEST_MODE_KEY)
    try {
      await this.requestJson('/auth/logout', { method: 'POST' })
    } catch {
      // Clear client state even if offline during sign-out.
    }
  }

  async startStage(stageOrder: number): Promise<void> {
    await this.requestJson(`/stages/${stageOrder}/start`, { method: 'POST' })
  }

  async recordHint(stageOrder: number): Promise<void> {
    await this.requestJson(`/stages/${stageOrder}/hint`, { method: 'POST' })
  }

  async submitStageSolution(
    stageOrder: number,
    solutionPayload: unknown,
  ): Promise<StageSubmitOutcome> {
    try {
      const res = await this.requestJson<{
        readonly ok: true
        readonly score: number
        readonly elapsedSeconds: number
        readonly hintsUsed: number
        readonly mistakes: number
        readonly golfInstructions: number | null
        readonly golfCycles: number | null
        readonly breakdown: { readonly precisionBonus: number }
      }>(`/stages/${stageOrder}/submit`, {
        method: 'POST',
        body: JSON.stringify(solutionPayload),
      })

      return {
        ok: true,
        score: res.score,
        elapsedSeconds: res.elapsedSeconds,
        hintsUsed: res.hintsUsed,
        mistakes: res.mistakes,
        precisionBonus: res.breakdown.precisionBonus > 0,
        golfInstructions: res.golfInstructions,
        golfCycles: res.golfCycles,
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        return {
          ok: false,
          errorFa: err.message,
          code: err.code,
          retryable: err.retryable,
          expired: err.expired,
        }
      }
      return {
        ok: false,
        errorFa: 'ثبت نتیجه در سرور با خطا مواجه شد.',
        retryable: true,
      }
    }
  }

  async submitStageResult(): Promise<void> {
    // Deprecated in remote mode: submissions happen via `submitStageSolution`.
  }

  async getMyProgress(): Promise<ServerProgressResponse | null> {
    return this.requestJson<ServerProgressResponse>('/progress/me', {
      method: 'GET',
    })
  }

  async getLeaderboard(
    currentUserId?: string,
    filters?: LeaderboardFilters,
  ): Promise<readonly LeaderboardEntry[]> {
    const res = await this.getLeaderboardWithFaculties(currentUserId, filters)
    return res.entries
  }

  async getLeaderboardWithFaculties(
    _currentUserId?: string,
    filters?: LeaderboardFilters,
  ): Promise<LeaderboardResponse> {
    const params = new URLSearchParams()
    if (filters?.major) {
      params.set('major', filters.major)
    }
    if (filters?.entryYear !== undefined) {
      params.set('entryYear', String(filters.entryYear))
    }
    if (filters?.limit !== undefined) {
      params.set('limit', String(filters.limit))
    }
    const qs = params.toString()
    return this.requestJson<LeaderboardResponse>(
      `/leaderboard${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    )
  }

  // ---- Admin APIs ----

  async getPublicConfig(): Promise<PublicConfigResponse> {
    return this.requestJson<PublicConfigResponse>('/public/config', {
      method: 'GET',
    })
  }

  async getAdminStats(includeTest: boolean): Promise<AdminStatsResponse> {
    return this.requestJson<AdminStatsResponse>(
      `/admin/stats?includeTest=${includeTest ? 'true' : 'false'}`,
      { method: 'GET' },
    )
  }

  async updateAdminSettings(payload: {
    readonly status?: CompetitionStatus
    readonly notice?: string
  }): Promise<PublicConfigResponse> {
    return this.requestJson<PublicConfigResponse>('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  }

  async getAdminUsers(params: {
    readonly search?: string
    readonly major?: string
    readonly onlyTest?: boolean
    readonly page?: number
    readonly pageSize?: number
  }): Promise<AdminUsersResponse> {
    const qs = new URLSearchParams()
    if (params.search) qs.set('search', params.search)
    if (params.major) qs.set('major', params.major)
    if (params.onlyTest) qs.set('onlyTest', 'true')
    if (params.page) qs.set('page', String(params.page))
    if (params.pageSize) qs.set('pageSize', String(params.pageSize))
    return this.requestJson<AdminUsersResponse>(`/admin/users?${qs.toString()}`, {
      method: 'GET',
    })
  }

  async getAdminUserDetail(userId: string): Promise<AdminUserDetailResponse> {
    return this.requestJson<AdminUserDetailResponse>(
      `/admin/users/${encodeURIComponent(userId)}`,
      { method: 'GET' },
    )
  }

  async resetAdminUserProgress(
    userId: string,
    stageId?: number | null,
  ): Promise<void> {
    await this.requestJson(
      `/admin/users/${encodeURIComponent(userId)}/reset-progress`,
      {
        method: 'POST',
        body: JSON.stringify(stageId ? { stageId } : {}),
      },
    )
  }

  async revokeAdminUserSessions(
    userId: string,
  ): Promise<{ readonly revokedCount: number }> {
    return this.requestJson<{ readonly revokedCount: number }>(
      `/admin/users/${encodeURIComponent(userId)}/revoke-sessions`,
      { method: 'POST' },
    )
  }

  async getAdminAuditLogs(
    limit = 50,
  ): Promise<{ readonly logs: readonly AdminAuditLogRow[] }> {
    return this.requestJson<{ readonly logs: readonly AdminAuditLogRow[] }>(
      `/admin/audit-logs?limit=${limit}`,
      { method: 'GET' },
    )
  }

  async setAdminUserTestFlag(userId: string, isTest: boolean): Promise<void> {
    await this.requestJson(`/admin/users/${encodeURIComponent(userId)}/test-flag`, {
      method: 'PATCH',
      body: JSON.stringify({ isTest }),
    })
  }

  async deleteAdminUser(userId: string): Promise<void> {
    await this.requestJson(`/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    })
  }

  async cleanupAdminTestUsers(): Promise<{ readonly deletedCount: number }> {
    return this.requestJson<{ readonly deletedCount: number }>(
      '/admin/cleanup-test-users',
      {
        method: 'POST',
        body: JSON.stringify({ confirm: 'DELETE_TEST_USERS' }),
      },
    )
  }

  async exportAdminCsvBlob(includeTest: boolean): Promise<Blob> {
    const response = await fetch(
      `${this.baseUrl}/admin/export.csv?includeTest=${includeTest ? 'true' : 'false'}`,
      { method: 'GET', credentials: 'include' },
    )
    if (!response.ok) {
      throw translateHttpFailure(response.status, null)
    }
    return response.blob()
  }
}

const USE_MOCK_API =
  typeof import.meta !== 'undefined' &&
  import.meta.env?.VITE_USE_MOCK_API === 'true'

export const apiClient: AuthService & LeaderboardService = USE_MOCK_API
  ? new LocalMockAdapter()
  : new HttpApiAdapter()
