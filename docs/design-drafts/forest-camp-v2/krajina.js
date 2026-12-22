// Runtime of the local authoring prototype only, without Phaser, game saves or services.
const W=1280,H=720,TAU=Math.PI*2;
const cap=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const smooth=(a,b,x)=>{const u=cap((x-a)/(b-a));return u*u*(3-2*u)};
const lerp=(a,b,t)=>a+(b-a)*t;
const pi=Math.PI;
function sheet(w=W,h=H){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function ellipseLight(c,x,y,rx,ry,rgb,opacity=1,blend='source-over',angle=0){
 c.save();c.translate(x,y);if(angle)c.rotate(angle);c.scale(1,ry/rx);
 c.globalCompositeOperation=blend;
 const g=c.createRadialGradient(0,0,0,0,0,rx);
 for(const [r,a] of [[0,1],[.33,.68],[.74,.17],[1,0]])g.addColorStop(r,'rgba('+rgb+','+(a*cap(opacity))+')');
 c.fillStyle=g;c.fillRect(-rx,-rx,rx*2,rx*2);c.restore();
}
function alpha(c,v,draw){if(v<=0)return;c.save();c.globalAlpha*=cap(v);draw();c.restore()}
const vertex='attribute vec2 a; varying vec2 uv; void main(){ uv=vec2(0.5+0.5*a.x,0.5-0.5*a.y); gl_Position=vec4(a,0.,1.);}';
function buildPlate(I,meta,enabled=null){
 const [w,h]=meta.size,c=sheet(w,h),g=c.getContext('2d');
 const have=id=>!enabled||enabled.has(id);
 g.scale(w/W,h/H);
 for(const l of meta.layers)if(l.mode!=='pot'&&have(l.id)){
   if(l.id==='stan'){
     ellipseLight(g,431,489,224,40,'15,13,16',.88,'multiply',-.068);
     ellipseLight(g,411,497,192,24,'24,16,14',.68,'multiply',-.05);
   }
   if(l.id==='rohoz')ellipseLight(g,501,605,240,64,'25,18,23',.84,'multiply',.04);
   if(l.id==='kameny'){
     ellipseLight(g,697,536,122,29,'19,9,24',.86,'multiply');
     ellipseLight(g,697,540,95,21,'19,11,17',.9,'multiply');
   }
   if(l.id==='stojan')for(const [x,y] of [[613,530],[655,522],[744,555],[788,530]])ellipseLight(g,x,y,19,7,'32,20,19',.93,'multiply');
   g.drawImage(I[l.id],l.x,l.y,l.width,l.height);
 }
 return c;
}
function createLight(I,M,fragment,force2D=false) {
 const pot=M.layers.find(x=>x.id==='kotlik');
 let base=null;
 let gl=null,buffer=sheet(),program,locations={},textures=[],error='',lost=false;
 let canvasBackup;
 function setUp(){
  if(force2D)return;
  if(!base)base=buildPlate(I,M);
  gl=buffer.getContext('webgl',{preserveDrawingBuffer:true,alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if(!gl)return;
  let p=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p,sh);gl.deleteShader(sh)
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);program=p;locations={};
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  textures=[];
  for(const [name,img] of Object.entries({albedo:base,surface:I.povrch,normalMap:I.normaly,indirect:I.odraz,kettle:I.kotlik})){
    const tex=gl.createTexture(),i=textures.length;
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,name==='surface'?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,name==='surface'?gl.NEAREST:gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.uniform1i(gl.getUniformLocation(p,name),i);textures.push(tex)
  }
  for(const k of ['time','power','source','center','sway','potRect','focusTent','focusFire','geo','glow','fireVisible','view'])locations[k]=gl.getUniformLocation(p,k);
  gl.uniform4f(locations.potRect,pot.x,pot.y,pot.width,pot.height);
  gl.viewport(0,0,buffer.width,buffer.height);
 }
 function setupSafe(){try{setUp()}catch(e){error=String(e);console.error(e);gl=null}}
 buffer.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});
 buffer.addEventListener('webglcontextrestored',()=>{lost=false;setupSafe()});setupSafe();
 const params=(x={})=>{
   const t=x.t??0,s=x.frozen?0:1,fire=x.fire??1,f=cap(fire),o=x.anchor||[697,515];
   const flutter=.068*Math.sin(t*5.2)+.052*Math.sin(t*7.7+1.4)+.034*Math.cos(t*12.23)+.013*Math.sin(t*21.7)+.035*Math.cos(t*2.7+.3);
   const shift=6*Math.sin(t*3.23)+3.6*Math.cos(t*5.82)+1.4*Math.cos(t*10.4);
   const power=Math.max(0,fire*(x.strength??1)*(1+flutter*s));
   return {time:t,power,focusTent:x.tent||0,focusFire:x.hint||0,geo:x.geo??1,glow:x.glow??1,
     fireVisible:x.flame??1,view:x.view||0,sway:f*s*(.029*Math.sin(t*1.98)+.010*Math.sin(t*.89))+(x.kick||0),
     pos:x.source||[o[0]+s*shift,o[1]-26+s*flutter*59],anchor:o}
 };
 function draw(x={},direct=null,prepared=null){
   const u=prepared||params(x);
   if(!gl||lost)return fallback(u,direct);
   for(let [key,value] of Object.entries(u))if(key in locations)gl.uniform1f(locations[key],value);
   gl.uniform2f(locations.source,...u.pos);gl.uniform2f(locations.center,...u.anchor);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return buffer
 }
 let bounceCopy=null;
 function bounceImage(){
   if(bounceCopy)return bounceCopy;
   const tmp=sheet(),c=tmp.getContext('2d',{willReadFrequently:true});c.drawImage(I.odraz,0,0,W,H);
   const img=c.getImageData(0,0,W,H),d=img.data;
   for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)d[i+k]=(d[i+k]-64)*1.6;
   c.putImageData(img,0,0);bounceCopy=tmp;return tmp
 }
 function fallback(u,direct){
  if(!direct&&!canvasBackup)canvasBackup=sheet();
  const c=direct||canvasBackup.getContext('2d',{alpha:false}),p=cap(u.power),t=u.time;
  if(u.view>0){
    if(!base)base=buildPlate(I,M);
    c.drawImage(u.view===4?bounceImage():[base,base,I.hloubka,I.normaly][u.view],0,0,W,H);
    if(u.view===1)c.drawImage(I.kotlik,pot.x,pot.y,pot.width,pot.height);
    return canvasBackup;
  }
  if(I.zhasnuto){
    // Fast path. The lifts include the normals, shadows and depth response at both ends of a moving emitter.
    const blend=cap((u.power-.79)/.42),gain=cap(u.power/.79);
    if(gain<1||!I.slabe)c.drawImage(I.zhasnuto,0,0,W,H);
    if(gain>0&&I.slabe){
      if(gain===1)c.drawImage(I.slabe,0,0,W,H);
      else alpha(c,gain,()=>c.drawImage(I.slabe,0,0,W,H));
      if(blend&&I.silne)alpha(c,blend,()=>c.drawImage(I.silne,0,0,W,H));
    }else if(p&&I.rozsviceno)alpha(c,p,()=>c.drawImage(I.rozsviceno,0,0,W,H));
  }else{
    if(!base)base=buildPlate(I,M);
    c.drawImage(base,0,0,W,H);
    c.drawImage(I.kotlik,pot.x,pot.y,pot.width,pot.height);
    c.fillStyle='rgba(2,12,35,.54)';c.fillRect(0,0,W,H)
  }
  if(u.glow)for(const [x,y] of [[200,349],[1063,366],[219,610],[1078,453],[1011,653]])ellipseLight(c,x,y,89,61,'13,232,223',.075+.05*Math.sin(t*1.3+x),'screen');
  if(u.focusTent&&I.lem)alpha(c,u.focusTent,()=>{c.globalCompositeOperation='lighter';c.drawImage(I.lem,218,238)});
  if(u.focusFire)ellipseLight(c,697,513,81,39,'255,168,53',u.focusFire*.54,'lighter');
  if(p>0){
    ellipseLight(c,u.pos[0],u.pos[1],148,111,'255,125,24',u.power*.044,'lighter');
    if(u.fireVisible&&I.plameny&&M.fallback){
      const {width:w,height:h,x,y,cols,frames,hz}=M.fallback;
      const idx=Math.floor(Math.max(0,t)*hz)%frames;
      alpha(c,p,()=>c.drawImage(I.plameny,(idx%cols)*w,Math.floor(idx/cols)*h,w,h,x,y,w,h))
    }else if(u.fireVisible){
      const o=u.anchor;c.save();c.translate(o[0],o[1]);c.scale(p,p);
      ellipseLight(c,0,-13,62,54,'255,116,8',.52,'lighter');
      for(let j=0;j<12;j++){
        const w=12-j*.52,h=(23+33*(.5+.5*Math.sin(t*4.12+j*4.49)))*(1-j*.043),x=Math.sin(9*j)*26*(1-j*.043),bend=Math.cos(5.3*t+j)*9;
        c.fillStyle=j<4?'#ff7b13':j<8?'#ffca28':'#fff79e';c.beginPath();c.moveTo(x,4);
        c.bezierCurveTo(x-w*2,-2,x-w,-h*.5,x+bend,-h);
        c.bezierCurveTo(x+bend*-.6,-h*.51,x+w*2,-7,x,4);c.fill();
      }c.restore()
    }
  }
  return direct?null:canvasBackup;
 }
 return {draw,params,get base(){return base},get engine(){return gl&&!lost?'WebGL':'Canvas'},get error(){return error},dispose(){if(!gl||lost)return;textures.forEach(t=>gl.deleteTexture(t));gl.deleteProgram(program)}}
}

