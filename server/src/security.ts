import crypto from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(crypto.scrypt)

const SCRYPT_KEY_LENGTH = 64
const SCRYPT_SALT_BYTES = 16

export const SESSION_DURATION_MS = 48 * 60 * 60 * 1000 // 48 hours = 172,800,000 ms
export const SESSION_COOKIE_NAME = 'ethw_session'

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(SCRYPT_SALT_BYTES).toString('hex')
  const derived = (await scryptAsync(
    password,
    salt,
    SCRYPT_KEY_LENGTH,
  )) as Buffer
  return `scrypt$${salt}$${derived.toString('hex')}`
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false
  }
  const [, salt, expectedHex] = parts
  if (!salt || !expectedHex) {
    return false
  }
  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex')
    const derived = (await scryptAsync(
      password,
      salt,
      expectedBuf.length,
    )) as Buffer
    if (derived.length !== expectedBuf.length) {
      return false
    }
    return crypto.timingSafeEqual(derived, expectedBuf)
  } catch {
    return false
  }
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex')
}

export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000 // 10 minutes

export function generateOauthState(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export function generatePkceVerifier(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export function computePkceChallenge(codeVerifier: string): string {
  return crypto.createHash('sha256').update(codeVerifier).digest('base64url')
}

/**
 * Only allows safe relative app paths starting with a single `/`
 * (rejects `//`, `\`, scheme prefixes, or control chars to prevent open redirects).
 */
export function sanitizeReturnTo(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '/'
  }
  const trimmed = raw.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('\\') ||
    trimmed.includes('\r') ||
    trimmed.includes('\n') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
  ) {
    return '/'
  }
  return trimmed
}

export function validateEmailAddress(
  rawEmail: string,
  allowNonGmail: boolean,
):
  | { readonly ok: true; readonly email: string }
  | { readonly ok: false; readonly errorFa: string } {
  const normalized = rawEmail.trim().toLowerCase()
  if (!normalized) {
    return { ok: false, errorFa: 'لطفاً آدرس ایمیل خود را وارد کنید.' }
  }
  const basicEmailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!basicEmailRegex.test(normalized)) {
    return {
      ok: false,
      errorFa: 'فرمت ایمیل معتبر نیست (مثال: name@gmail.com).',
    }
  }
  if (!allowNonGmail && !normalized.endsWith('@gmail.com')) {
    return {
      ok: false,
      errorFa: 'لطفاً با یک آدرس معتبر @gmail.com وارد شوید.',
    }
  }
  return { ok: true, email: normalized }
}

export function maskEmail(email: string): string {
  const atIndex = email.indexOf('@')
  if (atIndex <= 0) {
    return '***'
  }
  const local = email.slice(0, atIndex)
  const domain = email.slice(atIndex + 1)
  if (!domain) {
    return '***'
  }
  const keepCount = local.length <= 2 ? 1 : Math.min(3, local.length)
  return `${local.slice(0, keepCount)}***@${domain}`
}

export function escapeCsvCell(raw: string | number | null | undefined): string {
  const text = raw === null || raw === undefined ? '' : String(raw)
  const neutralized = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replaceAll('"', '""')}"`
  }
  return neutralized
}
