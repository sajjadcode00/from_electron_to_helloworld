import crypto from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'

export type LogLevel = 'info' | 'warn' | 'error'

export interface LogRecord {
  readonly timestamp: string
  readonly level: LogLevel
  readonly message: string
  readonly requestId?: string
  readonly method?: string
  readonly path?: string
  readonly status?: number
  readonly durationMs?: number
  readonly errorCode?: string
}

export function writeLog(record: Omit<LogRecord, 'timestamp'>): void {
  const payload: LogRecord = {
    timestamp: new Date().toISOString(),
    ...record,
  }
  const serialized = JSON.stringify(payload)
  if (record.level === 'error') {
    console.error(serialized)
  } else if (record.level === 'warn') {
    console.warn(serialized)
  } else {
    console.info(serialized)
  }
}

export function requestLoggerMiddleware(silent = false) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const startNs = process.hrtime.bigint()
    const requestId = crypto.randomUUID()
    res.locals.requestId = requestId
    res.setHeader('X-Request-Id', requestId)

    res.on('finish', () => {
      if (silent) {
        return
      }
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000
      const level: LogLevel =
        res.statusCode >= 500
          ? 'error'
          : res.statusCode >= 400
            ? 'warn'
            : 'info'
      writeLog({
        level,
        message: 'http_request',
        requestId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
      })
    })

    next()
  }
}
