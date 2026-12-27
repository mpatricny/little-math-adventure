import { W, H, halo, ripple, star, type Artwork, type XY } from './scenery';
import sites from './homes.json';
import seats from './landings.json';

import motion from './windows.json';
import newSheets from './frames.json';
type Pet = keyof typeof motion;
type View = XY & { dx: number; dy: number };
type Context = CanvasRenderingContext2D;
const settings = new Map(sites.map((site) => [site.pet, site]));
const lip = new Map(
  Object.entries(seats)
    .filter(([, seat]) => seat.lip)
    .map(([id, seat]) => [id, new Path2D(seat.lip)]),
);
const rgb = (s: string) => [1, 3, 5].map((i) => parseInt(s.substring(i, i + 2), 16) / 255);

// One scratch surface. At most one hero is visible. Only refresh the image
// data when the actual frame, or the light falling on it, has changed.
class LitSprite {
  private layer = document.createElement('canvas');
  private c = this.layer.getContext('2d', { willReadFrequently: true })!;
  private stamp = '';
  private lastLight = '';
  private diffuse!: ImageData;
  private relief!: ImageData;
  private output!: ImageData;
  paint(
    art: Artwork,
    pet: Pet,
    f: number,
    t: number,
    x: number,
    y: number,
    flip: boolean,
    source: View,
    charge: number,
    tint: string,
    stone: boolean,
  ) {
    const sheet = newSheets[pet],
      w = sheet.width,
      h = sheet.height;
    const id = pet + '-' + f;
    if (id !== this.stamp) {
      this.stamp = id;
      this.lastLight = '';
      if (!this.output || this.layer.width !== w || this.layer.height !== h) {
        this.layer.width = w;
        this.layer.height = h;
        this.output = this.c.createImageData(w, h);
      } else {
        // A new pose may expose pixels covered by the previous silhouette.
        this.output.data.fill(0);
      }
      const frame = (prefix: string) => {
        this.c.clearRect(0, 0, w, h);
        this.c.drawImage(art[prefix + '-' + pet], (f % 4) * w, Math.floor(f / 4) * h, w, h, 0, 0, w, h);
        return this.c.getImageData(0, 0, w, h);
      };
      this.diffuse = frame('idle');
      this.relief = frame('relief');
    }
    const key = [
      Math.floor(t * 24),
      Math.floor(source.x / 9),
      Math.floor(source.y / 9),
      Math.round(charge * 64),
    ].join('/');
    if (this.lastLight === key) return this.layer;
    this.lastLight = key;
    const base = this.diffuse.data,
      normal = this.relief.data,
      out = this.output.data;
    const dx = (source.x - x) * (flip ? -1 : 1),
      dy = y - 70 - source.y;
    const length = Math.hypot(dx, dy, 210);
    const lx = dx / length,
      ly = dy / length,
      lz = 210 / length;
    const power = 0.12 + 34000 / (length * length) + charge * 0.57;
    const lamp = (flip ? -1 : 1) * (stone ? -0.52 : -0.44);
    const fire = 1 + 0.1 * Math.sin(t * 5 + x) + 0.05 * Math.cos(t * 7);
    const [red, green, blue] = rgb(tint);
    const warm = stone ? 0.97 : 0.76;
    for (let i = 0; i < base.length; i += 4) {
      if (!base[i + 3]) continue;
      const nx = (normal[i] - 128) / 127,
        ny = (normal[i + 1] - 128) / 127,
        nz = (normal[i + 2] - 128) / 127;
      const up = Math.max(0, lamp * nx + 0.78 * ny + 0.41 * nz);
      const light = Math.max(0, lx * nx + ly * ny + lz * nz);
      const rim = 1 - Math.max(0, nz);
      const bounce = Math.max(0, -ny);
      const shade = 0.73 + 0.26 * up + 0.06 * nz - 0.155 * bounce;
      const sun = fire * up * (9 + 28 * rim) * warm;
      const square = light * light;
      const fourth = square * square;
      const shine = power * light * (29 + 76 * rim + 29 * fourth * fourth);
      out[i] = (base[i] * 1.03 - 2.82) * shade + sun + shine * red + bounce * (stone ? 16 : 2);
      out[i + 1] =
        (base[i + 1] * 1.03 - 2.82) * shade + sun * 0.68 + shine * green + bounce * (stone ? 6 : 11);
      out[i + 2] =
        (base[i + 2] * 1.03 - 2.82) * (shade + 0.035) + sun * 0.2 + shine * blue + bounce * (stone ? 4 : 14);
      out[i + 3] = base[i + 3];
    }
    this.c.putImageData(this.output, 0, 0);
    return this.layer;
  }
}
const actor = new LitSprite();

