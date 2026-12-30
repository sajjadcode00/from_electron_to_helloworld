import fs from 'node:fs'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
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
    adminEmail: '',
    adminPassword: '',
    authRateLimitMax: 20,
    submitRateLimitMax: 60,
    generalRateLimitMax: 300,
    ...overrides,
  }
}

describe('Backend API & SQLite Integration', () => {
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

  it('registers, hashes password with scrypt, rejects wrong password, and persists across DB reopen', async () => {
    const dbPath = createTempDbPath()
    let nowMs = 1_700_000_000_000
    const db = initDatabase(dbPath)
    const app = createApp({
      db,
      config: makeTestConfig(dbPath),
      nowProvider: () => nowMs,
      silentLogger: true,
    })

    const server = app.listen(0)
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    try {
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: '  Sajjad.EE@gmail.com ',
          password: 'super-secret-password',
          displayName: '=CMD|calc', // also tests CSV formula escaping later
          major: 'ee',
          entryYear: 1402,
        }),
      })
      expect(regRes.status).toBe(201)
      const cookie = extractCookieHeader(regRes)
      expect(cookie).toContain('ethw_session=')

      const userRow = db
        .prepare('SELECT email, password_hash FROM users WHERE email = ?')
        .get('sajjad.ee@gmail.com') as {
        readonly email: string
        readonly password_hash: string
      }
      expect(userRow.email).toBe('sajjad.ee@gmail.com')
      expect(userRow.password_hash.startsWith('scrypt$')).toBe(true)
      expect(userRow.password_hash).not.toContain('super-secret-password')

      // Wrong password rejected
      const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'sajjad.ee@gmail.com',
          password: 'wrong-password',
        }),
      })
      expect(badLogin.status).toBe(401)

      // Valid login works
      const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'sajjad.ee@gmail.com',
          password: 'super-secret-password',
        }),
      })
      expect(goodLogin.status).toBe(200)
      const loginCookie = extractCookieHeader(goodLogin)

      const meRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: loginCookie },
      })
      expect(meRes.status).toBe(200)
      const meJson = (await meRes.json()) as {
        readonly user: { readonly email: string; readonly major: string }
      }
      expect(meJson.user.email).toBe('sajjad.ee@gmail.com')
      expect(meJson.user.major).toBe('ee')

      // Simulate 48-hour session expiry
      nowMs += SESSION_DURATION_MS + 1000
      const expiredRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Cookie: loginCookie },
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

    // Reopen SQLite DB and verify user persisted
    const reopenedDb = initDatabase(dbPath)
    try {
      const persisted = reopenedDb
        .prepare('SELECT email, display_name, major FROM users WHERE email = ?')
        .get('sajjad.ee@gmail.com') as {
        readonly email: string
        readonly display_name: string
        readonly major: string
      }
      expect(persisted).toBeDefined()
      expect(persisted.display_name).toBe('=CMD|calc')
      expect(persisted.major).toBe('ee')
    } finally {
      reopenedDb.close()
    }
  })

  it('enforces anti-cheat stage validation, server-side scoring, and ignores client fake scores', async () => {
    const dbPath = createTempDbPath()
    let nowMs = 1_700_000_000_000
    const db = initDatabase(dbPath)
    const app = createApp({
      db,
      config: makeTestConfig(dbPath),
      nowProvider: () => nowMs,
      silentLogger: true,
    })

    const server = app.listen(0)
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    try {
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'anticheat@gmail.com',
          password: 'password123',
          major: 'ce',
          entryYear: 1403,
        }),
      })
      const cookie = extractCookieHeader(regRes)

      // Start Stage 1 and record 1 hint + 1 invalid attempt (burned LED)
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
          resistanceOhm: 100, // 70 mA -> burned LED
          switchClosed: true,
          score: 999999, // spoof attempt must be ignored
          elapsedSeconds: 0,
        }),
      })
      expect(invalidS1.status).toBe(422)

      // Advance clock by 45 seconds and submit valid Stage 1 solution (9V, 560Ω -> 12.5 mA)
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
      // Base 100 + Precision 15 + Speed 20 (<=60s) - Hint 15 - Mistake 0 (1st is grace) = 120
      expect(s1Json.score).toBe(120)

      // Stage 3: reject cycle in NAND DAG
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

      // Stage 3: valid NAND-only circuits pass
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

      // Stage 8: reject assembly that prints wrong text
      const invalidS8 = await fetch(`${baseUrl}/api/stages/8/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          assemblySource: 'LDI R0, 65\nOUT R0\nHLT',
        }),
      })
      expect(invalidS8.status).toBe(422)

      // Stage 8: valid HELLO WORLD assembly passes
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
      expect(progRes.status).toBe(200)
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
    const app = createApp({
      db,
      config: makeTestConfig(dbPath),
      silentLogger: true,
    })

    const server = app.listen(0)
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    try {
      // Create EE user with short email local part & formula display name
      const r1 = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'ab@gmail.com',
          password: 'password123',
          displayName: '=SUM(1,2)',
          major: 'ee',
          entryYear: 1401,
        }),
      })
      const eeCookie = extractCookieHeader(r1)
      await fetch(`${baseUrl}/api/stages/1/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: eeCookie },
        body: JSON.stringify({
          voltageV: 9,
          resistanceOhm: 560,
          switchClosed: true,
        }),
      })

      // Create CE user
      const r2 = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'zahra.ce@gmail.com',
          password: 'password123',
          displayName: 'زهرا',
          major: 'ce',
          entryYear: 1402,
        }),
      })
      const ceCookie = extractCookieHeader(r2)

      // Public leaderboard: masks emails & filters properly
      const lbAll = await fetch(`${baseUrl}/api/leaderboard`)
      expect(lbAll.status).toBe(200)
      const lbAllJson = (await lbAll.json()) as {
        readonly entries: {
          readonly maskedEmail: string
          readonly major: string
        }[]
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

      // Normal user blocked from admin API (403)
      const forbiddenRes = await fetch(`${baseUrl}/api/admin/stats`, {
        headers: { Cookie: ceCookie },
      })
      expect(forbiddenRes.status).toBe(403)

      // Seed admin directly in SQLite and log in
      const adminHash = await hashPassword('admin-pass-123')
      db.prepare(`
        INSERT INTO users (id, email, password_hash, display_name, major, entry_year, role, is_test, created_at, updated_at)
        VALUES ('admin-1', 'admin@gmail.com', ?, 'Admin', 'ee', NULL, 'admin', 0, ?, ?)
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

      // Admin stats (excludes admin accounts from student count)
      const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
        headers: { Cookie: adminCookie },
      })
      expect(statsRes.status).toBe(200)
      const statsJson = (await statsRes.json()) as {
        readonly totalUsers: number
        readonly totalCompletions: number
      }
      expect(statsJson.totalUsers).toBe(2)
      expect(statsJson.totalCompletions).toBe(1)

      // Admin CSV export must not include admin email
      const csvRes = await fetch(`${baseUrl}/api/admin/export.csv`, {
        headers: { Cookie: adminCookie },
      })
      expect(csvRes.status).toBe(200)
      const csvBuffer = Buffer.from(await csvRes.arrayBuffer())
      // UTF-8 BOM bytes: EF BB BF
      expect(csvBuffer[0]).toBe(0xef)
      expect(csvBuffer[1]).toBe(0xbb)
      expect(csvBuffer[2]).toBe(0xbf)
      const csvText = csvBuffer.toString('utf8')
      expect(csvText).toContain('"=SUM(1,2)"'.replace('=', "'="))
      expect(csvText).not.toContain('admin@gmail.com')

      // Mark CE user as test account & clean up test accounts
      const ceRow = db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get('zahra.ce@gmail.com') as { readonly id: string }

      const flagRes = await fetch(
        `${baseUrl}/api/admin/users/${ceRow.id}/test-flag`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ isTest: true }),
        },
      )
      expect(flagRes.status).toBe(200)

      const cleanupRes = await fetch(
        `${baseUrl}/api/admin/cleanup-test-users`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ confirm: 'DELETE_TEST_USERS' }),
        },
      )
      expect(cleanupRes.status).toBe(200)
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
    const app = createApp({
      db,
      config: makeTestConfig(dbPath),
      silentLogger: true,
    })

    const server = app.listen(0)
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    try {
      // Seed admin
      const adminHash = await hashPassword('admin-pass-123')
      db.prepare(`
        INSERT INTO users (id, email, password_hash, display_name, major, entry_year, role, is_test, created_at, updated_at)
        VALUES ('admin-root', 'admin.root@gmail.com', ?, 'Root Admin', 'ee', 1400, 'admin', 0, ?, ?)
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

      // Admin blocked from gameplay routes (start, hint, submit)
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

      // Register student & complete Stage 1
      const sReg = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'student1@gmail.com',
          password: 'password123',
          displayName: 'دانشجو ۱',
          major: 'ce',
          entryYear: 1402,
        }),
      })
      const studentCookie = extractCookieHeader(sReg)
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

      // Student blocked from all new admin routes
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

      // Admin pauses competition + sets announcement
      const pauseRes = await fetch(`${baseUrl}/api/admin/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          status: 'paused',
          notice: 'وقفهٔ کوتاه برای بررسی فنی',
        }),
      })
      expect(pauseRes.status).toBe(200)

      const pubConfig = (await (
        await fetch(`${baseUrl}/api/public/config`)
      ).json()) as { readonly status: string; readonly notice: string }
      expect(pubConfig.status).toBe('paused')
      expect(pubConfig.notice).toBe('وقفهٔ کوتاه برای بررسی فنی')

      // Student submit blocked while paused, but progress & leaderboard remain readable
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

      // Admin inspects student detail, resets progress, revokes sessions, and reads audit logs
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

      const progAfterReset = (await (
        await fetch(`${baseUrl}/api/progress/me`, {
          headers: { Cookie: studentCookie },
        })
      ).json()) as { readonly completedCount: number }
      expect(progAfterReset.completedCount).toBe(0)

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
      expect(logsRes.status).toBe(200)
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
