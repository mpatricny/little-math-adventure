// Authored poses share a cell and baseline. Flyers use the four raised and
// folded wing poses; crawlers move across the surface and uncover real props.
import {ease,clamp,mix} from './atelier.js';
const types={
 N01:['warden'],N02:['moth','moth'],N03:['warden','warden'],N05:['spider'],
 N06:['warden','moth'],D02:['quartz'],D03:['shadow'],D04:['moth','moth'],
 D05:['scree'],D06:['cap','cap'],D07:['warden','quartz'],D08:['elder']
};
const row={scree:0,cap:1,warden:0,spider:1,shadow:2,moth:0,quartz:1};
export const lowerEncounters=Object.keys(types);
export function mob(g,type,x,y,h,action='idle',side=1,delta=0){
 const ground=!['moth','shadow'].includes(type),bird=type==='moth';
 const d=g.quiet?0:g.t+delta,passive=action==='sleep';
 const t=passive||g.quiet?0:d;
 const key=type==='cap'||type==='scree'?'deepCreatures':['quartz','moth'].includes(type)?'moths':'guards';
 const frames=bird?[0,1,0,2,3,2]:[0,0,0,0,1,1,1,0];
 const phase=bird?Math.floor(t*9):Math.floor(t*2.35);
 const n=passive?3:bird?frames[phase%6]:action==='surprise'?2:action==='step'?1:frames[phase%8];
 const cx=x+(bird?Math.sin(t*1.52)*18:0);
 const cy=y+(bird?17*Math.cos(t*2.25):ground?0:8*Math.cos(t*3));
 if(ground){
  const c=g.c;c.save();c.fillStyle='#0708158c';c.beginPath();c.ellipse(cx,cy,h*.33,h*.057,0,0,2*Math.PI);c.fill();c.restore();
 }
 if(bird)g.light(cx,cy,h*.68,'#63eaff',.17+Math.sin(d*3)*.06);
 g.image(key,cx,cy+(ground?h*(type==='warden'?.063:type==='spider'?.087:type==='cap'?.173:type==='scree'?.151:.091):0),h,h,{base:ground,flip:side,cut:[n*240,row[type]*240,240,240]});
}
export function enemyScene(s,g,fight=null){
 const pack=types[s.id];
 if(!pack||!g.getAsset('guards'))return;
 const [x,y,size]=g.builder.room.enemy;
 const finished=s.trip.flags.has(s.id);
 const quiet=finished||s.trip.calmed?.has(s.id);
 if(quiet&&s.id==='N03')return;
 const last=fight?.last,dt=last?s.t-last.when:100;
 const hit=last?.correct&&dt>=.31&&dt<.89;
 const attack=last?.echo&&dt>=.34&&dt<.82;

 if(s.id==='D08'){
  // One creature, three states of its grip. The centre of the web moves
  // from the eyes to the hands. The crystal itself is collected separately.
  const part=fight?Math.min(3,Math.floor(3*(1-fight.rest/fight.max))):quiet?3:0;
  if(fight&&fight.layer!==part){
   if(fight.layer!==undefined){s.fx('ozvena',.41);fight.shift=s.t}
   fight.layer=part;
  }
  const beat=quiet?.1:.5+.5*Math.sin(g.t*4.25);
  const target=[[639,127],[796,273],[639,351],[638,361]][part];
  const shade=part===3?'#7effea':'#db6eff';
  if(!quiet){
   for(const [j,[u,v]]of [[599,130],[682,130],[796,276],[639,351]].entries()){
    const done=part>(j<2?0:j-1);
    g.light(u,v,j<2?55:118,done?'#67ffce':shade,done?.29:.2+.4*beat);
   }
   if(attack){
    const from=target,to=[s.world.center,577],p=clamp((dt-.34)/.48);
    g.light(mix(from[0],to[0],p),mix(from[1],to[1],p),76,'#ca85ff',1)
   }
  }
  if(hit)g.light(...target,136,'#ffe689',.46);
  g.light(640,362,105+59*beat,'#7ffbfe',.28+beat*.4);
  if(fight){
   if(fight.shift!=null)g.flecks(...target,s.t-fight.shift,true);
   const p=g.host('phaseStones');
   for(let i=0;i<3;i++){
    const u=p.x+(i-1)*p.width/3,v=p.y;
    const c=i<part?'#61ffda':i===part?'#ffd482':'#735576';
    g.light(u,v,46,c,.61);g.dot(u,v,17,'#16263c',c,4);
    if(i<part)g.words('✓',u,v,21,c);
    else if(i===part)g.dot(u,v,7+beat*3,c);
   }
  }
  return target
 }
 const current=fight?Math.min(pack.length-1,Math.floor((1-fight.rest/fight.max)*pack.length)):0;
 let aim=[x,y-size*.5];
 for(const [i,type]of pack.entries()){
  const flier=type==='moth'||type==='shadow';
  const rest=quiet||i<current;
  const acted=i===current,active=!rest&&acted;
  const side=(i-(pack.length-1)/2)*(size*.85);
  const position=s.id==='D03'?[x,318-size*.46]:
   s.id==='N06'&&i===1?[x+59,264]:
   s.id==='N05'?[x+26*Math.sin(g.t*.69),y+46*Math.cos(g.t*.69)]:
   [x+side,y+(flier?(i?47:-33):0)];
  let [u,v]=position;
  if(s.id==='N05'&&!rest){
   g.line([[u-5,-2],[u,v-77]],'#f6f7ce9e',2.2);
  }
  if(rest){
   if(type==='shadow'||s.id==='N05')continue;
   if(s.id==='N01'){u=333;v=539}
   if(s.id==='D02'){u=352;v=585}
   if(s.id==='D04'){u=281+side;v=144}
   if(s.id==='D05'){u=423;v=543}
   if(s.id==='D06'){u=938+side;v=381}
   if(s.id==='D07'){u=(i?1092:203);v=602}
   if(s.id==='N02'){u=504+side;v=236}
   if(s.id==='N06'&&type==='warden'){u=940;v=568}
  }
  if(acted)aim=[u,v-(flier?0:size*.48)];
  if(active&&attack)u-=Math.sin(Math.PI*clamp((dt-.34)/.48))*48;
  if(active&&hit)u+=Math.sin(Math.PI*clamp((dt-.31)/.58))*22;
  const action=rest?'sleep':active&&hit?'surprise':active&&attack?'step':'idle';
  mob(g,type,u,v,size*(rest?.81:1),action,1,i*.37);
 }
 return aim;
}
// The very same footprints are visible while exploring and fighting.
export function mobTarget(s,g){
 if(s.id==='D08')return [640,118,191,134];
 const [x,y,h]=g.builder.room.enemy,n=types[s.id][0],fly=['moth','shadow'].includes(n);
 return [x,s.id==='D03'?259:y-(fly?0:h*.44),h*(types[s.id].length>1?1.82:1),fly?h*1.5:h];
}
