// Camera-aligned game background. Screen origin is top left.
// N = (right, up, towards eye). depth is inverse relative distance, near = 1.
precision highp float;
varying vec2 uv;
uniform sampler2D albedo, surface, normalMap, indirect, kettle;
uniform float time, power, focusTent, focusFire, geo, glow, fireVisible, view;
uniform vec2 source, center;
uniform vec4 potRect;
uniform float sway;
const vec2 resolution = vec2(1280.,720.);
float unit(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float fall(vec2 p,vec2 span){vec2 q=p/span;return exp(-dot(q,q));}
float hash(vec2 p){
 vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),f.x),f.y);
}
float cone(vec2 p,vec2 a,vec2 b,float startWidth,float endWidth){
 vec2 u=b-a;
 float x=dot(p-a,u)/dot(u,u);
 float w=mix(startWidth,endWidth,unit(x));
 float dist=length(p-a-u*clamp(x,0.,1.));
 return exp(-sq(dist/w))*(1.-smoothstep(.15,1.,x))*smoothstep(-.05,.08,x);
}
float shadow(vec2 p,vec2 base,float len,float thickness){
 vec2 away=base-source;
 return cone(p,base,base+normalize(away)*len,thickness,thickness*2.7);
}
float spot(vec2 px,vec2 root,vec2 span,float phase){
 float amp=.67+.19*sin(time*1.45+phase)+.12*sin(.56*time+phase*3.1)+.08*cos(2.4*time+phase);
 return amp*fall(px-root,span);
}
// Independent convection fields. Distance is a tapered, sheared cross-section of a tongue.
float tongue(vec2 rel,float offset,float width,float height,float phase,float bend){
 float v=rel.y/height;
 float t=time*2.45+phase;
 float wobble=sin(v*5.4-t*1.3)+.58*sin(v*9.3-t*2.03);
 float q=rel.x-offset+bend*v+width*.54*wobble*v;
 float h=v+.15*(noise(vec2(q*.097+phase,v*3.45-t))-.5);
 float r=width*(.36+.84*pow(unit(1.-h),.68));
 r*=.66+.23*sin(4.5*h-t)*sin(2.82*h)+.17*noise(vec2(v*2.,t*1.34));
 float d=1.-abs(q)/max(1.,r);
 d+=.49*(noise(vec2(q*.116+phase,v*5.-t*1.7))-.48);
 return min(d,(1.-h)*2.5)*smoothstep(-.20,.04,v);
}
vec3 flames(vec2 p,vec3 under, float occlusion){
 vec2 f=vec2(p.x-center.x,center.y-p.y);
 if(abs(f.x)>86.||f.y< -23.||f.y>129.)return under;
 float k=sqrt(clamp(power,0.,1.3));
 float t=time;
 float rise=1.+.13*sin(t*5.23)+.087*sin(t*8.6+.78)+.07*sin(t*10.1);
 f.y/=max(.1,k);
 f.x-=sin(t*3.1+.8)*max(0.,f.y)*.055;
 float j=noise(vec2(f.x*.09+41.,f.y*.071-t*3.2));
 float w=noise(vec2(f.x*.046+9.,f.y*.045-t*2.));
 f.x+=max(f.y+15.,0.)*.16*(j-.5)+8.*(w-.5);
 float a=tongue(f,-23.,11.,(44.+14.*sin(t*5.61+1.5)),5.2,-4.);
 float b=tongue(f,19.,12.,(60.+11.*sin(t*4.38+2.)),4.5,4.);
 float c=tongue(f,-8.,18.,78.*rise,1.4,-7.);
 float d=tongue(f,7.,12.,50.+11.*cos(t*6.37),7.2,12.);
 float e=tongue(f,-2.,27.,32.+7.*cos(t*4.44),2.3,-4.);
 float density=max(max(a,b),max(max(c,d),e));
 float edge=smoothstep(.02,.23,density);
 float fade=unit(1.14-max(f.y,0.)*.006);
 float heat=unit(density*.56+fade*.41+.17*(w-.5));
 vec3 color=mix(vec3(1.,.165,.019),vec3(1.12,.64,.045),smoothstep(.15,.55,heat));
 color=mix(color,vec3(1.18,.925,.36),smoothstep(.47,.80,heat));
 color=mix(color,vec3(1.18,1.03,.82),smoothstep(.76,1.,heat));
 float mask=unit(power*2.4)*fireVisible*(1.-occlusion);
 float envelope=fall(f-vec2(0.,19.),vec2(43.,49.));
 under+=vec3(.47,.125,.006)*envelope*mask*(.54+.52*w);
 return mix(under,color,edge*mask*smoothstep(-12.,4.,f.y));
}
void main() {
 vec2 p=uv*resolution;
 float t=time;
 
 
 vec3 color=texture2D(albedo,uv).rgb;
 vec2 centerHook=potRect.xy+vec2(potRect.z*.5,13.);
 vec2 d=p-centerHook;
 vec2 pp=mat2(cos(sway),-sin(sway),sin(sway),cos(sway))*d+centerHook;
 vec2 local=(pp-potRect.xy)/potRect.zw;
 float isPot=0.;
 if(all(greaterThan(local,vec2(0.))) && all(lessThan(local,vec2(1.)))){
   vec4 pot=texture2D(kettle,local);
   isPot=pot.a;
   color=mix(color,pot.rgb,isPot);
 }
 vec2 mapUV=mix(uv,pp/resolution,isPot);
 vec3 info=texture2D(surface,mapUV).rgb;
 float z=info.r;
 float id=floor(info.g*255./38.+.5);
 float tent=(id==1.)?1.:0.,floorMask=(id==2.)?1.:0., pole=id==3.?1.:0.,rock=id==4.?1.:0.;
 float cap=smoothstep(.1,.85,info.b);
 vec3 packedN=texture2D(normalMap,mapUV).rgb;
 vec3 N=normalize(packedN*2.-1.+vec3(.0,.0,.003));
 if(view>0.5){
   if(view<1.5)gl_FragColor=vec4(color,1.);
   else if(view<2.5)gl_FragColor=vec4(vec3(z),1.);
   else if(view<3.5)gl_FragColor=vec4(N*.5+.5,1.);
   else gl_FragColor=vec4(max(vec3(0.),(texture2D(indirect,uv).rgb-.251)*1.6),1.);
   return;
 }
 // Cool sky diffuse and rim. No ignition light in the unlit state.
 float sky=1.-smoothstep(.10,.43,z);
 float material=smoothstep(.21,.76,z);
 float lumen=dot(color,vec3(.21,.72,.07));
 vec3 ambient=color*(vec3(.285,.438,.625)+vec3(.22,.235,.176)*sky+vec3(.085,.061,.04)*lumen);
 ambient+=vec3(.001,.006,.029)*(.5+sky);
 ambient+=vec3(.016,.043,.071)*pow(max(0.,dot(N,vec3(.62,.67,.40))),2.)*lumen;
 ambient+=vec3(.025,.069,.096)*sky*fall(p-vec2(963.,121.),vec2(320.,245.))*(.9+.08*cos(.64*t));
 float shaft=fall(vec2(p.x+.69*p.y-968.,p.y-162.),vec2(45.,250.));
 shaft+=.57*fall(vec2(p.x+.69*p.y-1024.,p.y-93.),vec2(11.,253.));
 ambient+=vec3(.022,.048,.067)*shaft*sky*(.79+.18*sin(t*.58));
 float fog=fall(p-vec2(670.+sin(t*.19)*151.,333.),vec2(368.,44.));
 ambient+=vec3(.036,.054,.084)*fog*sky;
 // Cyan gills, mint caps and reflected light on wood, even while the camp is cold.
 float g1=spot(p,vec2(195.,350.),vec2(91.,65.),.9)+spot(p,vec2(919.,344.),vec2(58.,59.),1.8)
   +spot(p,vec2(1070.,457.),vec2(71.,43.),2.9)+spot(p,vec2(222.,628.),vec2(123.,87.),4.23)
   +spot(p,vec2(1181.,218.),vec2(71.,54.),5.27);
 float g2=spot(p,vec2(1060.,373.),vec2(79.,62.),5.96)+spot(p,vec2(1011.,665.),vec2(133.,78.),2.49);
 float emit=glow*(.64+.135*sin(time*1.4+.016*p.x+p.y*.009)+.14*sin(time*.8+p.x*.027));
 ambient+=color*cap*emit*.51;
 ambient+=(vec3(.014,.196,.231)*g1+vec3(.042,.23,.139)*g2)*glow*(.54+.59*lumen+.21*max(0.,N.y));
 ambient+=vec3(.005,.092,.10)*cap*emit;
 float vignette=1.-.33*pow(unit(length((uv-vec2(.52,.46))*1.36)),3.);
 ambient*=vignette;
 // Perspective depth and normals jointly reconstruct incident direction. The camera looks slightly down.
 float atCamp=1.-smoothstep(15.,124.,length(source-(center-vec2(0.,26.))));
 float zFire=mix(texture2D(surface,source/resolution).r+.045,.654,atCamp);
 vec2 xy=source-p;
 float depthDelta=mix(0.,(zFire-z)*1130.,geo);
 
 float h=max(0.,(z-.58)*377.+515.-p.y);
 float yLight=mix(p.y-source.y,44.-h,geo*.75);
 vec3 L=vec3(xy.x,yLight,depthDelta+24.);
 float distance2=dot(L,L);
 vec3 towards=normalize(L+vec3(.0001));
 vec3 H=normalize(towards+vec3(0.,0.,1.));
 float front=max(0.,dot(N,towards));
 float direct=mix(.62,.20+.94*front,geo);
 float atten=1./(1.+distance2/32000.);
 float close=1./(1.+distance2/6200.);
 float range=1.-smoothstep(440.,900.,sqrt(distance2));
 float lighting=atten*range;
 float shininess=mix(9.,38.,isPot);
 float spec=pow(max(0.,dot(H,N)),shininess);
 float occ=1.;
 if(p.y>510.&&p.y<650.&&p.x>351.&&p.x<1028.){
   occ-=.72*shadow(p,vec2(744.,554.),150.,5.2);
   occ-=.56*shadow(p,vec2(789.,531.),129.,5.6);
   occ-=.48*shadow(p,vec2(611.,529.),121.,5.8);
   occ-=.46*shadow(p,vec2(655.,521.),90.,4.3);
   occ-=.49*shadow(p,vec2(673.,542.),43.,15.);
   occ-=.4*shadow(p,vec2(701.,548.),40.,16.);
   occ=mix(clamp(occ,.14,1.),1.,max(rock,pole));
 }
 // Soft calibrated indirect irradiance sampled from the independent bounce-light study.
 vec3 bounce=(texture2D(indirect,mapUV).rgb-vec3(64./255.))*.80;
 bounce=max(vec3(-.04),bounce);
 float nearSurface=material*mix(1.,.78,isPot);
 vec3 reflected=bounce*vec3(.75,.74,.66)*occ*atCamp;
 vec3 tint=vec3(1.,.575,.245);
 vec3 lit=tint*(color*1.22+vec3(.13,.105,.08))*lighting*direct*occ;
 lit+=vec3(.29,.094,.017)*lighting*occ*nearSurface;
 lit+=vec3(1.,.71,.30)*spec*lighting*(.10+rock*.24+isPot*1.21+pole*.15);
 lit+=vec3(.345,.11,.015)*pow(close,1.4)*nearSurface*occ;
 // Thin cloth backlight, illuminated sleeping roll and the tent seam only when it is interactive.
 float lamp=fall(p-vec2(499.,449.),vec2(76.,98.));
 lit+=vec3(.38,.151,.018)*lamp*tent*atCamp;
 lit+=vec3(.182,.072,.012)*fall(p-vec2(484.,496.),vec2(113.,54.))*atCamp;
 lit+=vec3(.16,.06,.008)*isPot*smoothstep(463.,473.,pp.y);
 float tentGlimmer=fall(p-vec2(531.,472.),vec2(60.,27.));
 float seam=cone(p,vec2(502.,306.),vec2(439.,519.),2.2,3.8)+cone(p,vec2(508.,307.),vec2(581.,514.),2.2,3.);
 vec3 warmth=(lit+reflected+color*vec3(.063,.050,.021)*material);
 float metal=isPot;
 
 float facing=clamp(.19+.58*front+.29*lumen,0.,1.1);
 float angleRock=1.-smoothstep(517.,545.,p.y);
 float side=max(rock,max(metal,pole));
 float rim=smoothstep(.22,.96,-N.y)*smoothstep(446.,474.,pp.y);
 float woodCut=smoothstep(.25,.6,lumen);
 float recovery=mix(1.,.80*facing+.025,pole);
 recovery=mix(recovery,(.17+.59*facing)*(.4+.98*angleRock),rock);
 recovery=mix(recovery,.051+.17*front+.12*woodCut,metal);
 warmth*=recovery;
 warmth+=vec3(.97,.536,.174)*metal*(rim*.72*atCamp+spec*.73);
 warmth+=vec3(.6,.196,.024)*pole*pow(front,3.)*lumen;
 // Filmic shoulder to preserve details on hot surfaces.
 vec3 col=ambient + (vec3(1.)-ambient*.5)*(1.-exp(-max(vec3(0.),warmth)*power*vec3(1.36,1.15,1.)));
 col+=vec3(.90,.32,.022)*power*fall(p-source,vec2(98.,76.))*.29*(1.-side*.58);
 col+=vec3(.156,.09,.029)*tent*focusTent+vec3(.54,.277,.051)*(tentGlimmer+seam*1.25)*focusTent;
 float contact=fall(p-(center-vec2(0.,5.)),vec2(65.,35.));
 col+=vec3(.42,.223,.050)*contact*focusFire*(.5+.52*rock);
 // Redistribute faint sparks over the dry wood to indicate the only action.
 if(power>.01&&fireVisible>.01&&abs(p.x-center.x)<144.&&abs(p.y-center.y)<168.){
    vec2 f=center-p;
    float ember=fall(f-vec2(0.,-3.),vec2(48.,16.))*rock;
    col+=vec3(.46,.156,.014)*ember*power*fireVisible*(.53+.47*sin(p.x*1.18+time*5.5+p.y*.46));
    float smoke=fall(f-vec2(-8.,81.),vec2(41.,73.))*noise(vec2(f.x*.034,f.y*.021-t*.74));
    col+=vec3(.068,.056,.046)*smoke*power*(1.-isPot);
    col=flames(p,col,isPot);
    col+=vec3(.89,.46,.066)*fall(f-vec2(0.,15.),vec2(22.,26.))*power*fireVisible*.32*(1.-isPot);
 }
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
}

