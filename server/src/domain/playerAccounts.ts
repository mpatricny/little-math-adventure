import { randomUUID } from 'node:crypto';
import type { Database } from '../db/database.js';

export interface PlayerIdentity {
  provider: 'google' | 'email';
  providerSubject: string;
  email: string;
  authUserId?: string;
}

export interface PlayerAccount {
  id: string;
}

export async function ensurePlayerAccount(
  database: Database,
  identity: PlayerIdentity,
): Promise<PlayerAccount> {
  return database.begin(async transaction => {
    const lockKey = identity.authUserId ? `cislokraj:auth-user:${identity.authUserId}`
      : `cislokraj:identity:${identity.provider}:${identity.providerSubject}`;
    await transaction`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;

    const [existing] = await transaction<{ account_id: string }[]>`
      SELECT account_id
      FROM account_identities
      WHERE provider = ${identity.provider}
        AND provider_subject = ${identity.providerSubject}
    `;

    // Better Auth's stable user ID joins verified login methods. Never join by
    // a client-supplied email address, or create a second parent on a Google switch.
    const [canonical] = identity.authUserId ? await transaction<{account_id:string}[]>`
      SELECT account_id FROM account_identities WHERE provider='auth' AND provider_subject=${identity.authUserId}
    ` : [];
    if (canonical && existing && canonical.account_id !== existing.account_id) throw new Error('Conflicting parent identities');
    const accountId = canonical?.account_id ?? existing?.account_id ?? randomUUID();
    if (!canonical && !existing) await transaction`INSERT INTO player_accounts (id) VALUES (${accountId})`;
    await transaction`
      INSERT INTO account_identities (provider, provider_subject, account_id, email)
      VALUES (
        ${identity.provider},
        ${identity.providerSubject},
        ${accountId},
        ${identity.email}
      )
      ON CONFLICT (provider,provider_subject) DO UPDATE SET email=EXCLUDED.email,updated_at=now()
    `;
    if (identity.authUserId) await transaction`
      INSERT INTO account_identities(provider,provider_subject,account_id,email)
      VALUES('auth',${identity.authUserId},${accountId},${identity.email})
      ON CONFLICT(provider,provider_subject) DO UPDATE SET email=EXCLUDED.email,updated_at=now()
    `;

    return { id: accountId };
  });
}
