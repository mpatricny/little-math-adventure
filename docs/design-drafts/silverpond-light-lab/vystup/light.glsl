precision highp float;
varying vec2 uv,xy;
uniform sampler2D col,normals,depths;
uniform vec4 crop,prop,clock,box;
uniform vec3 tint,light0,light1,light2;
uniform vec2 pointer,rotation;
const vec2 res=vec2(1360.,765.);
const vec3 fire=vec3(1.,.51,.115);
const vec3 ice=vec3(.11,.88,1.);
vec3 direct(vec2 source,vec3 n,vec3 color,float height,float r,float rangeZ){
 vec3 d=vec3((source-xy)*vec2(1.,-1.),height);
 float q=dot(d,d)/(r*r)+rangeZ*rangeZ;
 float k=1./(1.+q*1.65+q*q*1.35);
 vec3 l=normalize(d);
 float lambert=max(0.,dot(n,l));
 float gloss=pow(max(0.,dot(n,normalize(l+vec3(0.,0.,1.)))),15.);
 return color*k*(.11+lambert*1.5+gloss*.43);
}
void main(){
 float role=prop.y,t=clock.y;
 bool slab=role==9.;
 bool actor=role==6.||slab;
 vec2 p=uv,st=xy/res;
 vec2 drift=vec2(0.);
 float ripple=0.;
 if(role==1.||role==8.){
  float k=clamp((xy.y-400.)/360.,0.,1.);
  float z=xy.y*(1.15-k*.17);
  float wave=sin(z*.42+sin(xy.x*.035+t*.61)+t*1.52)+.62*sin(z*.95-1.6*t+.015*xy.x);
  ripple=wave*.5;
  drift=vec2(sin(z*1.88+t)+wave, .83*wave+sin(z*1.42+.05*xy.x+t*2.7))*(.15+k*1.12);
  p+=drift/abs(box.zw)*(role==8.?2.2:1.);
 }
 if(role==2.){
  float breeze=sin(t*1.91+xy.x*.014+xy.y*.008)*.75+.29*sin(t*3.4+xy.x*.038);
  p+=vec2(.97,.24)*breeze*(1.-smoothstep(.2,.82,p.y))/box.zw;
 }
 if(role==3.)p.x+=.014*sin(t*.097)*sin(p.x*3.141592);
 if(role==4.){
  float falls=sin(xy.y*.214-t*12.+sin(xy.x*.22))+.3*sin(xy.y*.41-t*24.+xy.x);
  p+=vec2(.36*falls,-1.7*falls)/box.zw;
  ripple=falls;
 }
 vec2 sampleAt=crop.xy+clamp(p,vec2(.0001),vec2(.9999))*crop.zw;
 vec4 ink=texture2D(col,sampleAt);
 if(ink.a<.004)discard;
 if(role==7.||clock.x==3.||clock.x==4.){gl_FragColor=vec4(ink.rgb,ink.a*prop.z);return;}
 if(role==8.){gl_FragColor=vec4(ink.rgb*vec3(.66,.8,1.),ink.a*prop.z*(.6+.25*ripple)*smoothstep(.08,.47,p.y));return;}
 float z=actor?prop.w:texture2D(depths,st).r;
 vec4 relief=texture2D(normals,actor?sampleAt:st);
 vec3 n=normalize((relief.rgb*2.-1.)*vec3(-prop.x,1.,1.));
 if(actor)n.xy=mat2(rotation.x,-rotation.y,rotation.y,rotation.x)*n.xy;
 if(clock.x==1.){gl_FragColor=vec4(vec3(z),ink.a*prop.z);return;}
 if(clock.x==2.){gl_FragColor=vec4(n*vec3(-.5,.5,.5)+.5,ink.a*prop.z);return;}
 float d=clock.z;
 vec3 albedo=ink.rgb;
 vec3 base=albedo*mix(vec3(1.038,1.027,1.02),vec3(.23,.36,.68),d);
 if(!actor){
  if(role==1.){
   n=normalize(n+vec3(drift*.17,.1));
   base+=vec3(.02,.041,.046)*ripple+vec3(.19,.235,.27)*smoothstep(.67,.81,ripple)*max(.0,sin(xy.x*.046+t+xy.y*.02));
  }
  if(role==4.)base+=ripple*vec3(.07,.09,.11)*albedo.b;
  if(role==0.)base*=1.+.024*sin(.011*xy.x+.002*xy.y+t*.46);
 }else if(slab){
  // The door slides behind a fixed lintel. Its shadow stays in the opening,
  // while all relief, wire and material samples travel with the slab.
  vec2 jamb=vec2(min(p.x,1.-p.x),min(p.y,1.-p.y)*crop.w);
  float bay=(.61+.39*smoothstep(0.,.061,jamb.x))*(.54+.46*smoothstep(0.,.086,jamb.y));
  float sun=dot(n,normalize(vec3(-.63,.69,.52)));
  float glint=pow(max(0.,dot(n,normalize(vec3(-.37,.41,.83)))),19.);
  base=(base*(.68+.72*max(0.,sun))+vec3(.11,.081,.05)*glint*(1.-d*.66))*bay*relief.a;
 }else base+=albedo*(.115+.12*max(0.,dot(n,vec3(.57,.74,.34))))+vec3(.10,.055,.026)*pow(max(0.,n.x),3.);
 float rz=actor?0.:(.85-z)*4.55;
 vec3 e=direct(pointer,n,tint,actor?46.:82.,actor?144.:209.,rz)*clock.w;
 if(clock.x!=5.){
  e+=direct(light0.xy,n,fire,48.,128.,rz)*light0.z;
  e+=direct(light1.xy,n,ice,47.,133.,rz)*light1.z;
  e+=direct(light2.xy,n,fire,45.,139.,rz)*light2.z;
 }
 vec3 rgb=base+(albedo+.085)*e*(actor?.74:.82);
 rgb=min(rgb,vec3(.79))+.21*(1.-exp(-max(rgb-.79,vec3(0.))*4.3));
 gl_FragColor=vec4(rgb,ink.a*prop.z);
}
