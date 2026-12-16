import {shotFrame,shotPath} from './shot-motion.js';
export const PI=Math.PI, clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n)),mix=(a,b,u)=>a+(b-a)*u;
export function ease(u){u=clamp(u);return u*u*(3-2*u)}
export function shade(c,y,h,a,b){
 const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);
 c.fillStyle=g;c.fillRect(0,y,1280,h);
}
export function shadow(c,x,y,w,h=w*.18,color='#21101b61'){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fill();
}
export function label(c,v,x,y,s=42,color='#fff7d3',outline='#351b14'){
 c.save();c.textAlign='center';c.textBaseline='middle';c.font='bold '+s+'px Arial';
 c.lineJoin='round';c.lineWidth=s*.135;c.strokeStyle=outline;c.fillStyle=color;
 if(outline)c.strokeText(v,x,y+1);c.fillText(v,x,y+1);c.restore();
}
export function star(c,x,y,s,color='#fff9b7'){
 c.save();c.translate(x,y);c.fillStyle=color;c.beginPath();
 for(let i=0;i<4;i++){c.rotate(PI/2);c.lineTo(0,-s);c.quadraticCurveTo(s*.1,-s*.1,s,0)}
 c.fill();c.restore();
}
export function cue(c,api,x,y,t,rot=0,hint=false){
 const r=api.reduced?0:t;
 c.save();c.translate(x,y);c.rotate(rot);
 const pulse=3*Math.sin(r*4.5);
 api.glow(0,0,hint?72:38,'#ffb319',.37+.04*pulse);
 c.translate(0,pulse*1.6);c.scale(hint?1.18:1,hint?1.18:1);
 const g=c.createLinearGradient(0,-12,0,21);g.addColorStop(0,'#fffada');g.addColorStop(.58,'#ffd353');g.addColorStop(1,'#e5821f');
 c.lineJoin='round';c.shadowColor='#080a11b0';c.shadowBlur=6;c.shadowOffsetY=3;
 c.beginPath();c.moveTo(-20,-12);c.lineTo(0,-4);c.lineTo(20,-12);c.lineTo(20,-1);c.lineTo(0,16);c.lineTo(-20,-1);c.closePath();
 c.lineWidth=5;c.strokeStyle='#4d2915';c.stroke();c.shadowColor='transparent';c.fillStyle=g;c.fill();
 c.restore();
}
export function base(api,key,x,y,h,flip=false,angle=0){
 const a=api.art[key];api.sprite(key,x,y-h/2,h*a.width/a.height,h,angle,flip);
}
export function sparkles(c,t,y0=0,count=62){
 for(let i=1;i<=count;i++){
  const x=(i*349.36)%1275,y=y0+(i*137.21)%(717-y0),a=Math.sin(1.7*t+i*i*.77);
  if(a>.44){c.globalAlpha=a*.68;star(c,x,y,(a-.44)*11,'#ddffff')}
 }
 c.globalAlpha=1;
}
// Sample the surface as material. Offset narrow horizontal bands according to depth.
export function water(c,api,t,y=0,overhead=false){
 const im=api.art[overhead?'deep':'water'],depth=720-y;
 shade(c,y,depth,overhead?'#068aa5':'#3ccfe0','#03598a');
 const stride=overhead?160:154;
 for(let j=0;j<depth;j+=4){
  const k=Math.floor(j/stride),z=j%stride;
  const strip=Math.min(4,depth-j,stride-z);
  const sx=136+(overhead?3:12)*Math.sin(t*.72+j*.07)+6*Math.sin(t*.8+j*.051);
  const sy=5+((k%2?stride-z-strip:z)/stride)*(im.height-12);
  c.save();
  if(k%2){c.translate(0,y+j+strip);c.scale(1,-1)}
  c.drawImage(im,sx,sy,1400,(im.height-12)*strip/stride,0,k%2?0:y+j,1280,strip+.4);
  c.restore();
  if(strip<4&&j+strip<depth)j-=4-strip;
 }
 shade(c,y,depth,overhead?'#00255944':'#e2ffff35','#00436f39');
 sparkles(c,t,y,overhead?96:62);
}
export function rings(c,x,y,t,w=90,wide=false){
 c.save();c.lineWidth=2;
 for(let i=0;i<3;i++){
  const a=(i/3+t*.6)%1;
  c.strokeStyle='rgba(224,255,255,'+.65*(1-a)+')';
  c.beginPath();c.ellipse(x,y,(.63+a*.6)*w,(wide?.81:.137)*(.6+a)*w,0,0,2*PI);c.stroke();
 }c.restore();
}
export function flame(c,api,x,y,t,r=1){
 api.glow(x,y,r*(61+Math.sin(t*7)*4),'#fe8c14',.52);
 for(let i=0;i<10;i++){let p=(t*1.19+i*.755)%1;
  shadow(c,x+Math.sin(7*t+2*i)*r*(9-p*5),y-23*p*r,(7-p*5)*r,(11-p*8)*r,i%3?'#ffe994bc':'#ff9220bf')
 }
}
function ground(c,api,y,key,poly){
 c.save();
 if(poly){c.beginPath();for(const [x,v] of poly)c.lineTo(x,v);c.closePath();c.clip()}
 c.fillStyle='#ab8160';c.fillRect(0,y,1280,730-y);
 const im=api.art[key],h=722-y;
 // Horizontal terrain textures have generous bleed on both sides.
 const s=Math.max(1280/(im.width-12),h/(im.height-10));
 c.drawImage(im,6,5,im.width-12,im.height-10,(1280-(im.width-12)*s)/2,y,(im.width-12)*s,(im.height-10)*s);
 shade(c,y,h,'#4c30274d','#ffcb7210');shade(c,635,85,'#110e2600','#16112373');c.restore();
}
function sky(c,api,t,id){
 const high=['pass','gate','return','ledge'].includes(id);
 const sunset=id==='return';
 shade(c,0,720,sunset?'#656cc5':high?'#175ccd':'#238de5',sunset?'#ffcd72':'#e4fffc');
 shade(c,45,380,'#eefbff00',sunset?'#ffb967db':'#e3faffc9');
 const sun=sunset?225:435;
 api.glow(sun,128,265,sunset?'#ffb151':'#e7faff',.51);
 for(const [x,y,h,r] of [[-60,128,202,5],[397,49,143,6],[786,84,175,4],[1198,43,275,6],[1220,242,160,2],[440,175,148,4]]){
  c.globalAlpha=sunset?.48:.93;base(api,'cloud',((x+t*r+254)%1788)-254,y+h*.54,h,x<500)
 }
 c.globalAlpha=1;
 if(['gorge','fork','ascent','ledge'].includes(id)){
  // Each of these panoramas already has its own complete horizon.
  if(id==='ledge')base(api,'alps',639,570,432,true);
  else if(id==='ascent')base(api,'hills',512,558,366);
  else base(api,'gorge',584,580,481);
  shade(c,188,371,'#d7f0ff00','#d7ecff46');
 }else{
  const long=id==='pier'||id==='landing',alt=high?330:long?338:303;
  const a=api.art.alps,w=long?1780:2020,h=w*a.height/a.width;
  base(api,'alps',id==='pier'?504:high?416:645,alt,h,id==='pass');
  shade(c,alt-h,Math.ceil(h)+2,'#b4e6ff00',sunset?'#f0a285ab':'#b0e4fa90');
  base(api,'hills',long?672:530,long?374:403,long?235:274,id==='pier'||high);
  if(!long){
   base(api,'gorge',655,id==='pass'?599:553,id==='pass'?359:316);
   shade(c,205,311,'#e3edff00',sunset?'#ffc09180':'#ecedfa2a');
  }
 }
 for(let i=0;i<7;i++){
  const x=1280-((t*18+i*24+386)%1330),y=134+Math.sin(i*2.7)*16+i*4+10*Math.sin(t*.6+i*.6);
  const v=3.7*Math.sin(t*4.5+i);c.strokeStyle='#254970ab';c.lineWidth=1.6;c.beginPath();c.moveTo(x-6,y-v);c.quadraticCurveTo(x-2,y-v,x,y);c.quadraticCurveTo(x+2,y-v,x+6,y-v);c.stroke();
 }
}
// Footfalls and near parapets are anchored in the same original stone artwork.
const stairs=shotFrame({width:423,height:365},{height:620,cx:737,cy:322});
export const climb=shotPath(stairs,[
 [-54,346,40],[91,346,40],[132,293,37],[162,249,33],[275,213,30],
 [303,199,29],[204,163,27],[235,147,25],[352,110,22],[376,99,21],
 [274,64,18],[300,56,17],[337,35,16]
]);
// Occlude only the actors. Redrawing a translucent wall on top leaks silhouettes.
// Adjacent flights overlap in projection. Only the walls on this side of
// each walker cover them, so an upper wall never cuts into the lower flight.
const rails=[
 [[124,365],[136,337],[145,329],[151,315],[155,311],[156,279],[161,278],[161,273],[175,265],[188,273],[189,278],[195,280],[196,298],[209,304],[218,365]],
 [[179,239],[288,212],[299,207],[303,197],[304,188],[303,179],[315,172],[327,179],[331,224],[185,267]],
 [[174,151],[182,160],[191,163],[244,175],[244,163],[254,158],[265,163],[265,181],[300,189],[303,179],[315,172],[327,179],[328,228],[178,228]],
 [[248,131],[299,118],[300,108],[309,102],[319,108],[320,117],[373,104],[375,88],[386,77],[394,83],[398,164],[248,164]],
 [[250,56],[280,67],[281,61],[289,56],[297,61],[297,71],[325,78],[326,70],[334,64],[342,70],[342,82],[375,91],[380,133],[250,133]]
];
export function parapet(c,position=climb.end){
 const last=position>=climb.times[9]?4:position>=climb.times[6]?3:position>=climb.times[5]?2:1;
 for(let i=0;i<=last;i++)stairs.clip(c,rails[i],true);
}
export const signal=stairs.point([254,169]);
export function lantern(c,api,t){
 const [x,y]=signal;
 api.glow(x,y,36,'#ff912b',.64+.07*Math.sin(t*5));
 c.fillStyle='#ffe593';c.fillRect(x-5,y-3,3,7);c.fillRect(x+2,y-3,3,7);
 api.glow(x,y,14,'#ffc844',.68);
}
export const seam=[[934,525],[962,551],[989,508],[1023,490],[1049,537],[1084,515]];
function shelf(c,api,flip=false){
 // Keep the sharp walking surface independent of the cliff face below it.
 c.save();c.beginPath();c.rect(0,645,1280,75);c.clip();
 base(api,'cliff',640,987,524,flip);
 c.restore();
 c.drawImage(api.art.pave,15,12,1640,138,0,538,1280,108);
 shade(c,538,108,'#5d383186','#58322e31');
 shade(c,637,83,'#3d213200','#1715314f');
}
export function landscape(c,api,t,id,mined=0){
 const put=(...args)=>base(api,...args);
 const trees=(x,y,n,h)=>{for(let i=0;i<n;i++)put(i%2?'firs':'pine',x+69*i,y+9*Math.sin(i),h*(1+.25*Math.sin(i*1.5)),i%2===0,.009*Math.sin(t*.7+i))};
 const baked=id==='gate'||id==='return';
 if(id==='city'||id==='mine'||id==='guardian'){
  const town=id==='city';
  api.sprite(town?'town':'grotto',640,360,1300,740);
  shade(c,0,720,'#06112937','#06133266');
  if(town){
   for(let i=0;i<10;i++)api.glow(774+i*29,184-i*9,45,'#ff8e25',.18+.08*Math.sin(2*t+i));
   put('arcade',412,584,208);
   for(const x of [300,990]){put('braze',x,542,101);flame(c,api,x,470,t,1.15)}
   ground(c,api,530,'pave');put('crag',-128,745,807);put('crag',1410,745,825,true);
  }else{
   put('roof',640,111,225);
   put('crag',11,610,720,true);put('crag',1168,667,779);
   put('cliffRock',1079,646,390,true);
   for(let i=5;i>=mined;i--){
    const [x,y]=seam[i];put('ore',x,y+34,80+13*(i%2),i%2===1,Math.sin(i*2)*.5);
   }
   put('support',155,575,436);put('lamp',247,270,173);
   api.glow(245,221,94,'#ffaa30',.38+.08*Math.sin(t*4));
   ground(c,api,538,'grit');shade(c,523,196,'#242f5d80','#09152996');
   for(const [x,y,h]of [[112,591,115],[1199,593,98],[875,561,63]])put('mushroom',x,y,h);
   for(let i=mined;i<6;i++){const a=Math.sin(t*2+i*14);if(a>.42)star(c,seam[i][0]+11,seam[i][1]-22,a*10,'#c3ffff')}
  }
  return;
 }
 sky(c,api,t,id);
 if(id==='pier'||id==='landing'){
  const left=id==='pier';
  water(c,api,t,365);
  for(let i=0;i<5;i++){
   const k=left?i:4-i;
   for(let j=0;j<12;j++){
    const px=272*i+j*23;
    c.globalAlpha=.66;put((j+i)%2?'firs':'pine',px,366,24+Math.abs(2-k)*13+20*Math.sin(i+3.5*j));
   }c.globalAlpha=1;
  }
  if(left){
   put('bank',74,529,212);trees(-17,493,5,294);
   put('bank',308,557,142);
   put('bank',225,576,142);put('cottage',117,531,263);put('cottage',340,520,201);
   put('bank',1187,401,102);trees(1150,381,3,118);
   put('bank',161,772,257);put('cliffRock',244,862,317);
   ground(c,api,516,'pave',[[0,516],[482,516],[300,721],[0,721]]);
   put('jetty',574,636,164);
   put('post',429,547,175);api.glow(450,418,48,'#ffb333',.39);
   put('bank',391,682,109);put('bank',319,780,149,true);put('violets',262,761,125);
  }else{
   trees(887,479,7,253);put('bank',1053,581,248);
   put('trail',1033,578,440);
   put('bank',883,772,336);put('jetty',500,633,154);
   ground(c,api,519,'grit',[[602,519],[1280,519],[1280,721],[737,721]]);
   put('post',638,532,152,true);put('bank',675,685,105,true);put('bank',748,764,116);
   put('pine',1279,564,436,true);
  }
 }else if(baked){
  for(const [x,y,h] of [[1220,540,1000],[990,572,803],[642,533,640],[436,532,383]])put('cliffRock',x,y,h);
  put('bank',456,535,109);put('bank',1128,544,155,true);
  trees(-29,518,3,186);put('bank',185,556,119);
  ground(c,api,512,'pave');
 }else{
  const path=id==='pass',dry=id==='gorge'||id==='fork';
  if(dry){
   put('cliffRock',-78,572,705,true);put('cliffRock',1278,566,605);
   put('stairs',1082,563,357);
   shelf(c,api);
   put('bank',128,554,163);put('bank',290,560,99,true);
   put('bank',498,547,55,true);put('bank',783,550,74);
   put('bank',1260,575,133,true);put('fern',1144,565,47);
  }else if(path){
   put('cliffRock',1336,592,799);api.sprite('stairs',stairs.cx,stairs.cy,stairs.width,stairs.height);
   trees(-82,596,5,260);put('bank',58,637,190);put('bank',1264,640,207);
  }else if(id==='ascent'){
   trees(11,552,12,226);trees(867,550,7,313);
   put('trail',1004,577,458);put('bank',431,562,140);
   put('pine',87,550,475);put('pine',1250,560,334,true);
   ground(c,api,540,'grit');
   put('fern',368,565,53);put('violets',589,562,45);put('bank',1150,600,108);
  }else{
   put('cliffRock',-161,570,499,true);put('cliffRock',1228,571,818);
   shelf(c,api,true);
   put('bank',926,558,115);put('bank',70,553,159);
   put('arch',1066,573,283);put('post',1249,574,188,true);
   api.glow(1222,444,53,'#ffb333',.42+.1*Math.sin(t*4));
   put('bank',377,551,68);put('fern',304,557,65);
   put('ore',950,570,43);put('ore',920,571,31,true);
  }
  if(path){
   for(let i=0;i<3;i++)put('bank',42+i*163,602,84+17*Math.sin(i*17),i%2===1);
   ground(c,api,585,'grit');
   put('bank',132,610,105);put('fern',1144,565,47);
  }
 }
 if(id==='return')shade(c,0,720,'#ff5b312b','#ffaa3914');
}
export function border(c,api,t,id){
 const dark=['mine','guardian','city'].includes(id);
 if(!dark){
  if(id==='ascent'){
   for(const [x,h] of [[169,122],[350,101],[707,67],[1018,126],[1218,177]]){
    base(api,'bank',x,658+h*.84,h,x>600);
    base(api,x%2?'fern':'violets',x+43,666+h*.65,h*.78,x>600,.012*Math.cos(t+x));
   }
  }
  const l=id!=='landing',r=id!=='pier';
  for(const [x,k] of [[-10,l],[1290,r]])if(k){
   base(api,'bank',x,784,180,x>0);
   base(api,x>0?'fern':'violets',x+(x>0?-56:68),765,159,x>0,.015*Math.cos(t));
  }
  if(id==='ascent'||id==='pier'||id==='landing')base(api,'oak',l?62:1219,177,278,!l,.009*Math.sin(t*.71));
  for(let i=0;i<22;i++){
   const x=(i*237+t*(9+i%3)*1.5)%1310,y=450+Math.sin(t*.82+i)*34+(i*99%247);
   shadow(c,x,y,1.8,1.8,'#fff9c295');
  }
 }else{
  for(const x of [18,1244])base(api,'crystal',x,789,167,x>600);
  for(let i=0;i<38;i++){
   const x=i*347%1280+Math.cos(t+i)*11,y=720-(i*137+t*14)%720;shadow(c,x,y,1.6,1.6,'#ffe18288');
  }
 }
 const v=c.createRadialGradient(640,307,371,640,322,788);
 v.addColorStop(0,'#080f2800');v.addColorStop(1,'#070d244f');c.fillStyle=v;c.fillRect(0,0,1280,720);
}
