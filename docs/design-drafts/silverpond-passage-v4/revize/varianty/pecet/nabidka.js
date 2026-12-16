import {ease,mix} from '../../../patro/atelier.js';
import {openPlate} from './deska.js';
import {exchangeFor} from './smena.js';

const gear=['sword','shield'];
const label=(owner,kind)=>[owner===1?'Slunce':'Měsíc',kind==='sword'?'meč':'štít','+1'].join(' ');
const slotId=(pair,owner,kind)=>(!pair?'solo':owner===1?'left':'right')+(kind==='sword'?'Sword':'Shield');
const equipment=gear.flatMap(kind=>['depth','amber','star','iron'].map(name=>kind+'-'+name));
export const tradeArt=['tile','scarab','guild-lock',...equipment];

// The four two-player slots have independent hit areas under the matching
// portraits. One tap chooses both a player and an item, with no default owner.
function choice(g,slot,player,kind,s){
 const {x,y,width:w,height:h}=g.host(slot);
 const {owner,offers}=player;
 const active=!s.pending&&player.available[kind]&&!s.receipt;
 const paid=s.receipt?.owner===owner&&s.receipt.kind===kind;
 const hot=active&&(g.hover===slot||g.focus===slot),press=active&&g.down===slot;
 const elapsed=paid?g.t-s.at:0;
 const t=g.quiet?0:g.t;
 const step=press?5:hot?-6:0,cy=y+step;
 const offer=offers[kind],next=paid?offer?.item:offer?.next;
 const target={x,y:cy-h*(s.shop?.116:.225)};
 const item=next||offer?.item;
 if(active||paid)g.light(x,target.y,w*.84,paid?'#70fff2':'#ffb44d',hot?.7:.35+.08*Math.sin(t*4));
 const size=Math.min(h*(s.shop?.445:.55),w*.94);
 if(item)g.image(item.key,x,cy-h*(s.shop?.116:.225),size,size,{opacity:active||paid?1:.53,glow:hot||paid?18:6});
 const yPower=cy+h*.13;
 g.plaque(x,yPower,w*.92,53,paid?'#72efe9':hot?'#ffdb85':'#b5864b','#131e28ed',15);
 if(next){
  g.words(String(next.power-1),x-w*.29,yPower,33,'#f2e5c4');
  g.words('→',x,yPower,34,'#eac484');
  g.words(String(next.power),x+w*.29,yPower,38,paid?'#79ffec':'#fff4bf');
 }else if(item)g.words(String(item.power),x,yPower,33,'#eee0cc');
 if(active){
  g.words('+1',x,cy+h*.36,49,hot?'#fff5b3':'#f9d689');
  g.button(slot,label(owner,kind),x,y,w,h);
 }else if(paid&&elapsed>=s.travel){
  if(!g.quiet)g.flecks(target.x,target.y,elapsed-s.travel);
  g.words('+1',x,cy+h*.36,53,'#79ffec');
 }else if(!s.receipt&&!s.pending){
  g.image('guild-lock',x,cy+h*.36,52);
 }
 return target;
}
function drawTrade(g,s){
 const {shop,pair,data,receipt}=s;
 const t=g.quiet?0:g.t;
 if(shop){
  g.backdrop('shopTop',.09);
  const arm=g.host('deskClerk');
  const h=g.host('deskLamp'),c=g.c;
  g.light(h.x,h.y,h.width,'#ffb03d',.25+.07*Math.sin(t*2.7));
  c.save();c.beginPath();c.rect(0,0,c.canvas.width,arm.counter);c.clip();
  g.image('armorer',arm.x,arm.y,arm.width,arm.height,{base:true,angle:.012*Math.sin(2*t)});
  c.restore();
 }else{
  g.backdrop('kovarna-vrstva',.14);
  const lamp=g.host('leftSword');
  g.light(lamp.x-lamp.width*.75,lamp.y-lamp.height*.53,lamp.width,'#ff630c',.4+.07*Math.sin(4*t));
 }
 const coin=g.host(pair||shop?'duoToken':'soloToken');
 const previews=[];
 let end;
 for(const p of data.players){
  const first=p.owner===1;
  const badge=pair?first?'duoA':'duoB':shop?'deskA':'soloA';
  const face=g.host(badge);
  if(receipt?.owner===p.owner)g.light(face.x,face.y,face.width,'#7bfff3',.66);
  g.turn(first?'A':'B',badge);
  for(const kind of gear){
   const slot=slotId(pair,p.owner,kind);
   const target=choice(g,slot,p,kind,s);
   if(receipt?.owner===p.owner&&receipt.kind===kind)end=target;
   if(p.available[kind])previews.push({slot,...target});
  }
 }
 if(!receipt){
  const y=coin.y+3*Math.sin(t*2.7);
  g.light(coin.x,y,coin.width,'#ffc347',.54+.1*Math.sin(t*4));
  g.image('scarab',coin.x,y,coin.width,coin.height,{angle:.045*Math.sin(t*2),glow:13});
  if(!s.pending){
   if(previews.length&&!g.quiet){
    const cycle=t/1.36,j=Math.floor(cycle),a=cycle-j;
    const dest=previews.find(p=>p.slot===g.hover||p.slot===g.focus)??previews[j%previews.length];
    const px=mix(coin.x,dest.x,ease(a)),py=mix(y,dest.y,ease(a))-Math.sin(a*Math.PI)*42;
    g.light(px,py,27,'#ffe798',.76*Math.sin(a*Math.PI));
    g.light(dest.x,dest.y,48,'#ffcd66',ease((a-.6)*2.5)*.8);
   }
   const back=g.host('sealReturn');
   g.button('later','Nechat na později',back.x,back.y,back.width,back.height,'↶');
  }
  if(s.error)g.words('×',coin.x,coin.y+coin.height*.59,49,'#ff9981');
  return;
 }
 const age=g.t-s.at;
 if(end&&age<s.travel){
  const a=ease(age/s.travel),x=mix(coin.x,end.x,a),y=mix(coin.y,end.y,a)-Math.sin(Math.PI*a)*114;
  g.light(x,y,coin.width*.74,'#ffd267',.83);
  g.image('scarab',x,y,coin.width*(1-a*.79),coin.height*(1-a*.79),{angle:a*Math.PI*2});
 }else{
  const done=g.host('sealConfirm');
  g.button('accept','Hotovo',done.x,done.y,done.width,done.height,'✓','good');
  if(!s.delivered){s.delivered=true;s.fx('odil',.2)}
 }
}

