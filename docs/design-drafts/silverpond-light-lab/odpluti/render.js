import shader from './dock.glsl';
import {lightSprites} from './software.js';
import {W,H,get,lamps,poses,clamp,step,floor} from './voyage.js';
import {HEIGHTS} from '../../silverpond-passage-v4/dvojice/crew.js';
const {sin,cos,PI,abs}=Math;
export const colors=[[.12,1.05,1.55],[1.68,.7,.175],[.86,.39,1.66]];
export const rgb=['90,220,255','255,171,67','195,140,255'];
export const layerNames=['Celek','Obloha','Hory','Břehy','Voda','Domy','Molo','Popředí','Ryby','Loďka','Postavy','Stavy'];
export const closeLamp=l=>[W/2+(l.x-507-4)*2.65,367];
const group={nebe:1,mraky:1,hory:2,brehy:3,voda:4,mestoOdraz:4,moloOdraz:4,mesto:5,molo:6,nabrezi:7,koruna:7};
const order=Object.keys(group).sort((a,b)=>get(a).depth-get(b).depth);
const all=[0,0,1,1];
const atlas=(key,n,x,y,h,dir=1,opacity=1)=>{
 const {tile,W:w,meta}=window.pier.cells;
 const m=meta[key],a=m.start+n;
 const side=tile*m.span*h/m.visible;
 const im=m.start===28||key==='fairy'||key==='gift'?'jezero':'posadka';
 return {im,norm:im+'-n',kind:6,x:x-side/2,y:y-m.base*h/m.visible,w:side,h:side,
   flip:m.flip*dir,alpha:opacity,uv:[(a%6)*tile/w,Math.floor(a/6)*tile/w,m.span/6,m.span/6]};
};
export function playerFrame(s,index,key,n,x,y,h,dir){
 const scale=s.looks&&key==='walk'?HEIGHTS[s.looks[index].height]:1;
 const image=atlas(key,n,x,y,h*scale,dir);
 if(index){image.im='druha';image.norm='druha-n'}
 return image;
}
function sailor(n,x,y,h,face=1){
 const side=h*765/596;
 return {im:'prevoznik',norm:'prevoznik-n',kind:6,x:x-side*.5,y:y-side*696/765,w:side,h:side,
  flip:face,uv:[(n%4)/4,Math.floor(n/4)/4,.25,.25]};
}
const shadow=(x,y,w,alpha)=>({im:'shade',kind:7,x:x-w,y:y-.22*w,w:w*2,h:.44*w,alpha});
function boats(s,p,draw,visible,showPeople,actual,index=0){
 const team=index?s.pair:s;
 const b=team.boat,k=b.w/378,x=b.x-b.w*.5,y=b.y-233*k;
 const hull={im:'lod',norm:'lod-n',kind:6,x,y,w:b.w,h:249*k};
 const carrying=team.hero.aboard;
 const reversing=s.phase==='exchange'&&index===1;
 if(visible){
  if(actual){
   draw(shadow(b.x-15*k,b.y-3*k,b.w*.46,.74));
   draw({...hull,kind:8,y:b.y+215*k,h:-249*k,alpha:.49});
  }
  draw(hull);
 }
 if(showPeople){
  if(team.fox.aboard)draw(playerFrame(s,index,'fox',p.stride,b.x-19*k,b.y-77*k,56*k));
  if(carrying)draw(playerFrame(s,index,'walk',13,b.x-90*k,b.y-63*k,102*k));
  const captain=sailor(p.sailor,b.x+54*k,b.y-56*k,122*k,!reversing&&(p.sailor>=8||s.phase==='lake')?1:-1);
  if(p.sailor>=8)captain.im='veslar';
  draw(captain);
 }
 if(visible)draw({...hull,im:'bort'});
 if(showPeople&&p.sailor>=8)draw({im:'veslo',kind:6,norm:'veslo-n',x:b.x-(reversing?154:250)*k,y:b.y-225*k,w:512*k,h:320*k,flip:reversing?-1:1,
  uv:[p.sailor%4/4,Math.floor((p.sailor-8)/4)/2,.25,.5]});
}
function closeup(s,draw){
 const at=Math.floor(s.time*10),dir=s.facing;
 const elapsed=Math.floor(s.time*7.5)%28;
 for(let row=0;row<2;row++){
  const y=332+352*row;
  const layer=a=>draw({...a,mode:row?2:5});
  if(s.pair){
   for(const index of [0,1]){
    const x=175+index*680;
    const wave=s.inspectWave;
    layer(playerFrame(s,index,'walk',wave?[11,12,12,12,14,12,12,15][(Math.floor(at/4)+index)%8]:(at+index)%4,x,y,230,dir));
    layer(playerFrame(s,index,wave?'fox':'trot',wave?(at+index)%10:(at+index*2)%8,x+302,y-16,wave?154:120,dir));
   }
  }else{
   layer(playerFrame(s,0,'walk',at%4,179,y,240,dir));
   layer(atlas('trot',at%8,504,y-16,164,dir));
   layer(sailor(s.inspectWave?Math.floor(s.time*6)%8:8+Math.floor(s.time*8)%8,861,y-14,230,dir));
   layer(atlas('fairy',Math.min(elapsed,28-elapsed),1194,y,277,dir));
  }
 }
}
export function display(s,draw){
 const view=s.view;
 if(view===3&&s.solo===11){
  // Magnify the same unaltered pier and inspect each masked variant on its own.
  const scale=2.65,ox=W/2-507*scale,oy=367-562*scale;
  for(const im of order){
   const {w,h}=window.pier.planes[im],{x,y}=get(im);
   draw({im,x:ox+x*scale,y:oy+y*scale,w:w*scale/2,h:h*scale/2,kind:7});
  }
  lamps.forEach((l,i)=>{
   const k=l.width/376;
   draw({im:s.compare&(1<<i)?'rybaSvit':'ryba',x:ox+(l.x-108*k)*scale,y:oy+(l.y-179*k)*scale,
    w:188*k*scale,h:194*k*scale,kind:7});
  });
  return;
 }
 const show=i=>view!==3||!s.solo||i===s.solo;
 const actual=view===0;
 if(view===4)return draw({im:'source',kind:7,x:0,y:0,w:W,h:H});
 if(view===5)return closeup(s,draw);
 const spec=window.pier.planes;
 for(const im of order){
  if(!show(group[im]))continue;
  const {w,h}=spec[im],{x,y}=get(im);
  const kind=group[im]===4?1:im==='koruna'?2:im==='mraky'?3:0;
  if((view===1||view===2)&&im==='nebe'){
   draw({im:'source',x:0,y:0,w:W,h:H});
   break;
  }
  draw({im,x,y,w:w/2,h:h/2,kind:view===3?7:kind});
 }
 const p=poses(s);
 const f=s.fairy;
 if(show(10)){
  draw(atlas(p.give?'gift':'fairy',p.fairy,f.x,f.y,get('vila').height,f.x>s.hero.x?-1:1,1-step(s.phase==='lake'?7:s.phase==='sail'?s.phaseT:0,1.2,3.8)));
 }
 const visits=s.pair?[[s,p,0],[s.pair,poses(s,1),1]]:[[s,p,0]];
 visits.sort((a,b)=>a[0].boat.y-b[0].boat.y);
 for(const [,pose,index] of visits)boats(s,pose,draw,show(9),show(10),actual,index);
 if(show(10))for(const [{hero,fox:q},pose,index] of visits){
  const h=get('posadka').height;
  if(!q.aboard){
   if(actual)draw(shadow(q.x,q.y,29,.91-q.jump*.01));
   draw(playerFrame(s,index,q.run?'trot':'fox',pose.stride,q.x,q.y-q.jump,q.run?(s.pair?36:42):46,q.face));
  }
  if(!hero.aboard){
   if(actual)draw(shadow(hero.x,hero.y,34,.97-hero.jump*.013));
   const scale=clamp(1+(hero.y-floor(hero.x))*.005,.94,1.06);
   draw(playerFrame(s,index,'walk',pose.foot,hero.x,hero.y-hero.jump,h*scale,hero.face));
  }
 }
 if(show(8))for(const [i,l]of lamps.entries()){
  const k=l.width/376,w=188*k,h=194*k;
  const base={im:'ryba',norm:'ryba-n',x:l.x-108*k,y:l.y-179*k,w,h,kind:6};
  draw(base);if(s.lit[i]>.003)draw({...base,im:'rybaSvit',alpha:s.lit[i]});
 }
}
export const lamp=s=>[s.boat.x+s.boat.w*157/378,s.boat.y-156*s.boat.w/378];
export function gpu(el,a){
 const gl=el.getContext('webgl',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:true,alpha:true});
 if(!gl)return;
 const prog=gl.createProgram();
 function attach(type,src){
  const sh=gl.createShader(type);
  gl.shaderSource(sh,src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(prog,sh);gl.deleteShader(sh);
 }
 attach(gl.VERTEX_SHADER,`attribute vec2 pos; uniform vec4 box; uniform vec4 attr;
 varying vec2 uv; varying vec2 xy;
 void main(){xy=box.xy+pos*box.zw;uv=vec2(attr.x<0.?1.-pos.x:pos.x,pos.y);
 gl_Position=vec4((xy/vec2(1360.,765.)*2.-1.)*vec2(1.,-1.),0.,1.);}`);
 attach(gl.FRAGMENT_SHADER,shader);gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 const loc=name=>gl.getUniformLocation(prog,name);
 const param=Object.fromEntries('box attr crop scene tint lightPos fairy lantern moonLantern jewels'.split(' ').map(k=>[k,loc(k)]));
 const point=gl.getAttribLocation(prog,'pos');
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
 gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(point);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const tex={};
 for(const [k,im] of Object.entries(a)){
  tex[k]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex[k]);
  for(const d of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,d,gl.CLAMP_TO_EDGE);
  for(const d of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,d,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  if(im.width===2048&&im.height===2048){
   gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  }
 }
 const bind=(unit,key)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex[key])};
 ['col','normalTex','depths'].forEach((name,i)=>gl.uniform1i(loc(name),i));bind(2,'depth');
 return s=>{
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform3fv(param.tint,colors[s.color]);gl.uniform3fv(param.jewels,s.lit);
  gl.uniform2f(param.lightPos,s.light.x,s.light.y);gl.uniform2fv(param.lantern,lamp(s));gl.uniform2f(param.fairy,s.fairy.x,s.fairy.y-32);
  gl.uniform3fv(param.moonLantern,s.pair?[...lamp(s.pair),s.pair.boat.w/313]:[0,0,0]);
  display(s,({im,norm='normal',kind=0,x,y,w,h,flip=1,alpha=1,uv=all,mode=s.view})=>{
   bind(0,im);bind(1,norm);
   gl.uniform4f(param.scene,mode,s.reduced?0:s.time,s.dusk,s.power);
   gl.uniform4f(param.attr,flip,s.view===3?7:kind,alpha,clamp((y+h)/675,.36,.95));
   gl.uniform4f(param.box,x,y,w,h);gl.uniform4fv(param.crop,uv);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  });
 };
}
export function cpu(el,a){
 const c=el.getContext('2d');c.scale(el.width/W,el.height/H);
 const shade=lightSprites(a,colors);
 return s=>{
  c.clearRect(0,0,W,H);
  let sky=true;
  display(s,({im,norm,kind=0,x,y,w,h,flip=1,alpha=1,uv=all,mode=s.view})=>{
   if(sky&&kind===6&&mode===0){
    sky=false;
    c.fillStyle='rgba(6,23,65,'+s.dusk*.51+')';c.fillRect(0,0,W,H);
    const lx=s.light.x,ly=s.light.y,g=c.createRadialGradient(lx,ly,0,lx,ly,205);
    g.addColorStop(0,'rgba('+rgb[s.color]+','+Math.min(.66,s.power*.44)+')');g.addColorStop(1,'rgba('+rgb[s.color]+',0)');
    c.save();c.globalCompositeOperation='screen';c.fillStyle=g;c.fillRect(lx-205,ly-205,410,410);c.restore();
   }
   const img=mode===2?a[norm||'normal']:mode===1&&!norm?a.depth:a[im];
   c.save();c.globalAlpha=alpha;
   c.translate(x+(flip<0?w:0),y);c.scale(flip,h<0?-1:1);
   if(kind===8)c.globalAlpha*=.45;
   const [u,v,r,t]=uv;
   if(norm&&kind===6&&mode!==3)c.drawImage(shade(s,im,norm,uv,x,y,w,h,flip,mode),0,0,w,h);
   else c.drawImage(img,u*img.width,v*img.height,r*img.width,t*img.height,0,0,w,abs(h));
   c.restore();
  });
 };
}
