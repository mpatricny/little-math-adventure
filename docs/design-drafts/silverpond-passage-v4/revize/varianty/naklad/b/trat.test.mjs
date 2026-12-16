import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stages,bandFor,inspect,replay,advance,duration,progress} from './program.js';
import {cartMark,hookMark,trackPoint,marks,host,belt,signalAt,where,W} from './trat.js';
import {solutions} from './reseni.mjs';
import {obmena} from './obmeny.js';

const limits=[5,8,10,12,15,20];
const tap=(b,i,kind='stock')=>{
 assert(b.down(kind,i));return b.up(...b.target(kind,i));
};
const jobs=limit=>stages({pair:true,limits:[limit,limit]});

// Independent of the renderer and inspect(). Check every permutation of
// the unused physical stones recursively. Never discard an unfinished row
// because it went backwards or passed the goal. The only exclusions are a
// move past the calibrated track and trying to operate an absent mechanism.
function enumerate(job){
 const result=[],path=[];
 const hook=job.kind==='hook',target=hook?job.pickup:job.lever;
 function visit(x,turned,used){
  for(const [index,stone] of job.stock.entries()){
   if(used&(1<<index))continue;
   const operate=stone===(hook?'take':'switch');
   const deliver=stone==='put';
   const next=Number.isInteger(stone)?x+stone:x;
   if(operate&&(turned||x!==target))continue;
   if(deliver&&(!turned||x!==job.dock))continue;
   const lower=hook?job.min:turned?job.upperMin:job.start;
   if(next<lower||next>job.max)continue;
   path.push(index);
   if(deliver||(!hook&&turned&&next===job.dock))result.push([...path]);
   if(!deliver)visit(next,turned||operate,used|(1<<index));
   path.pop();
  }
 }
 visit(job.start,false,0);
 return result;
}

function checkCount(job,plans,label){
 if(job.limit<=10)return assert.equal(plans.length,1,label);
 assert(plans.length>=3&&plans.length<=5,label);
 // Different orders, blank spaces and gratuitous loops must not stand
 // in for different combinations of stones.
 assert(new Set(plans.map(p=>p.slice().sort().join(','))).size>=3,label);
 const sizes=plans.map(p=>p.filter(i=>Number.isInteger(job.stock[i])).length);
 assert(Math.min(...sizes)>=3&&Math.min(...sizes)<=4,label);
 assert(new Set(plans.map(row=>row[0])).size>=2,label);
 for(const plan of plans){
  const trace=inspect(job,plan);
  assert(trace.correct,label);
  const seen=new Set([job.start]);
  for(const event of trace.events){
   if(event.kind!=='move')seen.clear();
   if(event.progress!==event.total)continue;
   assert(!seen.has(event.after.at),label);
   seen.add(event.after.at);
  }
  assert.equal(replay(job,plan).trace.correct,true,label);
 }
}

test('Lower open band, shared work and both personal routes',()=>{
 assert.deepEqual([1,5,7,8,9,10,11,12,14,15,16,19,20,50].map(bandFor),
                  [5,5,5,8,8,10,10,12,12,15,15,15,20,20]);
 let checked=0;
 for(const a of limits)for(const b of [null,...limits]){
  const list=stages({pair:b!=null,limits:[a,b]});
  assert.equal(list.length,b==null?3:4);
  const shared=b==null?a:Math.min(a,b);
  assert.deepEqual(list.map(job=>job.limit),[shared,shared,a,...b==null?[]:[b]]);
  assert.equal(list[2].passenger,0);
  if(b!=null)assert.equal(list[3].passenger,1);
  for(const [index,job] of list.entries()){
   assert.deepEqual(job,jobs(job.limit)[index]);
   const rows=solutions(job),label=[job.id,a,b].join('/');
   assert.deepEqual(rows,enumerate(job),label);
   checkCount(job,rows,label);
   assert(!('gesture' in job),label);
   const first=rows[0][0];
   const preview=inspect(job,[first]);
   assert(job.stock[first]>0,label);
   assert.equal(preview.events.length,job.stock[first],label);
   assert(preview.events.every(e=>e.kind==='move'),label);
   assert.equal(preview.correct,false,label);
   checked++;
  }
 }
 assert.equal(checked,162);
});

