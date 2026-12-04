import { betterAuth } from 'better-auth';
import { Pool } from 'pg';
import type { AppConfig, AuthConfig } from './config.js';
import { createAuthEmailSender, type AuthEmailSender } from './authEmail.js';

export interface AuthPrincipal {
  provider: 'google' | 'email';
  providerSubject: string;
  email: string;
  emailVerified?: boolean;
  sessionId?: string;
  authUserId?: string;
}

export interface AuthService {
  handler(request: Request): Promise<Response>;
  getPrincipal(headers: Headers): Promise<AuthPrincipal | null>;
  close(): Promise<void>;
}

export function createAuthService(config: AppConfig, authConfig: AuthConfig,
  recordLogin?: (data: { sessionId: string; userId: string; occurredAt: Date; headers: Headers | null; provider: 'google' | 'email' }) => Promise<void>,
  deliverEmail?: AuthEmailSender): AuthService {
  const sendEmail = authConfig.email ? deliverEmail ?? createAuthEmailSender(authConfig.email) : undefined;
  const pool = new Pool({
    connectionString: config.databaseUrl,
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 5_000,
  });
  const auth = betterAuth({
    appName: 'Číslokraj',
    baseURL: authConfig.authBaseUrl,
    secret: authConfig.authSecret,
    database: pool,
    trustedOrigins: [...config.corsOrigins],
    socialProviders: authConfig.googleClientId && authConfig.googleClientSecret ? {
      google: {
        clientId: authConfig.googleClientId,
        clientSecret: authConfig.googleClientSecret,
      },
    } : {},
    ...(sendEmail ? {
      emailAndPassword: {
        enabled: true, requireEmailVerification: true, autoSignIn: false,
        minPasswordLength: 8, maxPasswordLength: 128, revokeSessionsOnPasswordReset: true,
        resetPasswordTokenExpiresIn: 3600,
        sendResetPassword: ({user,url}: {user:{email:string};url:string}) => sendEmail({to:user.email,url,kind:'reset'}),
      },
      emailVerification: {
        sendOnSignUp: true, sendOnSignIn: false, autoSignInAfterVerification: false, expiresIn: 3600,
        sendVerificationEmail: ({user,url}: {user:{email:string};url:string}) => sendEmail({to:user.email,url,kind:'verify'}),
      },
    } : {}),
    rateLimit: { enabled:true, window:60, max:60, customRules: {
      '/sign-up/email':{window:60,max:5}, '/sign-in/email':{window:60,max:10},
      '/request-password-reset':{window:60,max:3}, '/send-verification-email':{window:60,max:3},
    } },
    databaseHooks: {
      session: { create: { after: async (session, context) => {
        const emailLogin = context?.path === '/sign-in/email';
        if (!emailLogin && context?.path !== '/callback/:id' && !context?.path?.includes('/callback/')) return;
        try {
          await recordLogin?.({ sessionId: session.id, userId: session.userId,
            occurredAt: session.createdAt, headers: context?.headers ?? null, provider:emailLogin?'email':'google' });
        } catch { /* A report failure must never cancel a successful sign-in. */ }
      } } },
    },
    user: {
      fields: {
        emailVerified: 'email_verified',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
    },
    session: {
      fields: {
        expiresAt: 'expires_at',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        ipAddress: 'ip_address',
        userAgent: 'user_agent',
        userId: 'user_id',
      },
    },
    account: {
      encryptOAuthTokens: true,
      fields: {
        accountId: 'account_id',
        providerId: 'provider_id',
        userId: 'user_id',
        accessToken: 'access_token',
        refreshToken: 'refresh_token',
        idToken: 'id_token',
        accessTokenExpiresAt: 'access_token_expires_at',
        refreshTokenExpiresAt: 'refresh_token_expires_at',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
    },
    verification: {
      fields: {
        expiresAt: 'expires_at',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
    },
    advanced: {
      database: {
        joins: true,
      },
    },
  });

  return {
    handler: request => {
      if (!['GET','HEAD'].includes(request.method) && !config.corsOrigins.has(request.headers.get('Origin') ?? '')) {
        return Promise.resolve(Response.json({code:'FORBIDDEN_ORIGIN'},{status:403}));
      }
      return auth.handler(request);
    },
    getPrincipal: async headers => {
      const session = await auth.api.getSession({ headers });
      if (!session) return null;

      const accounts = await auth.api.listUserAccounts({ headers });
      const googleAccount = accounts.find(account => account.providerId === 'google');
      if (!googleAccount && (!session.user.emailVerified || !accounts.some(account => account.providerId === 'credential'))) return null;

      return {
        provider: googleAccount ? 'google' : 'email',
        providerSubject: googleAccount?.accountId ?? session.user.id,
        email: session.user.email,
        emailVerified: session.user.emailVerified,
        sessionId: session.session.id,
        authUserId: session.user.id,
      };
    },
    close: () => pool.end(),
  };
}
