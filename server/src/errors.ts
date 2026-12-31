import type { Response } from 'express'

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'SESSION_EXPIRED'
  | 'FORBIDDEN'
  | 'GONE'
  | 'GOOGLE_NOT_CONFIGURED'
  | 'COMPETITION_PAUSED'
  | 'COMPETITION_ENDED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_SOLUTION'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'

export class AppError extends Error {
  readonly status: number
  readonly code: ApiErrorCode

  constructor(status: number, code: ApiErrorCode, messageFa: string) {
    super(messageFa)
    this.status = status
    this.code = code
    this.name = 'AppError'
  }
}

export function sendError(
  res: Response,
  status: number,
  code: ApiErrorCode,
  messageFa: string,
): void {
  res.status(status).json({
    error: messageFa,
    code,
  })
}
