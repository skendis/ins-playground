import {
  AuthService,
  LoggerService,
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import {
  AuthProviderRouteHandlers,
  AuthResolverContext,
  BackstageSignInResult,
  authProvidersExtensionPoint,
  prepareBackstageIdentityResponse,
} from '@backstage/plugin-auth-node';
import {
  AuthenticationError,
  NotAllowedError,
  NotImplementedError,
} from '@backstage/errors';
import { Request, Response } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const PROVIDER_ID = 'ins-password';
const COOKIE_NAME = 'ins-password-session';
const COOKIE_PATH = '/api/auth';
const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
// Global backstop against X-Forwarded-For rotation: even if an attacker
// spoofs a fresh client IP per request, credential guessing stalls.
const MAX_GLOBAL_FAILED_ATTEMPTS = 20;
const MAX_INPUT_LENGTH = 256;

/**
 * Sliding-window per-IP limiter for failed credential attempts, so the
 * internet-facing login form cannot be brute-forced.
 */
class FailedAttemptLimiter {
  private attempts = new Map<string, { count: number; resetAt: number }>();
  private global = { count: 0, resetAt: 0 };

  check(key: string): void {
    const now = Date.now();
    if (
      this.global.resetAt > now &&
      this.global.count >= MAX_GLOBAL_FAILED_ATTEMPTS
    ) {
      const minutes = Math.max(
        1,
        Math.ceil((this.global.resetAt - now) / 60000),
      );
      throw new NotAllowedError(
        `Too many failed sign-in attempts, try again in ${minutes} minute(s)`,
      );
    }
    const rec = this.attempts.get(key);
    if (rec && rec.resetAt > now && rec.count >= MAX_FAILED_ATTEMPTS) {
      const minutes = Math.max(1, Math.ceil((rec.resetAt - now) / 60000));
      throw new NotAllowedError(
        `Too many failed sign-in attempts, try again in ${minutes} minute(s)`,
      );
    }
  }

  recordFailure(key: string): void {
    const now = Date.now();
    const rec = this.attempts.get(key);
    if (!rec || rec.resetAt <= now) {
      this.attempts.set(key, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS });
    } else {
      rec.count += 1;
    }
    if (this.global.resetAt <= now) {
      this.global = { count: 1, resetAt: now + ATTEMPT_WINDOW_MS };
    } else {
      this.global.count += 1;
    }
    if (this.attempts.size > 1000) {
      for (const [k, v] of this.attempts) {
        if (v.resetAt <= now) {
          this.attempts.delete(k);
        }
      }
    }
  }

  recordSuccess(key: string): void {
    this.attempts.delete(key);
  }
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function clientKey(req: Request): string {
  // The platform proxy (Render) sets/appends the real client IP last in
  // X-Forwarded-For; earlier entries are client-supplied and untrusted, so
  // the rightmost entry is the honest key against header rotation.
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) {
    const raw = Array.isArray(fwd) ? fwd.join(',') : fwd;
    const parts = raw.split(',').map(p => p.trim()).filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  return (req.ip ?? req.socket.remoteAddress ?? 'unknown').trim();
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) {
    return undefined;
  }
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) {
      continue;
    }
    if (part.slice(0, eq).trim() === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return undefined;
}

