import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resumeProfile,tripMemory} from './rodina.js';
import {excavation} from '../revize/varianty/tezba/c/lom.js';

test('Course is stable across a promotion and expires on the next visit',()=>{
 const course={obor:'10',obor2:'20',boj:'hra',uroven:'2',uroven2:'2'};
 const newCourse={...course,obor:'20',obor2:'10',uroven:'3'};
 const trip=room=>new URL('http://127.0.0.1/'+room);
 for(const key of ['Cesta.html#lake','Cesta.html#mine','Vystup.html#fork']){
   const prior=trip(key);prior.search=new URLSearchParams(course);
   const live=resumeProfile(newCourse,prior,trip(key));
   assert.deepEqual([live.obor,live.obor2,live.uroven],['10','20','3']);
   assert.deepEqual(resumeProfile(newCourse,prior,trip('Vystup.html#pass')),newCourse);
   assert.deepEqual(resumeProfile(newCourse,prior,trip('Odpluti.html')),newCourse);
 }
 const old=trip('Vystup.html?obor=0&obor2=99#fork');
 assert.deepEqual(resumeProfile(newCourse,old,old),newCourse);
});

test('Personal reference and a partly broken stone survive reload in this party only',()=>{
 let stored;
 const run={trip:'separate',data:{}};
 const cache=tripMemory(run,()=>stored=JSON.stringify(run));
 const game=excavation({looks:[{},{}],limit:10,bandB:20});
 const initial=game.snapshot().progress;
 const current={...initial,selected:0,hits:1,correct:1,answers:1,tally:[{correct:1,answers:1,quick:0},{answers:0,correct:0,quick:0}]};
 const keys=['pace-F03-zaval-0-C','pace-F03-zaval-1-E'];
 const refs=keys.map((_,i)=>({band:i?'E':'C',id:initial.paceId,refs:{add:i+600}}));
 run.data.fork=current;cache.remember(keys,refs);
 cache.remember(keys,refs.map(d=>({...d,refs:{add:9999}})));
 const reload=JSON.parse(stored),after=tripMemory(reload,()=>{});
 assert.deepEqual(keys.map(after.pace),refs);
 const prior=new URL('http://127.0.0.1/Vystup.html?obor=10&obor2=20#fork');
 const selection=resumeProfile({obor:'20',obor2:'20'},prior,prior);
 const restored=excavation({looks:[{},{}],limit:selection.obor,bandB:selection.obor2,resume:reload.data.fork});
 assert.deepEqual(restored.snapshot().progress,current);
 assert.equal(tripMemory({data:{}},()=>{}).pace(keys[0]),undefined);
});


import {exerciseClock} from './mereni.js';
test('The same solved bridge cannot replace its own unacknowledged result',()=>{
 const completed={},rows=[],state={room:'T03',kind:'bridge',index:0,slots:3};
 const clock=()=>exerciseClock({completed,run:'a'.repeat(32),seats:[0,1],publish:row=>rows.push(row)});
 const a=clock();a.focus(state);a.answer(true);const saved=rows.at(-1),count=rows.length;
 const b=clock();b.focus(state);b.answer(false);b.checkpoint(true);
 assert.equal(rows.length,count);assert.equal(rows.at(-1),saved);assert.equal(saved.done,true);
 b.focus({...state,index:1});assert.notEqual(rows.at(-1).key,saved.key);
});
