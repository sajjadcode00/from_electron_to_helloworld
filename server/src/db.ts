import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import crypto from 'node:crypto'

export type MajorCode = 'ee' | 'ce' | 'other'
export type UserRole = 'user' | 'admin'
export type CompetitionStatus = 'open' | 'paused' | 'ended'
export type AuthProvider = 'google' | 'admin_password'

export interface AppSettingsSnapshot {
  readonly status: CompetitionStatus
  readonly notice: string
}

export interface DbUserRow {
  readonly id: string
  readonly email: string
  readonly password_hash: string | null
  readonly google_sub: string | null
  readonly google_name: string | null
  readonly avatar_url: string | null
  readonly auth_provider: AuthProvider
  readonly onboarding_completed: number
  readonly display_name: string
  readonly major: MajorCode | null
  readonly entry_year: number | null
  readonly role: UserRole
  readonly is_test: number
  readonly created_at: number
  readonly updated_at: number
}

export interface DbSessionRow {
  readonly id: string
  readonly user_id: string
  readonly token_hash: string
  readonly created_at: number
  readonly expires_at: number
  readonly revoked_at: number | null
}

const MIGRATIONS_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  google_sub TEXT UNIQUE,
  google_name TEXT,
  avatar_url TEXT,
  auth_provider TEXT NOT NULL DEFAULT 'google',
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  display_name TEXT NOT NULL,
  major TEXT CHECK (major IN ('ee', 'ce', 'other')),
  entry_year INTEGER CHECK (entry_year IS NULL OR (entry_year BETWEEN 1395 AND 1410)),
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_test INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state_hash TEXT PRIMARY KEY,
  code_verifier TEXT NOT NULL,
  return_to TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_oauth_states_expires_at ON oauth_states(expires_at);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS stage_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  stage_id INTEGER NOT NULL CHECK (stage_id BETWEEN 1 AND 8),
  started_at INTEGER NOT NULL,
  paused_ms INTEGER NOT NULL DEFAULT 0,
  hint_count INTEGER NOT NULL DEFAULT 0,
  mistake_count INTEGER NOT NULL DEFAULT 0,
  completed_at INTEGER,
  status TEXT NOT NULL CHECK (status IN ('active', 'completed')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_stage_attempts_user_stage ON stage_attempts(user_id, stage_id, status);

CREATE TABLE IF NOT EXISTS stage_completions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  stage_id INTEGER NOT NULL CHECK (stage_id BETWEEN 1 AND 8),
  best_score INTEGER NOT NULL,
  best_time_seconds INTEGER NOT NULL,
  hint_count INTEGER NOT NULL,
  mistake_count INTEGER NOT NULL,
  golf_instructions INTEGER,
  golf_cycles INTEGER,
  first_completed_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (user_id, stage_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_stage_completions_user_id ON stage_completions(user_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  meta_json TEXT,
  ip TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
`

function migrateLegacyUsersTableIfNeeded(db: DatabaseSync): void {
  const cols = db.prepare('PRAGMA table_info(users)').all() as unknown as {
    readonly name: string
    readonly notnull: number
  }[]

  const byName = new Map(cols.map((c) => [c.name, c]))
  const passwordCol = byName.get('password_hash')
  const needsRebuild =
    passwordCol?.notnull === 1 ||
    !byName.has('google_sub') ||
    !byName.has('google_name') ||
    !byName.has('avatar_url') ||
    !byName.has('auth_provider') ||
    !byName.has('onboarding_completed')

  if (!needsRebuild) {
    return
  }

  const hasGoogleSub = byName.has('google_sub')
  const hasGoogleName = byName.has('google_name')
  const hasAvatarUrl = byName.has('avatar_url')
  const hasAuthProvider = byName.has('auth_provider')
  const hasOnboarding = byName.has('onboarding_completed')

  db.exec('PRAGMA foreign_keys = OFF;')
  try {
    db.exec('BEGIN IMMEDIATE;')
    db.exec(`
      CREATE TABLE users_new (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT,
        google_sub TEXT UNIQUE,
        google_name TEXT,
        avatar_url TEXT,
        auth_provider TEXT NOT NULL DEFAULT 'google',
        onboarding_completed INTEGER NOT NULL DEFAULT 0,
        display_name TEXT NOT NULL,
        major TEXT CHECK (major IN ('ee', 'ce', 'other')),
        entry_year INTEGER CHECK (entry_year IS NULL OR (entry_year BETWEEN 1395 AND 1410)),
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
        is_test INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      INSERT INTO users_new (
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
      )
      SELECT
        id,
        email,
        password_hash,
        ${hasGoogleSub ? 'google_sub' : 'NULL'},
        ${hasGoogleName ? 'google_name' : 'NULL'},
        ${hasAvatarUrl ? 'avatar_url' : 'NULL'},
        ${
          hasAuthProvider
            ? 'auth_provider'
            : "CASE WHEN role = 'admin' AND password_hash IS NOT NULL THEN 'admin_password' ELSE 'google' END"
        },
        ${hasOnboarding ? 'onboarding_completed' : '1'},
        display_name,
        major,
        entry_year,
        role,
        is_test,
        created_at,
        updated_at
      FROM users;

      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
    `)
    db.exec('COMMIT;')
  } catch (err) {
    try {
      db.exec('ROLLBACK;')
    } catch {
      // Ignore rollback error if no active transaction
    }
    throw err
  } finally {
    db.exec('PRAGMA foreign_keys = ON;')
  }
}

export function purgeExpiredOauthStates(
  db: DatabaseSync,
  nowMs = Date.now(),
): number {
  const result = db
    .prepare('DELETE FROM oauth_states WHERE expires_at <= ?')
    .run(nowMs)
  return Number(result.changes)
}

export function initDatabase(databasePath: string): DatabaseSync {
  if (databasePath !== ':memory:') {
    const resolvedDir = path.dirname(path.resolve(databasePath))
    fs.mkdirSync(resolvedDir, { recursive: true })
  }

  const db = new DatabaseSync(databasePath)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec('PRAGMA busy_timeout = 5000;')
  db.exec(MIGRATIONS_SQL)
  migrateLegacyUsersTableIfNeeded(db)

  const now = Date.now()
  purgeExpiredOauthStates(db, now)
  db.prepare(
    `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES ('competition_status', 'open', ?)`,
  ).run(now)
  db.prepare(
    `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES ('competition_notice', '', ?)`,
  ).run(now)

  // Clean up any stray gameplay records previously attached to admin accounts
  db.exec(`
    DELETE FROM stage_attempts WHERE user_id IN (SELECT id FROM users WHERE role = 'admin');
    DELETE FROM stage_completions WHERE user_id IN (SELECT id FROM users WHERE role = 'admin');
  `)

  return db
}

export function getAppSettings(db: DatabaseSync): AppSettingsSnapshot {
  const rows = db
    .prepare(
      `SELECT key, value FROM app_settings WHERE key IN ('competition_status', 'competition_notice')`,
    )
    .all() as unknown as { readonly key: string; readonly value: string }[]

  let status: CompetitionStatus = 'open'
  let notice = ''
  for (const r of rows) {
    if (
      r.key === 'competition_status' &&
      (r.value === 'open' || r.value === 'paused' || r.value === 'ended')
    ) {
      status = r.value
    } else if (r.key === 'competition_notice') {
      notice = r.value
    }
  }
  return { status, notice }
}

export function updateAppSettings(
  db: DatabaseSync,
  next: { readonly status?: CompetitionStatus; readonly notice?: string },
  nowMs = Date.now(),
): AppSettingsSnapshot {
  if (next.status !== undefined) {
    db.prepare(`
      INSERT INTO app_settings (key, value, updated_at) VALUES ('competition_status', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).run(next.status, nowMs)
  }
  if (next.notice !== undefined) {
    db.prepare(`
      INSERT INTO app_settings (key, value, updated_at) VALUES ('competition_notice', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).run(next.notice, nowMs)
  }
  return getAppSettings(db)
}

export function recordAuditLog(
  db: DatabaseSync,
  entry: {
    readonly userId?: string | null
    readonly action: string
    readonly targetType?: string | null
    readonly targetId?: string | null
    readonly meta?: Readonly<Record<string, unknown>> | null
    readonly ip?: string | null
    readonly nowMs?: number
  },
): void {
  const stmt = db.prepare(`
    INSERT INTO audit_logs (id, user_id, action, target_type, target_id, meta_json, ip, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  stmt.run(
    crypto.randomUUID(),
    entry.userId ?? null,
    entry.action,
    entry.targetType ?? null,
    entry.targetId ?? null,
    entry.meta ? JSON.stringify(entry.meta) : null,
    entry.ip ?? null,
    entry.nowMs ?? Date.now(),
  )
}

export function purgeExpiredSessions(
  db: DatabaseSync,
  nowMs = Date.now(),
): number {
  const stmt = db.prepare(`
    DELETE FROM sessions
    WHERE expires_at <= ? OR (revoked_at IS NOT NULL AND revoked_at <= ?)
  `)
  const cutoffRevoked = nowMs - 7 * 24 * 60 * 60 * 1000
  const result = stmt.run(nowMs, cutoffRevoked)
  return Number(result.changes)
}