// Only a deliberate request at the armourer can open this offer.
// A dismissed offer leaves the seal intact. Only the portal mutates the kit.
export function openSealTrade(options){
 const {host,stage,pair,room='K02',fx=()=>{},onEvent,onExit}=options;
 const exchange=exchangeFor(options),shop=room==='K02';
 const s={pair,shop,fx,data:exchange.read(),pending:false};
 let plate,closed=false;
 function close(outcome,reason){
  if(closed)return false;
  closed=true;plate?.dispose();
  if(outcome)onExit?.({outcome,owner:s.receipt?.owner,kind:s.receipt?.kind,...(reason&&{reason})});
  return true;
 }
 function status(phase){
  onEvent?.({type:'state',screen:'seal-trade',phase,owner:s.receipt?.owner,kind:s.receipt?.kind});
 }
 const api={
  pause:value=>plate?.pause(value),
  dispose:()=>close(),
  skip:()=>!s.pending&&close(s.receipt?'finished':'skipped')
 };
 function unavailable(result){
  // Another tab may already have completed this exact trade. Reopening
  // a retry dialog cannot restore the spent seal or yield a second upgrade.
  if(result.claimed){s.receipt=result;close('finished','claimed')}
  else if(result.reason==='missing')close('skipped','missing');
  else close('error',result.reason||'unavailable');
 }
 if(s.data.reason||s.data.claimed){
  queueMicrotask(()=>unavailable(s.data));
  return api;
 }
 async function press(g,id){
  if(s.pending||closed)return;
  if(id==='later'||id==='accept'){api.skip();return}
  if(s.receipt)return;
  for(const p of s.data.players)for(const kind of gear){
   if(id!==slotId(pair,p.owner,kind)||!p.available[kind])continue;
   s.pending=true;
   const result=await exchange.buy(p.owner,kind).catch(()=>({reason:'storage-error'}));
   if(closed)return;
   s.pending=false;
   if(result.ok){
    s.data=s.receipt=result;
    s.at=g.t;s.travel=g.quiet?0:.72;
    fx('kov',.17);status('upgraded');
   }else if(result.claimed||!result.players||result.reason==='storage-error'){
    unavailable(result);
   }else{
    s.data=result;s.error=true;
    fx('kamen',.12);status('unavailable');
   }
   return;
  }
 }
 plate=openPlate({host,stage,room,looks:options.looks,label:'Pečeť brouka',press,
  assets:[...tradeArt,...(shop?['shopTop','armorer']:['kovarna-vrstva'])],
  draw:g=>drawTrade(g,s),onError:()=>close('error','load-error')
 });
 status('choose');
 return api;
}
