import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
import {createApp} from '../server/src/app.js';
import {createAuthService} from '../server/src/auth.js';
import type {AuthEmail} from '../server/src/authEmail.js';
import type {AppConfig} from '../server/src/config.js';
import {analyticsTestDatabase} from '../server/src/domain/analytics/testDatabase.js';
import {ensurePlayerAccount} from '../server/src/domain/playerAccounts.js';
import {familySaveStore} from '../server/src/domain/familySaves.js';
import {createLogger} from '../server/src/logger.js';
import {handleRequest} from '../infra/cloudflare/worker.mjs';

const output=resolve('artifacts/readiness-2026-11-30/parent-account');await mkdir(output,{recursive:true});
const db=await analyticsTestDatabase();
const mail:AuthEmail[]=[],parentIds=new Set<string>(),addresses:string[]=[];
const errors:string[]=[];
const origins=new Set<string>();
const config:AppConfig={nodeEnv:'test',port:0,databaseUrl:process.env.ANALYTICS_TEST_DATABASE_URL!,corsOrigins:origins,
  appRelease:'parent-account-browser',logLevel:'error',auth:null};
let app:ReturnType<typeof createApp>,auth:ReturnType<typeof createAuthService>;
const mime:Record<string,string>={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp',
  '.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
const build=resolve('dist/pilot');
const {serve}=createRequire(new URL('../server/package.json',import.meta.url))('@hono/node-server');
let server:any;
const base=await new Promise<string>(done=>{server=serve({hostname:'127.0.0.1',port:0,fetch:async(request:Request)=>{
  // Test-only transport: no public inbox, mail endpoint, auth bypass or live email service.
  const response=await handleRequest(request,{APP_RELEASE:config.appRelease,API_ORIGIN:'http://local-api.invalid',ASSETS:{fetch:async(request:Request)=>{
    const file=resolve(build,'.'+decodeURIComponent(new URL(request.url).pathname));if(!file.startsWith(build+'/'))return new Response('',{status:404});
    try{return new Response(await readFile(file),{headers:{'Content-Type':mime[extname(file)]??'application/octet-stream'}});}catch{return new Response('',{status:404});}
  }}},async(request:Request)=>{
    // Landing analytics is exercised by check-analytics-browser.mts, not mixed into this mail fixture.
    if(new URL(request.url).pathname.startsWith('/v1/analytics/')||new URL(request.url).pathname==='/v1/gameplay/session')return Response.json({error:'test_fixture_collection_deferred'},{status:503});
    return app.fetch(request);
  });
  return response;
}},(info:{port:number})=>done(`http://127.0.0.1:${info.port}`));});
origins.add(base);config.auth={authBaseUrl:base,authSecret:'parent-browser-secret-with-at-least-32-characters',googleClientId:'test-client',googleClientSecret:'test-secret',
  email:{accountId:randomUUID(),apiKey:'not-real',from:'ucet@example.invalid'}};
auth=createAuthService(config,config.auth,undefined,async message=>{mail.push(message);});
app=createApp({config,auth,familySaves:familySaveStore(db),logger:createLogger('error'),checkDatabase:async()=>{},resolvePlayerAccount:async principal=>{
  const parent=await ensurePlayerAccount(db,principal);parentIds.add(parent.id);return parent;}});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1280,height:1000}});
