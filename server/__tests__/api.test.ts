import fs from 'node:fs'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, describe, expect, it } from 'vitest'
import {
  NAND_AND_PRESET,
  NAND_NOT_PRESET,
  NAND_OR_PRESET,
} from '../../src/engine/gates.ts'
import { STAGE8_HELLO_WORLD_SOURCE } from '../../src/engine/cpu.ts'
import { createApp } from '../src/app.ts'
import type { ServerConfig } from '../src/config.ts'
import { initDatabase } from '../src/db.ts'
import type {
  GoogleOAuthClient,
  VerifiedGoogleIdentity,
} from '../src/googleAuth.ts'
import { hashPassword, SESSION_DURATION_MS } from '../src/security.ts'

function extractCookieHeader(res: Response): string {
  const setCookies =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : []
  const raw = setCookies[0] ?? res.headers.get('set-cookie') ?? ''
  return raw.split(';')[0] ?? ''
}

function makeTestConfig(
  dbPath: string,
  overrides?: Partial<ServerConfig>,
): ServerConfig {
  return {
    port: 0,
    nodeEnv: 'test',
    databasePath: dbPath,
    corsOrigin: 'http://localhost:5173',
    trustProxy: false,
    allowNonGmail: false,
    googleClientId: 'test-google-client-id',
    googleClientSecret: 'test-google-client-secret',
    googleRedirectUri: 'http://localhost:5173/api/auth/google/callback',
    appPublicUrl: 'http://localhost:5173',
    enableAdminPasswordLogin: true,
    adminEmail: '',
    adminPassword: '',
    authRateLimitMax: 40,
    submitRateLimitMax: 60,
    generalRateLimitMax: 300,
    ...overrides,
  }
}

function createControllableGoogleMock(initial: VerifiedGoogleIdentity) {
  let nextIdentity = initial
  let lastCall: {
    readonly code: string
    readonly codeVerifier: string
    readonly redirectUri: string
  } | null = null

  const client: GoogleOAuthClient = {
    async exchangeAndVerify(params) {
      lastCall = {
        code: params.code,
        codeVerifier: params.codeVerifier,
        redirectUri: params.redirectUri,
      }
      return nextIdentity
    },
  }

  return {
    client,
    setNextIdentity(id: VerifiedGoogleIdentity) {
      nextIdentity = id
    },
    getLastCall() {
      return lastCall
    },
  }
}

async function loginStudentViaGoogle(
  baseUrl: string,
  googleMock: ReturnType<typeof createControllableGoogleMock>,
  identity: VerifiedGoogleIdentity,
  profile?: {
    readonly displayName?: string
    readonly major?: 'ee' | 'ce' | 'other' | null
    readonly entryYear?: number | null
  },
): Promise<string> {
  googleMock.setNextIdentity(identity)
  const startRes = await fetch(`${baseUrl}/api/auth/google/start`, {
    redirect: 'manual',
  })
  expect(startRes.status).toBe(302)
  const authLocation = new URL(startRes.headers.get('location') ?? '')
  const state = authLocation.searchParams.get('state') ?? ''

  const cbRes = await fetch(
    `${baseUrl}/api/auth/google/callback?state=${encodeURIComponent(state)}&code=mock-auth-code`,
    { redirect: 'manual' },
  )
  expect(cbRes.status).toBe(302)
  const cookie = extractCookieHeader(cbRes)
  expect(cookie).toContain('ethw_session=')

  if (profile) {
    const patchRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        ...profile,
        markOnboardingComplete: true,
      }),
    })
    expect(patchRes.status).toBe(200)
  }

  return cookie
}

