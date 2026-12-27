import { createHash } from 'node:crypto';
import type { AuthEmailConfig } from './config.js';

export type AuthEmail = { to: string; url: string; kind: 'verify' | 'reset' };
export type AuthEmailSender = (message: AuthEmail) => Promise<void>;

/** Only the server receives credentials or password-reset URLs. */
export function createAuthEmailSender(config: AuthEmailConfig, request: typeof fetch = fetch): AuthEmailSender {
  return async message => {
    const verify = message.kind === 'verify';
    const subject = verify ? 'Číslokraj: ověření e-mailu' : 'Číslokraj: nové heslo';
    const intro = verify ? 'Potvrďte e-mail svého rodičovského účtu:' : 'Nové heslo k rodičovskému účtu nastavíte zde:';
    const response = await request(`https://api.ahasend.com/v2/accounts/${config.accountId}/messages`, {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json',
        'Idempotency-Key': createHash('sha256').update(`${message.kind}:${message.to}:${message.url}`).digest('hex') },
      body: JSON.stringify({ from: {email:config.from,name:'Číslokraj'}, recipients:[{email:message.to}], subject,
        text_content: `${intro}\n\n${message.url}\n\nOdkaz platí jednu hodinu. Pokud jste o zprávu nežádali, můžete ji ignorovat.\n\nČíslokraj`,
        tracking: {open:false,click:false},
      }),
    });
    // Never include provider responses, addresses or secret links in errors/logs.
    if (!response.ok) throw new Error(`auth_email_delivery_failed:${response.status}`);
    const receipt = await response.json() as {data?:Array<{id?:string;status?:string;error?:unknown}>};
    if (!Array.isArray(receipt.data) || receipt.data.length !== 1 || !receipt.data[0]?.id || receipt.data[0].error
        || !['queued','scheduled'].includes(receipt.data[0].status??'')) {
      throw new Error('auth_email_delivery_not_acknowledged');
    }
  };
}
