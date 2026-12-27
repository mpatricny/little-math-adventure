import {boardPlace} from '../vyprava/board-context.js';
// Deliberately uses two invented players. Neither a real save nor an access
// credential is a prerequisite for testing the tablet bridge.
import {describe,it,expect,vi,beforeAll} from 'vitest';
import {collectLearningAttempts,retainLearningHistory} from '../../src/systems/LearningHistory';
import {MasteryMigration} from '../../src/systems/MasteryMigration';
import {ProblemDatabase} from '../../src/systems/ProblemDatabase';
import {makeEngine} from '../vyprava/engine.mjs';
import {analyze,report} from '../vyprava/rozbor.mjs';
import {makeProgress} from '../vyprava/progress.mjs';
import {rehearsals} from '../vyprava/members.mjs';
import {makePairing} from '../vyprava/pair.mjs';

let engine;
beforeAll(async()=>{engine=await makeEngine()});
const stream='1'.repeat(32);
const total=({copper=0,silver=0,gold=0,pouch=0})=>copper+5*silver+10*gold+100*pouch;
const wind=(seq,correct=true)=>({seq,kind:'answer',context:'lake',correct,responseTimeMs:17100,a:2,op:'+',b:2});
const board=(seq,context='battle')=>({kind:'answer',context,seq,correct:true,responseTimeMs:2400,
  problem:{id:'sub_4_1',masteryKey:'A2:4-1:result_unknown'}});
