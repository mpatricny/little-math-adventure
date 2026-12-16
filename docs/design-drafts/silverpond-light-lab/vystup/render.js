import {stoneLight} from './kamen.js';
import shader from './light.glsl';
import {lightSprites} from '../odpluti/software.js';
import {colors,rgb} from '../odpluti/render.js';
import {W,H,cos,sin,abs,clamp,illumination} from './route.js';
import {paintScene,lights,background} from './stage.js';

const full=[0,0,1,1];
const vertex=`attribute vec2 pos;
uniform vec4 box,prop;
uniform vec4 axes;
uniform vec3 camera;
varying vec2 uv,xy;
void main(){
 xy=box.xy+box.zw*.5+mat2(axes.xy,axes.zw)*((pos-.5)*box.zw);
 uv=vec2(prop.x<0.?1.-pos.x:pos.x,pos.y);
 gl_Position=vec4((xy-camera.xy)/vec2(680.,-382.5)*camera.z,0.,1.);
}`;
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
 attach(gl.VERTEX_SHADER,vertex);attach(gl.FRAGMENT_SHADER,shader);gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 const loc=name=>gl.getUniformLocation(prog,name);
 const param=Object.fromEntries('box prop crop clock tint pointer camera rotation axes light0 light1 light2'.split(' ').map(k=>[k,loc(k)]));
 const point=gl.getAttribLocation(prog,'pos');
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
 gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(point);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const tex=new Map();
 function bind(unit,key){
  gl.activeTexture(gl.TEXTURE0+unit);
  if(tex.has(key))return gl.bindTexture(gl.TEXTURE_2D,tex.get(key));
  const im=a[key];if(!im)throw Error('Chybí obrázek '+key);
  const texture=gl.createTexture();tex.set(key,texture);gl.bindTexture(gl.TEXTURE_2D,texture);
  for(const d of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,d,gl.CLAMP_TO_EDGE);
  for(const d of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,d,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  if(im.width===2048&&im.height===2048){
   gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  }
 }
 ['col','normals','depths'].forEach((name,i)=>gl.uniform1i(loc(name),i));
 let room=-1;
 return s=>{
  if(room!==s.index){
   for(const [k,t]of tex)if(!a[k]){gl.deleteTexture(t);tex.delete(k)}
   room=s.index;
  }
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  const bg=background(s);bind(2,bg+'z');
  gl.uniform3fv(param.tint,colors[s.color]);gl.uniform2f(param.pointer,s.light.x,s.light.y);
  const c=s.camera;gl.uniform3f(param.camera,c.x,c.y,c.z);
  lights(s).forEach((p,i)=>gl.uniform3fv(param['light'+i],p));
  gl.uniform4f(param.clock,s.view,s.reduced?0:s.time,s.dusk,illumination(s));
  paintScene(s,a,({im,norm=bg+'n',kind=0,x,y,w,h,flip=1,alpha=1,uv=full,angle=0,basis,mode=s.view})=>{
   bind(0,im);bind(1,norm);if(s.view===5)gl.uniform4f(param.clock,mode,s.reduced?0:s.time,s.dusk,illumination(s));
   gl.uniform4f(param.prop,flip,im==='slab'?9:kind,alpha,clamp((y+h)/675,.36,.98));
   const ca=cos(angle),sa=sin(angle);
   gl.uniform2f(param.rotation,ca,sa);
   if(basis)gl.uniform4fv(param.axes,basis);
   else gl.uniform4f(param.axes,ca,sa,-sa,ca);
   gl.uniform4f(param.box,x,y,w,h);gl.uniform4fv(param.crop,uv);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  });
 };
}
export function camera(c,v){
 c.translate(W/2,H/2);c.scale(v.z,v.z);c.translate(-v.x,-v.y);
}
export function cpu(el,a){
 const c=el.getContext('2d');c.scale(el.width/W,el.height/H);
 const shade=lightSprites(a,colors,stoneLight);
 return s=>{
  c.clearRect(0,0,W,H);c.save();camera(c,s.camera);
  let darkened=false;
  const bg=background(s),litState={...s,power:illumination(s)};
  function ambient(){
   if(darkened||s.view!==0)return;
   darkened=true;
   c.fillStyle='rgba(6,23,65,'+s.dusk*.56+')';c.fillRect(0,0,W,H);
   const lx=s.light.x,ly=s.light.y,g=c.createRadialGradient(lx,ly,0,lx,ly,205);
   g.addColorStop(0,'rgba('+rgb[s.color]+','+Math.min(.66,illumination(s)*.44)+')');g.addColorStop(1,'rgba('+rgb[s.color]+',0)');
   c.save();c.globalCompositeOperation='screen';c.fillStyle=g;c.fillRect(lx-205,ly-205,410,410);c.restore();
  }
  if(s.view===1||s.view===2)c.drawImage(a[bg+(s.view===1?'z':'n')],0,0,W,H);
  paintScene(s,a,({im,norm,kind=0,x,y,w,h,flip=1,alpha=1,uv=full,angle=0,basis,mode=s.view})=>{
   if(kind===6)ambient();
   if((s.view===1||s.view===2)&&kind!==6)return;
   c.save();c.globalAlpha=alpha;
   c.translate(x+w/2,y+h/2);if(basis)c.transform(...basis,0,0);else c.rotate(angle);
   c.scale(flip,h<0?-1:1);c.translate(-w/2,-abs(h)/2);
   if(kind===8)c.globalAlpha*=.45;
   const [u,v,r,t]=uv,img=a[im];
   if(norm&&kind===6&&s.view!==3){
    // Reuse a single full-size light buffer while the lintel reveals a varying crop.
    if(im==='slab'){
     const fullH=h/t;
     litState.crop=t;
     const plate=shade(litState,im,norm,full,x,y+h-fullH,w,fullH,flip,mode);
     c.drawImage(plate,0,v*plate.height,plate.width,t*plate.height,0,0,w,h);
    }else c.drawImage(shade(litState,im,norm,uv,x,y,w,h,flip,mode),0,0,w,h);
   }
   else c.drawImage(img,u*img.width,v*img.height,r*img.width,t*img.height,0,0,w,abs(h));
   c.restore();
  });
  ambient();c.restore();
 };
}
