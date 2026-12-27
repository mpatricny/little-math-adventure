import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {createAuthEmailSender} from './authEmail.js';
import {loadConfig} from './config.js';

describe('parent email delivery and automatic pilot configuration',()=>{
  const mail={accountId:'c3ad9757-a3be-49ec-a7e3-81ff7c2c4b5a',apiKey:'test-only-secret',from:'ucet@example.invalid'};
  const message={to:'parent@example.invalid',url:'https://example.invalid/api/auth/verify-email?token=private-token',kind:'verify' as const};
  it('accepts only an acknowledged recipient, keeps secrets out of failures, and retries idempotently',async()=>{
    const requests:Array<{url:string;init:RequestInit}>=[];
    const send=createAuthEmailSender(mail,async(url,init)=>{requests.push({url:String(url),init:init!});return Response.json({data:[{id:'message-id',status:'queued',error:null}]},{status:202});});
    await send(message);await send(message);
    assert.equal(requests[0]!.url,`https://api.ahasend.com/v2/accounts/${mail.accountId}/messages`);
    assert.deepEqual(requests[0]!.init.headers,requests[1]!.init.headers);
    const body=JSON.parse(String(requests[0]!.init.body));assert.equal(body.recipients[0].email,message.to);
    assert.match(body.text_content,/private-token/);assert.ok(!body.text_content.includes(mail.apiKey));
    for(const response of [Response.json({data:[{id:null,status:'error',error:'private-token'}]},{status:202}),Response.json({data:[]}),new Response('test-only-secret private-token',{status:503})]){
      await assert.rejects(createAuthEmailSender(mail,async()=>response)(message),error=>error instanceof Error&&/auth_email_delivery/.test(error.message)&&!/test-only-secret|private-token/.test(error.message));
    }
  });
  it('enables collection without browser or deploy opt-in and accepts a deliberate maintenance stop',()=>{
    const env={DATABASE_URL:'postgresql://localhost/test',CORS_ORIGINS:'http://localhost:8002'};
    assert.equal(loadConfig(env).analytics?.collectionEnabled,true);
    assert.equal(loadConfig({...env,ANALYTICS_COLLECTION_ENABLED:'false'}).analytics?.collectionEnabled,false);
    assert.throws(()=>loadConfig({...env,ANALYTICS_COLLECTION_ENABLED:'tru'}));
  });
  it('requires working mail configuration when email auth is enabled and supports email-only auth',()=>{
    const env={DATABASE_URL:'postgresql://localhost/test',CORS_ORIGINS:'http://localhost:8002',BETTER_AUTH_URL:'http://localhost:8002',
      BETTER_AUTH_SECRET:'test-secret-must-have-at-least-32-characters',EMAIL_AUTH_ENABLED:'true'};
    assert.throws(()=>loadConfig(env));
    const config=loadConfig({...env,AHASEND_ACCOUNT_ID:mail.accountId,AHASEND_API_KEY:mail.apiKey,AUTH_EMAIL_FROM:mail.from});
    assert.equal(config.auth?.email?.from,mail.from);assert.equal(config.auth?.googleClientId,undefined);
  });
});