const look={characterType:'boy_knight',hair:4,color:3,height:2};
function data(i){
  const stats={totalAttempts:0,correctAnswers:0,recentResults:[],problemStats:{},currentDifficulty:1,
    highestDifficulty:1,currentPool:[],poolCycle:0,dailyAttempts:0,lastAttemptDate:''};
  stats.masteryData=MasteryMigration.migrateFromLevel(1,stats);
  return {revision:3,save:{timestamp:1,mathStats:stats,player:{
    name:['A','B'][i],gameplayProfileId:'fixture-private-'+i,characterType:'girl_knight',
    level:1,attack:4,defense:2,hp:13,maxHp:20,storyProgress:{hasClaimedForestCrystal:true},
    ownedPets:['pet-test','pet_catacomb_A'],coins:{gold:8},equippedShield:'shield_steel',
    activePet:null,arena:{completedArenaLevels:[1]},
  }}};
}
function fixture(){
  const initial=[data(0),data(1)];
  const members=rehearsals(initial);
  const backup=vi.fn();
  const game=makeProgress(engine,members,backup);
  const record=(seat,...events)=>game.record({seat,stream,events});
  const read=async seat=>(await members[seat].read()).save;
  return {initial,members,game,record,read,backup};
}
describe('Family expedition on a shared tablet',()=>{
  it.each([77804,77805])('checks the fixed E3 Grandmaster deadline across packets at %i ms',elapsed=>{
    const {save}=data(0),m=save.mathStats.masteryData;
    m.selectedStartBand='E';m.bands.E.state='training';m.subAtoms.E3.state='mastery';
    m.openedCatacombSpeed={E3:1}; // Already admitted, even after slower practice.
    const db=ProblemDatabase.getInstance();
    const first=['result_unknown','compare_equation_vs_number'].flatMap(form=>
      db.getProblemsForForm('E3',form).slice(0,4).map(p=>p.key));
    const key=first[0];
    m.problemRecords[key]={problemKey:key,subAtomId:'E3',form:'result_unknown',
      attempts:Array.from({length:10},(_,i)=>({sequenceIndex:++m.globalSolveSequence,timestamp:i+1,
        correct:true,responseTimeMs:16000,context:'battle'}))};
    const test={id:'a'.repeat(32),stage:'grandmaster',target:'E3'};
    const rows=first.map((masteryKey,i)=>({...board(i+1,'mastery_challenge'),location:{room:'K03'},
      problem:{id:masteryKey,masteryKey},test:i?test:{...test,first},responseTimeMs:i===7?elapsed-63000:9000}));
    const start=rows.slice(0,4);
    engine.study(save,start,[],{stream,events:start});
    const resumed=JSON.parse(JSON.stringify(save));
    const rest=rows.slice(4);
    engine.study(resumed,rest,[],{stream,events:[...rest,{kind:'trialEnd',id:test.id,granted:true,expired:false}]});
    const passed=elapsed<77805;
    expect(resumed.mathStats.masteryData.recentCatacombTrials.grandmaster[0]).toMatchObject({
      paceMs:4940,budgetMs:77805,elapsedMs:elapsed,outcome:passed?'passed':'not-passed'});
    expect(!!resumed.player.catacombFoxJourney?.awards?.E3?.I).toBe(passed);
  });

  it('tags the cord, the vein and the fox trials separately for the next report without adding attempts',async()=>{
    const {record,read}=fixture();
    const location={room:'P01',trip:'e'.repeat(32),at:Date.now(),band:'D'};
    const rows=[3,4].map((stone,i)=>({...board(i+1,'mining'),location:{...location,stone}}));
    await record(0,...rows);
    await record(0,...rows);
    const save=await read(0);
    expect(save.mathStats.totalAttempts).toBe(2);
    expect(save.player.kamenohradVyprava.locations.map(({kind,room,stone})=>boardPlace(kind,room,stone).label))
      .toEqual(['Uvolnění lanka','Těžba rudy za lankem']);
    expect(boardPlace('guild','K03').label).toBe('Zkoušky a liška');
    expect((await read(1)).mathStats.totalAttempts).toBe(0);
  });
  it('counts unique first answers across reordered snapshots, skips the wardrobe and keeps the report private',async()=>{
    const {initial,record,members}=fixture();
    await record(0,{kind:'look',look,seq:1},wind(2),board(3,'mining'));
    await record(0,board(3,'mining'));
    await record(1,wind(1,false),{...wind(2),assisted:true});
    const end=await Promise.all(members.map(m=>m.read()));
    const r=analyze(initial,end.reverse());
    expect(r.people.map(p=>[p.name,p.n,p.ok,p.help])).toEqual([['A',2,2,0],['B',2,1,1]]);
    expect([r.n,r.ok,r.help]).toEqual([4,3,1]);
    r.people[0].name='<img src="bad">';
    const doc=report(r);
    expect(doc).toContain('&lt;img');
    expect(doc).not.toMatch(/<img|<script|fixture-private-|gameplayProfileId|kamenohradVyprava|shield_steel/);
    expect(doc).toContain('Těžba');
    expect(doc).toContain('Jezero');
  });
  it('separates time spent answering from elapsed time and reports the change in skill',async()=>{
    const {initial,record,members}=fixture();
    await record(0,board(1,'battle'));
    await record(1,wind(1));
    const end=await Promise.all(members.map(m=>m.read()));
    for(let i=0;i<end.length;i++){
      const m=end[i].save.mathStats.masteryData;
      m.learningHistory.attempts.at(-1).timestamp=100000+i*60000;
      const start=initial[i].save.mathStats.masteryData;
      start.practice={...start.practice,targetId:m.learningHistory.attempts.at(-1).subAtomId};
    }
    const r=analyze(initial,end,90000);
    expect(r.sum).toEqual(19500);
    expect(r.last-r.first).toEqual(60000);
    expect(r.last-r.paired).toEqual(70000);
    expect(r.people[0].skill.endScore-r.people[0].skill.startScore).toBe(1);
    expect(report(r)).toContain('1 min 00 s');
    expect(()=>analyze(initial,end,200000)).toThrow(/Čas párování/);
  });
  it('rejects missing data instead of treating absent answers as correct',async()=>{
    const {initial,record,members}=fixture();
    await record(0,wind(1,false));
    const end=await Promise.all(members.map(m=>m.read()));
    end[0].save.mathStats.masteryData.learningHistory.attempts.pop();
    expect(()=>analyze(initial,end)).toThrow(/Chybí část historie/);
  });
  it('checks the actual room roll, grants it once across retries and rejects rewards without an attempt',async()=>{
    const {game,record,read,members}=fixture(),bout='b'.repeat(32);
    const first={...board(1),duo:bout,bout,location:{room:'P01'}};
    const end={kind:'duoEnd',seq:2,duo:bout,bout,result:{won:true,coins:21}};
    await record(0,first);
    await expect(record(0,{...end,result:{won:true,coins:999}})).rejects.toThrow();
    const reboot=makeProgress(engine,members);
    await reboot.record({seat:0,stream,events:[end]});
    const paid=await read(0);
    await record(0,end);
    expect(await read(0)).toEqual(paid);
    expect(total(paid.player.coins)).toBe(101);
    expect(paid.mathStats.totalAttempts).toBe(1);
    expect(paid.player.kamenohradVyprava.encounters).toBeUndefined();
    await expect(game.record({seat:1,stream,events:[{...end,seq:1}]})).rejects.toThrow();
    expect((await read(1)).mathStats.totalAttempts).toBe(0);
  });
  it.each([false,true])('pays each participant the higher T01 roll once (co-op %s)',async duo=>{
    const [normal,strong]=engine.coinRanges('T01',duo);
    expect(strong[0]).toBeGreaterThan(normal[1]);
    for(const coins of strong){
      const {record,read,initial}=fixture(),bout='d'.repeat(32);
      const battle={bout,...(duo?{duo:bout}:{})};
      const first={...board(1),...battle,location:{room:'T01'}};
      const end={seq:2,kind:duo?'duoEnd':'soloEnd',...battle,result:{won:true,coins,rewardVersion:2}};
      for(const seat of duo?[0,1]:[0]){
        await record(seat,first,end);
        await record(seat,end);
        const wallet=(await read(seat)).player.coins;
        expect(total(wallet)-total(initial[seat].save.player.coins)).toBe(coins);
      }
    }
  });
  it.each([false,true])('can drain a previous T01 victory but rejects its low payout for new battles (co-op %s)',async duo=>{
    const {record,read,initial}=fixture(),bout='e'.repeat(32);
    const battle={bout,...(duo?{duo:bout}:{})};
    const coins=duo?28:14;
    await record(0,{...board(1),...battle,location:{room:'T01'}});
    const end={seq:2,kind:duo?'duoEnd':'soloEnd',...battle,result:{won:true,coins}};
    await expect(record(0,{...end,result:{...end.result,rewardVersion:2}})).rejects.toThrow();
    await record(0,end);
    await record(0,end);
    expect(total((await read(0)).player.coins)-total(initial[0].save.player.coins)).toBe(coins);
  });
  it('keeps one token per traveller across reloads, regardless of purchase order',async()=>{
    const {game,record,read,initial}=fixture();
    const exchange={kind:'purchase',seq:1,item:'sword-amber',courier:true};
    await record(1,exchange);
    expect((await game.load(true)).map(p=>p.profile.exchange)).toEqual([undefined,exchange.item]);
    await record(0,exchange);
    for(const seat of [1,0]){
      await record(seat,exchange,{...exchange,seq:2,item:'shield-amber'});
      const {profile}= (await game.load(true))[seat];
      expect(profile.exchange).toBe(exchange.item);
      expect(profile.kit.equippedWeapon).toBe(exchange.item);
      expect(profile.kit.equippedShield).not.toBe('shield-amber');
      expect((await read(seat)).player.coins).toEqual(initial[seat].save.player.coins);
    }
  });
  it('saves a solo reward and a real purchase without replacing the equipped item in the public game',async()=>{
    const initial=data(0);
    initial.save.player.coins={copper:0,silver:0,gold:40,pouch:0};
    const members=rehearsals([initial,data(1)]),game=makeProgress(engine,members),bout='9'.repeat(32);
    const answer={...board(1),location:{room:'P01'},bout};
    const result={kind:'soloEnd',seq:2,bout,result:{won:true,coins:22}};
    const purchase={kind:'purchase',seq:3,item:'shield-amber',courier:false};
    await game.record({seat:0,stream,events:[answer,result,purchase]});
    await game.record({seat:0,stream,events:[purchase]});
    const [a]=await game.load(true);
    expect(a.profile.kit.equippedShield).toBe('shield-amber');
    const {copper,silver,gold,pouch}=a.profile.kit.coins;
    expect(copper+silver*5+gold*10+pouch*100).toBe(22);
    expect((await members[0].read()).save.player.equippedShield).toBe('shield_steel');
    expect(a.profile.mathStats.totalAttempts).toBe(1);
    expect(JSON.stringify(a)).not.toContain(bout);
  });
  it('allows only a real expedition payout interval for every encounter and party size',()=>{
    for(const room of ['R01','T01','F03','T03','F02','P01','P02','P03-obhlidka','P05','P06','BX']){
      for(const coop of [false,true])for(const [lo,hi] of engine.coinRanges(room,coop)){
        expect(lo).toBeGreaterThan(0);expect(lo).toBeLessThanOrEqual(hi);
      }
    }
    expect(()=>engine.coinRanges('K02',true)).toThrow();
  });
  it('projects only practice and appearance, without profile identifiers or other inventory',async()=>{
    const {game,initial,read,backup}=fixture();
    const publicSeats=await game.load();
    expect(publicSeats.map(p=>p.name)).toEqual(['A','B']);
    expect(JSON.stringify(publicSeats)).not.toMatch(/fixture-private-|storyProgress|pet-test|gameplayProfileId/);
    expect(publicSeats[0].profile.kit.ownedPets).toEqual(['pet_catacomb_A']);
    publicSeats[0].profile.mathStats.totalAttempts=10;
    expect(await read(0)).toEqual(initial[0].save);
    await game.load(true);
    expect(backup).toHaveBeenCalledTimes(2);
  });
  it('keeps timing evidence identical to the game without leaking observation identifiers',()=>{
    const sample=data(0).save;
    engine.study(sample,[board(1),board(2)]);
    const mastery=sample.mathStats.masteryData;
    const rows=mastery.problemRecords['A2:4-1:result_unknown'].attempts;
    delete mastery.learningHistory;
    rows.forEach((v,i)=>{
      v.observation={answeredAt:v.timestamp-1900-i,responseTimeMs:3100+i,assisted:i===1,
        clockQuality:i===0?'observed':'uncertain',presentationId:'private-id',profileId:'private-id',
        question:'private-id',choices:['private-id'],sourceRelease:'private-id'};
    });
    retainLearningHistory(mastery);
    const out=engine.project(sample,0).profile.mathStats.masteryData;
    expect(collectLearningAttempts(out)).toEqual(collectLearningAttempts(mastery));
    expect(collectLearningAttempts(out)).toHaveLength(2);
    expect(JSON.stringify(out)).not.toContain('private-id');
    expect(rows[0].observation.profileId).toBe('private-id');
  });
  it('records each first answer exactly once in the correct seat, including a mistake',async()=>{
    const {record,read,initial}=fixture();
    await Promise.all([record(1,wind(1,false)),record(0,{kind:'look',look,seq:1}),record(1,wind(1,false),board(2,'mining'))]);
    await record(1,board(2,'mining'),board(3,'battle_pet'),board(4,'battle_sword'),board(5,'battle_block'),board(6));
    const a=await read(0),b=await read(1);
    expect(a.player.heroLook).toEqual(look);
    expect(a.mathStats).toEqual(initial[0].save.mathStats);
    expect(b.player.heroLook).toBeUndefined();
    expect(b.mathStats).toMatchObject({totalAttempts:6,correctAnswers:5,masteryData:{globalSolveSequence:6}});
    expect(b.mathStats.masteryData.slowPool).not.toContain('A1:2+2:result_unknown');
    expect(b.mathStats.masteryData.problemRecords['A1:2+2:result_unknown'].attempts).toMatchObject([{correct:false,context:'lake'}]);
    for(const key of ['arena','ownedPets','storyProgress','coins','hp','equippedShield'])expect(b.player[key]).toEqual(initial[1].save.player[key]);
  });
  it('re-reads a conflicting revision instead of rolling back another device’s game',async()=>{
    const {game,members,record,read}=fixture();
    await game.load();
    const external=await members[0].read();
    external.save.player.coins.gold=47;
    await members[0].write(external.revision,external.save);
    await record(0,wind(1));
    expect((await read(0)).player.coins.gold).toBe(47);
    expect((await read(0)).mathStats.totalAttempts).toBe(1);
  });
  it('recovers a lost acknowledgement, including when a new page resends the batch',async()=>{
    const {members,record,read}=fixture();
    const write=members[0].write;
    members[0].write=vi.fn(async(...args)=>{await write(...args);throw Error('response lost')});
    await record(0,wind(1),board(2));
    const reload=makeProgress(engine,members);
    await reload.record({seat:0,stream,events:[wind(1),board(2)]});
    expect(members[0].write).toHaveBeenCalledTimes(1);
    expect((await read(0)).mathStats.totalAttempts).toBe(2);
  });
  it('preserves both lanes when the network fails before a write',async()=>{
    const {members,record,read}=fixture();
    const write=members[0].write;
    members[0].write=vi.fn().mockRejectedValueOnce(Error('offline')).mockImplementation(write);
    await expect(record(0,wind(1))).rejects.toThrow('offline');
    expect((await read(0)).mathStats.totalAttempts).toBe(0);
    await record(1,board(1));
    await record(0,wind(1));
    expect((await read(0)).mathStats.totalAttempts).toBe(1);
    expect((await read(1)).mathStats.totalAttempts).toBe(1);
  });
  it('applies the real co-op threshold once across reload, even with no answers left in the closing packet',async()=>{
    const a=data(0),b=data(1),duo='c'.repeat(32);
    const mastery=a.save.mathStats.masteryData;
    mastery.subAtoms.A2.state='fluent';
    mastery.coopAutoPromotionBases['mastery_challenge:A2']=0;
    const people=rehearsals([a,b]);
    const answers=Array.from({length:20},(_,i)=>({...board(i+1),duo,...(i%2?
      {problem:{id:'missing_4_1',masteryKey:'A2:4-?=3:missing_part'}}:{})}));
    const first=makeProgress(engine,people);
    await first.record({seat:0,stream,events:answers});
    const interim=(await people[0].read()).save;
    expect(interim.mathStats.masteryData.subAtoms.A2.state).toBe('fluent');
    const next=makeProgress(engine,people),end={seat:0,stream,events:[{kind:'duoEnd',seq:21,duo}]};
    await next.record(end);
    const paid=await people[0].read();
    await next.record(end);
    expect(await people[0].read()).toEqual(paid);
    expect(paid.save.mathStats.masteryData.subAtoms.A2).toMatchObject({state:'mastery',masteryChallengeResult:'pass'});
    expect(paid.save.mathStats).toMatchObject({totalAttempts:20,correctAnswers:20,masteryData:{globalSolveSequence:20}});
    expect(paid.save.mathStats.masteryData.learningHistory).toEqual(interim.mathStats.masteryData.learningHistory);
    expect(paid.save.player.kamenohradVyprava.battles).toBeUndefined();
    for(const key of ['hp','equippedShield','ownedPets','coins','mana','crystals','arena','storyProgress'])
      expect(paid.save.player[key]).toEqual(a.save.player[key]);
    expect(await people[1].read()).toEqual(b);
  });
  it('keeps combat and subsequent mining in the right order in a single packet and rejects fabricated boundaries',async()=>{
    const duo='d'.repeat(32),unrelated='e'.repeat(32),study=vi.fn(engine.study);
    const g=makeProgress({...engine,study},rehearsals([data(0),data(1)]));
    const post=(...events)=>g.record({seat:0,stream,events});
    await expect(post({seq:1,kind:'duoEnd',duo})).rejects.toThrow();
    await expect(post({...board(1,'mining'),duo})).rejects.toThrow();
    await expect(post({...board(1),duo},{kind:'duoEnd',seq:2,duo:unrelated})).rejects.toThrow();
    await post({...board(1),duo},{kind:'duoEnd',seq:2,duo},board(3,'mining'));
    expect(study).toHaveBeenCalledTimes(1);
    expect(study.mock.calls[0][2]).toEqual([1]);
    await expect(post({seq:4,kind:'duoEnd',duo})).rejects.toThrow();
  });
  it('rejects gaps, invalid data and invalid player choices atomically',async()=>{
    const {record,initial,read,game}=fixture();
    await expect(record(0,wind(2))).rejects.toThrow();
    await expect(record(0,wind(1),board(3))).rejects.toThrow();
    await expect(record(0,wind(1),{...board(2),context:'demo'})).rejects.toThrow();
    await expect(record(0,wind(1),{seq:2,kind:'look',look:{...look,hair:-1}})).rejects.toThrow();
    await expect(record(0,{...board(1),problem:{id:'__proto__'}})).rejects.toThrow();
    await expect(record(0,{...wind(1),a:21})).rejects.toThrow();
    await expect(game.record({seat:0,events:[wind(1)],stream:'bad'})).rejects.toThrow();
    expect(()=>record(3,wind(1))).toThrow();
    expect(await read(0)).toEqual(initial[0].save);
  });
  it('uses a one-use code and never puts the session key into the page',async()=>{
    const pairing=await makePairing('192.168.1.1:8805',null);
    const code=pairing.page().match(/<b>(\d{8})<\/b>/)[1];
    let cookie;
    const res={setHeader(name,value){if(name==='Set-Cookie')cookie=value}};
    expect(await pairing.redeem(res,code)).toBe(true);
    expect(cookie).toMatch(/HttpOnly; SameSite=Strict/);
    expect(await pairing.redeem(res,code)).toBe(false);
    expect(pairing.authenticated({headers:{cookie:cookie.split(';')[0]}})).toBe(true);
    expect(pairing.authenticated({headers:{cookie:'vyprava_8805='+code}})).toBe(false);
  });
});