describe('Backend API & SQLite Integration (Google OAuth 2.0)', () => {
  const tempDirs: string[] = []

  const createTempDbPath = (): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ethw-server-test-'))
    tempDirs.push(dir)
    return path.join(dir, 'test.db')
  }

  afterAll(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('implements Google OAuth PKCE start/callback, security checks, onboarding, 48h expiry, and legacy DB migration', async () => {
    const dbPath = createTempDbPath()
    // Seed a legacy pre-Google DB to confirm safe zero-loss migration
    const legacyDb = new DatabaseSync(dbPath)
    legacyDb.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL,
        major TEXT,
        entry_year INTEGER,
        role TEXT NOT NULL DEFAULT 'user',
        is_test INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      INSERT INTO users VALUES (
        'legacy-user-1', 'returning@gmail.com', 'scrypt$salt$hash', 'لقب قبلی من', 'ee', 1401, 'user', 0, 1000, 1000
      );
    `)
    legacyDb.close()

    let nowMs = 1_700_000_000_000
    const db = initDatabase(dbPath)
    const googleMock = createControllableGoogleMock({
      sub: 'sub-first-time',
      email: 'Sajjad.EE@gmail.com',
      emailVerified: true,
      name: 'Sajjad Google Name',
      picture: 'https://example.com/avatar.png',
    })

    const app = createApp({
      db,
      config: makeTestConfig(dbPath, { adminEmail: 'boss.admin@gmail.com' }),
      nowProvider: () => nowMs,
      silentLogger: true,
      googleOAuthClient: googleMock.client,
    })

    const server = app.listen(0)
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    try {
      // 1. Start URL generates S256 PKCE challenge and rejects external open redirects
      const startRes = await fetch(
        `${baseUrl}/api/auth/google/start?returnTo=${encodeURIComponent('https://evil.example/steal')}`,
        { redirect: 'manual' },
      )
      expect(startRes.status).toBe(302)
      const googleAuthUrl = new URL(startRes.headers.get('location') ?? '')
      expect(googleAuthUrl.origin).toBe('https://accounts.google.com')
      expect(googleAuthUrl.searchParams.get('code_challenge_method')).toBe('S256')
      expect(googleAuthUrl.searchParams.get('code_challenge')).toBeTruthy()
      const state = googleAuthUrl.searchParams.get('state') ?? ''
      expect(state.length).toBeGreaterThan(20)

      // Stored oauth_states row must have sanitized returnTo='/'
      const stateRows = db
        .prepare('SELECT return_to, code_verifier FROM oauth_states')
        .all() as unknown as {
        readonly return_to: string
        readonly code_verifier: string
      }[]
      expect(stateRows).toHaveLength(1)
      expect(stateRows[0]?.return_to).toBe('/')

      // 2. Callback completes for first-time user -> onboardingCompleted=false & 48h HttpOnly cookie
      const cbRes = await fetch(
        `${baseUrl}/api/auth/google/callback?state=${encodeURIComponent(state)}&code=code-1`,
        { redirect: 'manual' },
      )
      expect(cbRes.status).toBe(302)
      expect(cbRes.headers.get('location')).toBe('http://localhost:5173/')
      const setCookieRaw = cbRes.headers.get('set-cookie') ?? ''
      expect(setCookieRaw).toContain('HttpOnly')
      const cookie = extractCookieHeader(cbRes)
      expect(googleMock.getLastCall()?.codeVerifier).toBe(
        stateRows[0]?.code_verifier,
      )

      // Replay of consumed state must be rejected cleanly
      const replayRes = await fetch(
        `${baseUrl}/api/auth/google/callback?state=${encodeURIComponent(state)}&code=code-1`,
        { redirect: 'manual' },
      )
      expect(replayRes.status).toBe(302)
      expect(replayRes.headers.get('location')).toBe(
        'http://localhost:5173/?auth_error=invalid_state',
      )

      // Inspect /api/auth/me for first-time user
      const meRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: cookie },
      })
      expect(meRes.status).toBe(200)
      const meJson = (await meRes.json()) as {
        readonly user: {
          readonly email: string
          readonly onboardingCompleted: boolean
          readonly displayName: string
          readonly googleName: string | null
          readonly avatarUrl: string | null
        }
      }
      expect(meJson.user.email).toBe('sajjad.ee@gmail.com')
      expect(meJson.user.onboardingCompleted).toBe(false)
      expect(meJson.user.googleName).toBe('Sajjad Google Name')
      expect(meJson.user.avatarUrl).toBe('https://example.com/avatar.png')
      expect(JSON.stringify(meJson)).not.toContain('sub-first-time')

      // Skip or save onboarding nickname cleanly via PATCH /api/auth/profile
      const onboardRes = await fetch(`${baseUrl}/api/auth/profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          displayName: 'سجاد برق',
          major: 'ee',
          entryYear: 1402,
          markOnboardingComplete: true,
        }),
      })
      expect(onboardRes.status).toBe(200)
      const onboardJson = (await onboardRes.json()) as {
        readonly user: {
          readonly onboardingCompleted: boolean
          readonly displayName: string
        }
      }
      expect(onboardJson.user.onboardingCompleted).toBe(true)
      expect(onboardJson.user.displayName).toBe('سجاد برق')

      // 3. Returning legacy user preserves custom display_name and links google_sub
      const returningCookie = await loginStudentViaGoogle(baseUrl, googleMock, {
        sub: 'sub-legacy-linked',
        email: 'returning@gmail.com',
        emailVerified: true,
        name: 'Different Google Full Name',
      })
      const returningMe = (await (
        await fetch(`${baseUrl}/api/auth/me`, {
          headers: { Cookie: returningCookie },
        })
      ).json()) as {
        readonly user: {
          readonly id: string
          readonly displayName: string
          readonly onboardingCompleted: boolean
        }
      }
      expect(returningMe.user.id).toBe('legacy-user-1')
      expect(returningMe.user.displayName).toBe('لقب قبلی من')
      expect(returningMe.user.onboardingCompleted).toBe(true)

      // 4. Reject unverified email and non-Gmail when ALLOW_NON_GMAIL=false
      for (const testCase of [
        {
          identity: {
            sub: 'sub-unverified',
            email: 'unverified@gmail.com',
            emailVerified: false,
          },
          expectedError: 'email_unverified',
        },
        {
          identity: {
            sub: 'sub-yahoo',
            email: 'user@university.edu',
            emailVerified: true,
          },
          expectedError: 'gmail_only',
        },
      ]) {
        googleMock.setNextIdentity(testCase.identity)
        const s = await fetch(`${baseUrl}/api/auth/google/start`, {
          redirect: 'manual',
        })
        const st = new URL(s.headers.get('location') ?? '').searchParams.get(
          'state',
        )!
        const badCb = await fetch(
          `${baseUrl}/api/auth/google/callback?state=${encodeURIComponent(st)}&code=c`,
          { redirect: 'manual' },
        )
        expect(badCb.status).toBe(302)
        expect(badCb.headers.get('location')).toBe(
          `http://localhost:5173/?auth_error=${testCase.expectedError}`,
        )
      }

      // 5. ADMIN_EMAIL automatically gets role='admin' when logging in via Google
      const adminCookie = await loginStudentViaGoogle(baseUrl, googleMock, {
        sub: 'sub-boss-admin',
        email: 'Boss.Admin@gmail.com',
        emailVerified: true,
        name: 'IEEE Admin',
      })
      const adminMe = (await (
        await fetch(`${baseUrl}/api/auth/me`, {
          headers: { Cookie: adminCookie },
        })
      ).json()) as { readonly user: { readonly role: string } }
      expect(adminMe.user.role).toBe('admin')

      // 6. POST /api/auth/register disabled (410) and student password login blocked (403)
      const regDisabled = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@gmail.com', password: 'password123' }),
      })
      expect(regDisabled.status).toBe(410)

      const studentPassLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'sajjad.ee@gmail.com',
          password: 'any-password',
        }),
      })
      expect(studentPassLogin.status).toBe(403)

      // 7. 48-hour session expiry enforced cleanly
      nowMs += SESSION_DURATION_MS + 1000
      const expiredRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: cookie },
      })
      expect(expiredRes.status).toBe(401)
      const expiredJson = (await expiredRes.json()) as {
        readonly code: string
        readonly error: string
      }
      expect(expiredJson.code).toBe('SESSION_EXPIRED')
      expect(expiredJson.error).toContain('منقضی')
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
      db.close()
    }
  })

  it('returns 503 when Google OAuth keys are missing and disables password login when ENABLE_ADMIN_PASSWORD_LOGIN=false', async () => {
    const dbPath = createTempDbPath()
    const db = initDatabase(dbPath)
    const app = createApp({
      db,
      config: makeTestConfig(dbPath, {
        googleClientId: '',
        googleClientSecret: '',
        enableAdminPasswordLogin: false,
      }),
      silentLogger: true,
    })

    const server = app.listen(0)
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    try {
      const pubRes = await fetch(`${baseUrl}/api/public/config`)
      expect(pubRes.status).toBe(200)
      const pubJson = (await pubRes.json()) as {
        readonly googleAuthEnabled: boolean
        readonly adminPasswordLoginEnabled: boolean
      }
      expect(pubJson.googleAuthEnabled).toBe(false)
      expect(pubJson.adminPasswordLoginEnabled).toBe(false)

      const startRes = await fetch(`${baseUrl}/api/auth/google/start`, {
        redirect: 'manual',
      })
      expect(startRes.status).toBe(503)

      const loginDisabled = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'admin@gmail.com',
          password: 'password123',
        }),
      })
      expect(loginDisabled.status).toBe(403)
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
      db.close()
    }
  })

  it('enforces anti-cheat stage validation, server-side scoring, and ignores client fake scores', async () => {
    const dbPath = createTempDbPath()
    let nowMs = 1_700_000_000_000
    const db = initDatabase(dbPath)
    const googleMock = createControllableGoogleMock({
      sub: 'sub-anticheat',
      email: 'anticheat@gmail.com',
      emailVerified: true,
      name: 'Anti Cheat',
    })
    const app = createApp({
      db,
      config: makeTestConfig(dbPath),
      nowProvider: () => nowMs,
      silentLogger: true,
      googleOAuthClient: googleMock.client,
    })

    const server = app.listen(0)
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    try {
      const cookie = await loginStudentViaGoogle(
        baseUrl,
        googleMock,
        {
          sub: 'sub-anticheat',
          email: 'anticheat@gmail.com',
          emailVerified: true,
        },
        { major: 'ce', entryYear: 1403 },
      )

      await fetch(`${baseUrl}/api/stages/1/start`, {
        method: 'POST',
        headers: { Cookie: cookie },
      })
      await fetch(`${baseUrl}/api/stages/1/hint`, {
        method: 'POST',
        headers: { Cookie: cookie },
      })

      const invalidS1 = await fetch(`${baseUrl}/api/stages/1/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          voltageV: 9,
          resistanceOhm: 100,
          switchClosed: true,
          score: 999999,
          elapsedSeconds: 0,
        }),
      })
      expect(invalidS1.status).toBe(422)

      nowMs += 45_000
      const validS1 = await fetch(`${baseUrl}/api/stages/1/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          voltageV: 9,
          resistanceOhm: 560,
          switchClosed: true,
          score: 999999,
          elapsedSeconds: 0,
        }),
      })
      expect(validS1.status).toBe(200)
      const s1Json = (await validS1.json()) as {
        readonly score: number
        readonly elapsedSeconds: number
        readonly hintsUsed: number
        readonly mistakes: number
      }
      expect(s1Json.elapsedSeconds).toBe(45)
      expect(s1Json.hintsUsed).toBe(1)
      expect(s1Json.mistakes).toBe(1)
      expect(s1Json.score).toBe(120)

      const cycleS3 = await fetch(`${baseUrl}/api/stages/3/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          notCircuit: {
            inputs: ['A'],
            nodes: [{ id: 'g1', gate: 'NAND', inputs: ['g1', 'A'] }],
            output: 'g1',
          },
          andCircuit: NAND_AND_PRESET,
          orCircuit: NAND_OR_PRESET,
        }),
      })
      expect(cycleS3.status).toBe(422)

      const validS3 = await fetch(`${baseUrl}/api/stages/3/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          notCircuit: NAND_NOT_PRESET,
          andCircuit: NAND_AND_PRESET,
          orCircuit: NAND_OR_PRESET,
        }),
      })
      expect(validS3.status).toBe(200)

      const invalidS8 = await fetch(`${baseUrl}/api/stages/8/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          assemblySource: 'LDI R0, 65\nOUT R0\nHLT',
        }),
      })
      expect(invalidS8.status).toBe(422)

      const validS8 = await fetch(`${baseUrl}/api/stages/8/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          assemblySource: STAGE8_HELLO_WORLD_SOURCE,
        }),
      })
      expect(validS8.status).toBe(200)

      const progRes = await fetch(`${baseUrl}/api/progress/me`, {
        headers: { Cookie: cookie },
      })
      const progJson = (await progRes.json()) as {
        readonly completedCount: number
      }
      expect(progJson.completedCount).toBe(3)
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
      db.close()
    }
  })

  it('masks public leaderboard emails, supports major/year filters & EE vs CE stats, enforces admin RBAC, and exports BOM CSV', async () => {
    const dbPath = createTempDbPath()
    const db = initDatabase(dbPath)
    const googleMock = createControllableGoogleMock({
      sub: 'sub-1',
      email: 'ab@gmail.com',
      emailVerified: true,
    })
    const app = createApp({
      db,
      config: makeTestConfig(dbPath),
      silentLogger: true,
      googleOAuthClient: googleMock.client,
    })

    const server = app.listen(0)
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    try {
      const eeCookie = await loginStudentViaGoogle(
        baseUrl,
        googleMock,
        { sub: 'sub-ee', email: 'ab@gmail.com', emailVerified: true },
        { displayName: '=SUM(1,2)', major: 'ee', entryYear: 1401 },
      )

      await fetch(`${baseUrl}/api/stages/1/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: eeCookie },
        body: JSON.stringify({
          voltageV: 9,
          resistanceOhm: 560,
          switchClosed: true,
        }),
      })

      const ceCookie = await loginStudentViaGoogle(
        baseUrl,
        googleMock,
        { sub: 'sub-ce', email: 'zahra.ce@gmail.com', emailVerified: true },
        { displayName: 'زهرا', major: 'ce', entryYear: 1402 },
      )

      const lbAll = await fetch(`${baseUrl}/api/leaderboard`)
      expect(lbAll.status).toBe(200)
      const lbAllJson = (await lbAll.json()) as {
        readonly entries: { readonly maskedEmail: string }[]
        readonly faculties: {
          readonly major: string
          readonly participantCount: number
        }[]
      }
      expect(lbAllJson.entries).toHaveLength(2)
      expect(lbAllJson.entries.some((e) => e.maskedEmail === 'a***@gmail.com')).toBe(true)
      expect(lbAllJson.entries.some((e) => e.maskedEmail === 'zah***@gmail.com')).toBe(true)
      expect(JSON.stringify(lbAllJson)).not.toContain('ab@gmail.com')
      expect(JSON.stringify(lbAllJson)).not.toContain('zahra.ce@gmail.com')

      const eeStats = lbAllJson.faculties.find((f) => f.major === 'ee')
      const ceStats = lbAllJson.faculties.find((f) => f.major === 'ce')
      expect(eeStats?.participantCount).toBe(1)
      expect(ceStats?.participantCount).toBe(1)

      const lbCe1402 = await fetch(
        `${baseUrl}/api/leaderboard?major=ce&entryYear=1402`,
      )
      const lbCeJson = (await lbCe1402.json()) as {
        readonly entries: { readonly displayName: string }[]
      }
      expect(lbCeJson.entries).toHaveLength(1)
      expect(lbCeJson.entries[0]?.displayName).toBe('زهرا')

      const forbiddenRes = await fetch(`${baseUrl}/api/admin/stats`, {
        headers: { Cookie: ceCookie },
      })
      expect(forbiddenRes.status).toBe(403)

      const adminHash = await hashPassword('admin-pass-123')
      db.prepare(`
        INSERT INTO users (id, email, password_hash, auth_provider, onboarding_completed, display_name, major, entry_year, role, is_test, created_at, updated_at)
        VALUES ('admin-1', 'admin@gmail.com', ?, 'admin_password', 1, 'Admin', 'ee', NULL, 'admin', 0, ?, ?)
      `).run(adminHash, Date.now(), Date.now())

      const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'admin@gmail.com',
          password: 'admin-pass-123',
        }),
      })
      expect(adminLogin.status).toBe(200)
      const adminCookie = extractCookieHeader(adminLogin)

      const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
        headers: { Cookie: adminCookie },
      })
      const statsJson = (await statsRes.json()) as {
        readonly totalUsers: number
        readonly totalCompletions: number
      }
      expect(statsJson.totalUsers).toBe(2)
      expect(statsJson.totalCompletions).toBe(1)

      const csvRes = await fetch(`${baseUrl}/api/admin/export.csv`, {
        headers: { Cookie: adminCookie },
      })
      const csvBuffer = Buffer.from(await csvRes.arrayBuffer())
      expect(csvBuffer[0]).toBe(0xef)
      expect(csvBuffer[1]).toBe(0xbb)
      expect(csvBuffer[2]).toBe(0xbf)
      const csvText = csvBuffer.toString('utf8')
      expect(csvText).toContain('"=SUM(1,2)"'.replace('=', "'="))
      expect(csvText).not.toContain('admin@gmail.com')

      const ceRow = db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get('zahra.ce@gmail.com') as { readonly id: string }

      await fetch(`${baseUrl}/api/admin/users/${ceRow.id}/test-flag`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ isTest: true }),
      })

      const cleanupRes = await fetch(
        `${baseUrl}/api/admin/cleanup-test-users`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ confirm: 'DELETE_TEST_USERS' }),
        },
      )
      const cleanupJson = (await cleanupRes.json()) as {
        readonly deletedCount: number
      }
      expect(cleanupJson.deletedCount).toBe(1)
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
      db.close()
    }
  })

  it('triggers rate limiting (429) with Persian error JSON', async () => {
    const dbPath = createTempDbPath()
    const db = initDatabase(dbPath)
    const app = createApp({
      db,
      config: makeTestConfig(dbPath, { authRateLimitMax: 2 }),
      silentLogger: true,
    })

    const server = app.listen(0)
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    try {
      for (let i = 0; i < 2; i++) {
        await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'missing@gmail.com',
            password: 'password123',
          }),
        })
      }

      const limited = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'missing@gmail.com',
          password: 'password123',
        }),
      })
      expect(limited.status).toBe(429)
      const json = (await limited.json()) as {
        readonly code: string
        readonly error: string
      }
      expect(json.code).toBe('RATE_LIMITED')
      expect(json.error).toContain('تعداد درخواست')
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
      db.close()
    }
  })

  it('strictly blocks admins from gameplay, pauses/ends submissions, and supports detail/reset/revoke/audit APIs', async () => {
    const dbPath = createTempDbPath()
    const db = initDatabase(dbPath)
    const googleMock = createControllableGoogleMock({
      sub: 'sub-student-1',
      email: 'student1@gmail.com',
      emailVerified: true,
    })
    const app = createApp({
      db,
      config: makeTestConfig(dbPath),
      silentLogger: true,
      googleOAuthClient: googleMock.client,
    })

    const server = app.listen(0)
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    try {
      const adminHash = await hashPassword('admin-pass-123')
      db.prepare(`
        INSERT INTO users (id, email, password_hash, auth_provider, onboarding_completed, display_name, major, entry_year, role, is_test, created_at, updated_at)
        VALUES ('admin-root', 'admin.root@gmail.com', ?, 'admin_password', 1, 'Root Admin', 'ee', 1400, 'admin', 0, ?, ?)
      `).run(adminHash, Date.now(), Date.now())

      const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'admin.root@gmail.com',
          password: 'admin-pass-123',
        }),
      })
      const adminCookie = extractCookieHeader(adminLogin)

      for (const action of ['start', 'hint', 'submit']) {
        const res = await fetch(`${baseUrl}/api/stages/1/${action}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({
            voltageV: 9,
            resistanceOhm: 560,
            switchClosed: true,
          }),
        })
        expect(res.status).toBe(403)
      }

      const studentCookie = await loginStudentViaGoogle(
        baseUrl,
        googleMock,
        {
          sub: 'sub-student-1',
          email: 'student1@gmail.com',
          emailVerified: true,
        },
        { displayName: 'دانشجو ۱', major: 'ce', entryYear: 1402 },
      )
      const sMe = (await (
        await fetch(`${baseUrl}/api/auth/me`, {
          headers: { Cookie: studentCookie },
        })
      ).json()) as { readonly user: { readonly id: string } }
      const studentId = sMe.user.id

      const submitOpen = await fetch(`${baseUrl}/api/stages/1/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: studentCookie },
        body: JSON.stringify({
          voltageV: 9,
          resistanceOhm: 560,
          switchClosed: true,
        }),
      })
      expect(submitOpen.status).toBe(200)

      for (const url of [
        `/api/admin/users/${studentId}`,
        '/api/admin/audit-logs',
        '/api/admin/settings',
      ]) {
        const r = await fetch(`${baseUrl}${url}`, {
          headers: { Cookie: studentCookie },
        })
        expect(r.status).toBe(403)
      }

      const pauseRes = await fetch(`${baseUrl}/api/admin/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          status: 'paused',
          notice: 'وقفهٔ کوتاه برای بررسی فنی',
        }),
      })
      expect(pauseRes.status).toBe(200)

      const submitPaused = await fetch(`${baseUrl}/api/stages/1/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: studentCookie },
        body: JSON.stringify({
          voltageV: 9,
          resistanceOhm: 560,
          switchClosed: true,
        }),
      })
      expect(submitPaused.status).toBe(403)
      expect(
        (await fetch(`${baseUrl}/api/progress/me`, {
          headers: { Cookie: studentCookie },
        })).status,
      ).toBe(200)
      expect((await fetch(`${baseUrl}/api/leaderboard`)).status).toBe(200)

      const detailRes = await fetch(`${baseUrl}/api/admin/users/${studentId}`, {
        headers: { Cookie: adminCookie },
      })
      expect(detailRes.status).toBe(200)
      const detailJson = (await detailRes.json()) as {
        readonly activeSessionCount: number
        readonly completions: readonly { readonly stageId: number }[]
      }
      expect(detailJson.activeSessionCount).toBe(1)
      expect(detailJson.completions).toHaveLength(1)

      const resetRes = await fetch(
        `${baseUrl}/api/admin/users/${studentId}/reset-progress`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ stageId: 1 }),
        },
      )
      expect(resetRes.status).toBe(200)

      const revokeRes = await fetch(
        `${baseUrl}/api/admin/users/${studentId}/revoke-sessions`,
        {
          method: 'POST',
          headers: { Cookie: adminCookie },
        },
      )
      expect(revokeRes.status).toBe(200)

      const studentAfterRevoke = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: studentCookie },
      })
      expect(studentAfterRevoke.status).toBe(401)

      const logsRes = await fetch(`${baseUrl}/api/admin/audit-logs?limit=20`, {
        headers: { Cookie: adminCookie },
      })
      const logsJson = (await logsRes.json()) as {
        readonly logs: readonly { readonly action: string }[]
      }
      const actions = logsJson.logs.map((l) => l.action)
      expect(actions).toContain('admin.update_settings')
      expect(actions).toContain('admin.reset_progress')
      expect(actions).toContain('admin.revoke_sessions')
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
      db.close()
    }
  })
})