// Local playback clock. A charging pillar can interrupt a rest but never
// interrupts an active gesture or skips to a different pose mid-frame.
class Playback {
  private id = '';
  private start = 0;
  private charged = false;
  frame(
    id: Pet,
    time: number,
    celebrating: boolean,
    still: boolean,
    frames: number[],
    pause: number,
    fps: number,
  ) {
    const key = id;
    if (this.id !== key || time < this.start || still) {
      this.start = time;
      this.id = key;
      this.charged = false;
    }
    if (still) return frames[0];
    const duration = frames.length / fps;
    const phase = (time - this.start) % (duration + pause);
    if (celebrating && !this.charged && phase >= duration) this.start = time;
    this.charged = celebrating;
    const elapsed = (time - this.start) % (duration + pause);
    return elapsed >= duration ? frames[0] : frames[Math.min(frames.length - 1, Math.floor(elapsed * fps))];
  }
}
const player = new Playback();

function shade(c: Context, x: number, y: number, w: number, h: number, ink: string, a: number) {
  c.save();
  c.translate(x, y);
  c.scale(1, h / w);
  halo(c, 0, 0, w, ink, a);
  c.restore();
}

export function drawHabitat(
  c: Context,
  art: Artwork,
  id: string,
  color: string,
  time: number,
  charge: number,
  view: View,
  still: boolean,
  celebrating: boolean,
) {
  const home = settings.get(id)!;
  const pet = home.pet as Pet;
  const stone = home.room !== 'spring';
  const [x, y, size] = seats[pet].spot;
  const right = Number(x > 800);
  const sheet = newSheets[pet];
  const def = motion[pet];
  const fps = 6;
  const frame = player.frame(pet, time, celebrating, still, sheet.frames, def.pause, fps);
  const zoom = W / 1600 / 0.986;
  const depth = 1;
  const originX = W * 0.5 - (800 + view.dx * 1600 * depth) * zoom;
  const originY = H * 0.5 - (450 + view.dy * 900 * depth) * zoom;
  const px = originX + x * zoom,
    py = originY + y * zoom;
  const sprite = actor.paint(art, pet, frame, time, px, py, home.reverse, view, charge, color, stone);
  const scale = size / def.span;
  const bodyHeight = def.height * scale;
  c.save();
  c.translate(originX, originY);
  c.scale(zoom, zoom);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';

  c.save();
  c.globalCompositeOperation = 'screen';
  const lampX = (view.x - originX) / zoom,
    lampY = (view.y - originY) / zoom;
  const proximity = Math.hypot(lampX - x, lampY - y);
  halo(c, lampX, lampY, 193, stone ? '#ffd293' : '#8ff5ef', 0.105 * Math.max(0, 1 - proximity / 280));
  for (const [cx, cy, w] of home.residents) {
    halo(c, cx, cy - w * 0.45, w * 1.25, color, 0.017 + 0.105 * charge);
  }
  if (charge) halo(c, x, y - size * 0.4, size * 0.86, color, 0.34 * charge);
  c.restore();
  if (pet === 'pet_slime') {
    for (const delta of [0, 0.5]) ripple(c, x, y - 2, 130, (time * 0.41 + delta) % 1, '#bdfced');
    ripple(c, 1303, 580, 59, (time * 0.33) % 1, '#a4eddc');
  }
  if (pet === 'pet_beast') ripple(c, 1327, 613, 77, (time * 0.36) % 1, '#e5e2ff');
  if (pet === 'pet_leafy') ripple(c, 1284, 592, 48, (time * 0.48) % 1, '#b5ecfd');
  c.save();
  c.translate(x, y);
  if (home.reverse) c.scale(-1, 1);
  const ink = stone ? '#260f1b' : '#071819';
  const bias = (home.reverse ? -1 : 1) * (x > 800 ? 1 : -1);
  shade(c, bias * size * 0.056, -3, size * 0.61, size * 0.128, ink, 0.74);
  const slime = pet === 'pet_slime';
  for (const foot of def.feet)
    shade(c, foot * size, -1, size * (slime ? 0.43 : 0.117), size * (slime ? 0.067 : 0.037), ink, 0.94);
  c.drawImage(
    sprite,
    -def.anchor[0] * scale,
    -def.anchor[1] * scale,
    (sheet.width * scale) / sheet.scale,
    (sheet.height * scale) / sheet.scale,
  );
  c.restore();

  // Repeat only the actual low edge of the foreground, aligned with the backing tile.
  // This lets paws sink a few pixels into grass, leaves or flowers.
  const mask = lip.get(pet);
  if (mask) {
    c.save();
    c.clip(mask);
    c.drawImage(art[pet + '-' + right], 1200 * right, 320);
    c.restore();
  }
  for (let i = 0; i < (charge ? 9 : 4); i++) {
    const u = (time * (0.22 + i * 0.013) + i * 0.317) % 1;
    const sx = x + (i % 2 === 0 ? -1 : 1) * (0.38 + 0.095 * Math.cos(i * 6.4 + time)) * size;
    const sy = y - bodyHeight * (u * 0.92 + 0.04);
    c.globalAlpha = Math.sin(u * Math.PI);
    halo(c, sx, sy, 8 + charge * 7, color, 0.9);
    star(c, sx, sy, 3.7 + charge * 2.3, '#fff7c0');
  }
  c.restore();
}
