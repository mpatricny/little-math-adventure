import test from 'node:test';
import assert from 'node:assert/strict';
import {openFight,openMining,openShop,openGuild,openRitual,openLowerRitual,sealChoices,redeemSeal} from './portal.js';
import {fitSurface} from './plocha.js';
import {exchanges,recordExchange,tokenItem} from '../../patro/zetony.js';
import {watchRuntime} from './dohled.js';
import {admitKit,kitOf,expeditionKit} from './dilna.js';

// An isolated fake window. No browser, profile, file, server or database.
function bridge(t){
 const exits=[],sent=[],storage=new Map(),progress=new Map(),handlers=new Set();
 const frame={
  style:{},attrs:{},setAttribute(name,value){this.attrs[name]=value},
  addEventListener(){},focus(){},remove(){this.removed=true},
  contentWindow:{postMessage:v=>sent.push(v)}
 };
 function put(key,value){
  const before=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
  t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else delete globalThis[key]});
 }
 const io=map=>({getItem:key=>map.get(key),setItem:(key,v)=>map.set(key,v)});
 put('document',{createElement:()=>frame,baseURI:'http://127.0.0.1:8784/'});
 put('location',{search:''});
 put('window',{
  parent:{kamenohradStudio:{connect:()=>({progress:io(progress)})}},
  addEventListener:(name,fn)=>handlers.add(fn),removeEventListener:(name,fn)=>handlers.delete(fn)
 });
 put('localStorage',io(storage));
 // Uncontested critical sections run immediately in this fake. The race
 // test below holds a queue explicitly to interleave independent documents.
 put('navigator',{locks:{request:async (_key,fn)=>fn()}});
 const incoming=(type,body={},meta={})=>{
  for(const handler of handlers)handler({source:frame.contentWindow,origin:'null',...meta,
   data:{channel:'kamenohrad-board-v1',type,...body}});
 };
 t.mock.timers.enable({apis:['setTimeout']});
 return {frame,exits,sent,incoming,storage,progress,put,options:{
  host:{append(){}},looks:[{hair:4,name:'Nesmí projít'}],limit:10,onExit:data=>exits.push(data)
 }};
}
test('An in-flight state cannot disable the skip watchdog',t=>{
 const {options,frame,incoming,sent,exits}=bridge(t);
 const controller=openFight(options);
 assert.equal(frame.attrs.sandbox,'allow-scripts');
 incoming('ready',{},{origin:'http://127.0.0.1:8784'});
 incoming('ready',{},{source:{}});
 assert.equal(sent.length,0);
 incoming('ready');
 assert(!('name' in sent[0].team[0]));
 controller.skip();controller.skip();
 assert.deepEqual(sent.map(s=>s.type),['start','skip']);
 incoming('state',{state:{answers:1,correct:0}});
 t.mock.timers.tick(3100);
 assert.deepEqual(exits,[{answers:1,correct:0,outcome:'error',reason:'leave-timeout'}]);
 assert(frame.removed);
 incoming('exit',{outcome:'victory'});
 assert.equal(exits.length,1);
});
test('Skip before load, exit after pause and silent disposal close exactly once',t=>{
 const {options,incoming,exits,sent}=bridge(t);
 openFight(options).skip();
 const active=openFight(options);
 incoming('ready');
 active.pause(true);active.skip();
 incoming('state',{state:{answers:1,correct:1}});
 incoming('exit',{outcome:'skipped'});
 openFight(options).dispose();
 t.mock.timers.tick(30000);
 assert.deepEqual(sent.map(s=>s.type),['start','pause','skip']);
 assert.deepEqual(exits.map(e=>e.outcome),['skipped','skipped']);
 assert.equal(exits[1].answers,1);
});
test('The review log keeps only a reference. Mining shares the same seat and band',t=>{
 const {options,incoming,storage,progress,sent}=bridge(t);
 const record={band:'C',mathStats:{totalAttempts:1},pending:[]};
 openFight(options);
 incoming('ready');incoming('exit',{outcome:'skipped',records:[record]});
 const ref=progress.get('boj.trenink.v1');
 assert.equal(progress.size,1);
 assert.match(ref,/^[0-9a-f-]{36}$/);
 assert.equal(storage.size,1);
 assert.deepEqual(JSON.parse(storage.get('kamenohrad.trenink.v1.'+ref)),{'0-C':record});
 openMining({...options,count:4,owner:1});
 incoming('ready');
 assert.deepEqual(sent.at(-1).previous,[record]);
 incoming('exit',{outcome:'finished'});
 openFight({...options,limit:20});
 incoming('ready');
 assert.deepEqual(sent.at(-1).previous,[undefined]);
 incoming('exit',{outcome:'defeat'});
 progress.clear();
 openFight(options);
 incoming('ready');
 assert.deepEqual(sent.at(-1).previous,[undefined]);
});
test('Mining reuses one frame and accepts only a single continuation for each solved question',t=>{
 const {options,frame,incoming,sent,exits}=bridge(t),events=[];
 const controls=openMining({...options,looks:[{},{}],continuous:true,owner:1,onEvent:e=>events.push(e)});
 incoming('ready');
 assert.equal(sent[0].count,1);
 assert.equal(controls.next(2),false);
 assert.equal(controls.finish(),false);
 const first={turn:1,correct:false,state:{owner:1,answers:1,correct:0}};
 incoming('turn-done',first);
 incoming('turn-done',first);
 assert.equal(events.length,1);
 assert.equal(events[0].correct,false);
 assert.equal(events[0].totalCorrect,0);
 assert.equal(frame.style.pointerEvents,'none');
 assert.equal(controls.next(3),false);
 assert.equal(controls.next(2),true);
 assert.equal(frame.style.pointerEvents,'auto');
 assert.equal(controls.next(2),false);
 incoming('turn-done',first);
 assert.equal(events.length,1);
 incoming('turn-done',{turn:2,correct:true,state:{owner:2,answers:2,correct:1}});
 assert.equal(events[1].owner,2);
 assert.equal(events[1].totalCorrect,1);
 assert.equal(controls.finish(),true);
 assert.equal(controls.finish(),false);
 assert.equal(controls.next(1),false);
 incoming('exit',{outcome:'finished'});
 assert.deepEqual(sent.map(s=>s.type),['start','next','finish']);
 assert.deepEqual(exits,[{owner:2,answers:2,correct:1,outcome:'finished'}]);
});
test('Only an opted-in matching first answer can carry a personal speed award',t=>{
 const {options,frame,incoming,sent}=bridge(t),events=[];
 const mine={...options,room:'F03-zaval',looks:[{},{}],continuous:true,owner:1,speed:true,paceId:'mine-01',onEvent:e=>events.push(e)};
 const controls=openMining(mine);
 incoming('ready');
 assert(sent[0].speed);
 const refs=[[['A1:result_unknown',5300]],[]];
 incoming('pace',{refs});
 for(const [turn,owner,correct,validSeat,quick] of [[1,1,false,1,false],[2,1,true,2,false],[3,2,true,2,true]]){
  const stroke={turn,owner:validSeat,correct,quick:true};
  incoming('turn-done',{turn,correct,state:{owner,answers:turn,correct:turn-1,stroke}});
  assert.equal(events.at(-1).quick,quick);
  if(turn<3)assert(controls.next(turn));
 }
 assert.equal(frame.style.pointerEvents,'none');
 controls.dispose();
 for(const [opts,same] of [[mine,true],[{...mine,paceId:'mine-02'},false],[{...mine,room:'F02'},false]]){
  const again=openMining(opts);
  incoming('ready');
  assert.deepEqual(sent.at(-1).pace,same?refs:[undefined,undefined]);
  assert.deepEqual(sent.at(-1).previous,[undefined,undefined]);
  again.dispose();
 }
 const classic=openMining({...mine,speed:false});incoming('ready');
 assert.equal(sent.at(-1).speed,undefined);assert.equal(sent.at(-1).pace,undefined);
 classic.dispose();
});
test('Room selection never leaks into the persistent mining interface',t=>{
 const {options,frame,incoming,sent}=bridge(t);
 const session=openFight({...options,room:'P03-obhlidka',keepVisible:true,continuous:true});
 assert.equal(new URL(frame.src).searchParams.get('mistnost'),'P03-obhlidka');
 incoming('ready');
 assert.equal(sent[0].room,'P03-obhlidka');
 assert(!sent[0].continuous&&!sent[0].keepVisible);
 session.dispose();
 openMining({...options,owner:1,continuous:true,keepVisible:true});
 incoming('ready');
 assert(!new URL(frame.src).searchParams.has('mistnost'));
 assert(sent[1].continuous&&sent[1].keepVisible&&sent[1].count===1);
});
test('The city doors share inventory with the original board, never granting a sample admission to a saved run',t=>{
 const {options,frame,incoming,sent}=bridge(t);
 const profiles=[{band:'C',kit:{equippedWeapon:'sword-amber',preparation:{kind:'sword',charges:1}}}];
 openShop({...options,room:'R01',sample:true,star:true});
 assert(new URL(frame.src).pathname.endsWith('/boj/mesto.html'));
 incoming('ready');assert.equal(sent[0].room,'K02');
 assert.equal(sent[0].sample,false);assert.equal(sent[0].star,true);
 incoming('exit',{outcome:'finished',records:profiles});
 openGuild({...options,sample:true});
 incoming('ready');assert.equal(sent[1].room,'K03');assert.deepEqual(sent[1].previous,profiles);
 assert.equal(sent[1].sample,false);assert.equal(sent[1].star,false);
 incoming('exit',{outcome:'skipped',records:profiles});
 openFight({...options,room:'P01',sample:true});
 incoming('ready');assert.deepEqual(sent[2].previous,profiles);
 assert.equal(sent[2].sample,undefined);
 assert(new URL(frame.src).pathname.endsWith('/boj/index.html'));
});

