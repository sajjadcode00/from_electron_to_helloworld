import crypto from 'node:crypto'
import { loadConfig } from './config.ts'
import { initDatabase, recordAuditLog } from './db.ts'
import { hashPassword, validateEmailAddress } from './security.ts'

async function main(): Promise<void> {
  const config = loadConfig()
  if (!config.adminEmail || !config.adminPassword) {
    console.error(
      'Missing ADMIN_EMAIL or ADMIN_PASSWORD in environment (.env). Aborting seed.',
    )
    process.exit(1)
  }

  const emailCheck = validateEmailAddress(
    config.adminEmail,
    true, // Allow institutional or gmail address when configured explicitly by admin
  )
  if (!emailCheck.ok) {
    console.error(`Invalid ADMIN_EMAIL: ${emailCheck.errorFa}`)
    process.exit(1)
  }

  if (config.adminPassword.length < 8) {
    console.error('ADMIN_PASSWORD must be at least 8 characters long.')
    process.exit(1)
  }

  const db = initDatabase(config.databasePath)
  try {
    const now = Date.now()
    const passwordHash = await hashPassword(config.adminPassword)
    const existing = db
      .prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
      .get(emailCheck.email) as { readonly id: string } | undefined

    if (existing) {
      db.prepare(`
        UPDATE users
        SET
          password_hash = ?,
          role = 'admin',
          auth_provider = CASE WHEN google_sub IS NOT NULL THEN 'google' ELSE 'admin_password' END,
          onboarding_completed = 1,
          updated_at = ?
        WHERE id = ?
      `).run(passwordHash, now, existing.id)
      db.prepare('DELETE FROM stage_attempts WHERE user_id = ?').run(existing.id)
      db.prepare('DELETE FROM stage_completions WHERE user_id = ?').run(
        existing.id,
      )
      recordAuditLog(db, {
        userId: existing.id,
        action: 'admin.seed_promoted',
        targetType: 'user',
        targetId: existing.id,
        nowMs: now,
      })
      console.log(`Updated existing admin user: ${emailCheck.email}`)
    } else {
      const id = crypto.randomUUID()
      db.prepare(`
        INSERT INTO users (
          id, email, password_hash, auth_provider, onboarding_completed, display_name, major, entry_year, role, is_test, created_at, updated_at
        ) VALUES (?, ?, ?, 'admin_password', 1, 'مدیر انجمن IEEE', NULL, NULL, 'admin', 0, ?, ?)
      `).run(id, emailCheck.email, passwordHash, now, now)
      recordAuditLog(db, {
        userId: id,
        action: 'admin.seed_created',
        targetType: 'user',
        targetId: id,
        nowMs: now,
      })
      console.log(`Created admin user: ${emailCheck.email}`)
    }
  } finally {
    db.close()
  }
}

main().catch((err) => {
  console.error('Failed to seed admin:', err)
  process.exit(1)
})
