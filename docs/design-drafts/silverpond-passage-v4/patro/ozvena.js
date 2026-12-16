import {pickPower} from './rany.js';
import {flight,cling,echoes} from './stopa.js';
import {gallery,galleryHit,workerAdit} from './zaval.js';
import {clamp} from './atelier.js';
import {inspectRound} from './program.js';

const hues={red:'#ff875b',blue:'#6ad5ff',green:'#98ed99',yellow:'#ffd35e'};
const signs={red:'◆',green:'▲',blue:'●',yellow:'✦'};
const name=k=>'Změna '+({red:'červená',green:'zelená',blue:'modrá',yellow:'zlatá'})[k];
export const web={
 images:['kridla-kralovny','znameni-kralovny','matka','hnizdo','skvirka','scarab','bat'],
 initial:()=>({value:{},chosen:null,active:null,mistakes:[],stamps:[]}),
 draw(s,g){
  const {puzzle:p}=s.r,{nodes,rules,edges}=p.template;
  const h=g.host('puzzle'),a=g.host('keys');
  const scale=(s.task.id==='BX');
  if(s.reunion!=null){
   const dt=s.t-s.reunion,span=s.reduced?.73:1.75;
   g.backdrop('matka');g.party(s.family);
   flight(s,g,s.family[1],dt/span);
   if(dt>=span){s.reunion=null;s.fx('ozvena');s.nextRound()}
   return;
  }
  const lenses=s.id==='N06',pool=s.id==='D06';
  g.backdrop(pool?'jezero-hub':lenses?'uzel-tma':scale?'kridla-kralovny':'matka',.54);

  if(pool){
   for(const [i,x] of [817,954,1067].entries()){
    const k=.5+.46*Math.cos(g.t*2.7-i*1.6);
    g.light(x,i?i===1?184:264:288,i===1?115:66,'#70fff8',k*.31);
    g.light(x,506+5*Math.sin(g.t*3+i),54,'#ffc038',k*.5);
   }
   g.image('handLens',1146,295,114,142);
   g.light(1143,270,77,'#8de6ff',.51);
  }else if(lenses){
   for(let i=0;i<2;i++){
    const u=i?1144:126,v=406+57*Math.sin(i+g.t*1.35);
    g.light(u,v,79,i?'#c793ff':'#8de6ff',.58);
    g.image('moths',u,v,114,114,{cut:[[0,1,0,2,3,2][Math.floor(g.t*9+i)%6]*240,0,240,240]});
   }
  }else if(!scale){
   if(s.round){cling(g);echoes(g,g.t)}
   else flight(s,g,s.family?.[1]||{x:1060,y:552,dir:1});
  }
  const x0=h.x-h.width/2+38,y0=h.y-h.height/2;
  const coords=Object.fromEntries(nodes.map(n=>[n.id,[x0+h.width*n.x,y0+h.height*n.y]]));
  for(let i=0;i<edges.length;i++){
   const {from,to,rule}=edges[i];
   const [x,y]=coords[from],[X,Y]=coords[to],d=Math.hypot(X-x,Y-y),u=(X-x)/d,v=(Y-y)/d;
   const bad=s.mistakes.includes(i),col=hues[rule];
   const left=[x+u*50,y+v*50],right=[X-u*57,Y-v*57];
   g.line([left,right],'#120e16',bad?18:13);
   if(bad)g.line([left,right],'#ff534c',12);
   g.line([left,right],col,bad?4:6);
   const [endX,endY]=right;
   g.line([[endX-18*u-13*v,endY-18*v+13*u],right,[endX-18*u+13*v,endY-18*v-13*u]],col,9);
   const z=.38;
   g.words(signs[rule],x+(X-x)*z,y+(Y-y)*z,27,col);
   if(!s.reduced){
    const t=.5+.3*Math.sin(g.t*1.7+i);
    g.light(x+(X-x)*t,y+(Y-y)*t,17,col,.8)
   }
  }
  function socket(key,x,y,color,title,rule=false){
   const unknown=p.unknowns.includes(key),digit=p.givens[key]??s.value[key],pick=s.active===key||g.hover==='web-'+key;
   if(pick||unknown&&digit==null)g.light(x,y,78,color,.55);
   g.dot(x,y,51,'#191319','#311d10',7);
   g.dot(x,y,46,unknown?'#0c2940':'#382315',pick?'#fff':color,pick?7:4);
   g.words(digit==null?'?':String(digit),x,y+3,44,digit==null?'#a1cae0':'#fff0c1',3);
   if(s.missing===key){g.light(x,y,78,'#ffd659',.36);g.words('▼',x,y-65+4*Math.sin(g.t*4),33,'#f9d56d')}
   if(unknown)g.button('web-'+key,title,x,y,100,100);
   if(rule){g.words(signs[key.slice(2)],x-71,y-5,43,color);g.words('+',x-70,y+31,27,color)}
  }
  for(const [i,r] of rules.entries())socket('r:'+r.id,x0-79,h.y+(i-(rules.length-1)/2)*138,hues[r.id],name(r.id),true);
  nodes.forEach((n,i)=>socket('n:'+n.id,...coords[n.id],'#f4cb77','Kámen '+(i+1)));
  const pitch=Math.min(106,924/p.choices.length);
  p.choices.forEach((n,i)=>g.button('num-'+n,'Číslo '+n,a.x+(i-(p.choices.length-1)/2)*pitch,a.y,pitch-4,pitch-4,String(n),s.chosen===n?'on':'normal'));
  const k=g.host('check'),back=g.host('takeBack');
  g.button('try','Ověřit',k.x,k.y,98,98,'✓','go');
  g.button('undo','Krok zpět',back.x,back.y,89,89,'↶');
  if(s.pair)g.turn(s.r.ownerId,'webTurn');
  if(s.mistakes.length&&!s.missing)g.words('↶',1177,440,59,'#ff815e');
 },
 press(s,id){
  s.missing=null;
  const assign=(key,n)=>{
   if(!s.r.puzzle.unknowns.includes(key))return;
   s.stamps.push({...s.value});s.value[key]=n;s.chosen=null;s.active=null;s.fx('odil',.08)
  };
  s.mistakes=[];s.error=false;
  if(id.startsWith('web-')){
   const key=id.slice(4);
   if(s.chosen!=null)assign(key,s.chosen);else s.active=key;
  }else if(id.startsWith('num-')){
   const num=+id.slice(4);
   if(s.active)assign(s.active,num);else s.chosen=num;
  }else if(id==='undo'){s.value=s.stamps.pop()||{};s.chosen=null;s.active=null}
  else if(id==='try'){
   const state=inspectRound(s.task,s.round,s.value);
   if(state.correct){
    if(s.id==='P06'&&s.round===0&&s.family){s.reunion=s.t;s.fx('kridla')}
    else {s.fx(s.id==='BX'?'roj':'ozvena');s.nextRound()}
   }
   else{s.fail();s.missing=s.r.puzzle.unknowns.find(k=>s.value[k]==null);s.mistakes=s.missing?[]:state.badEdges.slice(0,1)}
  }
 }
};

