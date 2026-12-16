// Fit outgoing hits once at the room entrance. The forecast never draws a
// question or changes a save. Only fixed damage tables leave this module.
import {collectLearningAttempts,isArithmeticTiming} from '../../../../../src/systems/LearningHistory';
import {phaseHealth} from '../../../../../src/systems/BossPhaseHealing';
import {calculateShieldAnswerBlock} from '../../../../../src/systems/ShieldBlockSystem';
import {resolveDamageAfterDefense} from '../../../../../src/systems/CombatDamageSystem';

function fighter({kit,mathStats},items,policy){
 const recent=collectLearningAttempts(mathStats.masteryData).filter(a=>isArithmeticTiming(a.context)).slice(-policy.history);
 const good=recent.filter(a=>a.correct).length;
 const shield=items.find(item=>item.id===kit.equippedShield&&item.type==='shield');
 // Armour purchased here, prepared runes and special casts remain upgrades.
 const entry=items.find(item=>item.id==='shield_silverpond_depth').blockPower;
 return {
  max:kit.maxHp,
  power:shield?Math.min(entry,shield.blockPower??shield.blockAttempts??1):0,
  rate:recent.length?good/recent.length:policy.defaultAccuracy,
 };
}

// Each card stands for its own answer. A wrong answer loses that part of
// the attack. Defence is subtracted once from the completed action.
// Simulate focused and split targeting, automatic phase recovery and one
// last stand. Neither fast answers nor player-triggered abilities occur here.
function forecast(team,groups,phases,n,seed){
 let state=seed>>>0;
 const draw=p=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)<p;
 const rows=[],size=team.length;
 for(let sample=0;sample<160;sample++){
  const hits=team.map(()=>[]);
  let turn=0;
  for(const [stage,phase] of phases.entries()){
   const hp=Array(n).fill(phase.hp);
   let lastStand=phase.ability==='last_stand';
   for(let round=0;round<24;round++){
    for(const {owner,values} of groups){
     const target=sample%2&&hp[owner]>0?owner:hp.findIndex(x=>x>0);
     const raw=values.reduce((sum,k)=>sum+(draw(team[owner].rate)?k:0),0);
     hp[target]-=resolveDamageAfterDefense(raw,phase.defense).damage;
     if(hp[target]<=0&&lastStand){hp[target]=1;lastStand=false}
     if(hp.every(x=>x<=0))break;
    }
    const won=hp.every(x=>x<=0);
    if(won){
     if(stage===phases.length-1)break;
     for(const row of hits)row.push({heal:phase.healPercent??0});
    }
    // A boss makes an immediate counterattack as its next phase begins.
    const actor=turn++%size,player=team[actor];
    const phaseId=won?stage+1:stage;
    const peers=won?n:hp.filter(x=>x>0).length;
    for(let i=0;i<n;i++)if(won||hp[i]>0){
     const penalty=phases[phaseId].ability&&!draw(player.rate)?1:0;
     hits[actor].push({stage:phaseId,index:peers-1,block:player.power&&draw(player.rate),penalty});
    }
    if(won)break;
   }
  }
  rows.push(hits);
 }
 return rows;
}

function loss(player,samples,levels,offset=0,stride=1){
 let damage=0,fallen=0;
 for(let i=offset;i<samples.length;i+=stride){
  const hits=samples[i];
  let hp=player.max;
  for(const hit of hits){
   if(hit.heal!=null){hp=phaseHealth(hp,player.max,hit.heal);continue}
   const incoming=levels[hit.stage+hit.index]+hit.penalty;
   hp-=incoming-(player.power?calculateShieldAnswerBlock(player.power,incoming,hit.block,false,false):0);
   if(hp<=0){fallen++;hp=0;break}
  }
  damage+=player.max-hp;
 }
 return {percent:100*damage*stride/(player.max*samples.length),falls:fallen*stride/samples.length};
}

function tune(player,samples,phases,n,[low,high]){
 const target=(low+high)/2;
 const max=Math.min(player.max-1,player.power+Math.ceil(player.max*high/100));
 let best,score=Infinity;
 function evaluate(levels){
  const outcomes=n>1?[loss(player,samples,levels,0,2),loss(player,samples,levels,1,2)]:[loss(player,samples,levels)];
  const mean=key=>outcomes.reduce((sum,row)=>sum+row[key],0)/outcomes.length;
  const percent=mean('percent'),falls=mean('falls');
  // A nice average can hide a harmless focus strategy and a punishing
  // split. Minimise the worst miss in either formation, not only the mean.
  const penalty=Math.max(...outcomes.map(row=>Math.max(0,low-row.percent,row.percent-high)))*4+
    Math.abs(percent-target)+falls*22;
  if(penalty<score){score=penalty;best={percent,falls,formations:outcomes.map(r=>r.percent),levels}}
 }
 for(let base=1;base<=Math.max(1,max);base++){
  if(n===1)evaluate(phases.map(()=>base));
  else {
   // Single and tandem attacks have different fixed amounts. Removing a
   // foe still lowers or preserves the total through a correctly held shield.
   const shared=Math.max(1,Math.ceil((base+Math.min(base,player.power))/2));
   for(let peer=shared;peer<=base;peer++)evaluate([base,peer]);
  }
 }
 if(phases.length>1){
  const start=best.levels[0];
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(let c=-2;c<=2;c++){
   const levels=[a,b,c].map(delta=>Math.min(max,Math.max(1,start+delta)));
   if(levels[2]>=levels[0])evaluate(levels);
  }
 }
 return best;
}
export function incomingPlan(tables,players,groups,phases,n,tier){
 const policy=tables.encounters.mountain.health;
 const team=players.map(p=>fighter(p,tables.items,policy));
 const rows=forecast(team,groups,phases,n,80917);
 const report=team.map((player,i)=>{
  const samples=rows.map(row=>row[i]);
  const result=tune(player,samples,phases,n,policy.targets[tier]);
  return {...result,accuracy:player.rate,shield:player.power};
 });
 return {report,power:report.map(r=>r.levels)};
}


// Use the same fixed profile in the board and the turn-level tests. No
// dependence on the result, timing or health of a child in this encounter.
export function setIncoming(scene,forecast){
 const target=scene.currentEnemyAttackTarget==='B'?1:0;
 const fixed=forecast?.power[target];
 if(!fixed)return;
 const enemies=scene.battleState.enemies;
 const slot=scene.isBoss?scene.currentBossPhase:enemies.filter(e=>e.hp>0).length-1;
 if(fixed[slot]>0)for(const enemy of enemies)enemy.attack=fixed[slot];
}
