// Reusable wide shot of the canyon. Same assets, crop of the open tunnel,
// anchors and stone boundaries as Vystup (stopa.js, usti.js and quarry.js).
import {cuts,props} from './art/rozmery.js';

const imageURL=name=>new URL(name,import.meta.url);
export async function picture(src){
 const img=new Image();
 img.src=imageURL(src);
 await img.decode();
 return img;
}
const old=f=>'../../../../pribeh/'+f+'.webp';
export const sceneArt={};
let ready;
export function prepareGorge(){
 return ready??=(async()=>{
  const files={
    ...Object.fromEntries(cuts.map(({name})=>[name,'art/'+name+'.webp'])),
    mouth:old('vrstvy/mouth'),rail:old('vrstvy/rail'),sign:old('vrstvy/sign'),
    chip:old('soucastky/chip'),rubble:'art/rubble.png',inside:'art/inside.webp'
  };
  await Promise.all(Object.entries(files).map(async([key,file])=>{sceneArt[key]=await picture(file)}));
  sceneArt.back=cacheBackground();
  return sceneArt;
 })();
}
const clamp=v=>Math.max(0,Math.min(v,1));
function shape(c,path){
 c.beginPath();for(const [x,y] of path)c.lineTo(x,y);c.closePath();
}
const left=[[0,198],[99,196],[114,197],[128,203],[159,208],[167,190],[178,180],[242,156],[251,155]];
const across=[[207,102],[217,106],[231,117],[246,134],[251,155]];
const right=[[251,155],[266,156],[276,164],[279,179],[299,197],[318,198],[345,208],[375,199],[394,192],[405,195],[490,192]];
const mid=[[159,208],[150,225],[140,239],[141,250],[154,265],[169,291],[174,304]];
const arch=[[279,179],[294,189],[296,217],[291,225],[273,242],[249,283]];
const base=[[174,304],[201,289],[224,282],[241,281],[249,283],[268,293],[287,310],[304,276],[323,263],[339,259],[359,267],[397,287],[412,301],[414,283],[424,271],[437,271],[490,281]];
const rev=a=>a.slice().reverse();
export const stones=[
 {center:[155,135],needs:[],path:[[0,0],[207,0],...across,...rev(left)]},
 {center:[305,126],needs:[],path:[[207,0],[490,0],...rev(right),...rev(across)]},
 {center:[97,267],needs:[0],path:[...left.slice(0,5),...mid,[160,313],[134,328],[126,336],[110,324],[97,327],[81,319],[64,322],[43,339],[0,354]]},
 {center:[215,225],needs:[0,1],path:[...left.slice(4),...right.slice(1,3),...arch,...rev(base.slice(0,5)),...rev(mid)]},
 {center:[356,238],needs:[1],path:[...right.slice(3),...rev(base.slice(4)),...rev(arch)]},
 {center:[304,323],needs:[2,3,4],path:[[0,354],[43,339],[64,322],[81,319],[97,327],[110,324],[126,336],[134,328],[160,313],...base,[490,377],[0,377]]}
];

function placed(c,img,b){
 const w=b.width,h=w*img.height/img.width;
 c.drawImage(img,b.x-w/2,b.y-h,w,h);
}
function cacheBackground(){
 const a=sceneArt;
 const sheet=document.createElement('canvas');
 sheet.width=1632;sheet.height=918;
 const c=sheet.getContext('2d');c.scale(1.2,1.2);
 for(const {name,x,y,w,h} of cuts)c.drawImage(a[name],x,y,w,h);
 // A smaller timber opening is already painted into the distant wall.
 // Seat the playable lintel against a single rock, behind the actual portal.
 c.save();c.translate(247,362);c.rotate(-Math.PI/5);
 c.filter='brightness(50%)';
 const capWidth=121,capHeight=capWidth*a.chip.height/a.chip.width;
 c.drawImage(a.chip,-capWidth/2,-capHeight/2,capWidth,capHeight);c.restore();
 placed(c,a.rail,props.spur);
 placed(c,a.mouth,props.tunnel);
 const b=props.tunnel;
 c.save();
 c.translate(b.x-b.width/2,b.y-b.width*a.mouth.height/a.mouth.width);
 c.scale(b.width/250,b.width*a.mouth.height/(a.mouth.width*248));
 shape(c,[[61,193],[66,166],[76,133],[82,108],[107,94],[128,93],[149,102],[164,120],[178,138],[184,171],[199,198],[171,210],[120,216],[97,208],[78,208]]);
 c.clip();c.drawImage(a.inside,55,53,146,166);c.restore();
 placed(c,a.sign,props.post);
 return sheet;
}
function pool(c,x,y,r,a){
 const glow=c.createRadialGradient(x,y,0,x,y,r);
 glow.addColorStop(0,'rgba(255,232,146,'+a+')');
 glow.addColorStop(1,'rgba(255,144,42,0)');
 c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r);
}
export function drawGorge(c,t=0){
 const a=sceneArt;
 c.save();c.drawImage(a.back,0,0,1360,765);
 const b=props.rubble,scale=b.width/490;
 if(t<1.6){
  c.save();
  c.translate(b.x-b.width/2,b.y-scale*377);c.scale(scale,scale);
  if(t<.4)c.drawImage(a.rubble,0,0,490,377);
  else for(let i=5;i>=0;i--){
   const {center:[cx,cy],path}=stones[i],v=clamp((t-.4-i*.105)/.6);
   if(v>=1)continue;
   c.save();c.translate(cx+(cx-239)*.32*v,cy+110*v*v-26*Math.sin(v*Math.PI));
   c.rotate((i%2?.28:-.24)*v);c.translate(-cx,-cy);c.globalAlpha*=1-v*v;
   shape(c,path);c.clip();c.drawImage(a.rubble,0,0,490,377);c.restore();
  }
  c.restore();
 }
 if(t>.39&&t<2.1)for(let i=0;i<32;i++){
  const u=(t-.39-(i%10)*.08)/.91;if(u<0||u>1)continue;
  const x=b.x+(Math.sin(i*12.23)*85)*(1+u*.44),y=b.y-6-103*Math.sin(Math.PI*u)*(.4+(i%7)/12)+40*u*u;
  c.save();c.globalAlpha*=1-u;
  c.translate(x,y);c.rotate(i+7*u);const r=3+i%4;
  c.drawImage(a.chip,-r,-r,r*2,r*1.65);c.restore();
 }
 c.globalCompositeOperation='screen';
 pool(c,981,525,67,.26+.1*Math.sin(t*7));
 if(t>1.3)pool(c,196,517,94,.47*Math.max(0,1-Math.abs(2-t)*1.5));
 c.restore();
}
