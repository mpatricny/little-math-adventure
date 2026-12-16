// Author close-ups. The underlying renderers also power Cesta.html. The
// exercise generator, actors and chapter outcome still belong to this book.
import { cubes,backArrow } from '../cubes.js';
import { rails,railParts } from '../rails.js';
import { inspectRound } from './program.js';

const shared='grotto roof mushroom cliff crystal lamp cog block ';
const layers=names=>(shared+names).split(' ').map(name=>'old-'+name);
const clamp=n=>Math.max(0,Math.min(1,n));
function mix(a,b,u){const t=clamp(u);return a+(b-a)*t*t*(3-2*t)}
function host(g,name,x,y,width){return g.host(name)??{x,y,width}}
const fx={tap:'kov',switch:'brzda',hit:'kov',stone:'kamen',bell:'odil'};

export function studio(s,g,images) {
  const art={};
  for(const name of images)if(name.startsWith('old-'))art[name.slice(4)]=g.getAsset(name);
  const c=g.c,shade=c.createLinearGradient(0,0,0,720);
  shade.addColorStop(0,'#03081b40');shade.addColorStop(.45,'#0a142811');shade.addColorStop(1,'#060719ae');
  let dust=[];
  const api={
    art,pointer:{x:-500,y:-500},reduced:s.reduced,
    get snap(){return 12800/Math.max(1,c.canvas.clientWidth||1280)},
    sprite:(key,x,y,w,h,angle=0,flip=false)=>g.image('old-'+key,x,y,w,h,{angle,flip:flip?-1:1}),
    glow:(x,y,r,col,a)=>g.light(x,y,r,col,a),
    sound(name){if(name==='error')s.fail();else if(fx[name])s.fx(fx[name],name==='tap'||name==='stone'?.09:.18)},
    fail(){if(s.id==='P03')s.attempt?.(false);if(!s.error)s.fail()},
    burst(x,y,col,n){if(!s.reduced)dust.push({x,y,col,n,t:s.t})},
    win(){if(s.id==='P03')s.attempt?.(true);s.nextRound()},
    before(){
      if(s.id==='P02')g.backdrop('most-pojezd');
      else if(s.id==='D03')g.backdrop('most-zrcadlo');
      else if(s.id==='N02')g.backdrop('schody-dira');
      else api.sprite('grotto',640+(s.reduced?0:3*Math.sin(s.t*.09)),360,1320,748);
      c.fillStyle=shade;c.fillRect(0,0,1280,720);
    },
    after(){
      dust=dust.filter(p=>s.t-p.t<.75);
      for(const {x,y,col,n,t} of dust){
        const dt=s.t-t;c.save();c.globalAlpha=clamp(1-dt/.75);
        for(let i=0;i<n;i++){
          const v=67+89*Math.abs(Math.sin(i*18));
          g.dot(x+v*dt*Math.cos(i*2.4),y+dt*(v*Math.sin(i*2.4)-108+258*dt),1+i%3,col);
        }
        c.restore();
      }
    },
    party(x,y,dir=1,scale=1){
      if(s.id==='P02'&&s.workTeam)return g.party(s.workTeam.map((a,i)=>({...a,time:g.t+.19*i})));
      const team=[];
      for(let i=0;i<(s.pair?4:2);i++){
        const fox=i%2===1;
        const px=x-dir*i*54*scale,h=(fox?44:68)*scale;
        team.push({player:i>>1,fox,x:px,y:y+(fox?1:0),h,moving:false,dir,time:s.t+i*.2});
        // Dim only the rock directly behind a small character. Keep the
        // personalised hair, fur, normal maps and ground shadows untouched.
        const shade=c.createRadialGradient(px,y-h*.52,0,px,y-h*.52,h*.87);
        shade.addColorStop(0,fox?'#06172adc':'#0817298c');shade.addColorStop(1,'#0b183300');
        c.save();c.fillStyle=shade;c.fillRect(px-h,y-1.42*h,2*h,1.8*h);c.restore();
      }
      g.party(team);
    }
  };
  return api;
}

const blockKey=key=>key?.startsWith('cell-')?{kind:'stack',id:Number(key.slice(5))}
  :key?{kind:key==='drive'?'play':key}:null;
