import {clamp,shadow,label} from './scenery.js';
export function random(seed){
 let x=seed|0;
 return n=>{x=(Math.imul(x,1664525)+1013904223)|0;return Math.floor((x>>>0)*n/4294967296)};
}
export function question(limit,index,seed,target){
 const rnd=random(seed+Math.imul(index+1, 0x68e31da4));
 rnd(1);rnd(1);
 const result=target??(1+rnd(limit));
 const sub=result<2||(result<limit&&rnd(5)<2);
 const b=1+rnd(sub?limit-result:result-1),a=sub?result+b:result-b;
 const distract=new Set([result]);
 for(const d of [rnd(2)?-1:1,1,-1,2,-2])if(distract.size<3&&result+d>=0&&result+d<=limit)distract.add(result+d);
 const values=[...distract];
 for(let i=2;i>=1;i--){const j=rnd(i+1);[values[i],values[j]]=[values[j],values[i]]}
 return {a,op:sub?'−':'+',b,values,result};
}
export function expression(c,q,x,y,answer=null){
 const ink='#412119';label(c,q.a,x-126,y,51,ink,null);label(c,q.op,x-66,y,51,ink,null);
 const gap=q.missing?-5:131;
 label(c,q.b,x+(q.missing?131:-5),y,51,ink,null);
 // Two full width bars, close to the visible height of the digits.
 c.fillStyle=ink;c.fillRect(x+38,y-15,44,10);c.fillRect(x+38,y+6,44,10);
 c.save();c.beginPath();c.roundRect(x+gap-32,y-30,65,60,8);
 if(answer===null){
  c.lineWidth=3;c.strokeStyle='#764820';c.setLineDash([6,5]);c.stroke();
 }else{
  c.fillStyle='#135955';c.fill();label(c,answer,x+gap,y,46,'#fffae8',null);
 }c.restore();
}
export function clues(c,q,x,y){
 // Show the quantities, crossing out only the part that leaves.
 c.save();
 const result=q.missing?q.b:q.result;
 const n=q.op==='+'?result:q.a;
 const w=17,cols=Math.min(n,10);
 c.translate(x-(cols-1)*w*.5,y-(n>10?8:0));
 for(let i=0;i<n;i++){
  const px=i%10*w,py=Math.floor(i/10)*17;
  shadow(c,px,py,7.3,7.3,'#562d21');
  shadow(c,px,py,5.6,5.6,i>=q.a?'#55cecc':'#ffe284');
  if(q.op==='−'&&i>=result){
   c.lineWidth=3;c.strokeStyle='#aa261b';c.beginPath();c.moveTo(px-6,py+6);c.lineTo(px+6,py-6);c.stroke();
  }
 }c.restore();
}
export const choices=[492,640,788],choiceY=259;
export function board(c,api,t,o){
 const {q,count,max,bad,good,help,icon}=o;
 const art=api.art.scroll;
 c.save();
 api.sprite('scroll',640,174,618,334);
 api.sprite(icon,556,80,56,49);
 label(c,count+' / '+max,663,79,31);
 expression(c,q,640,166,good?q.result:null);
 const p=api.pointer;
 choices.forEach((x,i)=>{
  const hovered=Math.abs(x-p.x)<69&&Math.abs(choiceY-p.y)<40;
  const isBad=bad===i,correct=good&&q.values[i]===q.result;
  const y=choiceY+(hovered&&p.down?2:hovered&&!good?-3:0);
  c.save();
  c.translate(x+(isBad?4*Math.sin(t*56):0),y);
  if(good&&!correct)c.globalAlpha=.66;
  api.sprite('wood',0,0,133,78);
  c.beginPath();c.roundRect(-62,-32,124,64,12);
  if(isBad||correct||hovered){
   c.lineWidth=4;c.strokeStyle=isBad?'#8a2525':correct?'#178870':'#ffeeb9';c.stroke();
   c.fillStyle=isBad?'#bf1c1c79':correct?'#17633fb3':'#fff79f29';c.fill();
  }
  label(c,q.values[i],0,0,45);
  if(correct||isBad)label(c,correct?'✓':'×',49,-24,31,correct?'#baffa3':'#ffd099');
  c.restore();
 });
 if(help)clues(c,q,640,315);
 c.restore();
}