for(const n of limits){
 test('Four solvable belts to Brum for the range 0–'+n,()=>{
  const solved=[];
  for(const [i,job] of jobs(n).entries()){
   const [row]=solutions(job),b=belt(job);
   assert.equal(job.stock.length,new Set(job.stock).size);
   assert(job.stock.length<=9&&row.length<job.stock.length);
   for(const stone of row)assert(tap(b,stone));
   assert.deepEqual(b.row().filter(Number.isInteger),row);
   const audit=inspect(job,b.row());assert(audit.correct,job.id);
   assert.equal(audit.state.at,job.dock);
   const commands=row.map(i=>job.stock[i]);
   const target=job.kind==='hook'?job.pickup:job.lever;
   const stops=audit.events.filter(e=>e.kind==='move'&&e.progress===e.total).map(e=>e.after.at);
   const sequence=audit.events.map(e=>e.kind);
   if(i===1){
    assert(sequence.indexOf('take')<sequence.indexOf('put'));
    assert.equal(audit.state.cargo,'stand');
    assert.equal(hookMark(job,job.pickup),host('rail').docks[0]);
    assert.equal(hookMark(job,job.dock),host('stand').x);
   }else{
    assert(audit.state.upper);assert(sequence.includes('switch'));
    const xs=audit.events.map(e=>cartMark(job,e.after.at,e.after.upper));
    const turn=sequence.indexOf('switch');
    assert.equal(xs.at(-1),host('rail').docks[job.ride]);
    assert.equal(xs[turn],signalAt(job).stop);
    assert(xs.at(-1)<xs[turn]&&trackPoint(xs.at(-1),true).y<trackPoint(xs[0],false).y);
    solved.push(commands.join(' '));
   }
   if(n<=8)assert.deepEqual(stops,[target,job.dock]);
   else if(n===10){
    assert(stops.some(x=>x>target||x<job.dock),job.id);
    assert(stops.length>=3,job.id);
   }else assert(stops.length>=3&&stops.length<=4,job.id);
   for(const e of audit.events){
    assert(e.after.at>=0&&e.after.at<=n);
    if(e.kind==='move'){
     const delta=e.after.at-e.before.at;
     assert.equal(Math.abs(delta),1);
     assert.equal(Math.sign(where(job,e.after)-where(job,e.before)),delta);
    }
   }
   const rest=belt(job,b.row());assert.deepEqual(rest.row(),b.row());
   for(let end=0;end<row.length;end++)assert(!inspect(job,row.slice(0,end)).correct);
   assert.equal(inspect(job,[row[0],row[0]]).reason,'stock');
   // Empty sockets are spacers. Moving a gap keeps the same ordered
   // physical instructions, even for the short solution at level 5.
   for(let mask=0;mask<2**job.stock.length;mask++){
    let p=0;
    const spaced=job.stock.map((_,j)=>mask&(1<<j)?row[p++]:null);
    if(p===row.length)assert(inspect(job,spaced).correct);
   }
   for(const step of [false,true]){
    const r=replay(job,b.row(),step);let pauses=0;
    const seconds=r.trace.events.reduce((sum,e)=>sum+duration(e),0);
    assert(seconds>2&&seconds<12,job.id+' '+seconds);
    for(let k=0;k<2000&&r.mode==='play';k++){
     advance(r,.05,n===5);
     if(r.mode==='pause'){pauses++;r.mode='play'}
    }
    assert.equal(r.mode,'won');assert.deepEqual(r.state,audit.state);
    assert.equal(pauses,step?row.length-1:0);
   }
  }
  assert.equal(new Set(solved).size,3);
 });
 test('Tap, swap, remove, retry and touch snap at range 0–'+n,()=>{
  for(const job of jobs(n)){
   const b=belt(job);
   tap(b,0);tap(b,1);
   assert.equal(b.down('stock',0),false);
   const [x,y]=b.target('slot',1);
   assert(b.down('slot',0));b.move(x,y+47);
   assert.equal(b.drag.target,1);assert(b.up(x+4,y+50));
   assert.deepEqual(b.row().slice(0,2),[1,0]);
   assert(tap(b,1,'slot'));assert.equal(b.row()[1],null);
   assert(tap(b,0));assert.equal(b.row()[1],0);
   assert(b.down('slot',1));b.cancel();assert.equal(b.row()[1],0);
   assert(!inspect(job,b.row()).correct);
  }
 });
 test('Hangers, switch linkage and tablet targets stay clear at range 0–'+n,()=>{
  for(const job of jobs(n)){
   const all=marks(job);
   assert(all.every(m=>m.at>=0&&m.at<=n));
   for(const a of all)for(const b of all){
    if(a===b)continue;
    assert(Math.hypot(a.x-b.x,a.y-b.y)>42);
   }
   if(job.kind==='cart'){
    const signal=host('signal'),lever=signalAt(job);
    assert(lever.x+signal.width/2<W);
    assert(all.some(a=>a.x===lever.stop&&a.at===job.lever));
    if(job.max>job.lever){
     assert(lever.y+110<signal.y);
     assert(all.some(a=>a.x>lever.stop));
    }else assert(lever.x-signal.width/2>lever.stop+40);
   }else{
    const h=host('hoist');
    assert(all.every(a=>a.x-21>=h.x&&a.x+21<=h.end));
    assert(all.every(a=>a.y>=21&&a.y+21<h.y-21));
   }
   const b=belt(job),controls=['play','step','undo'].map(host);
   for(const kind of ['stock','slot'])for(const i of job.stock.keys()){
    const [x,y]=b.target(kind,i),target=host(kind==='stock'?'stock':'steps');
    controls.push({x,y,width:target.width,height:target.height});
   }
   for(const a of controls)for(const b of controls){
    if(a===b)continue;
    assert(Math.min(a.width,a.height)*960/W>=44);
    assert(Math.abs(a.x-b.x)>(a.width+b.width)/2||Math.abs(a.y-b.y)>(a.height+b.height)/2);
   }
  }
 });
}