function makePlatform(s,g,api) {
  function control(name,x,width){
    const p=host(g,name,x,630,width);
    return {x:p.x,y:p.y,r:p.width/2};
  }
  const config={
    draft:s.craneDraft,quarry:s.id==='P02'||!!s.r.bases,plans:s.r.plans,bases:s.r.bases,cards:host(g,'platformCards',681,630),
    controls:{view:control('platformView',77,96),undo:control('platformUndo',191,96),play:control('platformPlay',1185,124)},
    party:api.party,
    shelf(){if(s.id!=='P02')api.sprite('mushroom',19,436,97,54)},
    prize(x,y,opened){
      if(s.id==='P02')return toolChest(g,false);
      if(s.r.bases){g.image('clamp',x,y-26,67,86);g.image('clamp',x+48,y-17,67,86,{flip:-1});return}
      g.light(x,y-48,116,'#ffb342',.22+.26*opened);
      g.image('toolbox',x,y,111,95,{base:true,glow:11*opened});
    },
    preview(history,from,to){
      const moves=history.map(({a,b})=>({from:a,to:b}));
      const verdict=inspectRound(s.task,s.round,[...moves,{from,to}]);
      if(s.id==='P02'&&(verdict.reason||verdict.correct))s.attempt?.(!!verdict.correct);
      if(!verdict.reason){s.error=false;return null}
      s.reason=verdict.reason;
      const plan=verdict.reason==='plan'?moves.length+1:
        verdict.reason==='future'?Math.min(s.r.moves,moves.length+2):s.r.moves;
      const cells=s.r.plans[plan].flatMap((n,i)=>n!=null&&verdict.frames.at(-1)[i]!==n?[i]:[]);
      return {plan,cells};
    }
  };
  // First visits show the original isolated two-stack example. It never
  // points at a correct position on the player's actual board.
  api.level=s.task.seed===0?0:2;
  const rig=cubes(api,config);
  return {api,config,rig};
}

// Accessibility centres are on visible faces. The real pointer uses every
// exposed side of the projected volume, plus ten CSS pixels of drop tolerance.
function cellCenter(rig,i) {
  const [x,y]=rig.top(i);
  if(rig.turns===1)return [x,y];
  // Avoid the tiny visible seam of a partially covered top. A point on
  // its broad front face is easier to hit on a tablet and just as valid.
  let visible=null,score=-1;
  for(let d=0;d<=70;d+=10)for(let k=0;k<(d?8:1);k++){
    const u=x+d*Math.cos(Math.PI*k/4),v=y+d*Math.sin(Math.PI*k/4);
    if(rig.boardHit(u,v)!==i)continue;
    let clear=0;
    for(let n=0;n<8;n++){
      if(rig.boardHit(u+15*Math.cos(n*Math.PI/4),v+15*Math.sin(n*Math.PI/4))===i)clear++;
    }
    if(clear===8)return [u,v];
    if(clear>score){visible=[u,v];score=clear}
  }
  return visible; // Completely hidden columns become reachable from above.
}

export function toolChest(g,open){
  const a=g.host('boxLedge');
  g.light(a.x,a.y-39,a.width*.63,'#ffb342',.22);
  g.image(open?'boxOpen':'boxShut',a.x,a.y,a.width,a.height,{base:true});
}
export function dockTable(s,g,k){
  if(!s.r?.plans)return;
  const {rig}=s.engine??=makePlatform(s,g,studio(s,g,blocks.images));
  rig.dock(g.c,s.t,k,g.getAsset('cartBody')?g.host('supportDeck').dockedScale:1);
}
export const blocks={
  images:[...layers('support beam ore'),'most-pojezd','boxShut','toolbox','crew','lavka-cela','lavka-usi','lavka-mezera','lavka-hotova','bat','pad'],
  ownDrag:true,
  initial:r=>({engine:null,value:[],grid:[...r.start],selected:-1,view:false,wrong:false}),
  draw(s,g,drag){
    const {api,config,rig}=s.engine??=makePlatform(s,g,studio(s,g,this.images));
    const h=blockKey(drag?.key);
    config.hover=blockKey(g.hover||g.focus);
    rig.hold(h?{...h,drag:drag.moved,u:drag.x,v:drag.y}:null);
    api.before();rig.draw(g.c,s.t,s.dt);api.after();
    s.value=rig.history.map(({a,b})=>({from:a,to:b}));
    s.grid=[...rig.board];s.selected=rig.selected??-1;s.view=rig.turns===1;
    if(!rig.ready)return;
    for(const [kind,{x,y,r}] of Object.entries(rig.controls)){
      const id=kind==='play'?'drive':kind;
      const label=kind==='play'?'Přesunout kostku':kind==='undo'?'Zpět':s.view?'Pohled z boku':'Pohled shora';
      g.button(id,label,x,y,r*2,r*2);
    }
    const layout=rig.turns+'|'+rig.board.join();
    if(s.projection?.layout!==layout)
      s.projection={layout,centers:rig.board.map((_,i)=>cellCenter(rig,i))};
    for(const [i,point] of s.projection.centers.entries()){
      if(point)g.button('cell-'+i,'Sloupec '+(i+1)+' · '+rig.board[i],...point,s.view?138:78,s.view?138:76);
    }
  },
  hit(s,g,x,y,tolerance=0){
    const rig=s.engine?.rig;
    if(!rig?.ready)return '';
    const button=g.hit(x,y,tolerance);
    if(button&&!button.startsWith('cell-'))return button;
    const source=blockKey(g.down);
    const i=rig.boardHit(x,y,tolerance,source?.kind==='stack'?source.id:null);
    return i==null?'':'cell-'+i;
  },
  press(s,key){
    const rig=s.engine?.rig;
    if(!rig?.ready||!key)return;
    s.error=false;rig.press(blockKey(key));
  },
  drag(s,source,dest){
    const rig=s.engine?.rig,a=blockKey(source),b=blockKey(dest);
    if(!rig?.ready||a?.kind!=='stack'||b?.kind!=='stack'||a.id===b.id)return;
    s.error=false;rig.drag(a.id,b.id);
  }
};