import {exerciseClock} from '../../docs/design-drafts/silverpond-passage-v4/vyprava/mereni.js';
import {signalPool} from '../../docs/design-drafts/silverpond-passage-v4/ulohy/navesti.js';
import {gateLearners,network} from '../../docs/design-drafts/silverpond-passage-v4/ulohy/vrata.js';
import {makeJournal} from '../vyprava/denik.mjs';
import {journalPage,summaries,webSeries,rangeHistory} from '../vyprava/prehled.mjs';
import {proof,reconstruct} from '../vyprava/useky.mjs';

describe('Private study clocks',()=>{
 const run='d'.repeat(32);
 const web={room:'T01',kind:'web',owner:0,index:0,profile:{band:'B',tier:2},layout:'p4',slots:4};
 function timers(seats=[0,1]){
  let t=0;
  const data=[],previous={};
  return {clock:()=>exerciseClock({run,seats,previous,now:()=>t,date:()=>1720000000000+t,publish:r=>data.push(r)}),
   tick:ms=>{t+=ms},data};
 }
 it('keeps the ritual clock per actual seat, ignoring duplicate events and handoff time',async()=>{
  const {clock,data}=timers([1,0]);
  const c=clock(),db=makeJournal();
  const stats=['B','E'].map(band=>({band,tier:2,slots:3,layout:'p4',firstMs:null,
   solved:false,answers:0,correct:0,assisted:false,activeMs:0,submissions:0}));
  const state={room:'BX',webId:'trial',screen:'task',owner:1,stats};
  c.ritual(state);
  Object.assign(stats[0],{firstMs:3020,answers:1,activeMs:3020,submissions:1});
  c.ritual(state);
  Object.assign(stats[0],{activeMs:5100,submissions:2,solved:true,assisted:true});
  state.owner=2;c.ritual(state);
  Object.assign(stats[1],{activeMs:2222,firstMs:2222,submissions:1,answers:1,correct:1,solved:true});
  c.ritual(state);c.ritual(state);
  await db.receive(data);
  const items=await db.list();
  expect(items).toHaveLength(2);
  expect(items.find(x=>x.seat===1)).toMatchObject({room:'BX',kind:'web',attempts:2,band:'B',activeMs:5100,firstMs:3020,done:true,assisted:true,firstCorrect:false});
  expect(items.find(x=>x.seat===0)).toMatchObject({room:'BX',kind:'web',attempts:1,band:'E',activeMs:2222,done:true,firstCorrect:true});
  expect(data.filter(x=>x.done)).toHaveLength(2);
 });
 it('counts input and correction time once and ignores hidden, handoff and reload intervals',async()=>{
  const {clock,tick,data:log}=timers();
  const a=clock();
  a.focus(web);tick(2000);a.focus(web);a.pause(true);tick(30000);a.pause(false);
  tick(1000);a.answer(false);tick(500);a.hint();a.leave();tick(10000000);
  const b=clock();
  b.focus({...web,partial:true});tick(1500);b.answer(true);
  tick(5700);b.focus({...web,owner:1});tick(3850);b.answer(true);
  const db=makeJournal();
  await db.receive(log.slice(0,4));await db.receive(log);await db.receive(log.slice(0,4));
  const rows=await db.list();
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatchObject({seat:0,firstMs:3000,activeMs:5000,attempts:2,assisted:true,firstAssisted:false,done:true,firstCorrect:false,partial:false});
  expect(rows[1]).toMatchObject({seat:1,firstMs:3850,activeMs:3850,attempts:1,assisted:false,firstCorrect:true});
  expect(()=>db.receive([{...rows[0],seat:2}])).toThrow();
  expect(()=>db.receive([{...rows[0],layout:'<script>'}])).toThrow();
  expect(()=>db.receive([{...rows[0],firstMs:13850}])).toThrow();
  expect(()=>db.receive([{...rows[0],room:'R01'}])).toThrow();
  const html=journalPage(rows,['<img src=private>','B']);
  expect(html).toContain('&lt;img');expect(html).not.toContain(run);expect(html).not.toContain('<img');
 });
 it('keeps the second seat in solo and records one shared bridge without autonomous crane time',async()=>{
  const {clock,tick,data:log}=timers([1]);
  const c=clock();
  c.focus(web);tick(1760);c.answer(true);
  c.focus({kind:'bridge',room:'T03',index:0,slots:5});tick(1200);c.answer(false);c.wait(true);
  tick(30000);c.wait(false);tick(1300);c.answer(true);
  const db=makeJournal();await db.receive(log);
  const rows=await db.list();
  expect(rows[0]).toMatchObject({seat:1,party:1});
  expect(rows[1]).toMatchObject({seat:-1,activeMs:2500,attempts:2});
  expect(summaries(rows)).toHaveLength(2);
 });
 it('uses the visit of each workshop, with separate timed stages for the two returns and the same rail',async()=>{
  const {clock,tick,data:log}=timers();
  const c=clock(),db=makeJournal();
  const visits=[
    ['K01','stamp',0],['K01-spojky','stamp',1],['P02','blocks'],['P03','joints'],['P03','cart'],
    ['P04','brake'],['P00-zvon','balance']
  ];
  for(const [room,kind,owner] of visits){
   c.focus({room,kind,owner,index:0,slots:3,profile:web.profile});tick(1234);c.answer(true);
  }
  await db.receive(log);await db.receive(log);
  const rows=await db.list();
  expect(rows.map(r=>[r.room,r.kind,r.seat])).toEqual(visits.map(([room,k,who])=>[room,k,who??-1]));
  expect(summaries(rows)).toHaveLength(visits.length);
  const html=journalPage(rows,['A','B']);
  for(const title of ['Kování · Nová hlavice','Kování · Spojky a pojistka','Kostky','Spojky','Vozík','Brzda','Protizávaží'])expect(html).toContain(title);
  const row=rows[3];
  expect(()=>db.receive([{...row,room:'P04',key:row.key.replace('P03','P04')}])).toThrow();
 });
 it('keeps combat and excavation separate even inside one visit and resolves the early crossing',async()=>{
  const {members}=fixture(),daily=makeJournal(),g=makeProgress(engine,members,undefined,daily);
  const visits=[['P01','battle'],['P01','mining'],['P02','battle_pet'],['P03-obhlidka','battle'],['P05','battle'],['P05','mining'],['BX','battle']];
  const events=visits.map(([room,context],i)=>({...board(i+1,context),location:{trip:run,at:1720000000000+i,room,band:'A'}}));
  await g.record({seat:0,stream,events});
  const rows=await daily.list();
  expect(rows.map(r=>[r.room,r.context])).toEqual(visits);
  const html=journalPage(rows,['A','B']);
  for(const title of ['Dva sutníci','Uvolnění lanka','Skalní netopýr','Kamenný hlídač','Křemenný sutník','Vyproštění nožky','Královna rudoštítů'])expect(html).toContain(title);
 });
 it('compares only completed like-for-like webs, keeping open tasks out of the mean',()=>{
  const r={...web,seat:0,activeMs:3100,band:'B',tier:2,assisted:false,done:true};
  const items=[r,{...r,tier:3},{...r,activeMs:1000,partial:true},{...r,done:false,activeMs:5000},
   {...r,seat:1},{...r,assisted:true},{...r,slots:5},{...r,layout:'p5'},{...r,activeMs:1800}];
  expect(webSeries(items,0).map(x=>x.change)).toEqual([null,null,null,null,null,null,null,-1300]);
  expect(summaries(items)[0]).toMatchObject({completed:7,mean:(3100*5+1800)/6});
 });
 it('shows the sequence of bands and avoids comparing the speed of unequal puzzles',()=>{
  const row={...web,seat:0,started:1720000000000,activeMs:1000,band:'A',tier:1,assisted:false,done:true};
  const items=[row,{...row,slots:5,activeMs:3000},{...row,band:'B',tier:2,partial:true},{...row,done:false}];
  const stages=rangeHistory(webSeries(items,0));
  expect(stages).toHaveLength(3);
  expect(stages[0]).toMatchObject({band:'A',low:4,high:5,ms:4000,timed:2});
  expect(stages[1]).toMatchObject({band:'B',completed:1,timed:0});
  expect(stages[2]).toMatchObject({band:'A',completed:0,timed:0});
  expect(journalPage(items,['Hráč'])).toContain('2,0 s na síť');
 });
 it('uses the child’s range for each web and both scale targets, including 5 and 8',()=>{
  const roles={A:1,B:2,C:2,D:3,E:3};
  for(const [band,tier] of Object.entries(roles)){
   const learners=gateLearners(10,null,[{band,tier}]);
   const p=learners[0].profile;
   for(let index=0;index<3;index++){
    const w=network(42,index,10,null,learners);
    expect(w.round.owners.A.profile).toMatchObject({band,tier});
    expect(w.p.unknowns.length).toBeGreaterThanOrEqual(4);
   }
   const tasks=signalPool(p);
   expect(tasks.length).toBeGreaterThan(1);
   expect(tasks.every(r=>Math.max(...r.target,...r.weights)<=p.max)).toBe(true);
   if(band==='D')expect(tasks.every(r=>r.weights.filter(n=>n===10).length>=2)).toBe(true);
  }
 });
 it('links each confirmed math answer to its room without changing mastery data or counting the lake twice',async()=>{
  const {members,read}=fixture();
  const journal=makeJournal();
  const g=makeProgress(engine,members,undefined,journal);
  const events=[wind(1),board(2,'battle_pet'),board(3,'mining'),board(4,'battle')].map((e,i)=>({
    ...e,location:{trip:run,at:1720000000000+i,room:['L00','F03','F03-zaval','T03'][i],band:'A'}
  }));
  const record=()=>g.record({seat:1,stream,events});
  await record();await record();
  const rows=await journal.list();
  expect(rows.map(r=>[r.room,r.sequenceIndex])).toEqual([['L00',1],['F03',2],['F03-zaval',3],['T03',4]]);
  const out=journalPage(rows,['A','B']);
  for(const name of ['Horské vosy','Mufloni','Zával','Liška'])expect(out).toContain(name);
  expect(summaries([...rows,{kind:'wind',seat:1,activeMs:18000,done:true}])).toHaveLength(4);
  expect(JSON.stringify(await read(1))).not.toContain(run);
 });
 it('keeps a comparison in the mine, followed by a real battle in the same receipt',async()=>{
  const {members}=fixture(),journal=makeJournal();
  const g=makeProgress(engine,members,undefined,journal);
  const comparison={id:'compare-3-4',operand1:3,operand2:4,operator:'compare',
    comparisonMeta:{stage:'number_symbol',leftValue:3,rightValue:4,representation:'numerals',relation:'<',selectedRelation:'<'}};
  const events=[{...board(1,'mining'),problem:comparison},board(2,'mining'),board(3,'battle')].map((e,i)=>({
    ...e,location:{trip:run,at:1720000000000+i,room:i===2?'T03':'F03-zaval',band:'A'}
  }));
  await g.record({seat:0,stream,events});
  const rows=await journal.list();
  expect(rows.map(r=>[r.context,r.room,r.sequenceIndex])).toEqual([['mining','F03-zaval',1],['mining','F03-zaval',2],['battle','T03',3]]);
  expect(journalPage(rows,['A','B'])).toContain('3 ◇ 4');
 });
 it('pins historical room boundaries to the original answers only',()=>{
  const all=[wind(1),board(2),board(3)].map((a,i)=>({...a,i:0,timestamp:1000*i,sequenceIndex:i+1,problemKey:'A1:2+2:result_unknown'}));
  const note={version:1,proof:proof(all),sections:[{end:1,id:'lake'},{end:3,id:'gorge'}],puzzles:[]};
  expect(reconstruct({all},note).blocks[1].rows).toHaveLength(2);
  expect(()=>reconstruct({all:all.slice(1)},note)).toThrow();
  expect(()=>reconstruct({all},{...note,sections:[{end:3,id:'lake'}]})).toThrow();
 });
});