test('K03 keeps the personal mana and the actual mastery shard through K02 and a subsequent battle',async t=>{
 const {options,incoming,sent}=bridge(t);
 const pair={...options,looks:[{},{}],bandB:20};
 const shard={id:'earned-9',tier:'shard',value:9,locked:false,createdAt:1700000000000};
 const players=[
  {name:'hidden',mana:5,maxMana:99,crystals:{crystals:[],maxCapacity:60}},
  {name:'hidden',mana:13,crystals:{crystals:[shard],maxCapacity:60}}
 ];
 const records=players.map((p,i)=>({band:i?'E':'C',kit:kitOf(p)}));
 openGuild(pair);incoming('ready');incoming('exit',{outcome:'finished',records});
 const next=await import('./portal.js?after-exam');
 for(const enter of [next.openShop,next.openFight]){
  const scene=enter(pair);incoming('ready');
  for(const [i,row] of sent.at(-1).previous.entries()){
   const fresh={mana:3,crystals:{crystals:[],maxCapacity:60}};
   admitKit(fresh,row.kit);
   assert.equal(fresh.mana,players[i].mana);
   assert.deepEqual(fresh.crystals,players[i].crystals);
   assert(!('name' in row.kit||'maxMana' in row.kit));
   assert.deepEqual(expeditionKit(players[i]),{});
  }
  scene.dispose();
 }
});

