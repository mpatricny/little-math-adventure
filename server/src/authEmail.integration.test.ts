import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {after,before,describe,it} from 'node:test';
import {createAuthService,type AuthService} from './auth.js';
import type {AuthEmail} from './authEmail.js';
import type {AppConfig} from './config.js';
import type {Database} from './db/database.js';
import {analyticsTestDatabase} from './domain/analytics/testDatabase.js';
import {ensurePlayerAccount} from './domain/playerAccounts.js';
import {recordAuthLogin} from './domain/analytics/ingest.js';
import {parseFilter,analyticsReport} from './domain/analytics/queries.js';
import {createAnalyticsService} from './admin/routes.js';

// This suite never reads production credentials or delivers real messages.
const integration=process.env.ANALYTICS_TEST_DATABASE_URL?describe:describe.skip;
integration('verified parent email through the real Better Auth + PostgreSQL',()=>{
  let db:Database,auth:AuthService;
  const origin='http://localhost:8002',email=`parent-${randomUUID()}@example.invalid`,google=`google-${randomUUID()}`;
  const password='parent-test-password-123',nextPassword='new-parent-test-password-456';
  const messages:AuthEmail[]=[],parents:string[]=[];
  let authUserId='',cookie='';
  const config:AppConfig={nodeEnv:'test',port:0,databaseUrl:process.env.ANALYTICS_TEST_DATABASE_URL!,corsOrigins:new Set([origin]),appRelease:'email-test',logLevel:'error',
    auth:{authBaseUrl:origin,authSecret:'only-test-secret-with-at-least-32-characters',googleClientId:'test',googleClientSecret:'test',
      email:{accountId:randomUUID(),apiKey:'not-a-real-key',from:'parent@example.invalid'}},
    analytics:{collectionEnabled:true,adminEnabled:true,bootstrapEmail:email,adminSubjects:new Set()}};
  const post=(path:string,body:unknown,extra:Record<string,string>={})=>auth.handler(new Request(origin+'/api/auth/'+path,{method:'POST',
    headers:{Origin:origin,'Content-Type':'application/json',...extra},body:JSON.stringify(body)}));
  const signIn=(value=password)=>post('sign-in/email',{email,password:value});
  before(async()=>{db=await analyticsTestDatabase();auth=createAuthService(config,config.auth!,data=>recordAuthLogin(db,data),async message=>{messages.push(message);});});
  after(async()=>{
    if(db){await db`DELETE FROM analytics_auth_activity WHERE provider_subject IN (${`email:${authUserId}`},${google})`;
      for(const id of parents)await db`DELETE FROM player_accounts WHERE id=${id}`;
      if(authUserId){await db`DELETE FROM "verification" WHERE value=${authUserId}`;await db`DELETE FROM "user" WHERE id=${authUserId}`;}}
    await Promise.all([auth?.close(),db?.end()]);
  });
  it('creates a hashed credential but no usable session until the email link is verified',async()=>{
    const registered=await post('sign-up/email',{name:'Rodič',email,password,callbackURL:'/?auth=verified'});
    assert.equal(registered.status,200);const payload=await registered.json();authUserId=payload.user.id;assert.equal(payload.token,null);
    assert.equal(messages.length,1);assert.equal(messages[0]!.kind,'verify');
    const [record]=await db`SELECT password FROM "account" WHERE user_id=${authUserId} AND provider_id='credential'`;
    assert.ok(record!.password);assert.notEqual(record!.password,password);
    assert.equal((await signIn()).status,403);assert.equal(await auth.getPrincipal(new Headers()),null);
    const verification=await auth.handler(new Request(messages[0]!.url));assert.equal(verification.status,302);
    assert.match(verification.headers.get('location')??'',/auth=verified/);
    const login=await signIn();assert.equal(login.status,200);cookie=login.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
    const principal=await auth.getPrincipal(new Headers({Cookie:cookie}));assert.equal(principal?.provider,'email');assert.equal(principal?.emailVerified,true);
    const parent=await ensurePlayerAccount(db,principal!);parents.push(parent.id);
    assert.equal(await createAnalyticsService(db,config).isAdmin(principal!),false);
  });
  it('does not replace an existing password on duplicate registration and rejects foreign origins',async()=>{
    const duplicate=await post('sign-up/email',{name:'Someone',email,password:'different-test-password',callbackURL:'/?auth=verified'});
    assert.equal(duplicate.status,200);assert.equal((await signIn('different-test-password')).status,401);
    assert.equal((await post('sign-in/email',{email,password},{Origin:'https://evil.invalid'})).status,403);
  });
  it('resets once, revokes previous sessions and uses the same response for unknown emails',async()=>{
    const known=await post('request-password-reset',{email,redirectTo:'/?auth=reset'});
    const unknown=await post('request-password-reset',{email:'nonexistent-'+randomUUID()+'@example.invalid',redirectTo:'/?auth=reset'});
    assert.equal(known.status,200);assert.equal(unknown.status,200);assert.deepEqual(await known.json(),await unknown.json());
    const reset=[...messages].reverse().find(m=>m.kind==='reset')!;assert.ok(reset);
    const token=new URL(reset.url).pathname.split('/').at(-1)!;
    assert.equal((await post('reset-password',{token,newPassword:nextPassword})).status,200);
    assert.equal((await post('reset-password',{token,newPassword:password})).status,400);
    assert.equal(await auth.getPrincipal(new Headers({Cookie:cookie})),null);
    assert.equal((await signIn()).status,401);
    const login=await signIn(nextPassword);assert.equal(login.status,200);cookie=login.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
    const principal=await auth.getPrincipal(new Headers({Cookie:cookie}));assert.equal((await ensurePlayerAccount(db,principal!)).id,parents[0]);
  });
  it('preserves the parent and one registration when a verified Google method is linked later',async()=>{
    await db`INSERT INTO "account"(id,account_id,provider_id,user_id,created_at,updated_at) VALUES(${randomUUID()},${google},'google',${authUserId},now(),now())`;
    const principal=await auth.getPrincipal(new Headers({Cookie:cookie}));assert.equal(principal?.provider,'google');
    assert.equal((await ensurePlayerAccount(db,principal!)).id,parents[0]);
    const report=await analyticsReport(db,await parseFilter(db,{preset:'today',data:'all',learningActor:'all'}),'accounts','dev');
    const accounts=(report.data as any).items.filter((a:any)=>a.id===google);assert.equal(accounts.length,1);
    assert.ok(accounts[0].lastLoginAt);assert.equal(accounts[0].parentId,parents[0]);
  });
});
