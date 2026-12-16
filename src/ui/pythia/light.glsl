precision highp float;
varying vec2 uv;
uniform sampler2D farPlane, landscape, floorPlane, sculptures, front, depthMap, normals;
uniform float time, den, charge, omitFox;
uniform vec2 camera, lamp;
uniform vec3 tint;
const vec2 aspect=vec2(1.777778,1.);
vec3 over(vec3 bg,vec4 fg){return fg.rgb+bg*(1.-fg.a);}
float light(vec2 v,float width){
 vec2 p=v*aspect/width;
 return 1./(1.+dot(p,p)*3.);
}
float flicker(vec2 p,vec2 origin,float phase){
 return light(p-origin,.118)*(.55+.07*sin(3.*time+phase)+.05*cos(6.7*time+phase)+.03*cos(10.*time+phase));
}
float wave(vec2 p,float t){
 vec2 k=p*vec2(18.,94.);
 return sin(k.y+sin(k.x*1.1+t*.4)+t*1.1)*cos(k.x+k.y*.38-t*.65)
      +.46*sin(k.y*1.82+sin(k.x*2.7-t)+t*1.6);
}
void main() {
 vec2 p=.5+(uv-.5)*.986;
 // A separate steady camera for each physical plane. Controls are drawn after this pass.
 vec2 q=p+camera*vec2(.10,.055);
 vec3 col=texture2D(farPlane,q+vec2(0.,den*.185)).rgb;
 vec2 m=p+camera*.30;
 vec4 layer=texture2D(landscape,m);
 col=over(col,layer);
 col=over(col,texture2D(floorPlane,p+camera*.56));
 vec4 detail=texture2D(sculptures,p+camera*.79);
 col=over(col,detail*(1.-omitFox));
 // Prevent baked normals from revealing the silhouettes of omitted statues.
 float occluded=detail.a*omitFox;
 vec4 leaf=texture2D(front,p+camera);
 col=over(col,leaf);
 float z=mix(texture2D(depthMap,p).r,p.y,occluded);
 vec2 loc=p+camera*z;
 vec3 n=texture2D(normals,loc).rgb*2.-1.;
 n=normalize(mix(vec3(n.x,-n.y,max(.18,n.z)),vec3(0.,-.72,.7),occluded));
 vec2 u=(lamp-loc)*aspect;
 vec3 L=normalize(vec3(u,.19));
 float diffuse=max(0.,dot(n,L));
 float spec=pow(max(0.,dot(n,normalize(vec3(u,.25)))),10.);
 vec3 sky=mix(vec3(.58,.98,.98),vec3(1.,.61,.26),den);
 float flash=light(lamp-loc,.30);
 col*=.92+smoothstep(.0,.45,z)*.05;
 col+=sky*flash*(.05+.19*diffuse+.064*spec)*(.35+z);
 float lamps=0.;
 if(den>.5){
   lamps=flicker(m,vec2(.235,.245),.4)+flicker(m,vec2(.327,.205),2.1)
     +flicker(m,vec2(.673,.205),3.7)+flicker(m,vec2(.765,.245),5.);
   float sun=light(q-vec2(.5,.16),.21);
   col+=vec3(1.,.55,.24)*sun*(.16+.024*sin(time*.8));
   float specular=pow(max(.0,dot(n,normalize(vec3(sin(time*.4)*.35,-.65,.45)))),12.);
   col+=vec3(.39,.20,.04)*specular*(.25+charge*.5);
 }else{
   lamps=flicker(p,vec2(.083,.442),1.1)+flicker(p,vec2(.91,.432),3.7);
   float pool=(1.-layer.a)*(1.-leaf.a)*smoothstep(.28,.5,p.y)
    *(1.-smoothstep(.29,.40,abs(p.x-.5)))*(1.-smoothstep(.74,.97,p.y));
   float w=wave(q,time);
   float caustic=pow(max(0.,1.-abs(w)),8.);
   col+=pool*vec3(.35,.91,1.)*(caustic*.066+.03*w+.055*flash);
   // Flowing light only on the falling water, not on the rock or canopy.
   float stream=clamp((m.y-.18)/.21,0.,1.);
   float d=abs(m.x-mix(.275,.299,stream));
   float wet=(1.-smoothstep(.012,.029,d))*smoothstep(.166,.20,m.y)*(1.-smoothstep(.37,.415,m.y))*smoothstep(.3,.74,col.b);
   float fall=sin(m.y*124.-time*10.+sin(m.x*513.+time*1.9)*3.);
   col+=vec3(.58,.85,1.)*wet*(.059+.074*fall+.03*sin(m.y*288.-time*23.));
   float shaft=sin(p.x*91.+p.y*44.+time*.27)+.76*cos(p.x*45.+p.y*24.+time*.43);
   col+=vec3(1.,.92,.52)*(.03+.023*shaft)*light(p-vec2(.46,.13),.44)*(1.-z);
 }
 col+=vec3(1.,.58,.15)*lamps*(.22+.35*max(0.,n.z));
 vec2 center=loc-vec2(.5,.55);
 float spread=light(center,.56);
 col+=charge*(tint*(.16+.12*abs(n.y))*spread+vec3(1.,.88,.5)*.14*spec*spread);
 col*=1.-.18*smoothstep(.43,.75,length(uv-.5));
 gl_FragColor=vec4(col,1.);
}
