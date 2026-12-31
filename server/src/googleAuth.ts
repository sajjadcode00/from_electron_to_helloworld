import { OAuth2Client } from 'google-auth-library'

export interface VerifiedGoogleIdentity {
  readonly sub: string
  readonly email: string
  readonly emailVerified: boolean
  readonly name?: string
  readonly picture?: string
}

export class GoogleOAuthExchangeError extends Error {
  readonly reason: 'google_unreachable' | 'invalid_id_token'

  constructor(
    reason: 'google_unreachable' | 'invalid_id_token',
    message: string,
  ) {
    super(message)
    this.reason = reason
    this.name = 'GoogleOAuthExchangeError'
  }
}

export interface GoogleOAuthClient {
  exchangeAndVerify(params: {
    readonly code: string
    readonly codeVerifier: string
    readonly redirectUri: string
    readonly clientId: string
    readonly clientSecret: string
  }): Promise<VerifiedGoogleIdentity>
}

export function createGoogleOAuthClient(): GoogleOAuthClient {
  return {
    async exchangeAndVerify({
      code,
      codeVerifier,
      redirectUri,
      clientId,
      clientSecret,
    }): Promise<VerifiedGoogleIdentity> {
      const body = new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
        code_verifier: codeVerifier,
      })

      let tokenResponse: Response
      try {
        tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
          signal: AbortSignal.timeout(10_000),
        })
      } catch {
        throw new GoogleOAuthExchangeError(
          'google_unreachable',
          'Failed to reach Google token endpoint',
        )
      }

      if (!tokenResponse.ok) {
        throw new GoogleOAuthExchangeError(
          'google_unreachable',
          `Google token endpoint returned HTTP ${tokenResponse.status}`,
        )
      }

      const tokenJson = (await tokenResponse.json().catch(() => null)) as {
        readonly id_token?: unknown
      } | null

      if (!tokenJson || typeof tokenJson.id_token !== 'string') {
        throw new GoogleOAuthExchangeError(
          'invalid_id_token',
          'Google token response missing id_token',
        )
      }

      try {
        const oauth2Client = new OAuth2Client(clientId)
        const ticket = await oauth2Client.verifyIdToken({
          idToken: tokenJson.id_token,
          audience: clientId,
        })
        const payload = ticket.getPayload()
        if (!payload || !payload.sub || !payload.email) {
          throw new GoogleOAuthExchangeError(
            'invalid_id_token',
            'Google ID token missing sub or email',
          )
        }
        return {
          sub: payload.sub,
          email: payload.email,
          emailVerified: payload.email_verified === true,
          name: payload.name,
          picture: payload.picture,
        }
      } catch (err) {
        if (err instanceof GoogleOAuthExchangeError) {
          throw err
        }
        throw new GoogleOAuthExchangeError(
          'invalid_id_token',
          'Google ID token verification failed',
        )
      }
    },
  }
}