const {spar,disc,vertical,rivet,wheel,cartShell,claw,ink,gold,steel,teal,polygon}=railParts;
function cargo(g,x,y,w) {
  g.image('pad',x-w*.31,y,w*.36,w*.8);
  g.image('pad',x+w*.31,y,w*.36,w*.8,{flip:-1});
  g.image('pin',x,y-w*.15,w*.45,w*.72);
}
function undoGear(g,key,enabled) {
  const x=key.x,y=key.y+(enabled?(g.down==='undo'?3:g.hover==='undo'||g.focus==='undo'?-3:0):0),c=g.c;
  g.image('old-cog',x,y,key.width*1.1);
  disc(c,x,y,34,vertical(c,y,68,gold),ink,2.4);
  disc(c,x,y,28,vertical(c,y,56,enabled?teal:steel),ink,2);
  c.save();c.lineCap=c.lineJoin='round';backArrow(c,x,y,enabled);c.restore();
  g.button('undo','Krok zpět',x,key.y,key.width,key.width);
}
function makeRailway(s,g,api) {
  const r=s.r,dock=host(g,'loadingDock',178,410),origin=1014;
  // Logical zero is at the switch. The short siding runs back to the
  // loading point, the longer mainline back to the brake workshop.
  const sides=r.fork-r.start,steps=r.fork-r.finish;
  const height=[298,...Array.from({length:steps},(_,i)=>mix(388,dock.y,i/(steps-1))+12*Math.sin(i*Math.PI/(steps-1)))];
  const upper=Array.from({length:sides},(_,i)=>mix(236,245,i/Math.max(1,sides-1))-12*Math.sin(i*Math.PI/Math.max(1,sides-1)));
  const undo=host(g,'railUndo',80,663,86);
  api.unloadIcon=c=>{
    cargo(g,-12,-6,26);
    polygon(c,[[6,-21],[18,-21],[18,6],[24,6],[12,21],[0,6],[6,6]],'#fff9cd',ink,2.4);
  };
  const rig=rails(api,{
    draft:s.railDraft,
    route:{height,sidings:{0:upper},dock:0,first:r.fork,stock:r.stock},
    origin,span:origin-dock.x,duration:1.88,
    steps:host(g,'railSteps',584,663),stones:host(g,'railStones',584,562),
    validate:program=>inspectRound(s.task,s.round,program),
    train(c,t,{x,y,rot,spin,failed,problem,startX,startY,dockX,dockY,unload:p}){
      // A wall-mounted control deck keeps every passenger outside the loaded
      // trolley and clear of the movable point blade and both branch buffers.
      spar(c,origin+67,295,1193,349,22);
      spar(c,1193,297,1193,353,25,true);
      rivet(c,1193,349,8);
      spar(c,origin+53,290,1286,290,22);
      spar(c,origin+53,281,1286,281,10,true);
      for(const dx of [67,119,171,223])rivet(c,origin+dx,290,6);
      api.party(1099,276,-1,.9);
      // The crane takes both steel jaws AND the locking pin from the car.
      // Keep the jaws inside the claw until contact with the receiving stand.
      const shelf=dockX-103;
      spar(c,shelf-43,dockY-12,shelf+46,dockY-12,13,true);
      for(const sign of [-1,1])spar(c,shelf+36*sign,dockY-11,shelf+36*sign,dockY+10,12);
      const hoist=mix(dockX,shelf,(p-.45)/.2);
      const clampY=p<.24?mix(201,dockY-89,p/.22)
        :p<.65?mix(dockY-89,201,(p-.24)/.21)
        :p<.87?mix(201,dockY-91,(p-.65)/.2):mix(dockY-91,201,(p-.87)/.13);
      const grip=clamp(Math.min((p-.20)/.04,(.87-p)/.04));
      for(const bolt of [shelf-14,dockX+32]){
        spar(c,bolt,-7,bolt,45,14,true);
        rivet(c,bolt,22,4);
      }
      spar(c,shelf-20,44,dockX+38,44,22);
      for(const bolt of [shelf-14,dockX+32])rivet(c,bolt,44,6);
      for(const dx of [-11,11]){
        g.line([[hoist+dx,44],[hoist+dx,clampY]],ink,6);
        g.line([[hoist+dx,44],[hoist+dx,clampY]],'#efbb65',3);
      }
      api.sprite('cog',hoist,44,63,63,(clampY-hoist)/14);
      claw(c,hoist,clampY,grip,.84);
      if(!p){
        c.save();c.setLineDash([6,5]);
        disc(c,shelf,dockY-51,34,'#0c182bad',failed&&problem==='dock'?'#ff8b67':'#ffeba0',3);
        c.restore();c.save();c.globalAlpha=.23;cargo(g,shelf,dockY-51,45);c.restore();
      }
      c.save();c.translate(x,y);c.rotate(rot);
      if(p<.24)cargo(g,0,-55,59);
      cartShell(c,api,0,-27,1);
      rivet(c,0,-34,5);
      wheel(c,-18,-10.8,10.6,spin);
      wheel(c,17.4,-10.8,10.6,spin);
      c.restore();
      if(p>=.24){
        const delivered=p>=.85;
        cargo(g,delivered?shelf:hoist,delivered?dockY-57:clampY+34,59);
        if(delivered)g.light(shelf,dockY-57,79,'#9bff91',.23+.12*Math.sin(7*t));
      }
      if(failed)g.light(x,y-38,83,'#ff4531',.33+.18*Math.sin(t*5));
    }
  });
  const point=key=>{
    if(key==='drive')return [rig.playX,rig.rowY];
    if(key?.startsWith('stone-'))return [rig.trayX(+key.slice(6)),rig.trayY];
    if(key?.startsWith('slot-'))return [rig.slotX(+key.slice(5)),rig.rowY];
    return null;
  };
  return {api,rig,undo,point};
}