function isSecureRequest(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

function createHandlers(options: {
  username: string;
  passwordHash: string;
  resolverContext: AuthResolverContext;
  auth: AuthService;
  logger: LoggerService;
}): AuthProviderRouteHandlers {
  const { username, passwordHash, resolverContext, auth, logger } = options;
  const userEntityRef = `user:default/${username}`;
  const limiter = new FailedAttemptLimiter();

  async function issueIdentity(): Promise<BackstageSignInResult> {
    try {
      return await resolverContext.signInWithCatalogUser({
        entityRef: userEntityRef,
      });
    } catch (error) {
      logger.warn(
        `Catalog sign-in for ${userEntityRef} failed, issuing a plain token instead: ${error}`,
      );
      return resolverContext.issueToken({
        claims: { sub: userEntityRef, ent: [userEntityRef] },
      });
    }
  }

  function setSessionCookie(
    req: Request,
    res: Response,
    token: string,
    expiresInSeconds?: number,
  ): void {
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'lax',
      path: COOKIE_PATH,
      maxAge: (expiresInSeconds ?? 3600) * 1000,
    });
  }

  return {
    async start(): Promise<void> {
      throw new NotImplementedError('Not implemented');
    },

    async frameHandler(): Promise<void> {
      throw new NotImplementedError('Not implemented');
    },

    async refresh(req: Request, res: Response): Promise<void> {
      const body = req.body ?? {};
      const hasCredentials =
        typeof body.username === 'string' &&
        typeof body.password === 'string' &&
        body.username.length > 0;

      let result: BackstageSignInResult;

      if (hasCredentials) {
        const key = clientKey(req);
        limiter.check(key);
        const inputOk =
          body.username.length <= MAX_INPUT_LENGTH &&
          body.password.length <= MAX_INPUT_LENGTH;
        const usernameOk =
          inputOk && timingSafeStringEqual(body.username, username);
        const passwordOk =
          usernameOk && (await bcrypt.compare(body.password, passwordHash));
        if (!passwordOk) {
          limiter.recordFailure(key);
          throw new AuthenticationError('Invalid username or password');
        }
        limiter.recordSuccess(key);
        result = await issueIdentity();
      } else {
        const sessionToken = readCookie(req, COOKIE_NAME);
        if (!sessionToken) {
          throw new AuthenticationError('Sign-in required');
        }
        try {
          const credentials = await auth.authenticate(sessionToken);
          if (
            !auth.isPrincipal(credentials, 'user') ||
            credentials.principal.userEntityRef !== userEntityRef
          ) {
            throw new AuthenticationError('Session not allowed');
          }
        } catch (error) {
          if (error instanceof AuthenticationError) {
            throw error;
          }
          throw new AuthenticationError('Session expired, please sign in again');
        }
        result = await resolverContext.issueToken({
          claims: { sub: userEntityRef, ent: [userEntityRef] },
        });
      }

      const backstageIdentity = prepareBackstageIdentityResponse(result);
      setSessionCookie(
        req,
        res,
        result.token,
        backstageIdentity.expiresInSeconds,
      );
      res.status(200).json({
        profile: { displayName: username },
        providerInfo: {},
        backstageIdentity,
      });
    },

    async logout(req: Request, res: Response): Promise<void> {
      res.clearCookie(COOKIE_NAME, {
        httpOnly: true,
        secure: isSecureRequest(req),
        sameSite: 'lax',
        path: COOKIE_PATH,
      });
      res.status(204).end();
    },
  };
}

export const authModuleInsPasswordProvider = createBackendModule({
  pluginId: 'auth',
  moduleId: 'ins-password-provider',
  register(reg) {
    reg.registerInit({
      deps: {
        providers: authProvidersExtensionPoint,
        config: coreServices.rootConfig,
        auth: coreServices.auth,
        logger: coreServices.logger,
      },
      async init({ providers, config, auth, logger }) {
        const providerConfig = config.getOptionalConfig(
          `auth.providers.${PROVIDER_ID}`,
        );
        const username = providerConfig?.getOptionalString('username');
        const passwordHash = providerConfig?.getOptionalString('passwordHash');
        if (!username || !passwordHash) {
          logger.warn(
            `${PROVIDER_ID} provider disabled: auth.providers.${PROVIDER_ID}.username/passwordHash not configured`,
          );
          return;
        }
        providers.registerProvider({
          providerId: PROVIDER_ID,
          factory: ({ resolverContext }) =>
            createHandlers({
              username,
              passwordHash,
              resolverContext,
              auth,
              logger,
            }),
        });
        logger.info(`${PROVIDER_ID} auth provider registered`);
      },
    });
  },
});

export default authModuleInsPasswordProvider;
