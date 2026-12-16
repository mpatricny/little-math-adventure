// Reuse the three combat dock pictures. The fox casts from her physical
// position on the rock, so a change of turn also changes the source.
import {moves,moveState,activeActor} from './liska.js';
import {clamp,mix} from './atelier.js';
const tone={shield:'#6be6ff',heal:'#76ffb5',strike:'#ffce7e'};
const label={shield:'Štít',heal:'Léčení',strike:'Zásah'};
export const combatIcons=['tame-heart',...moves.map(move=>'guild-'+move)];
function shield(g,x,y,w,k){
 const c=g.c;
 c.save();c.globalAlpha*=k;
 g.light(x,y,w*.9,tone.shield,.62);
 c.strokeStyle='#cfffff';c.shadowColor=tone.shield;c.shadowBlur=10;c.lineWidth=3.5;
 c.beginPath();c.arc(x,y,w,-2,1.97);c.stroke();
 g.image('guild-shield',x+w*.82,y-39,w,w);
 c.restore();
}
export function flash(s,g,a,i,x,fx,y,tx,ty,dt){
 const owner=a.index===i;
 const effect=a.spell?.index===i?a.spell:null;
 const guard=owner&&a.book.snapshot().owners[i?'B':'A'].shieldRemaining>0;
 if(guard||owner&&a.last?.protected&&dt<.88)shield(g,x,y-46,60,guard?.92:1-clamp((dt-.5)/.43));
 if(owner&&dt>.23&&dt<.84&&a.last?.lost)g.light(x,y-38,67,'#ff5532',Math.sin((dt-.23)*5)*.8);
 if(!effect||s.t-effect.at>.88)return;
 const t=clamp((s.t-effect.at)/.86);
 const end=effect.move==='strike'?[tx,ty]:[x,y-61];
 const tint=tone[effect.move];
 const p=clamp(t/.6);
 const xx=mix(fx,end[0],p),yy=mix(y-50,end[1],p)-79*Math.sin(p*Math.PI);
 g.light(xx,yy,57,tint,Math.sin(t*Math.PI));
 if(t<.68&&(effect.move!=='shield'||t<.42))g.image('guild-'+effect.move,xx,yy,51,51,{glow:11});
 if(t>.55)g.flecks(...end,(t-.55)*1.5);
}
export function dock(s,g,a,small){
 const h=g.host(s.id==='D08'?'guardianHearts':small?'echoHearts':'nestHearts');
 const p=activeActor(a),size=h.width/p.maxHp;
 for(let i=0;i<p.maxHp;i++){
  const x=h.x+(i-(p.maxHp-1)/2)*size;
  if(i>=p.hp){g.dot(x,h.y,size*.36,'#120d1dbb','#eec396')}
  g.image('tame-heart',x,h.y,size,h.height,{opacity:i<p.hp?1:.27});
 }
 const state=moveState(a),host=g.host(s.id==='D03'?'bridgeMoves':'echoMoves');
 const list=moves.filter(k=>state[k].unlocked);
 for(const [i,k] of list.entries()){
  const x=host.x+(i-(list.length-1)/2)*host.width/3,y=host.y,size=host.height;
  const id='magic-'+k,was=state[k].used,enabled=!state[k].disabledReason;
  const hot=enabled&&[g.hover,g.down,g.focus].includes(id);
  const shift=hot?(g.down===id?4:-4):0;
  if(enabled)g.light(x,y,size*.87,tone[k],hot?.76:.33+.12*Math.sin(5*g.t+i));
  g.image('guild-'+k,x,y+shift,size,size,{opacity:enabled?1:.57,glow:hot?10:0});
  if(was)g.words('✓',x+size*.28,y+size*.25,39,'#8effd5',6);
  if(enabled)g.button(id,label[k],x,y,size,size);
 }
}
