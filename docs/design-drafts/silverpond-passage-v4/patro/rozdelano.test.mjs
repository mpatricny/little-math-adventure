import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const code=await build({stdin:{contents:'export * from "./patro/program.js";export * from "./patro/rozdelano.js";export {samplePlates,sampleBrake,showOnce} from "./patro/ukazka.js";export {inspect as inspectDie} from "./ulohy/kovani.js";export {inspect as inspectBrake} from "./ulohy/brzda.js";',resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',write:false,platform:'node',logLevel:'silent',banner:{js:'const window={scenario:{art:{},cells:{}}};'}});
const {taskFor,answerFor,rememberWork,recoverWork,samplePlates,sampleBrake,showOnce,inspectDie,inspectBrake}=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'));
function start(id,opts={}){
 const task=taskFor(id,{seed:12,band:'B',tier:2,...opts});
 return {task,id,round:0,pair:true,trip:{flags:new Set()},world:{mode:'task'},t:5};
}
function load(s,change=()=>{}){
 rememberWork(s);
 // Match the frame wrapper's actual JSON checkpoint boundary.
 const trip={flags:s.trip.flags,workbench:JSON.parse(JSON.stringify(s.trip.workbench))};
 change(trip.workbench[s.id],trip);
 const result=recoverWork({...s,t:0,trip});
 assert(!Object.hasOwn(trip.workbench,s.id));
 return result?.values;
}
test('the lift only departs on a committed, correctly loaded bell',()=>{
 const s=start('P00-zvon');s.value=answerFor(s.task);
 assert.equal(load(s).ring,null);
 s.waiting=true;assert.equal(load(s).ring,0);
 s.waiting=false;s.ring=3;
 assert.equal(load(s).ring,-2);
 assert.equal(load(s,j=>j.value=[]).ring,null);
 assert.equal(load(s,j=>j.value=[1,1]),undefined);
 assert.equal(load(s,j=>j.value=[null]),undefined);
 assert.equal(load(s,j=>j.value=[-1]),undefined);
});
test('a saved lock never commits a wrong brake and is tied to the exact sheet',()=>{
 const s=start('P04');s.value=answerFor(s.task);s.lockTime=4;s.pinSpoken=true;
 const good=load(s);assert.equal(good.pinSpoken,true);assert.equal(good.lockTime,-1);
 assert.equal(load(s,j=>j.value={left:0,right:0}).lockTime,null);
 assert.equal(load(s,j=>j.value={left:50,right:0}),undefined);
 assert.equal(load(s,j=>j.round=4),undefined);
 assert.equal(load(s,j=>j.sheet+='other'),undefined);
 assert.equal(load(s,(_,t)=>t.flags.add(s.id)),undefined);
});
test('the crane restores legal moves and undo, never imaginary cubes',()=>{
 const s=start('P02'),steps=answerFor(s.task);
 const {from:a,to:b}=steps[0];
 s.craneDraft={view:true,moves:[],pending:{a,b}};
 assert.deepEqual(load(s).craneDraft.pending,{a,b});
 assert.equal(load(s,j=>j.crane.pending.b=a),undefined);
 s.craneDraft={view:true,moves:steps.slice(0,1),pending:{undo:true,a:b,b:a}};
 assert.deepEqual(load(s).craneDraft.moves,steps.slice(0,1));
 assert.equal(load(s,j=>j.crane.pending.a=a),undefined);
 assert.equal(load(s,j=>j.value[0].from=19),undefined);
 s.craneDraft={moves:steps};
 assert.deepEqual(load(s).craneDraft.moves,steps);
 assert.equal(load(s,(_,t)=>t.bridgeBuilt=true),undefined);
});
test('socket insertion, holes in the rail program and a running cart survive reload',()=>{
 const s=start('P03');
 s.value=[];s.place={inserted:[1],action:{i:0,since:4.7}};
 const fitted=load(s);assert.deepEqual(fitted.place.inserted,[1]);assert.equal(fitted.place.action.i,0);
 assert.equal(load(s,j=>j.moving.i=1),undefined);
 s.place=null;
 const program=s.task.rounds[0].stock.map((_,i)=>i===1?2:i===4?0:null);
 s.railDraft={program,running:false};
 assert.deepEqual(load(s).railDraft,s.railDraft);
 assert.equal(load(s,j=>j.rail.program[1]=0),undefined);
 assert.equal(load(s,j=>j.rail.program.pop()),undefined);
 const answer=answerFor(s.task);
 s.railDraft={program:program.map((_,i)=>answer[i]??null),running:true};
 assert.deepEqual(load(s).railDraft,s.railDraft);
});
test('an undo history is local to one forging pattern and restores the orientation',()=>{
 for(const id of ['K01','K01-spojky']){
  const s=start(id);s.value=answerFor(s.task);s.turned=true;
  s.history=[s.value.map(()=>0)];
  assert.deepEqual(load(s),{value:s.value,history:s.history,turned:true,flipFrom:1});
  assert.equal(load(s,j=>j.history[0][1]=100),undefined);
  assert.equal(load(s,j=>j.value=[]),undefined);
 }
});


test('ukázka má vlastní raznici, vlastní dorazy a žádnou odpověď z prvního kola',()=>{
 for(const r of Object.values(samplePlates)){
  assert.equal(inspectDie(r,[0,0,0,0]).correct,false);
  assert(inspectDie(r,[1,0,0,0]).correct);
 }
 assert.equal(inspectBrake(sampleBrake,{left:1,right:0}).left.state,'touch');
 for(const [band,tier] of [['A',1],['B',2],['C',2],['D',3],['E',3]]){
  for(const id of ['K01','K01-spojky','P04']){
   for(let seed=0;seed<32;seed++){
    const s=start(id,{band,tier,seed});
    for(const r of s.task.rounds){
     if(id==='P04'){
      assert.notDeepEqual([r.left,r.right],[sampleBrake.left,sampleBrake.right]);
      assert(r.left.target>=4&&r.right.target>=4);
     }else{
      assert.notDeepEqual(r.stamp,samplePlates[r.turn].stamp);
      assert.equal(r.stamp.filter(n=>!n).length,1);
     }
    }
    const before=JSON.stringify(s.task);
    s.world.since=s.t;
    assert.equal(showOnce(s,4),0);
    s.t+=2;assert(showOnce(s,4)>0);
    s.t+=3;assert.equal(showOnce(s,4),-1);
    assert(s.demonstrated);
    assert.equal(JSON.stringify(s.task),before);
   }
  }
 }
});

test('a replaced above-ten inventory keeps installed joints and the current trip but clears stale instructions',()=>{
 const s=start('P03',{band:'E',tier:3});
 const old=j=>{const sheet=JSON.parse(j.sheet);sheet[4][j.round].stock=[2,4,5];j.sheet=JSON.stringify(sheet)};
 s.value=[];s.place={inserted:[1]};
 assert.deepEqual(load(s,old).place.inserted,[1]);
 s.place=null;s.round=1;
 s.railDraft={program:s.task.rounds[1].stock.map((_,i)=>i===1?2:null),running:true};
 rememberWork(s);old(s.trip.workbench.P03);
 const result=recoverWork(s);
 assert.equal(result.round,1);
 assert(result.values.railDraft.program.every(x=>x===null));
 assert(!result.values.railDraft.running);
 assert.equal(load(s,j=>{const a=JSON.parse(j.sheet);a[2]=789;j.sheet=JSON.stringify(a)}),undefined);
});
