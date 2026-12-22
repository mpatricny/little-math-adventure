import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {isolatedBundle,file} from './izolace.mjs';
import {noDrops} from './ritual-moduly.mjs';

const expose={name:'training-speed',setup(b){
 b.onResolve({filter:/pace-test\.js$/},args=>({path:args.path,namespace:'training-speed'}));
 b.onLoad({filter:/.*/,namespace:'training-speed'},()=>({resolveDir:file('.'),contents:`
  import {miningPace} from './tempo.js';
  import {practiceProfiles} from './profily.js';
  import {PERSONAL_BONUS_CONFIG} from '../../../../../src/systems/PersonalBattleBonuses';
  import {PreparationSystem} from '../../../../../src/systems/PreparationSystem';
  import {GameStateManager} from '../../../../../src/systems/GameStateManager';
  globalThis.enter=(bands,previous)=>{
   const profiles=practiceProfiles({team:bands.map(()=>({})),bands,previous},new Map());
   const keys=bands.map((_,i)=>profiles.activate(i).drawFromPool(1)[0]);
   return {
    tuning:PERSONAL_BONUS_CONFIG,profiles,keys,
    consume(index,kind){
     profiles.activate(index);
     return PreparationSystem.consume(GameStateManager.getInstance().getPlayer(),kind);
    },
    open:refs=>miningPace(profiles,refs),
    given(index,ms,n=PERSONAL_BONUS_CONFIG.minimumHistory){
     const mastery=profiles.activate(index);
     for(let step=0;step<n;step++)mastery.recordSolve(keys[index],true,ms,'mining');
    }
   };
  };
 `}));
}};
const code=await isolatedBundle('pace-test.js',['systems/PersonalBattleBonuses','systems/LearningHistory'],[expose,noDrops]);
function start(bands,previous){
 const context={console:{...console,log(){}},structuredClone,crypto,performance,__training:{memory:new Map()}};
 return runInNewContext(code+';enter',context)(bands,previous);
}
test('A new second player brings the smith’s shield through mining, can consume it once and keeps zero invented answers',()=>{
 const pair=['C','E'];
 const first=start(pair,[null,{band:'E',rune:{kind:'shield',charges:1}}]);
 const pending=structuredClone(first.profiles.flush());
 assert(!pending[0].rune);
 assert.deepEqual(pending[1].rune,{kind:'shield',charges:1});
 const again=start(pair,pending);
 assert(!again.consume(0,'shield').applied);
 assert(!again.consume(1,'sword').applied);
 assert(again.consume(1,'shield').applied);
 assert(!again.consume(1,'shield').applied);
 const spent=structuredClone(again.profiles.flush());
 assert(!spent[1].rune);
 assert.equal(spent[1].mathStats.totalAttempts,0);
});
const solve=(key,ms,overrides)=>({problem:{masteryKey:key},correct:true,defense:false,assisted:false,responseTimeMs:ms,...overrides});
test('Personal quick hits use real per-seat attack evidence, without adding anything to the books',()=>{
 const {given,open,keys,profiles,tuning}=start(['C','E']);
 assert(!open().answer(1,solve(keys[0],100)).quick);
 given(0,8000,tuning.minimumHistory-1);
 assert(!open().answer(1,solve(keys[0],100)).quick);
 given(0,8000,1);given(1,2000);
 const personal=open(),before=JSON.stringify(profiles.snapshots());
 for(const [seat,ms,quick] of [[1,3500,true],[2,3500,false],[2,1100,true],[1,8000,false],[2,2000,false],[1,0,false]]){
  const result=personal.answer(seat,solve(keys[seat-1],ms));
  assert.equal(result.quick,quick);
  assert.equal(result.damage,quick?tuning.quickAttackDamage:0);
 }
 for(const override of [{correct:false},{assisted:true}])assert(!personal.answer(1,solve(keys[0],20,override)).quick);
 assert.equal(JSON.stringify(profiles.snapshots()),before);
});
test('A resumed turn retains the pre-visit pace even after another mastery write',()=>{
 const {given,open,keys,tuning}=start(['C']);
 given(0,7100);
 const before=open(),frozen=structuredClone(before.refs());
 given(0,3100,tuning.historySize);
 const answer=solve(keys[0],4700);
 assert(before.answer(1,answer).quick);
 assert(!open().answer(1,answer).quick);
 assert(open(frozen).answer(1,answer).quick);
});
test('A hand-off delay cannot inflate the next stone reference or the resumed visit',()=>{
 const {given,open,keys}=start(['C','E']);
 given(0,3200,10);given(1,8500,10);
 given(0,17000,1);given(1,17000,1);
 const visit=open(),saved=structuredClone(visit.refs());
 for(const play of [visit,open(saved)]){
  assert.equal(play.answer(1,solve(keys[0],3500)).baselineMs,3200);
  assert.equal(play.answer(1,solve(keys[0],3500)).quick,false);
  assert.equal(play.answer(2,solve(keys[1],3500)).baselineMs,9350);
  assert.equal(play.answer(2,solve(keys[1],3500)).quick,true);
 }
});
