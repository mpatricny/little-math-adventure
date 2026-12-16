precision highp float;
varying vec2 uv;
uniform sampler2D farPlane, architecture, center, front, resident, depthMap, normals;
uniform vec2 camera, lamp, source, gate;
uniform vec3 tint;
uniform float time, power, point, pulse;
vec4 over(vec4 low,vec4 hi){return low*(1.0-hi.a)+hi;}
uniform vec4 depths;
uniform float last;
const vec2 aspect=vec2(1.7777778,1.);
vec3 illuminate(vec2 pos,vec2 light,float z,vec3 n,vec3 color,float width,float depth,vec3 base){
  vec2 delta=(light-pos)*aspect;
  vec3 ray=normalize(vec3(delta,z));
  float diff=max(0.,dot(n,ray));
  float reflection=pow(max(0.,dot(n,normalize(ray+vec3(0.,0.,1.)))),15.);
  float falloff=exp(-dot(delta,delta)/(width*width));
  return color*falloff*(0.40+0.60*depth)*((0.07+0.54*diff)*base+.20*reflection+.025);
}
void main() {
  vec2 p=.5+(uv-.5)*.986;
  vec4 col=texture2D(farPlane,p+camera*depths.x);
  col=over(col,texture2D(architecture,p+camera*depths.y));
  col=over(col,texture2D(center,p+camera*depths.z));
  col=over(col,texture2D(front,p+camera*depths.w));
  col=over(col,texture2D(resident,p+camera*last));
  float d=texture2D(depthMap,p).r;
  vec2 q=p+camera*d;
  vec3 n=texture2D(normals,q).rgb*2.-1.;
  n=normalize(vec3(-n.xy,max(.16,n.z)));
  vec3 raw=col.rgb;
  float flicker=.84+.1*sin(time*2.7)+.035*sin(time*7.6);
  vec3 radiance=illuminate(q,source,.18,n,tint,.31,d,raw)*flicker*.69;
  radiance+=illuminate(q,gate,.12,n,vec3(.31,.81,1.),.24,d,raw)*(.48+.22*sin(time*1.72)+pulse);
  radiance+=illuminate(uv,lamp,.095,n,vec3(1.,.84,.5),.215,d,raw)*point;
  vec3 result=(raw-.42)*1.045+.42 + (radiance-raw*.027)*power;
  result*=1.-.33*pow(dot(uv-.5,uv-.5),1.7);
  gl_FragColor=vec4(result,1.);
}
