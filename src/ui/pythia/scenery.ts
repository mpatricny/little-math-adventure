import fragment from './light.glsl?raw';
import { foreground } from './foreground';

export const W = 1672,
  H = 941;
export type XY = { x: number; y: number };
export type Artwork = Record<string, HTMLImageElement>;
const vertex = `
attribute vec2 pos;
varying vec2 uv;
void main(){
 gl_Position=vec4(pos,0.,1.);
 uv=vec2(.5+pos.x*.5,.5-pos.y*.5);
}`;
const samplers = ['farPlane', 'landscape', 'floorPlane', 'sculptures', 'front', 'depthMap', 'normals'];
const planes = ['0', '1', '2', '3', '4', 'depth', 'normal'];
const layers = (art: Artwork, den: boolean, bank: string) =>
  planes.map((layer) => (layer === '4' ? foreground(art, den, bank) : art[(den ? 'den-' : 'spring-') + layer]));
function renderer(gl: WebGLRenderingContext) {
  const program = gl.createProgram()!;
  for (const [kind, text] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader) || 'Shader');
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) || 'Link');
  gl.useProgram(program);
  const vb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, 'pos');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const locations = Object.fromEntries(
    ['time', 'charge', 'camera', 'lamp', 'den', 'tint', 'omitFox'].map((k) => [
      k,
      gl.getUniformLocation(program, k),
    ]),
  );
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
  const textures = samplers.map((name, i) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program, name), i);
    return tex;
  });
  let last: TexImageSource | undefined;
  return (
    art: Artwork,
    den: boolean,
    t: number,
    dx: number,
    dy: number,
    charge: number,
    lamp: XY,
    tint: number[],
    omitFox: boolean,
    bank: string,
  ) => {
    if (foreground(art, den, bank) !== last) {
      layers(art, den, bank).forEach((img, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, textures[i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      });
      last = foreground(art, den, bank);
    }
    gl.uniform1f(locations.time, t);
    gl.uniform1f(locations.charge, charge);
    gl.uniform1f(locations.den, +den);
    gl.uniform1f(locations.omitFox, +omitFox);
    gl.uniform2f(locations.camera, dx, dy);
    gl.uniform2f(locations.lamp, lamp.x / W, lamp.y / H);
    gl.uniform3fv(locations.tint, tint);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// The landscape remains usable if accelerated graphics are unavailable.
export class Stage {
  view = { x: 0, y: 0, dx: 0, dy: 0 };
  get backgroundWidth() { return this.layer.width; }
  private paint?: ReturnType<typeof renderer>;
  private last = -100;
  private previous = '';
  private focus = { x: W * 0.45, y: H * 0.53 };
  private moved = -10000;
  followPointer() {
    return performance.now() - this.moved < 1550;
  }
  private px = 0.5;
  private py = 0.5;
  constructor(
    private layer: HTMLCanvasElement,
    private surface: HTMLElement,
    private accelerated: boolean,
    private art: Artwork,
    private ctx: CanvasRenderingContext2D,
  ) {
    this.surface.addEventListener('pointermove', (e) => {
      const rect = this.surface.getBoundingClientRect();
      this.moved = performance.now();
      this.px = (e.clientX - rect.x) / rect.width;
      this.py = (e.clientY - rect.y) / rect.height;
    });
    this.surface.addEventListener('pointerleave', () => {
      this.px = this.py = 0.5;
      this.moved = -10000;
    });
    this.layer.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.paint = undefined;
      this.hide();
      this.layer.dataset.mode = '2d';
    });
    this.layer.addEventListener('webglcontextrestored', () => this.init());
    this.init();
  }
  private init() {
    if (this.accelerated) {
      try {
        const gl = this.layer.getContext('webgl', {
          antialias: false,
          powerPreference: 'low-power',
          alpha: false,
          depth: false,
          stencil: false,
        });
        if (gl) this.paint = renderer(gl);
      } catch (error) {
        console.warn(error);
      }
    }
    this.layer.dataset.mode = this.paint ? 'webgl' : '2d';
    this.hide();
  }
  hide() {
    this.layer.hidden = true;
    this.previous = '';
  }
  draw(
    bank: string,
    den: boolean,
    t: number,
    charge: number,
    tint: string,
    still: boolean,
    foxSite: boolean,
    move?: XY,
  ) {
    // Layer 3 is a pair of fox sculptures at the pass, and roots at the spring.
    const omitFox = den && !foxSite;
    const key = bank;
    const enter = this.previous !== key;
    const dt = Math.max(0.001, Math.min(0.1, t - this.last));
    const target = move || { x: this.px * W, y: this.py * H };
    const inertia = still || enter ? 1 : 1 - Math.exp(-dt * 5);
    this.focus.x += (target.x - this.focus.x) * inertia;
    this.focus.y += (target.y - this.focus.y) * inertia;
    const dx = still ? 0 : 0.0023 * Math.sin(0.28 * t) + 0.007 * (this.focus.x / W - 0.5);
    const dy = still ? 0 : 0.0024 * Math.cos(0.37 * t) + 0.007 * (this.focus.y / H - 0.5);
    this.previous = key;
    if (this.paint) {
      if (this.layer.hidden) this.layer.hidden = false;
      if (!enter && t >= this.last && t - this.last < 1 / 36 && !still) return;
      this.last = t;
      this.view = { dx, dy, ...this.focus };
      this.paint(
        this.art,
        den,
        t,
        dx,
        dy,
        charge,
        this.focus,
        [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16) / 255),
        omitFox,
        bank,
      );
    } else {
      this.last = t;
      this.view = { dx, dy, ...this.focus };
      const c = this.ctx,
        zoom = W / 0.986,
        high = (zoom * 9) / 16;
      const frames = layers(this.art, den, bank);
      for (const [i, d] of [0.1, 0.3, 0.56, 0.79, 1].entries()) {
        if (i === 3 && omitFox) continue;
        c.drawImage(
          frames[i],
          (W - zoom) / 2 - dx * d * zoom,
          (H - high) / 2 - (dy * d + (den && !i ? 0.185 : 0)) * high,
          zoom,
          high,
        );
      }
      c.save();
      c.globalCompositeOperation = 'screen';
      halo(c, this.focus.x, this.focus.y, 238, den ? '#ffc391' : '#95fff4', 0.13);
      if (charge) halo(c, W / 2, H * 0.5, 540, tint, 0.28 * charge);
      c.restore();
    }
  }
}
// A lit ritual draws hundreds of glints per frame. A unit gradient follows
// the canvas transform, so keep one per colour instead of one per particle.
const halos = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasGradient>>();
export function halo(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, power = 1) {
  if (power <= 0 || r <= 0) return;
  let palette = halos.get(c);
  if (!palette) halos.set(c, palette = new Map());
  let g = palette.get(color);
  if (!g) {
    g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(0.52, color + '4b');
    g.addColorStop(1, color + '00');
    palette.set(color, g);
  }
  c.save();
  c.globalAlpha *= Math.min(1, power);
  c.transform(r, 0, 0, r, x, y);
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(r * 0.72, r);
  c.beginPath();
  c.moveTo(0, -1);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(0.075, -0.075, 1, 0);
    c.rotate(Math.PI / 2);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.restore();
}
export function ripple(c: CanvasRenderingContext2D, x: number, y: number, r: number, f: number, color: string) {
  c.save();
  c.globalCompositeOperation = 'screen';
  c.globalAlpha *= Math.sin(f * Math.PI) * 0.46;
  c.lineWidth = 1.6;
  c.strokeStyle = color;
  c.beginPath();
  c.ellipse(x, y, r * (0.42 + 0.65 * f), r * (0.09 + 0.18 * f), 0, f, 5.46 + f);
  c.stroke();
  c.restore();
}
const rand = (i: number) => {
  const a = Math.sin(i * 37.18 + 13.41) * 8913.725;
  return a - Math.floor(a);
};
const maple = new Path2D(
  'M0 10 Q-1 6 -1 4 L-6 6 -5 3 -12 -1 -9 -2 -10 -6 -5 -5 -4 -8 -2 -6 0 -13 3 -6 6 -8 6 -4 11 -5 10 -2 13 0 6 3 6 6 1 4 1 11 Z',
);
export function atmosphere(c: CanvasRenderingContext2D, t: number, den: boolean, color: string, charge: number) {
  c.save();
  c.globalCompositeOperation = 'screen';
  const lights = den
    ? [
        [400, 232],
        [548, 195],
        [1126, 195],
        [1270, 232],
      ]
    : [
        [148, 416],
        [1514, 407],
      ];
  for (const [x, y] of lights) {
    const flame = Math.sin(t * 5 + x) * 0.075 + Math.sin(t * 7 + x * 0.15) * 0.055;
    halo(c, x, y, 114, '#ffb23b', 0.43 + flame);
    halo(c, x, y, 26, '#ffe7a0', 0.73 + flame);
  }
  if (!den) {
    for (let i = 0; i < 30; i++) {
      const f = (t * (0.8 + 0.35 * rand(i)) + rand(i + 8)) % 1;
      const x = 461 + (rand(i) * 2 - 1) * (27 + 11 * f) + 39 * Math.sqrt(f),
        y = 175 + 194 * f;
      c.globalAlpha = 0.3 * Math.sin(f * Math.PI);
      c.strokeStyle = '#c2fbf9';
      c.lineWidth = 1.25 + 1.6 * rand(4 * i);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 2, y + 7 + 16 * f);
      c.stroke();
    }
    for (let i = 0; i < 42; i++) {
      const f = (t * (0.72 + rand(i) * 0.6) + rand(i + 23)) % 1;
      const x = 502 + (rand(i) * 2 - 1) * (31 + 78 * f),
        y = 380 - (32 * rand(i + 15) + 7) * 4 * f * (1 - f);
      c.globalAlpha = 1 - f;
      halo(c, x, y, 1.8 + 3 * rand(i + 77), '#cafdfa', 0.78);
    }
    c.globalAlpha = 1;
    halo(c, 504, 379, 82, '#a8feff', 0.29 + 0.05 * Math.sin(t * 3));
    for (let i = 0; i < 3; i++) ripple(c, 500, 382, 122, (t * 0.42 + i / 3) % 1, '#a9ede8');
    for (let i = 0; i < 8; i++)
      ripple(
        c,
        278 + 1134 * rand(i),
        510 + 217 * rand(i + 19),
        33 + 30 * rand(i + 42),
        (t * 0.26 + rand(i + 7)) % 1,
        '#7dcbc9',
      );
    for (const [x, y] of [
      [261, 730],
      [1400, 760],
    ])
      halo(c, x, y, 92, '#ffdd82', 0.25 + 0.1 * Math.sin(t * 2 + x));
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 66; i++) {
    const sign = i % 2 === 0 ? -1 : 1;
    const x = W / 2 + sign * (215 + 604 * rand(i)) + Math.sin(t * 0.83 + i * 65) * 21;
    const f = (t * (0.04 + rand(i + 6) * 0.035) + rand(i + 16)) % 1;
    const y = 775 - f * 675 + 14 * Math.cos(i + t * 1.27);
    const a = Math.sin(f * Math.PI) * (0.52 + 0.46 * Math.sin(t * 2.7 * rand(i + 34) + i));
    const r = (0.9 + rand(i + 20) * 2.6) * (1 + 0.5 * charge);
    c.globalAlpha = a;
    halo(c, x, y, r * 4.5, i % 3 === 0 ? color : '#ffc950', 0.66);
    c.fillStyle = '#fff9b1';
    c.beginPath();
    c.arc(x, y, r * 0.79, 0, Math.PI * 2);
    c.fill();
    if (i % 8 === 0) star(c, x, y, r * 2.8, '#fff8c2');
  }
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < (den ? 18 : 7); i++) {
    const k = i + 341,
      f = (t * (0.044 + 0.044 * rand(k)) + rand(k + 5)) % 1;
    const x = (i % 2 === 0 ? 188 : W - 193) + 251 * (rand(k + 3) - 0.5) + Math.sin(f * 13 + i * 5) * 68;
    const s = 0.45 + 0.57 * rand(k + 4);
    c.save();
    c.globalAlpha = 0.86 * Math.sin(f * Math.PI);
    c.translate(x, f * 834);
    c.rotate(3 * f + Math.sin(i + t * 1.6));
    c.scale(s, s);
    c.fillStyle = den ? ['#ec8728', '#cb4923', '#e7a233'][i % 3] : '#c0d364';
    if (den) c.fill(maple);
    else {
      c.beginPath();
      c.ellipse(0, 0, 5, 11, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
  c.restore();
}