const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
await page.route(/\.(webm|mp4)(\?|$)/,r=>r.abort());
const dialog=page.getByRole('dialog');
const screenshot=async(name:string)=>{
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll<HTMLImageElement>('dialog[open] img')].map(image=>image.decode()));});
  await page.screenshot({path:output+'/'+name+'.png'});
  if(name.endsWith('-desktop')&&!name.startsWith('game-')){
    const viewport=page.viewportSize()!;await page.setViewportSize({width:1024,height:768});
    await page.screenshot({path:output+'/'+name.replace(/-desktop$/,'-tablet')+'.png'});
    await page.setViewportSize(viewport);
  }
};
const password='parent-browser-password-123';
try{
  await page.goto(base+'/',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'E-mail a heslo',exact:true}).click();
  await dialog.waitFor();await screenshot('login-desktop');
  const normal=await dialog.getByRole('button',{name:'Přihlásit',exact:true}).boundingBox();
  await dialog.getByRole('button',{name:'Přihlásit',exact:true}).hover();await screenshot('login-hover');
  await page.mouse.down();await screenshot('login-pressed');await page.mouse.move(20,20);await page.mouse.up();await screenshot('login-pointer-out');
  const after=await dialog.getByRole('button',{name:'Přihlásit',exact:true}).boundingBox();assert.deepEqual(after,normal);
  await page.setViewportSize({width:1024,height:768});await screenshot('login-tablet');
  await dialog.getByRole('button',{name:'Přihlásit',exact:true}).hover();await screenshot('login-tablet-hover');
  await page.mouse.down();await screenshot('login-tablet-pressed');await page.mouse.move(10,10);await page.mouse.up();await screenshot('login-tablet-pointer-out');
  await page.setViewportSize({width:390,height:844});await screenshot('login-mobile');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const controls=await dialog.locator('button,input').evaluateAll(elements=>elements.filter(e=>(e as HTMLElement).offsetParent!==null).map(e=>{
    const b=e.getBoundingClientRect();return {width:b.width,height:b.height,text:e.textContent};}));
  assert.ok(controls.every(c=>c.width>=44&&c.height>=44));
  await page.setViewportSize({width:1280,height:1000});
  await dialog.getByRole('button',{name:'Registrace',exact:true}).click();await screenshot('register-desktop');
  const address='parent-browser-'+randomUUID()+'@example.invalid';addresses.push(address);
  await dialog.getByLabel('E-mail',{exact:true}).fill(address);await dialog.locator('input[name="password"]').fill(password);
  let releaseRegistration!:()=>void;
  const registrationReady=new Promise<void>(done=>{releaseRegistration=done;});
  await page.route('**/api/auth/sign-up/email',async route=>{await registrationReady;await route.continue();},{times:1});
  await dialog.getByRole('button',{name:'Vytvořit účet',exact:true}).click();
  await page.locator('dialog[aria-busy="true"]').waitFor();await screenshot('register-disabled-desktop');releaseRegistration();
  await dialog.getByText('Zkontrolujte e-mail.',{exact:false}).waitFor();await screenshot('verify-sent-desktop');
  assert.equal(mail[0]?.kind,'verify');assert.equal((await context.request.get(base+'/v1/me')).status(),401);
  await page.goto(mail[0]!.url,{waitUntil:'domcontentloaded'});
  await dialog.getByText('E-mail je ověřený. Přihlaste se.',{exact:true}).waitFor();assert.ok(!page.url().includes('token'));
  await dialog.getByLabel('E-mail',{exact:true}).fill(address);await dialog.locator('input[name="password"]').fill('wrong-password');
  await dialog.getByRole('button',{name:'Přihlásit',exact:true}).click();await dialog.getByText('E-mail nebo heslo nesouhlasí.').waitFor();await screenshot('wrong-password-desktop');
  await dialog.locator('input[name="password"]').fill(password);await dialog.getByRole('button',{name:'Přihlásit',exact:true}).click();
  await dialog.waitFor({state:'hidden'});assert.equal((await context.request.get(base+'/v1/me')).status(),200);await screenshot('signed-in-desktop');
  await page.getByRole('button',{name:'Odhlásit',exact:true}).click();await page.getByRole('button',{name:'E-mail a heslo',exact:true}).click();
  await dialog.getByRole('button',{name:'Zapomenuté heslo'}).click();await screenshot('forgot-desktop');
  await dialog.getByLabel('E-mail',{exact:true}).fill(address);await dialog.getByRole('button',{name:'Poslat odkaz'}).click();
  await dialog.getByText('Pokud účet existuje, pošleme odkaz na nové heslo.').waitFor();
  const reset=[...mail].reverse().find(m=>m.kind==='reset')!;assert.ok(reset);
  await page.goto(reset.url,{waitUntil:'domcontentloaded'});await dialog.getByText('Nové heslo',{exact:true}).waitFor();
  assert.ok(!page.url().includes('token'));await screenshot('reset-desktop');
  await dialog.locator('input[name="password"]').fill('changed-parent-browser-password-456');await dialog.getByRole('button',{name:'Uložit heslo'}).click();
  await dialog.getByText('Heslo je uložené. Přihlaste se.').waitFor();await screenshot('reset-complete-desktop');
  await page.setViewportSize({width:1024,height:768});await screenshot('reset-complete-tablet');
  await dialog.getByRole('button',{name:'Zavřít',exact:true}).click();
  await page.locator('#mereni').scrollIntoViewIfNeeded();await screenshot('parent-notice-tablet');
  assert.equal(await page.locator('[data-measurement-allow],[data-measurement-decline]').count(),0);
  for(const [name,viewport,query] of [
    ['desktop',{width:1280,height:800},''],['tablet-canvas',{width:1024,height:768},'?renderer=canvas']
  ] as const){
    await page.setViewportSize(viewport);await page.goto(base+'/hra/'+query,{waitUntil:'domcontentloaded'});
    await page.locator('.game-account[data-auth-state="anonymous"]').waitFor();
    await page.getByRole('button',{name:'Účet rodiče',exact:true}).click();await dialog.waitFor();
    await screenshot('game-login-'+name);
    await dialog.getByRole('button',{name:'Zavřít',exact:true}).click();
    await screenshot('game-menu-'+name);
    assert.equal(await page.locator('[data-measurement-allow],[data-measurement-decline],#mereni').count(),0);
  }
  assert.deepEqual(errors,[]);
  console.log('Parent account browser: PASS (real sign-up, verification, incorrect/correct login, sign-out and one-time reset; desktop/tablet/mobile).');
  console.log('Reviewed artifacts:',output);
}finally{
  await browser.close();await auth.close();await new Promise<void>(done=>server.close(()=>done()));
  for(const id of parentIds)await db`DELETE FROM player_accounts WHERE id=${id}`;
  for(const address of addresses){await db`DELETE FROM "verification" WHERE value IN (SELECT id FROM "user" WHERE email=${address})`;await db`DELETE FROM "user" WHERE email=${address}`;}
  await db.end();
}
