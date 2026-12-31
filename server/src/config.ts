import 'dotenv/config'

export interface ServerConfig {
  readonly port: number
  readonly nodeEnv: 'development' | 'production' | 'test'
  readonly databasePath: string
  readonly corsOrigin: string
  readonly trustProxy: boolean
  readonly allowNonGmail: boolean
  readonly googleClientId: string
  readonly googleClientSecret: string
  readonly googleRedirectUri: string
  readonly appPublicUrl: string
  readonly enableAdminPasswordLogin: boolean
  readonly adminEmail: string
  readonly adminPassword: string
  readonly authRateLimitMax: number
  readonly submitRateLimitMax: number
  readonly generalRateLimitMax: number
}

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw.trim() === '') {
    return fallback
  }
  return raw.trim().toLowerCase() === 'true' || raw.trim() === '1'
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback
  }
  return Math.floor(parsed)
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const rawEnv = env.NODE_ENV?.trim().toLowerCase()
  const nodeEnv: ServerConfig['nodeEnv'] =
    rawEnv === 'production'
      ? 'production'
      : rawEnv === 'test'
        ? 'test'
        : 'development'

  return {
    port: parsePositiveInt(env.PORT, 3001),
    nodeEnv,
    databasePath: env.DATABASE_PATH?.trim() || './server/data/app.db',
    corsOrigin: env.CORS_ORIGIN?.trim() || 'http://localhost:5173',
    trustProxy: parseBool(env.TRUST_PROXY, false),
    allowNonGmail: parseBool(env.ALLOW_NON_GMAIL, false),
    googleClientId: env.GOOGLE_CLIENT_ID?.trim() || '',
    googleClientSecret: env.GOOGLE_CLIENT_SECRET?.trim() || '',
    googleRedirectUri:
      env.GOOGLE_REDIRECT_URI?.trim() ||
      'http://localhost:5173/api/auth/google/callback',
    appPublicUrl: (
      env.APP_PUBLIC_URL?.trim() || 'http://localhost:5173'
    ).replace(/\/+$/, ''),
    enableAdminPasswordLogin: parseBool(env.ENABLE_ADMIN_PASSWORD_LOGIN, true),
    adminEmail: env.ADMIN_EMAIL?.trim().toLowerCase() || '',
    adminPassword: env.ADMIN_PASSWORD || '',
    authRateLimitMax: parsePositiveInt(env.AUTH_RATE_LIMIT_MAX, 10),
    submitRateLimitMax: parsePositiveInt(env.SUBMIT_RATE_LIMIT_MAX, 60),
    generalRateLimitMax: parsePositiveInt(env.GENERAL_RATE_LIMIT_MAX, 200),
  }
}