// Two independent parent documents sharing the same storage and Web Locks.
// The fake grants the lease asynchronously, just like navigator.locks.
async function counters(t){
 const base=bridge(t),held=new Set(),other=await import('./portal.js?other-counter');
 const original=navigator.locks.request;
 navigator.locks.request=async (key,options,fn)=>{
  if(typeof options==='function')return original(key,options);
  assert.equal(options.ifAvailable,true);
  await Promise.resolve();
  if(held.has(key))return fn(null);
  held.add(key);
  try{return await fn({name:key})}finally{held.delete(key)}
 };
 function windowFor(open){
  const sent=[],events=[],exits=[];
  const frame={...base.frame,contentWindow:{postMessage:v=>sent.push(structuredClone(v))}};
  const incoming=(type,body)=>base.incoming(type,body,{source:frame.contentWindow});
  function show(options={}){
   document.createElement=()=>frame;
   const board=open({...base.options,courier:true,onEvent:e=>events.push(e),onExit:r=>exits.push(r),...options});
   incoming('ready',{units:{copper:1,silver:5,gold:10,pouch:100}});return board;
  }
  return {show,incoming,sent,exits,events};
 }
 return {...base,held,a:windowFor(openShop),b:windowFor(other.openShop),guild:windowFor(other.openGuild)};
}
const total=({copper=0,silver=0,gold=0,pouch=0})=>copper+5*silver+10*gold+100*pouch;
for(const open of [openGuild,openShop])test(open.name+' sends the CSS size at entry and when rotating a tablet',t=>{
 const {options,frame,incoming,sent,put}=bridge(t);
 let resized,closed=false;
 put('ResizeObserver',class {
  constructor(cb){resized=cb}
  observe(target){assert.equal(target,frame)}
  disconnect(){closed=true}
 });
 Object.assign(frame,{clientWidth:1024,clientHeight:576});
 const board=open(options);
 incoming('ready');
 assert.deepEqual(sent.at(-1).surface,{width:1024,height:576});
 Object.assign(frame,{clientWidth:768,clientHeight:432});
 resized();
 assert.equal(sent.at(-1).type,'surface');
 assert.deepEqual(sent.at(-1).surface,{width:768,height:432});
 board.dispose();assert(closed);
});
for(const guildFirst of [true,false]){
 test('K02 and K03 keep payment, rewards and progress when '+(guildFirst?'the guild':'the shop')+' writes first',async t=>{
  const {a,guild,storage}=await counters(t);
  const pair={runId:'both-'+guildFirst,looks:[{},{}],bandB:20};
  const key='kamenohrad.trenink.v1.'+pair.runId;
  const spent={id:'spent',tier:'shard',value:3},reward={id:'new',tier:'shard',value:9};
  const journal=n=>({'2026-12-16':{coinsEarned:n,manaEarned:n,crystalsEarned:n?1:0,milestones:[]}});
  const player=(kit={},totalAttempts=4)=>({band:'C',mathStats:{totalAttempts},pending:[],kit:{
   coins:{gold:55},mana:3,crystals:{crystals:[spent],maxCapacity:60},dailyProgressLog:journal(0),...kit}});
  const partner={...player({coins:{copper:5},mana:4}),band:'E'};
  const original=player(),paid=player({equippedShield:'shield-amber',coins:{gold:15},mana:1,
   crystals:{crystals:[],maxCapacity:60},preparation:{kind:'shield',charges:1}});
  const exam=player({coins:{pouch:5,gold:6},mana:13,crystals:{crystals:[spent,reward],maxCapacity:60},
   attack:9,dailyProgressLog:journal(10)},14);
  const partnerExam={...partner,kit:{...partner.kit,mana:9}};
  storage.set(key,JSON.stringify({'0-C':original,'1-E':partner}));
  a.show(pair);guild.show(pair);await Promise.resolve();
  for(const window of [a,guild])window.incoming('state',{records:[original,partner]});
  const queue=[];
  navigator.locks.request=async (lock,write)=>{
   assert.equal(lock,key+'.sealF02');queue.push(write);
  };
  const changes=[[guild,[exam,partnerExam]],[a,[paid,partner]]];
  if(!guildFirst)changes.reverse();
  for(const type of ['state','state','exit']){
   for(const [w,records] of changes)w.incoming(type,{records,outcome:'finished'});
  }
  assert.equal(queue.length,6);
  for(const write of queue)write();
  assert.equal(a.exits.at(-1).outcome,'finished');
  assert.equal(guild.exits.at(-1).outcome,'finished');
  const result=JSON.parse(storage.get(key)),row=result['0-C'];
  assert.equal(total(row.kit.coins),160);
  assert.equal(row.kit.mana,11);
  assert.deepEqual(row.kit.crystals.crystals,[reward]);
  assert.equal(row.kit.equippedShield,'shield-amber');
  assert.deepEqual(row.kit.preparation,paid.kit.preparation);
  assert.deepEqual(row.kit.dailyProgressLog,journal(10));
  assert.equal(row.kit.attack,9);
  assert.equal(row.mathStats.totalAttempts,14);
  assert.deepEqual(result['1-E'],partnerExam);
 });
}
test('A second payment and a second award both use the last raw report from that door',async t=>{
 const {a,guild,storage}=await counters(t);
 const slot={runId:'second-sale'},key='kamenohrad.trenink.v1.'+slot.runId;
 const profile=(gold,extra={})=>({band:'C',kit:{coins:{gold},mana:3,...extra}});
 const original=profile(55),shield={equippedShield:'shield-amber'},sword={equippedWeapon:'sword-amber'};
 storage.set(key,JSON.stringify({'0-C':original}));
 guild.show(slot);a.show(slot);await Promise.resolve();
 for(const [w,row] of [[a,profile(39,shield)],[guild,profile(56,{mana:13})],
    [a,profile(20,{...shield,...sword})],[guild,profile(57,{mana:23})]]){
  w.incoming('state',{records:[row]});
  w.incoming('state',{records:[row]});
 }
 a.incoming('exit',{records:[profile(20,{...shield,...sword})],outcome:'finished'});
 guild.incoming('exit',{records:[profile(57,{mana:23})],outcome:'finished'});
 const {kit}=JSON.parse(storage.get(key))['0-C'];
 assert.equal(total(kit.coins),220);
 assert.equal(kit.mana,23);
 assert.equal(kit.equippedShield,shield.equippedShield);
 assert.equal(kit.equippedWeapon,sword.equippedWeapon);
});
test('Leaving an old guild view cannot refund a purchase even if the shop exchanged denominations',async t=>{
 const {a,guild,storage}=await counters(t);
 const slot={runId:'idle-guild'},key='kamenohrad.trenink.v1.'+slot.runId;
 const original={band:'C',kit:{coins:{gold:55},mana:3}};
 storage.set(key,JSON.stringify({'0-C':original}));
 guild.show(slot);a.show(slot);await Promise.resolve();
 guild.incoming('state',{records:[original]});
 a.incoming('state',{records:[{band:'C',kit:{coins:{pouch:5,gold:4,silver:1,copper:5},mana:3}}]});
 const paid={band:'C',kit:{coins:{gold:15},mana:3,equippedShield:'shield-amber'}};
 a.incoming('exit',{records:[paid],outcome:'finished'});
 for(const type of ['state','exit'])guild.incoming(type,{records:[original],outcome:'finished'});
 assert.deepEqual(JSON.parse(storage.get(key)),{'0-C':paid});
});
test('F03 checks the owner, the upgraded slot and any personal receipt, even with identical old equipment',()=>{
 const item='sword-amber';
 const kit={equippedWeapon:item};
 const legacy={delivery:item,exchange1:item,'0-C':{kit},'1-E':{kit}};
 const get=k=>legacy[k];
 assert.deepEqual(exchanges(get),[null,item]);
 assert.equal(recordExchange(get,[{kit:{}},{kit}],{index:0,item}),undefined);
 assert.equal(recordExchange(get,[{kit},{kit}],{index:1,item}),undefined);
 assert.deepEqual(recordExchange(get,[{kit},{kit}],{index:0,item}),[item,item]);
 assert.equal(tokenItem({},'sword').key,item);
 assert.equal(tokenItem({equippedShield:'shield_silverpond_pearl'},'shield').key,'shield-amber');
 assert.equal(tokenItem(kit,'sword').key,'sword-star');
 assert.equal(tokenItem({equippedWeapon:'sword-iron'},'sword'),null);
});
test('Both travellers can exchange their own F03 token for the same sword, B first, across visits',async t=>{
 const {a,storage}=await counters(t);
 const duo={looks:[{},{}],bandB:20};
 const open=async expected=>{
  a.show(duo);await Promise.resolve();
  assert.deepEqual(a.sent.at(-1).couriers,expected);
 };
 const rows=[{band:'C',kit:{}},{band:'E',kit:{}}];
 const redeem=async owner=>{
  rows[owner-1].kit.equippedWeapon='sword-amber';
  const report={state:{owner,redeemed:'sword-amber'},records:rows};
  a.incoming('state',report);
  a.incoming('exit',{...report,outcome:'finished'});await Promise.resolve();
  assert.equal(a.exits.at(-1).outcome,'finished');
 };
 await open([true,true]);await redeem(2);
 await open([true,false]);await redeem(1);
 await open([false,false]);
 assert.deepEqual(JSON.parse([...storage.values()][0]).delivery,['sword-amber','sword-amber']);
});
test('An old shared F03 receipt follows the wearer even after changing maths band',async t=>{
 const {a,storage}=await counters(t);
 const duo={looks:[{},{}],bandB:20};
 const board=a.show(duo);await Promise.resolve();
 a.incoming('state',{records:[{band:'C',kit:{}},{band:'E',kit:{equippedShield:'shield-amber'}}]});
 board.dispose();await Promise.resolve();
 const [key,row]=[...storage][0];
 storage.set(key,JSON.stringify({...JSON.parse(row),delivery:'shield-amber'}));
 a.show({...duo,bandB:10});await Promise.resolve();
 assert.deepEqual(a.sent.at(-1).couriers,[true,false]);
});
test('One F03 counter offers the token. The other opens at once for coins and cannot replay a free trade',async t=>{
 const {a,b,storage,held,options}=await counters(t);
 a.show();b.show({limit:20});await Promise.resolve();
 assert.equal(a.sent[0].courier,true);assert.equal(b.sent[0].courier,false);
 assert.equal(held.size,1);
 const paid={band:'E',kit:{equippedShield:'shield-amber',coins:{copper:12}}};
 b.incoming('state',{records:[paid]});
 // F02 still has an independent receipt, even with both shops open.
 assert((await redeemSeal({...options,owner:1,kind:'shield'})).ok);
 const free={state:{redeemed:'sword-amber'},records:[{band:'C',kit:{equippedWeapon:'sword-amber'}}]};
 a.incoming('state',free);
 b.incoming('state',{state:{redeemed:'shield-star'},records:[{band:'E',kit:{equippedShield:'shield-star'}}]});
 assert.equal(b.exits.at(-1).outcome,'error');
 a.incoming('exit',{...free,outcome:'finished'});await Promise.resolve();
 assert.equal(held.size,0);
 const result=JSON.parse([...storage.values()][0]);
 assert.equal(result.delivery,'sword-amber');
 assert.deepEqual(result['0-C'].kit,{equippedWeapon:'sword-amber',equippedShield:'shield-amber'});
 assert.deepEqual(result['0-E'],paid);
 const again=b.show();await Promise.resolve();
 assert.equal(b.sent.at(-1).courier,false);
 assert.deepEqual(b.sent.at(-1).previous[0].kit,result['0-C'].kit);
 again.dispose();
});
test('A later F03 exchange in the same seat cannot refund a second window’s paid shield',async t=>{
 const {a,b,storage}=await counters(t);
 const slot={runId:'shared-purse'},key='kamenohrad.trenink.v1.'+slot.runId;
 const profile=(gold,extra)=>({band:'C',kit:{coins:{gold},...extra}});
 const original=profile(55);
 storage.set(key,JSON.stringify({'0-C':original}));
 a.show(slot);b.show(slot);await Promise.resolve();
 for(const window of [a,b])window.incoming('state',{records:[original]});
 b.incoming('exit',{outcome:'finished',records:[profile(15,{equippedShield:'shield-amber'})]});
 const free={state:{redeemed:'sword-amber'},records:[profile(55,{equippedWeapon:'sword-amber'})]};
 a.incoming('state',free);
 a.incoming('exit',{...free,outcome:'finished'});
 assert.deepEqual(JSON.parse(storage.get(key)),{delivery:'sword-amber',
  '0-C':profile(15,{equippedWeapon:'sword-amber',equippedShield:'shield-amber'})});
});
test('Two stores cannot spend the same coins on two pieces of equipment. F03 remains available',async t=>{
 const {a,b,storage}=await counters(t);
 const slot={runId:'simultaneous'},key='kamenohrad.trenink.v1.'+slot.runId;
 storage.set(key,JSON.stringify({'0-C':{band:'C',kit:{coins:{gold:55}}}}));
 a.show(slot);b.show(slot);await Promise.resolve();
 const paid={band:'C',kit:{coins:{gold:15},equippedShield:'shield-amber'}};
 b.incoming('state',{records:[paid]});
 a.incoming('state',{records:[{band:'C',kit:{coins:{gold:13},equippedWeapon:'sword-amber'}}]});
 assert.equal(a.exits.at(-1).outcome,'error');
 b.incoming('exit',{outcome:'finished',records:[paid]});await Promise.resolve();
 assert.deepEqual(JSON.parse(storage.get(key)),{'0-C':paid});
 const reopened=a.show(slot);await Promise.resolve();
 assert.equal(a.sent.at(-1).courier,true);reopened.dispose();
});
test('Standalone author preview can redeem once with no store and no Web Locks',async t=>{
 const {a,storage,progress}=await counters(t);
 window.parent=null;navigator.locks=undefined;
 const first=a.show();assert(a.sent.at(-1).courier);first.dispose();
 a.show();assert(a.sent.at(-1).courier);
 const purchase={band:'C',kit:{equippedShield:'shield-amber'}};
 a.incoming('exit',{outcome:'finished',state:{redeemed:'shield-amber'},records:[purchase]});
 const again=a.show();
 assert.equal(a.sent.at(-1).courier,false);
 assert.deepEqual(a.sent.at(-1).previous,[purchase]);again.dispose();
 assert.equal(storage.size+progress.size,0);
});
test('The F03 lease is released on skip, disposal or early exit without spending anything',async t=>{
 const {a,b,held,storage}=await counters(t);
 const unopened=a.show();unopened.skip();await Promise.resolve();await Promise.resolve();
 assert.equal(a.sent.length,0);
 const early=b.show();await Promise.resolve();
 assert(b.sent[0].courier);early.dispose();await Promise.resolve();
 const shop=a.show();shop.pause(true);a.incoming('ready');await Promise.resolve();
 assert.equal(a.sent.length,1);assert(a.sent[0].courier&&a.sent[0].paused);
 shop.skip();t.mock.timers.tick(3100);await Promise.resolve();
 assert.equal(held.size,0);
 assert.equal(storage.size,0);
 const next=b.show();await Promise.resolve();assert(b.sent.at(-1).courier);next.dispose();
});
test('F03 rechecks on both opening and accepting. A failed write never equips an item',async t=>{
 const {a,b,storage,progress}=await counters(t);
 const shop=a.show();
 const key='kamenohrad.trenink.v1.'+progress.get('boj.trenink.v1');
 const prior={delivery:'shield-amber','0-C':{band:'C',kit:{equippedShield:'shield-amber'}}};
 storage.set(key,JSON.stringify(prior));await Promise.resolve();
 assert(!a.sent[0].courier);assert.deepEqual(a.sent[0].previous,[prior['0-C']]);
 shop.dispose();
 const free={state:{redeemed:'sword-amber'},records:[{band:'C',kit:{equippedWeapon:'sword-amber'}}]};
 a.show({runId:'late'});await Promise.resolve();assert(a.sent.at(-1).courier);
 storage.set('kamenohrad.trenink.v1.late',JSON.stringify(prior));
 a.incoming('state',free);await Promise.resolve();
 assert.deepEqual(JSON.parse(storage.get('kamenohrad.trenink.v1.late')),prior);
 const opts={runId:'write-error'};
 b.show(opts);await Promise.resolve();assert(b.sent.at(-1).courier);
 const put=localStorage.setItem;
 localStorage.setItem=()=>{throw Error('quota')};
 b.incoming('state',free);await Promise.resolve();
 assert.equal(b.exits.at(-1).reason,'storage-error');
 localStorage.setItem=put;
 const again=b.show(opts);await Promise.resolve();
 assert(b.sent.at(-1).courier);assert.deepEqual(b.sent.at(-1).previous,[undefined]);again.dispose();
 navigator.locks=undefined;
 const cash=a.show(opts);
 assert.equal(a.sent.at(-1).courier,false);
 assert.equal(a.events.at(-1).type,'storage-error');cash.dispose();
});
test('Ritual drafts stay with the room and party. Progress follows each profile without replacing their kit',t=>{
 const {options,frame,incoming,sent,exits,storage}=bridge(t);
 assert.throws(()=>openRitual(options),/místo rituálu/);
 const many={...options,looks:[{hair:1},{hair:2}],bandB:20};
 const party=[{band:'C',kit:{coins:{silver:1}}},{band:'E',pending:[{ordinal:5}]}];
 openFight({...many,room:'BX'});incoming('ready');
 incoming('exit',{outcome:'skipped',records:party});
 const records=[{band:'C',progress:{n:1}},{band:'E',progress:{n:2}},{band:'E',draft:{site:'BX'}}];
 const first=openRitual({...many,room:'BX'});incoming('ready');
 assert(new URL(frame.src).pathname.endsWith('/boj/ritual.html'));
 assert.deepEqual(sent.at(-1).previous,party);
 assert.deepEqual(sent.at(-1).webs,[undefined,undefined,undefined]);
 incoming('state',{records,state:{screen:'task',owner:2}});
 first.pause(true);first.skip();
 incoming('exit',{outcome:'skipped',records});
 assert.equal(exits.at(-1).outcome,'skipped');
 for(const [room,current,expected] of [
  ['P06',many,[records[0],records[1],undefined]],
  ['BX',options,[records[0],undefined]],
  ['BX',many,records]
 ]){
  const instance=openRitual({...current,room});incoming('ready');
  assert.deepEqual(sent.at(-1).webs,expected);
  instance.dispose();
 }
 openMining({...many,owner:1,count:1});incoming('ready');
 assert.deepEqual(sent.at(-1).previous,party);
 assert(!sent.at(-1).webs);
 assert.equal(storage.size,1);
});
test('The stage and its buttons use the visible parent size when the child reports twice as many pixels',t=>{
 const {put}=bridge(t);
 const style={width:'',height:''};
 document.documentElement={style};
 put('innerWidth',2246);put('innerHeight',1263);
 let changes=0;
 window.dispatchEvent=e=>{assert.equal(e.type,'resize');changes++};
 fitSurface({width:1123,height:632});
 assert.deepEqual(style,{width:'1123px',height:'632px'});
 fitSurface({width:1123,height:632});
 fitSurface({width:0,height:0});
 assert.equal(changes,1);
 fitSurface({width:1040,height:585});
 assert.deepEqual(style,{width:'1040px',height:'585px'});
 globalThis.innerWidth=1040;globalThis.innerHeight=585;
 fitSurface({width:1040,height:585});
 assert.deepEqual(style,{width:'',height:''});
 assert.equal(changes,3);
});
test('Lower nest binds one edit port to the approved frame and commits the draft before reporting it', {timeout:3000}, async t=>{
 const {options,frame,incoming,storage}=bridge(t);
 const runId='doly-614-2-web-C2-E3',records=[
  {band:'C',progress:{n:1}},{band:'E',progress:{n:0}},
  {band:'E',draft:{site:'P06',rows:[{completed:true},{answers:{'n:a':8}}]}}
 ];
 let port;
 frame.contentWindow.postMessage=(data,_,ports)=>{if(data.type==='start')port=ports[0]};
 let resolve;const promise=new Promise(done=>{resolve=done});
 const control=openLowerRitual({...options,room:'P06',looks:[{},{}],bandB:20,runId,
  onEvent:e=>resolve({e,stored:storage.get('kamenohrad.trenink.v1.'+runId)})});
 try{
  assert.equal(frame.attrs.sandbox,'allow-scripts');
  assert.equal(new URL(frame.src).pathname,'/plan/hra/boj/ritual.html');
  assert.equal(new URL(frame.src).searchParams.get('zadani'),runId);
  incoming('ready',{},{source:{}});
  assert.equal(port,undefined);
  incoming('ready');
  assert.ok(port);
  port.postMessage({channel:'other',type:'state',state:{owner:1}});
  port.postMessage({channel:'kamenohrad-board-v1',type:'state',state:{owner:2},records});
  const {e,stored}=await promise;
  assert.equal(e.owner,2);
  assert.deepEqual(JSON.parse(stored)['draft-P06-0-C-1-E'],records.at(-1));
 }finally{control.dispose();port?.close()}
});
test('One F02 seal in two tabs, even when the recipient, band or preparation changes',async t=>{
 const {options,storage,progress}=bridge(t);
 const second=await import('./portal.js?second-forge');
 const pair={...options,looks:[{},{}],bandB:20,sealId:'F02'};
 assert(sealChoices(pair).players[1].available.shield);
 assert(!second.sealChoices(pair).claimed);
 const result=await Promise.all([
  redeemSeal({...pair,owner:2,kind:'shield'}),
  second.redeemSeal({...pair,owner:1,kind:'sword'}),
  redeemSeal({...pair,limit:20,owner:1,kind:'shield'})
 ]);
 assert.deepEqual(result.map(r=>r.ok),[true,false,false]);
 assert.deepEqual(result.slice(1).map(r=>r.reason),['claimed','claimed']);
 const reopened=await import('./portal.js?reopened');
 const view=reopened.sealChoices(pair);
 assert(view.claimed);assert.equal(view.owner,2);assert.equal(view.kind,'shield');
 assert.equal(view.players[1].shield,'shield-amber');
 assert.equal(view.players[1].preparation.charges,0);
 assert.equal(view.players[0].preparation.charges,0);
 assert(!view.players[0].available.sword);
 assert(reopened.sealChoices({...pair,looks:[{}],limit:20}).claimed);
 assert.equal(storage.size,1);assert.equal(progress.size,1);
 const raw=JSON.parse([...storage.values()][0]);
 assert.deepEqual(raw['1-E'],{band:'E',kit:{equippedShield:'shield-amber'}});
 assert(!raw['0-C']);
});
test('Storage failures leave a fresh or partly charged kit and the receipt untouched',async t=>{
 const {options,storage}=bridge(t);
 const args={...options,owner:1,kind:'sword',runId:'seal-fault'};
 const key='kamenohrad.trenink.v1.'+args.runId;
 const {setItem,getItem}=localStorage;
 const previous={band:'C',kit:{equippedWeapon:'sword-amber',equippedShield:'shield-amber',preparation:{kind:'sword',charges:1}},pending:[{ordinal:4}]};
 const raw=JSON.stringify({'0-C':previous});
 storage.set(key,raw);
 localStorage.setItem=()=>{throw Error('quota')};
 const blocked=await redeemSeal(args);
 assert(!blocked.ok&&!blocked.claimed);
 assert.equal(blocked.reason,'storage-error');
 assert.equal(blocked.players[0].preparation.charges,1);
 assert.equal(storage.get(key),raw);
 localStorage.setItem=setItem;
 localStorage.getItem=()=>{throw Error('denied')};
 assert.equal((await redeemSeal(args)).reason,'storage-error');
 assert.equal(storage.get(key),raw);
 localStorage.getItem=getItem;
 const paid=await redeemSeal(args);
 assert(paid.ok&&paid.claimed);assert.equal(paid.players[0].preparation.charges,1);
 assert.equal(paid.players[0].weapon,'sword-star');
 assert.deepEqual(JSON.parse(storage.get(key))['0-C'].pending,previous.pending);
});
test('Top-tier, unknown and missing gear cannot spend the one-time seal',async t=>{
 const {storage,options}=bridge(t);
 for(const [reason,preparation,equippedWeapon] of [
  ['full',{kind:'sword',charges:3},'sword-iron'],
  ['unavailable',{kind:'shield',charges:1},'removed-sword'],
  ['unavailable',null,null]
 ]){
  const runId='seal-'+reason,key='kamenohrad.trenink.v1.'+runId;
  const raw=JSON.stringify({'0-C':{band:'C',kit:{equippedWeapon,equippedShield:'shield',preparation}}});
  storage.set(key,raw);
  const denied=await redeemSeal({...options,runId,owner:1,kind:'sword'});
  assert.equal(denied.reason,reason);assert(!denied.ok&&!denied.claimed);
  assert(!denied.players[0].available.sword);
  assert.equal(storage.get(key),raw);
 }
 assert.equal((await redeemSeal({...options,owner:2,kind:'sword'})).reason,'invalid');
 assert.equal((await redeemSeal({...options,owner:1,kind:'axe'})).reason,'invalid');
});
test('A pre-existing mine and a later battle cannot undo a permanent upgrade',async t=>{
 const {options,incoming}=bridge(t);
 const args={...options,owner:1,kind:'sword'};
 openMining({...args,continuous:true});incoming('ready');
 const paid=await redeemSeal(args);assert(paid.ok);
 incoming('exit',{outcome:'skipped',records:[{band:'C',mathStats:{totalAttempts:6}}]});
 assert.equal(sealChoices(args).players[0].weapon,'sword-amber');
 openFight(args);incoming('ready');
 incoming('exit',{outcome:'victory',records:[{band:'C',mathStats:{totalAttempts:9}}]});
 const spent=sealChoices(args);
 assert(spent.claimed);assert.equal(spent.players[0].weapon,'sword-amber');assert.equal(spent.players[0].preparation.charges,0);
 assert.equal((await redeemSeal(args)).reason,'claimed');
});
test('Load timeout and a runtime failure retain distinct reasons',t=>{
 const {options,exits,incoming}=bridge(t);
 openFight(options);
 t.mock.timers.tick(25001);
 assert.equal(exits[0].reason,'load-timeout');
 openFight(options);
 incoming('ready');
 incoming('exit',{outcome:'error',state:{reason:'context-lost',phase:'player_math',answers:3,correct:1}});
 assert.deepEqual(exits[1],{outcome:'error',reason:'context-lost',phase:'player_math',answers:3,correct:1});
});
test('Unrelated exceptions never dismiss a working board. A stopped render loop is reported once',t=>{
 bridge(t);
 globalThis.window=new EventTarget();
 globalThis.document=new EventTarget();
 const failures=[],watch=watchRuntime(reason=>failures.push(reason));
 window.dispatchEvent(Object.assign(new Event('error'),{message:'ResizeObserver loop limit exceeded'}));
 t.mock.timers.tick(30000);
 window.dispatchEvent(new Event('unhandledrejection'));
 t.mock.timers.tick(140);watch.frame();
 t.mock.timers.tick(30000);
 watch.pause(true);
 window.dispatchEvent(new Event('error'));
 t.mock.timers.tick(30000);
 watch.pause(false);watch.frame();
 assert.deepEqual(failures,[]);
 document.hidden=true;window.dispatchEvent(new Event('error'));
 t.mock.timers.tick(30000);assert.deepEqual(failures,[]);
 document.hidden=false;document.dispatchEvent(new Event('visibilitychange'));
 t.mock.timers.tick(3000);window.dispatchEvent(new Event('error'));
 t.mock.timers.tick(3000);watch.dispose();t.mock.timers.tick(30000);
 assert.deepEqual(failures,['game-stalled']);
});
test('A restored canvas resumes. A permanently lost one has a bounded wait even if update events still fire',t=>{
 bridge(t);
 globalThis.window=new EventTarget();
 globalThis.document=new EventTarget();
 const canvas=new EventTarget(),failures=[],watch=watchRuntime(reason=>failures.push(reason));
 watch.monitor(canvas);
 const event=new Event('webglcontextlost',{cancelable:true});
 canvas.dispatchEvent(event);assert(event.defaultPrevented);
 t.mock.timers.tick(10500);
 canvas.dispatchEvent(new Event('webglcontextrestored'));
 watch.frame();t.mock.timers.tick(30000);
 assert.deepEqual(failures,[]);
 canvas.dispatchEvent(new Event('contextlost'));
 watch.frame();t.mock.timers.tick(12001);
 assert.deepEqual(failures,['context-lost']);
 watch.dispose();window.dispatchEvent(new Event('error'));t.mock.timers.tick(12001);
 assert.equal(failures.length,1);
});

test('An old consumable receipt becomes permanent once and leaves independent preparation intact',async t=>{
 const {storage,options}=bridge(t);
 const args={...options,owner:1,kind:'sword',runId:'historical'};
 const key='kamenohrad.trenink.v1.'+args.runId;
 storage.set(key,JSON.stringify({sealF02:{owner:1,kind:'sword',seat:'0-C'},
  '0-C':{band:'C',kit:{equippedWeapon:'sword-amber',preparation:{kind:'shield',charges:2}}}}));
 for(let pass=0;pass<3;pass++){
  const saved=sealChoices(args).players[0];
  assert.equal(saved.weapon,'sword-star');
  assert.deepEqual(saved.preparation,{kind:'shield',charges:2});
  assert.equal((await redeemSeal(args)).reason,'claimed');
 }
 assert.equal(JSON.parse(storage.get(key)).sealF02.item,'sword-star');
});
