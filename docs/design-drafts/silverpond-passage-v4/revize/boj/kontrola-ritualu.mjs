import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {file,isolatedBundle,data} from './izolace.mjs';
import {noDrops} from './ritual-moduly.mjs';

// This harness includes the very same isolated modules as the browser,
// including the in-memory WorkshopVisit. It has no DOM, network or database.
const expose={name:'exercise-entry',setup(b){
 b.onResolve({filter:/web-test-entry\.js$/},args=>({path:args.path,namespace:'exercise'}));
 b.onLoad({filter:/.*/,namespace:'exercise'},()=>({resolveDir:file('.'),contents:`
  import {openWebs} from './pavuciny.js';
  import {practiceProfiles} from './profily.js';
  import {WorkshopVisit} from '../../../../../src/ui/pythia/WorkshopVisit';
  import {markNumberWebAssisted,setNumberWebAnswer,validateNumberWebRound}
   from '../../../../../src/systems/puzzles/NumberWebSession';
  globalThis.testAPI={
   enter(options){
    practiceProfiles(options,new Map());
    const visit=new WorkshopVisit();
    return openWebs(options,visit.readers);
   },
   validateNumberWebRound,markNumberWebAssisted,setNumberWebAnswer
  };
 `}));
}};
const bundle=await isolatedBundle('web-test-entry.js',['systems/puzzles/NumberWebSession','ui/pythia/WorkshopVisit'],[expose,noDrops]);
function start(bands,webs,room='BX'){
 const api=runInNewContext(bundle+';testAPI',{console:{...console,log(){}},performance,crypto,structuredClone,__training:{memory:new Map()}},{filename:'training-only.js'});
 const options={room,bands,webs,team:bands.map(()=>({})),previous:[]};
 const web=api.enter(options);
 const owners=Object.values(web.round.owners);
 const fill=(o,bad=false)=>{
  for(const [i,key] of o.puzzle.unknowns.entries()){
   const n=o.puzzle.solution[key];
   api.setNumberWebAnswer(web.round,o.ownerId,o.instanceId,key,bad&&i===0?(n+1)%(o.profile.max+1):n);
  }
 };
 return {...api,web,owners,fill};
}
test('Two actual training bands, two webs. Resume after an assisted error and a successful correction',()=>{
 const bands=['C','E'];
 const {web,owners:[a,b],fill,markNumberWebAssisted}=start(bands);
 assert.equal(a.profile.max,10);assert.equal(b.profile.max,20);
 assert.notEqual(a.puzzle.id,b.puzzle.id);
 assert.notEqual(a.instanceId,b.instanceId);
 web.tick(1370);
 markNumberWebAssisted(web.round,a.ownerId,a.instanceId);
 assert(!web.submit(web.round,a.ownerId).accepted);assert.equal(web.state().answers,0);
 fill(a,true);
 const wrong=web.submit(web.round,a.ownerId);
 assert(wrong.first&&!wrong.correct&&wrong.badEdges.length);
 web.tick(610);fill(a);
 const fix=web.submit(web.round,a.ownerId);
 assert(fix.correct&&!fix.first&&!fix.ritualCompletedNow);
 assert.equal(fix.nextRound,web.round);
 web.tick(7000);
 assert.equal(web.state().stats[0].activeMs,1980);assert.equal(web.state().stats[0].firstMs,1370);
 assert(!web.round.rewarded);
 const records=structuredClone(web.records());
 const [row]=records[0].progress.results.number_web.attempts;
 assert.deepEqual(row,{firstCorrect:false,assisted:true,elapsedMs:1370});
 assert(!JSON.stringify(records).includes('solution'));
 assert(!JSON.stringify(records).includes('allowedSteps'));
 assert(!JSON.stringify(records).includes(a.puzzle.id));
 assert.throws(()=>web.submit(web.round,b.ownerId),/Cizí/);
 const second=start(bands,records);
 assert(second.web.resumed);assert.equal(second.web.state().owner,2);
 assert.equal(second.owners[1].puzzle.id,b.puzzle.id);
 assert.equal(second.web.state().stats[0].activeMs,1980);assert.equal(second.web.state().stats[1].activeMs,0);
 second.fill(second.owners[1]);
 second.web.tick(1840);
 const last=second.web.submit(second.web.round,b.ownerId);
 assert(last.first&&last.correct&&last.ritualCompletedNow);
 assert.equal(second.web.state().correct,1);assert.equal(second.web.state().solved,2);
 assert.equal(second.web.records()[0].progress.results.number_web.attempts.length,1);
 assert.equal(second.web.records()[1].progress.results.number_web.attempts[0].elapsedMs,1840);
 assert.equal(second.web.records().at(-1).draft,null);
 assert(!second.validateNumberWebRound(second.web.round).length);
});
test('Independent solo and mixed-group drafts. Another room cannot accept an interrupted answer',()=>{
 const {web,owners:[a],setNumberWebAnswer}=start(['C']);
 const key=a.puzzle.unknowns[0],value=1;
 setNumberWebAnswer(web.round,a.ownerId,a.instanceId,key,value);
 const records=structuredClone(web.records());
 const resumed=start(['C'],records);
 assert.equal(resumed.owners[0].answers[key],value);
 assert.equal(resumed.web.state().answers,0);
 const elsewhere=start(['C'],records,'P06');
 assert(!elsewhere.web.resumed);
 assert.equal(elsewhere.web.state().stats[0].filled,0);
 elsewhere.fill(elsewhere.owners[0]);
 assert(elsewhere.web.submit(elsewhere.web.round,elsewhere.owners[0].ownerId).ritualCompletedNow);
 assert.equal(elsewhere.web.state().correct,1);
});
test('Same-band partners may swap freely but each needs their own submission',()=>{
 const {web,owners:[a,b],fill}=start(['E','E'],[],'P06');
 assert.notEqual(a.puzzle.id,b.puzzle.id);
 web.focus(b.ownerId);fill(b);
 assert(!web.submit(web.round,b.ownerId).ritualCompletedNow);
 assert(!web.submit(web.round,b.ownerId).accepted);
 assert.equal(web.state().solved,1);
 web.focus(a.ownerId);fill(a);
 assert(web.submit(web.round,a.ownerId).ritualCompletedNow);
 assert.equal(web.state().correct,2);
});
test('A complete review window follows the production adaptation rules for each learner across locations',async()=>{
 const {adaptation}=await data('puzzles/tuning');
 let records;
 for(let i=0;i<adaptation.window;i++){
  const {web,owners:[a,b],fill,markNumberWebAssisted}=start(['C','E'],records,i%2?'P06':'BX');
  fill(a);web.submit(web.round,a.ownerId);
  web.focus(b.ownerId);markNumberWebAssisted(web.round,b.ownerId,b.instanceId);
  fill(b);web.submit(web.round,b.ownerId);
  records=structuredClone(web.records());
  assert.equal(records.at(-1).draft,null);
 }
 const {owners:[a,b]}=start(['C','E'],records);
 assert.equal(a.profile.tier,2);
 assert.equal(b.profile.tier,1);
});