function edit(s,source,dest=source){
  if(!s.engine)return;
  const {rig,point}=s.engine;
  rig.cancel();
  if(source==='undo'){rig.undo();s.error=false;return}
  const a=point(source),b=point(dest);
  if(!a||!b||!rig.down(...a))return;
  s.error=false;
  if(source!==dest)rig.move(...b);
  rig.up(...b);
}
const command=n=>n==='switch'?'Výhybka':n==='unload'?'Vyložit náklad':(n>0?'Vpřed ':'Zpět ')+Math.abs(n);
export const cart={
  images:[...layers('cart lever trestle crag'),'crew','pad','pin','molo-hak'],
  ownDrag:true,
  initial:()=>({engine:null,value:[],run:null}),
  draw(s,g,drag){
    const {api,rig,point,undo}=s.engine??=makeRailway(s,g,studio(s,g,this.images));
    const key=drag?.key,start=point(key);
    const [x,y]=point(g.hover||g.focus)??[-500,-500];
    api.pointer.x=x;api.pointer.y=y;
    if(start){
      if(!rig.holding)rig.down(...start);
      if(drag.moved)rig.move(drag.x,drag.y);
    }else if(rig.holding)rig.cancel();
    api.before();rig.draw(g.c,s.t,s.dt);api.after();
    const row=rig.program;
    s.value=row.filter(Number.isInteger);
    s.run=rig.mode==='run';
    if(rig.mode==='won'||rig.mode==='arrival')return;
    g.button('drive',s.run?'Zastavit':'Vyjet',rig.playX,rig.rowY,96,96);
    undoGear(g,undo,!s.run&&s.value.length);
    if(s.run)return;
    for(const [i,n] of s.r.stock.entries()){
      if(!row.includes(i))g.button('stone-'+i,command(n),rig.trayX(i),rig.trayY,80,78);
      g.button('slot-'+i,row[i]==null?'Volné místo '+(i+1):'Odebrat krok '+(i+1),rig.slotX(i),rig.rowY,82,78);
    }
  },
  press(s,key){edit(s,key)},
  // Keep the live rig's highlighted destination, including its extra snap band
  // and the small tolerance for finger jitter between the last frame and up.
  // Very fast gestures can begin and end between two animation frames.
  drop(s,from,{x,y}){
    if(!s.engine||!/^(stone|slot)-/.test(from))return;
    const {rig,point}=s.engine;
    if(!rig.holding&&!rig.down(...point(from)))return;
    s.error=false;rig.up(x,y);
  }
};
