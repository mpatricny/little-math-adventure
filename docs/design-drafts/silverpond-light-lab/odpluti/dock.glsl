precision highp float;
varying vec2 uv;
varying vec2 xy;
uniform sampler2D col, normalTex, depths;
uniform vec4 crop;
uniform vec4 attr; // flip, role, opacity, depth of prop
uniform vec4 scene; // view, time, dusk, strength
uniform vec3 tint;
uniform vec2 lightPos, fairy, lantern;
uniform vec3 moonLantern;
uniform vec3 jewels;
const vec2 res=vec2(1360.,765.);
const vec3 gold=vec3(1.,.51,.115);
const vec3 blue=vec3(.12,.95,1.);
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
 float role=attr.y;
 bool actor=role>5.5;
 float t=scene.y;
 vec2 p=uv;
 vec2 st=xy/res;
 vec2 warp=vec2(0.);
 float ripple=0.;
 if(role==1.||role==8.){
  float k=clamp((xy.y-389.)/370.,0.,1.);
  float z=(xy.y-389.)*(1.15-k*.36);
  float wave=sin(z*.42+sin(xy.x*.035+t*.61)+t*1.52)+.62*sin(z*.95-1.6*t+.015*xy.x);
  ripple=wave*.5;
  warp=vec2(sin(z*1.88+t)+wave, .83*wave+sin(z*1.42+.05*xy.x+t*2.7))*(.15+k*1.12);
  float reflect=role==8.?1.:.0;
  p+=mix(warp/res*vec2(1.,2.05),warp/vec2(195.,100.),reflect);
  p.y=clamp(p.y,.001,.999);
  if(role==1.)p.x=clamp(p.x,.001,.999);
 }
 if(role==2.)p+=vec2(.004,.002)*sin(t*1.4+uv.x*11.+uv.y*4.)*smoothstep(.18,.86,uv.x);
 if(role==3.)p.x+=.014*sin(t*.097)*sin(p.x*3.141592);
 vec2 sampleAt=crop.xy+p*crop.zw;
 vec4 ink=texture2D(col,sampleAt);
 if(ink.a<.004)discard;
 if(role==7.){gl_FragColor=vec4(ink.rgb,ink.a*attr.z);return;}
 if(role==8.){gl_FragColor=vec4(ink.rgb*vec3(.73,.81,.98),ink.a*attr.z*(.6+.25*ripple)*smoothstep(.08,.47,p.y));return;}
 float z=actor?attr.w:texture2D(depths,st).r;
 vec3 raw=texture2D(normalTex,actor?sampleAt:st).rgb;
 vec3 n=normalize((raw*2.-1.)*vec3(-attr.x,1.,1.));
 if(scene.x==1.){gl_FragColor=vec4(vec3(z),ink.a*attr.z);return;}
 if(scene.x==2.){gl_FragColor=vec4(n*vec3(-.5,.5,.5)+.5,ink.a*attr.z);return;}
 float d=scene.z;
 vec3 albedo=ink.rgb;
 vec3 base=albedo*mix(vec3(1.055,1.04,1.02),vec3(.29,.418,.73),d);
 if(!actor){
  float windowLit=smoothstep(.15,.55,albedo.r-albedo.b)*smoothstep(.53,1.,albedo.r)*smoothstep(.28,.6,st.y);
  base+=windowLit*gold*(.32+d*.64)*(.95+.04*sin(t*4.6+st.x*72.));
  base+=vec3(.072,.048,.045)*albedo.r*max(0.,1.-z);
  if(role==1.){
   n=normalize(n+vec3(warp*.23,.13));
   base+=vec3(.028,.044,.058)*ripple+vec3(.19,.235,.27)*smoothstep(.677,.816,ripple)*max(.0,sin(xy.x*.046+t+xy.y*.02));
  }
 }else{
  base+=albedo*(.11+.17*max(0.,dot(n,vec3(.57,.74,.34))))+vec3(.14,.08,.04)*pow(max(0.,n.x),3.);
 }
 float rangeZ=actor?0.:(.85-z)*4.55;
 vec3 energy=direct(lightPos,n,tint,actor?46.:82.,actor?161.:219.,rangeZ)*scene.w;
 if(scene.x!=5.){
  energy+=direct(lantern,n,gold,48.,136.,rangeZ)*.86;
  if(moonLantern.z>0.)energy+=direct(moonLantern.xy,n,gold,48.,136.*moonLantern.z,rangeZ)*.86*moonLantern.z;
  energy+=direct(fairy,n,blue,48.,136.,rangeZ)*.65;
  energy+=direct(vec2(110.,550.),n,gold,52.,116.,rangeZ)*.91;
  energy+=direct(vec2(337.,548.),n,blue,40.,99.,rangeZ)*jewels.x*.71;
  energy+=direct(vec2(503.,548.),n,blue,40.,99.,rangeZ)*jewels.y*.71;
  energy+=direct(vec2(672.,548.),n,blue,40.,99.,rangeZ)*jewels.z*.71;
 }
 vec3 rgb=base+(albedo+.085)*energy*(actor?.74:.82);
 rgb=min(rgb,vec3(.79))+.21*(1.-exp(-max(rgb-.79,vec3(0.))*4.3));
 gl_FragColor=vec4(rgb,ink.a*attr.z);
}
