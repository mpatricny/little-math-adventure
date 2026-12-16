import light from './attic.glsl?raw';
const vertex =
  'attribute vec2 pos;varying vec2 uv;void main(){uv=.5+pos*vec2(.5,-.5);gl_Position=vec4(pos,0.,1.);}';
const W = 960,
  H = 540;
export function webgl(canvas) {
  const g = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: false,
  });
  if (!g || g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS) < 7) return null;
  const program = g.createProgram();
  for (const [type, src] of [
    [g.VERTEX_SHADER, vertex],
    [g.FRAGMENT_SHADER, light],
  ]) {
    const shader = g.createShader(type);
    g.shaderSource(shader, src);
    g.compileShader(shader);
    if (!g.getShaderParameter(shader, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(shader));
    g.attachShader(program, shader);
    g.deleteShader(shader);
  }
  g.linkProgram(program);
  if (!g.getProgramParameter(program, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(program));
  g.useProgram(program);
  const target = g.TEXTURE_2D,
    bind = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, bind);
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, 1, -1, -1, 1, 1, 1, -1]), g.STATIC_DRAW);
  const pos = g.getAttribLocation(program, 'pos');
  g.enableVertexAttribArray(pos);
  g.vertexAttribPointer(pos, 2, g.FLOAT, false, 0, 0);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const uniforms = {};
  const u = (k) => (uniforms[k] ??= g.getUniformLocation(program, k));
  const textures = ['farPlane', 'architecture', 'center', 'front', 'resident', 'depthMap', 'normals'].map(
    (k, i) => {
      const t = g.createTexture();
      g.activeTexture(g.TEXTURE0 + i);
      g.bindTexture(target, t);
      for (const param of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(target, param, g.LINEAR);
      for (const param of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(target, param, g.CLAMP_TO_EDGE);
      g.uniform1i(u(k), i);
      return t;
    },
  );
  return {
    scene(art, config) {
      textures.forEach((tex, i) => {
        g.activeTexture(g.TEXTURE0 + i);
        g.bindTexture(target, tex);
        g.texImage2D(target, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, art[i]);
      });
      const { light, gate, depths } = config;
      g.uniform2f(u('source'), light[0] / W, light[1] / H);
      g.uniform2f(u('gate'), gate[0] / W, gate[1] / H);
      g.uniform3f(u('tint'), ...light.slice(2));
      g.uniform4f(u('depths'), ...depths.slice(0, 4));
      g.uniform1f(u('last'), depths[4]);
    },
    paint({ t, dx, dy, x, y, point, lit, pulse }) {
      g.viewport(0, 0, canvas.width, canvas.height);
      g.uniform2f(u('camera'), dx / W, dy / H);
      g.uniform2f(u('lamp'), x / W, y / H);
      for (const [k, v] of Object.entries({ time: t, point, power: lit ? 1 : 0, pulse })) g.uniform1f(u(k), v);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    },
  };
}