test('Wrong stops fail, but unscripted manoeuvres are legal',()=>{
 const [base,hook]=jobs(20);
 const cart={...base,stock:[9,-3,4,'switch']};
 assert.equal(inspect(cart,[cart.stock.indexOf('switch')]).reason,'lever');
 assert.equal(inspect(hook,[hook.stock.indexOf('take')]).reason,'pickup');
 assert.equal(inspect(hook,[hook.stock.indexOf('put')]).reason,'pickup');
 assert.equal(inspect(cart,[cart.stock.indexOf(-3)]).reason,'range');
 // A perfectly possible journey into the wrong siding is still animated.
 const wrong=inspect(cart,[9,-3,4].map(v=>cart.stock.indexOf(v)));
 assert.equal(wrong.slot,-1);assert.equal(wrong.reason,'lever');
 assert.equal(wrong.state.at,17);assert.equal(wrong.events.length,16);
 const [row]=solutions(hook);
 assert.equal(inspect(hook,[...row.slice(0,row.indexOf(hook.stock.indexOf('take'))+1),hook.stock.indexOf('put')]).reason,'stand');
 // Detect narrow and long programs even if a future author accidentally
 // adds spare stones that form a valid loop at the destination.
 const same={...cart,start:1,fork:3,max:5,lever:5,dock:2,upperMin:2,stock:[4,'switch',-3,1,-1]};
 const solved=solutions(same);
 assert(solved.some(p=>p.length===3));assert(solved.some(p=>p.length===5));
 assert.deepEqual(solved,enumerate(same));
});

test('Blocks travel continuously across intermediate numbers',()=>{
 for(const amount of [1,2,6,16])for(let i=1;i<=amount;i++){
  const event={kind:'move',progress:i,total:amount};
  assert.equal(progress(event,0),0);
  assert.equal(progress(event,1),1);
  for(let f=0;f<=.99;f+=.01)assert(progress(event,f)<progress(event,f+.01));
  if(i>1&&i<amount)assert.equal(progress(event,.31),.31);
 }
});

test('Both tyres stay on the same ramp through every tilt, including the switch',()=>{
 const rail=host('rail'),wheelbase=25.5*rail.lift/80;
 const y=x=>{
  const i=rail.upper.findIndex(([u])=>u>=x);
  const [a,b]=rail.upper[i-1],[u,v]=rail.upper[i];
  return b+(x-a)*(v-b)/(u-a);
 };
 for(let x=Math.min(...rail.docks)-rail.spare;x<=Math.max(...rail.tails);x++){
  const point=trackPoint(x,true);
  for(const sign of [-1,1]){
   const edge=x+sign*wheelbase*Math.cos(point.angle);
   const tread=point.y+sign*wheelbase*Math.sin(point.angle);
   assert(Math.abs(tread-y(edge))<.04,'wheel contact at '+x);
  }
 }
 assert(Math.abs(trackPoint(rail.x,true).y-rail.y)<2);
});

