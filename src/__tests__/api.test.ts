import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  HttpApiAdapter,
  LocalMockAdapter,
  SESSION_DURATION_MS,
  maskEmail,
  translateHttpFailure,
  validateGmailAddress,
} from '../services/api.ts'

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.get(key) ?? null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
  }
}

describe('Auth & Leaderboard LocalMockAdapter', () => {
  it('validates and masks Gmail addresses cleanly', () => {
    const valid = validateGmailAddress('  Sajjad.Dev@Gmail.com ')
    expect(valid.ok).toBe(true)
    if (valid.ok) {
      expect(valid.normalized).toBe('sajjad.dev@gmail.com')
    }
    expect(validateGmailAddress('user@yahoo.com').ok).toBe(false)
    expect(validateGmailAddress('not-an-email').ok).toBe(false)
    expect(maskEmail('sajjad.dev@gmail.com')).toBe('saj***@gmail.com')
  })

  it('enforces strict 48-hour session expiry and never stores passwords', async () => {
    const mockStorage = createMemoryStorage()
    ;(globalThis as unknown as { window: { localStorage: Storage } }).window = {
      localStorage: mockStorage,
    }

    const adapter = new LocalMockAdapter()
    const t0 = 1_700_000_000_000

    const signIn = await adapter.signInWithGmail(
      'student@gmail.com',
      'دانشجو',
      'SuperSecret123!',
      t0,
    )
    expect(signIn.ok).toBe(true)
    if (signIn.ok) {
      expect(signIn.session.expiresAtMs).toBe(t0 + SESSION_DURATION_MS)
      // Ensure password never appears in stored session JSON
      const rawSession = mockStorage.getItem('ethw:auth:session:v1') ?? ''
      expect(rawSession).not.toContain('SuperSecret123')
    }

    // Valid just before 48h
    const beforeExpiry = await adapter.getSession(t0 + SESSION_DURATION_MS - 1)
    expect(beforeExpiry.expired).toBe(false)
    expect(beforeExpiry.session?.user.email).toBe('student@gmail.com')

    // Expired at exact 48h boundary
    const afterExpiry = await adapter.getSession(t0 + SESSION_DURATION_MS)
    expect(afterExpiry.expired).toBe(true)
    expect(afterExpiry.session).toBeNull()
  })

  it('ranks leaderboard users by totalScore DESC then totalTimeSeconds ASC and ignores guests', async () => {
    const mockStorage = createMemoryStorage()
    ;(globalThis as unknown as { window: { localStorage: Storage } }).window = {
      localStorage: mockStorage,
    }

    const adapter = new LocalMockAdapter()
    const t0 = 1_700_000_000_000

    const guest = await adapter.enterGuestMode(t0)
    await adapter.submitStageResult(
      guest,
      {
        stageId: 'stage-01',
        stageOrder: 1,
        score: 999,
        elapsedSeconds: 1,
        hintsUsed: 0,
        mistakes: 0,
        precisionBonus: true,
        completedAtMs: t0 + 1000,
      },
      t0 + 1000,
    )

    const alice = await adapter.signInWithGmail('alice@gmail.com', 'آلیس', '', t0)
    if (alice.ok) {
      await adapter.submitStageResult(
        alice.session,
        {
          stageId: 'stage-01',
          stageOrder: 1,
          score: 135,
          elapsedSeconds: 40,
          hintsUsed: 0,
          mistakes: 0,
          precisionBonus: true,
          completedAtMs: t0 + 2000,
        },
        t0 + 2000,
      )
    }

    const bob = await adapter.signInWithGmail('bob@gmail.com', 'باب', '', t0)
    if (bob.ok) {
      await adapter.submitStageResult(
        bob.session,
        {
          stageId: 'stage-01',
          stageOrder: 1,
          score: 135,
          elapsedSeconds: 25,
          hintsUsed: 0,
          mistakes: 0,
          precisionBonus: true,
          completedAtMs: t0 + 3000,
        },
        t0 + 3000,
      )
    }

    const board = await adapter.getLeaderboard('gmail:bob@gmail.com')
    expect(board).toHaveLength(2)
    expect(board[0].displayName).toBe('باب')
    expect(board[0].isCurrentUser).toBe(true)
    expect(board[0].maskedEmail).toBe('bob***@gmail.com')
    expect(board[1].displayName).toBe('آلیس')
  })
})

describe('HttpApiAdapter outage & status translation', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('maps 429, 401 SESSION_EXPIRED, and 503 to friendly Persian errors', () => {
    const rateLimited = translateHttpFailure(429, { code: 'RATE_LIMITED' })
    expect(rateLimited.retryable).toBe(true)
    expect(rateLimited.message).toContain('تعداد درخواست')

    const expired = translateHttpFailure(401, { code: 'SESSION_EXPIRED' })
    expect(expired.expired).toBe(true)
    expect(expired.message).toContain('منقضی')

    const down = translateHttpFailure(503, null)
    expect(down.retryable).toBe(true)
    expect(down.message).toContain('سرور')
  })

  it('catches network failures cleanly without leaking raw English errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    )
    const client = new HttpApiAdapter('/api')
    const loginRes = await client.loginWithGmail('test@gmail.com', 'password123')
    expect(loginRes.ok).toBe(false)
    if (!loginRes.ok) {
      expect(loginRes.retryable).toBe(true)
      expect(loginRes.errorFa).not.toContain('Failed to fetch')
      expect(loginRes.errorFa).toContain('سرور')
    }
  })
})