// The book reads the game's ProblemDatabase and uses the parchment and answer art
// from MathBoard v4. No experience, combat or player save is written from here.
const pile=[[696,452],[845,437],[774,310],[912,316],[1019,427],[948,532]];

const minePlans={
 D05:{plate:'splaz-volny',buried:'splaz-zaval',layers:[[1090,250],[910,333],[1200,346],[1018,378],[869,483],[1112,453],[1032,525]],
  seams:[
   [[897,267],[952,170],[1191,167],[1232,206],[1148,255],[1093,311],[1017,302],[970,270]],
   [[844,282],[897,267],[970,270],[1017,302],[972,363],[923,383],[888,409],[809,393]],
   [[1232,206],[1279,182],[1279,451],[1192,445],[1144,407],[1121,364],[1093,311],[1148,255]],
   [[1017,302],[1093,311],[1121,364],[1057,398],[986,452],[928,451],[923,383],[972,363]],
   [[809,393],[888,409],[923,383],[928,451],[986,452],[931,500],[900,569],[793,568]],
   [[1121,364],[1144,407],[1192,445],[1279,451],[1279,568],[1160,566],[1098,496],[1020,471],[986,452],[1057,398]],
   [[900,569],[931,500],[986,452],[1020,471],[1098,496],[1160,566]]
  ],pick:'tip',rock:'chip'},
 D06:{plate:'jezero-hub',layers:[[839,503],[1031,495]],pick:'handLens',rock:'gem'},
 DX:{plate:'ulita-poklad',layers:[[747,257],[994,316],[817,408]],pick:'tip',rock:'gem'},
 N01:{plate:'relief-volny',buried:'relief-zasut',layers:[[373,273],[515,224],[734,138],[794,335],[590,482],[417,427],[819,490]],
  seams:[
    [[258,89],[465,89],[465,202],[450,255],[495,322],[433,344],[354,323],[258,354]],
    [[465,89],[670,89],[668,147],[587,222],[578,307],[495,322],[450,255],[465,202]],
    [[670,89],[957,89],[957,240],[844,270],[748,248],[677,284],[578,307],[587,222],[668,147]],
    [[677,284],[748,248],[844,270],[957,240],[957,379],[855,422],[764,454],[648,420],[585,396]],
    [[433,344],[495,322],[578,307],[677,284],[585,396],[648,420],[683,476],[632,561],[492,561],[517,457]],
    [[258,354],[354,323],[433,344],[517,457],[492,561],[258,561]],
    [[648,420],[764,454],[855,422],[957,379],[957,561],[632,561],[683,476]]
  ],pick:'runeHammer',rock:'chip'},
 N05:{plate:'archiv-sklo',buried:'archiv-prach',layers:[[698,435],[802,393],[906,356],[797,468],[934,436],[719,536],[850,520]],
  seams:[
   [[657,463],[677,427],[710,407],[745,389],[723,453],[681,479],[659,481]],
   [[745,389],[785,359],[827,346],[851,351],[844,396],[805,422],[723,453]],
   [[851,351],[902,336],[939,356],[982,384],[969,402],[922,391],[844,396]],
   [[723,453],[805,422],[844,396],[887,440],[847,483],[797,492],[738,502]],
   [[844,396],[922,391],[969,402],[958,440],[946,466],[917,483],[847,483],[887,440]],
   [[659,481],[681,479],[723,453],[738,502],[797,492],[809,554],[750,571],[676,555]],
   [[797,492],[847,483],[917,483],[884,519],[853,545],[809,554]]
  ],pick:'newPick',rock:'chip'},
 NX:{plate:'sklad-mericu',layers:[[758,437],[905,448],[1054,433]],pick:'runeHammer',rock:'pin'},
 N04:{plate:'lavice-cocka',layers:[[723,163],[910,251],[854,379],[681,313]],pick:'clamp',rock:'pin'},
 N06:{plate:'uzel-tma',layers:[[675,236],[761,338]],pick:'handLens',rock:'gem'},
 D01:{plate:'remesla-dole',layers:[[326,563],[536,562],[753,562],[960,561]],pick:'runeHammer',rock:'pin'},
 M01:{plate:'med-zaval',layers:[[722,325],[877,257],[994,398],[789,473],[953,329],[1034,484]],pick:'newPick',rock:'chip'},
 M02:{plate:'pumpa-sucha',layers:[[826,517],[1034,514]],pick:'newPick',rock:'chip'},
 M06:{plate:'struska',layers:[[734,375],[598,323],[640,219]],pick:'tip',rock:'slag'}
};
// Expose the drawing on the same wall, one physical fragment at a time.
// The door at its right stays filled until the entire pile has come down.
function uncover(s,g,plan){
 const c=g.c;
 for(const [i,points] of plan.seams.entries()){
  const gone=s.broken.includes(i),active=s.selected===i;
  const [x,y]=plan.layers[i];
  const k=clamp((s.t-s.pickTime)*2.65);
  if(gone){
   c.save();c.beginPath();
   for(const [u,v] of points)c.lineTo(u,v);
   c.closePath();c.clip();g.backdrop(plan.plate,.09);
   if(i===s.lastBlock&&k<1&&!s.reduced){
    c.globalAlpha=1-k*k;c.translate(0,79*k*k);g.backdrop(plan.buried,.09)
   }
   c.restore();continue
  }
  if(active||s.selected==null){
   const hover=g.hover==='rock-'+i||g.focus==='rock-'+i;
   const glow=active||hover;
   c.save();c.beginPath();
   for(const [u,v] of points)c.lineTo(u,v);
   c.closePath();c.lineWidth=glow?3:1.55;
   c.strokeStyle=glow?'#b8ffff':'#ffd88685';c.shadowBlur=glow?14:7;c.shadowColor=c.strokeStyle;
   c.stroke();c.restore();
   if(active){
    for(let n=0;n<s.value.length;n++){
     const [a,b]=points[Math.floor(n*points.length/3)];
     const px=x+(a-x)*.66,py=y+(b-y)*.66;
     const crack=[[x,y],[(x+px)*.5+8,(y+py)*.5-9],[px,py],[a,b]];
     g.line(crack,'#222032',5);g.line(crack,'#ffec99',2);
    }
   }
  }
 }
}
function brokenChunk(s){
 const picked=s.selected,broken=[...s.broken,picked];
 s.nextRound();
 s.lastBlock=picked;s.pickTime=s.t;s.broken=broken;
 if(s.id==='P01'&&broken.length===3){
  s.cordAt=s.t;s.fx('zvon',.37);s.speak('mine');
 }
 if(s.id==='P05'&&broken.length===3){s.loosenedAt=s.t;s.fx('roj',.17)}
}
function pickUp(s,i){
 if(s.selected!=null||s.broken.includes(i))return;
 if(['P01','P05'].includes(s.id)&&(i<3)!==(s.round<3))return;
 s.selected=i;s.badDigit=null;s.error=false;
 if(s.boards&&['P01','P05'].includes(s.id)){
  const current=s.boards.excavation?.current;
  if(current)s.value=Array(Math.floor(current.removed/pickPower)).fill(1);
  s.boards.mine({
   count:s.r.questions.length,
   onStroke(correct,total,quick){
    if(!correct){s.fail();return}
    s.error=false;s.pickTime=s.t;s.quickHit=quick;s.fx('kamen');if(quick)s.fx('odil',.1);
    s.value=Array(total).fill(1);
   },
   done:()=>brokenChunk(s),
   skip:()=>s.skipActive(),
   cancel(){s.value=[];s.selected=null;s.error=false}
  });
 }
}
export const rubble={
 images:['med-zaval','med-nalez','gasket','pumpa-sucha','lamp','struska','slag','tip','band','chodba-uzavrena','chodba-volna','bell','pulley','brouk-mezera','brouk-ven','stola-pred','stola-po','zaval-modry','uvolneno-modre','worker','newPick','chip','greenRock','math-parchment','math-answer-wood','crew'],
 initial:()=>({value:[],selected:null,broken:[],pickTime:-2,lastBlock:null,badDigit:null}),
 resume(s){const work=s.boards?.excavation;if(work?.current)pickUp(s,work.current.index)},
 hit(s,g,x,y,tolerance){
  if(s.id==='P01'||s.id==='P05')return galleryHit(s,g,x,y,tolerance);
  const basic=g.hit(x,y,tolerance);
  const plan=minePlans[s.id];
  if(s.selected!=null||!plan?.seams)return basic;
  // Accept the entire visible face, including the long, uneven tips of a slab.
  for(const [i,p]of plan.seams.entries()){
   if(s.broken.includes(i))continue;
   let inside=false;
   for(const [j,[u,v]]of p.entries()){
    const [a,b]=p[(j+1)%p.length];
    if((v>y)!==(b>y)&&x<u+(y-v)*(a-u)/(b-v))inside=!inside;
   }
   if(inside)return 'rock-'+i;
  }
  return basic
 },
 draw(s,g){
  const nest=s.id==='P05',opened=s.round>=3,below=minePlans[s.id],count=below?.layers.length??s.task.rounds.length;
  const tool=s.id==='N01'||s.id==='N05'||s.id==='D05'?(s.trip?.flags.has('K06')?'starPick':'tip'):below?.pick||'newPick';
  const base=g.host('mine'),math=g.host('math');
  const left=below?.layers[s.selected]?.[0]<602&&(below?.seams||s.id==='D01');
  const m=left?{...math,x:1280-math.x-22}:math;
  if(nest){
   workerAdit(s,g,false,true);
   if(s.selected==null||s.boards?.mining)return;
  }else if(s.id==='P01'){
   g.backdrop('chodba-volna');
   gallery(s,g,opened,true);
   if(s.selected==null||s.boards?.mining)return;
  }else{
  g.backdrop(below?.buried||below?.plate||(opened?'brouk-ven':s.round>=2?'brouk-mezera':'zaval-modry'),.09);
  if(below?.seams)uncover(s,g,below);
  if(s.id==='N05'){g.image('lamp',639,253,111,125);g.light(732,338,191,'#ffb550',.51)}
  if(s.id==='D06'||s.id==='DX'){g.image('lamp',623,443,95,108);g.light(625,434,138,'#ffb855',.5+.09*Math.sin(g.t*5))}
  if(s.id==='NX')g.image('scrollCase',916-s.round*79,587,385,490,{base:true});
  if(s.id==='N04')g.image('lensSeat',690,430,168,88);
  if(s.id==='N04')for(const [x,y]of [[810,421],[561,487]])g.image('clamp',x,y,85,116);
  if(s.id==='D01'){
   const bars=s.broken.length;
   if(bars){g.c.save();g.c.beginPath();g.c.rect(185,396,[0,253,482,706,928][bars],210);g.c.clip();g.backdrop('remesla-nahore',.09);g.c.restore()}
   for(const [j,key]of ['serviceWheel','runeHammer','handLens'].entries())g.image(key,(left?171:678)+j*145,397,96,98,{glow:s.value.length===j?19:0,opacity:s.value.length>=j?1:.5});
  }
  if(s.id==='M02')g.image('gasket',397,443,151,154);
  for(let i=0;i<count;i++){
   const [dx,dy]=(below?.layers||pile)[i],x=base.x+dx-841,y=base.y+dy-318;
   const u=clamp((s.t-s.pickTime)*2.1);
   if(s.broken.includes(i)){
    if(s.lastBlock===i)g.flecks(x,y,s.t-s.pickTime);
    continue
   }
   const ready=below?s.id==='M06'||s.id==='D01'?i===s.round:s.id==='M01'?(i<3)!==opened:true:(i<3)!==opened,active=i===s.selected;
   if(!ready&&s.id!=='M06'&&s.id!=='D01')continue;
   const asset=below?.rock||(nest||i<3?'chip':'greenRock');
   const strength=active?s.value.length:0;
   if(active||ready&&s.selected==null)g.light(x,y,below?.seams?64:121,active?'#74ffef':'#ffc45c',below?.seams?.51:active?.99:.56);
   const size=asset==='pin'?102:['N06','DX','D06'].includes(s.id)?99:167;
   if(!below?.seams&&s.id!=='D01')g.image(asset,x,y,size-strength*9,size*.94-strength*7,{opacity:1,glow:active?16:0});
   if(ready&&(s.selected==null||active))g.button('rock-'+i,(s.id==='D01'?'Převod ':s.id==='N04'||s.id==='NX'?'Svorník ':s.id==='N06'?'Plocha čočky ':'Kámen ')+(i+1),x,y,below?.seams?88:nest?141:102,below?.seams?74:nest?102:132);
   if(active&&s.quickHit&&!s.reduced)g.flecks(x,y,s.t-s.pickTime,true);
   if(active)g.image(tool,x+70,y-69,127,127,{angle:Math.sin(u*Math.PI)*-1.11});
  }
  if(opened&&nest)g.light(356,542,89,'#84bae6',.23);
  if(s.selected==null){
   const leftX=s.id==='N01'?159:s.id==='D01'?240:362;
   g.image(tool,leftX,366,147,147,{angle:-.28+Math.sin(g.t*3)*.07,glow:14});
   if(s.id!=='N01')g.words('→',leftX+116,371,60);
   if(s.id!=='D01')for(let i=0;i<s.round;i++)g.image(below?.rock||(i<3||nest?'chip':'greenRock'),215+i*73,135,72);
   return
  }
  if(s.boards?.mining)return;
  }
  const q=s.r.questions[s.value.length];
  g.image('math-parchment',m.x+15,m.y,591,351);
  for(let k=0;k<4;k++)g.dot(m.x+15+(k-1.5)*39,m.y-83,12,k<s.value.length?'#62f3b3':'#342616','#eac477',2);
  g.words(q.operand1+'  '+(q.operator==='-'?'−':'+')+'  '+q.operand2,m.x+12,m.y-4,63,'#532d1a',0);
  const pool=new Set([q.answer]),deltas=[1,-1,2,-2,3,-3];
  for(const k of deltas){if(pool.size>=4)break;const n=q.answer+k;if(n>=0&&n<=(s.r.profile??s.task.profile).max)pool.add(n)}
  const nums=[...pool];nums.unshift(...nums.splice((s.round*7+q.operand1+s.task.seed)%4));
  for(const [i,n] of nums.entries()){
   const x=m.x+10+(i%2-.5)*208,y=m.y+199+Math.floor(i/2)*113;
   g.image('math-answer-wood',x,y,203,104,{glow:g.hover==='answer-'+n?11:0});
   g.words(n,x,y+1,49,s.badDigit===n?'#b52818':'#42210f',0);g.button('answer-'+n,'Výsledek '+n,x,y,191,99)
  }
  if(s.pair)g.turn(s.r.ownerId,'mineTurn');
 },
 press(s,id){
  if(id.startsWith('rock-')&&s.value.length===0){pickUp(s,+id.slice(5));return}
  if(!id.startsWith('answer-')||s.selected==null)return;
  const n=+id.slice(7),values=[...s.value,n],test=inspectRound(s.task,s.round,values);
  if(test.mismatches?.length){s.badDigit=n;s.fail();return}
  s.error=false;s.badDigit=null;s.pickTime=s.t;s.fx('kamen');
  if(!test.correct){s.value=values;return}
  brokenChunk(s);
 }
};