test('All upper signs hang below the rail, clear of the wheels and the switch',()=>{
 const rail=host('rail');
 for(const n of limits)for(const job of jobs(n).filter(job=>job.kind==='cart')){
  for(const m of marks(job).filter(m=>m.upper)){
   const p=trackPoint(m.x,true);
   assert.equal(m.x,cartMark(job,m.at,true));
   assert(m.x<=rail.lastHanger);
   assert(m.anchor>p.y+5&&m.anchor<p.y+15);
   assert(m.y-m.anchor>20&&m.y-m.anchor<29);
   assert(m.y+21<rail.y);
   for(let x=m.x-55;x<=m.x+55;x+=2){
    const point=trackPoint(x,true);
    for(const sign of [-1,1]){
     const wheelX=x+sign*25.5*rail.lift/80*Math.cos(point.angle);
     const wheelY=point.y+sign*25.5*rail.lift/80*Math.sin(point.angle);
     assert(Math.hypot(wheelX-m.x,wheelY-m.y)>27);
    }
   }
  }
 }
});

const signature=job=>[...job.stock].sort().join('/');
test('All 144 inventories have the intended number of routes and a usable hint',()=>{
 let verified=0;
 for(const limit of limits)for(const job of jobs(limit)){
  const answers=new Set(),sets=new Set();
  for(let seed=0;seed<6;seed++){
   const next=obmena(job,seed),label=[limit,job.id,seed].join('/');
   if(seed===0)assert.deepEqual(next,job);
   assert.deepEqual(marks(next),marks(job));
   assert.equal(job.stock.length,next.stock.length);
   assert.equal(new Set(next.stock).size,next.stock.length);
   sets.add(signature(next));
   const plans=solutions(next);
   assert.deepEqual(plans,enumerate(next),label);
   checkCount(next,plans,label);
   const [plan]=plans;
   assert(!('gesture' in next),label);
   const commands=plan.map(i=>next.stock[i]);
   assert(commands[0]>0,label);
   answers.add(commands.join('/'));
   const run=replay(next,plan);
   assert(run.trace.correct,label);
   const stops=run.trace.events.filter(e=>e.kind==='move'&&e.progress===e.total).map(e=>e.after.at);
   const goal=job.pickup??job.lever;
   if(limit<=8)assert.deepEqual(stops,[goal,job.dock]);
   else if(limit===10){
    assert(stops.some(x=>x>goal||x<job.dock),label);
    assert(stops.length>=3,label);
   }else {
    const routes=plans.map(p=>p.map(i=>next.stock[i]));
    assert(routes.some(row=>row.some((v,i)=>v>0&&row[i-1]<0)),label);
   }
   assert(run.trace.events.reduce((sum,e)=>sum+duration(e),0)<12,label);
   verified++;
  }
  assert.equal(sets.size,6,[limit,job.id].join('/'));
  assert.equal(answers.size,limit<=8?1:6,[limit,job.id].join('/'));
 }
 assert.equal(verified,144);
});

test('No pool inflation from changing the order of buttons, including co-op',()=>{
 for(const a of limits)for(const b of [null,...limits]){
  const list=stages({pair:b!=null,limits:[a,b]});
  const period=6**list.length;
  const round=seed=>list.map(job=>signature(obmena(job,seed)));
  const sets=new Set();
  let prev;
  for(let seed=0;seed<period;seed++){
   const decks=round(seed);
   if(prev)assert(decks.every((s,i)=>s!==prev[i]));
   sets.add(decks.join('|'));
   prev=decks;
   if(seed===127)assert.equal(sets.size,128);
  }
  assert.equal(sets.size,period);
  assert.deepEqual(round(period),round(0));
 }
});

test('Translating the whole 0–10 rail to 10–20 keeps every tyre and hook in place',()=>{
 for(const job of jobs(10))for(let seed=0;seed<6;seed++){
  const original=obmena(job,seed),shifted={...original};
  for(const key of ['start','lever','fork','dock','min','max','pickup','upperMin']){
   if(Number.isFinite(shifted[key]))shifted[key]+=10;
  }
  assert.deepEqual(solutions(original),solutions(shifted));
  assert.deepEqual(marks(shifted),marks(original).map(m=>({...m,at:m.at+10})));
  if(original.kind==='cart')assert.deepEqual(signalAt(original),signalAt(shifted));
 }
});
