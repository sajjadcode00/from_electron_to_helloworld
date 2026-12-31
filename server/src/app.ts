import cors from 'cors'
import express, {
  type ErrorRequestHandler,
  type Express,
  type Request,
  type Response,
} from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import type { DatabaseSync } from 'node:sqlite'
import type { ServerConfig } from './config.ts'
import { getAppSettings } from './db.ts'
import { AppError, sendError } from './errors.ts'
import type { GoogleOAuthClient } from './googleAuth.ts'
import { requestLoggerMiddleware, writeLog } from './logger.ts'
import { createAdminRouter } from './routes/admin.ts'
import { createAuthRouter } from './routes/auth.ts'
import { createLeaderboardRouter } from './routes/leaderboard.ts'
import { createStagesRouter } from './routes/stages.ts'

export interface CreateAppOptions {
  readonly db: DatabaseSync
  readonly config: ServerConfig
  readonly nowProvider?: () => number
  readonly silentLogger?: boolean
  readonly googleOAuthClient?: GoogleOAuthClient
}

const RATE_LIMIT_PAYLOAD = {
  error: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
  code: 'RATE_LIMITED',
} as const

function parseCorsOrigins(raw: string): string | string[] {
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length <= 1) {
    return parts[0] ?? 'http://localhost:5173'
  }
  return parts
}

export function createApp(options: CreateAppOptions): Express {
  const {
    db,
    config,
    nowProvider = Date.now,
    silentLogger = false,
    googleOAuthClient,
  } = options
  const app = express()

  app.set('trust proxy', config.trustProxy)

  app.use(helmet())
  app.use(
    cors({
      origin: parseCorsOrigins(config.corsOrigin),
      credentials: true,
    }),
  )
  app.use(express.json({ limit: '64kb' }))
  app.use(requestLoggerMiddleware(silentLogger))

  const generalLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: config.generalRateLimitMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: RATE_LIMIT_PAYLOAD,
  })

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.authRateLimitMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: RATE_LIMIT_PAYLOAD,
  })

  const submitLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: config.submitRateLimitMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: RATE_LIMIT_PAYLOAD,
  })

  app.use('/api', generalLimiter)

  app.get('/api/health', (_req: Request, res: Response) => {
    try {
      db.prepare('SELECT 1 AS ok').get()
      const settings = getAppSettings(db)
      res.status(200).json({
        ok: true,
        db: 'connected',
        uptimeSeconds: Math.floor(process.uptime()),
        competitionStatus: settings.status,
        competitionNotice: settings.notice,
      })
    } catch {
      sendError(
        res,
        500,
        'INTERNAL_ERROR',
        'اتصال به پایگاه داده با خطا مواجه شد.',
      )
    }
  })

  app.get('/api/public/config', (_req: Request, res: Response) => {
    const settings = getAppSettings(db)
    res.status(200).json({
      ...settings,
      googleAuthEnabled: Boolean(
        config.googleClientId && config.googleClientSecret,
      ),
      adminPasswordLoginEnabled: config.enableAdminPasswordLogin,
      allowNonGmail: config.allowNonGmail,
    })
  })

  app.use(
    '/api/auth',
    createAuthRouter({
      db,
      config,
      authLimiter,
      nowProvider,
      googleOAuthClient,
      silentLogger,
    }),
  )

  const { stagesRouter, progressRouter } = createStagesRouter({
    db,
    config,
    submitLimiter,
    nowProvider,
  })
  app.use('/api/stages', stagesRouter)
  app.use('/api/progress', progressRouter)

  app.use(
    '/api/leaderboard',
    createLeaderboardRouter({ db, config, nowProvider }),
  )

  app.use('/api/admin', createAdminRouter({ db, config, nowProvider }))

  app.use('/api', (_req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'مسیر درخواستی یافت نشد.')
  })

  const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
    if (err instanceof AppError) {
      sendError(res, err.status, err.code, err.message)
      return
    }
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      sendError(res, 400, 'VALIDATION_ERROR', 'ساختار JSON درخواست نامعتبر است.')
      return
    }
    writeLog({
      level: 'error',
      message: 'unhandled_server_error',
      requestId: typeof res.locals.requestId === 'string' ? res.locals.requestId : undefined,
      method: req.method,
      path: req.path,
      errorCode: 'INTERNAL_ERROR',
    })
    sendError(
      res,
      500,
      'INTERNAL_ERROR',
      'خطای داخلی سرور رخ داد. لطفاً کمی بعد دوباره تلاش کنید.',
    )
  }

  app.use(errorHandler)

  return app
}
