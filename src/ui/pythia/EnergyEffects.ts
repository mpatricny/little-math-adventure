import { star, halo, type XY } from './scenery';

const columnTextures = new Map<string, HTMLCanvasElement>();
function columnTexture(color: string) {
  let c = columnTextures.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const g = c.getContext('2d')!,
    v = g.createLinearGradient(0, 512, 0, 0);
  v.addColorStop(0, '#e6ffba00');
  v.addColorStop(0.12, color + '99');
  v.addColorStop(0.62, '#9bffe970');
  v.addColorStop(1, '#aeffe100');
  g.fillStyle = v;
  g.fillRect(0, 0, 128, 512);
  g.globalCompositeOperation = 'destination-in';
  const h = g.createLinearGradient(0, 0, 128, 0);
  h.addColorStop(0, '#ffffff00');
  h.addColorStop(0.25, '#ffffff55');
  h.addColorStop(0.5, '#ffffffff');
  h.addColorStop(0.75, '#ffffff55');
  h.addColorStop(1, '#ffffff00');
  g.fillStyle = h;
  g.fillRect(0, 0, 128, 512);
  columnTextures.set(color, c);
  return c;
}
/** Shared procedural effect: no video, no baked state, no deformation of creature art. */
export function energyColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  width: number,
  t: number,
  color: string,
  strength = 1,
  reduced = false,
) {
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(columnTexture(color), x - width * 0.7, y - height, width * 1.4, height);
  const glow = ctx.createRadialGradient(x, y, 0, x, y, width * 1.1);
  glow.addColorStop(0, '#f9ef9a99');
  glow.addColorStop(1, '#f9ef9a00');
  ctx.fillStyle = glow;
  ctx.fillRect(x - width * 1.1, y - width * 1.1, width * 2.2, width * 2.2);
  ctx.lineCap = 'round';
  for (let j = 0; j < 3; j++) {
    ctx.beginPath();
    for (let i = 0; i <= 70; i++) {
      const f = i / 70,
        xx = x + Math.sin(f * Math.PI * 4 + (reduced ? 0 : t * 1.15) + (j * Math.PI * 2) / 3) * width * 0.36,
        yy = y - f * height;
      i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
    }
    ctx.strokeStyle = j === 1 ? '#fff5b4aa' : '#a0ffe8a0';
    ctx.lineWidth = j === 1 ? 2.8 : 1.6;
    ctx.stroke();
    // Reuse the spiral path to add its halo. A blurred shadow per stroke on each
    // of seven columns forced a full-frame blur for every spark in Canvas mode.
    ctx.strokeStyle = j === 1 ? '#fff3b12b' : '#82ffdc2b';
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  for (let i = 0; i < 11; i++) {
    const f = (i / 11 + (reduced ? 0 : t * 0.07)) % 1,
      yy = y - f * height,
      xx = x + Math.sin(i * 31.7) * width * 0.23;
    ctx.globalAlpha = strength * Math.sin(f * Math.PI) * 0.8;
    ctx.strokeStyle = '#e7ffd1';
    ctx.lineWidth = 1.5;
    const s = width * 0.045;
    ctx.beginPath();
    ctx.moveTo(xx, yy - s);
    ctx.lineTo(xx + s * 0.6, yy);
    ctx.lineTo(xx, yy + s);
    ctx.lineTo(xx - s * 0.6, yy);
    ctx.closePath();
    ctx.moveTo(xx, yy - s * 1.5);
    ctx.lineTo(xx, yy + s * 1.5);
    ctx.stroke();
  }
  ctx.globalAlpha = strength;
  ctx.beginPath();
  ctx.ellipse(x, y, width * 0.75, width * 0.22, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#fff0b5b0';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}
export function energyRay(
  ctx: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  t: number,
  amount = 1,
  strong = false,
  reduced = false,
) {
  if (amount <= 0) return;
  const length = Math.hypot(b.x - a.x, b.y - a.y) * amount;
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  ctx.globalCompositeOperation = 'screen';
  const width = strong ? 20 : 11;
  const glow = ctx.createLinearGradient(0, -width, 0, width);
  glow.addColorStop(0, '#cffff000');
  glow.addColorStop(0.5, strong ? '#ffe9a7a5' : '#bcffe052');
  glow.addColorStop(1, '#cffff000');
  ctx.fillStyle = glow;
  ctx.fillRect(0, -width, length, 2 * width);
  ctx.fillStyle = strong ? '#ffe9a7aa' : '#b8f4ca80';
  ctx.fillRect(0, strong ? -3.5 : -2, length, strong ? 7 : 4);
  ctx.fillStyle = '#fff9cf';
  ctx.fillRect(0, strong ? -1.25 : -0.75, length, strong ? 2.5 : 1.5);
  if (!reduced) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const x = ((t * 0.23 + i / 4) % 1) * length;
      ctx.moveTo(x, 0);
      ctx.arc(x, 0, strong ? 3 : 2, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();
}

export function ritualFloor(graph: XY, den: boolean) {
  return {
    x: graph.x,
    y: graph.y + (den ? 34 : -7),
    dist: den ? 491 : 479,
    floor: den ? 0.457 : 0.54,
    hue: den ? '#ffc766' : '#aafcf2',
  };
}
type Surface = ReturnType<typeof ritualFloor>;

/** Projected into the same local coordinates as the stone runes and the pond reflections. */
export function lightRim(
  ctx: CanvasRenderingContext2D,
  surface: Surface,
  t: number,
  total: number,
  lit: number,
) {
  const { dist, floor, hue } = surface;
  const sweep = (2 * Math.PI) / total;
  for (let i = 0; i < total; i++) {
    const from = Math.PI / 2 + i * sweep + 0.037,
      to = from + sweep - 0.074;
    const progress = Math.min(1, Math.max(0, lit - i));
    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = hue;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, dist, from, to);
    ctx.stroke();
    const tip = from + (to - from) * progress;
    if (progress > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, dist, from, tip);
      ctx.strokeStyle = hue;
      for (const [width, alpha] of [
        [35, 0.09],
        [18, 0.22],
        [8, 0.6],
        [3, 0.97],
      ]) {
        ctx.globalAlpha = alpha;
        ctx.lineWidth = width;
        if (width === 3) ctx.strokeStyle = '#fffce1';
        ctx.stroke();
      }
      // Sparks move along the lit portion of the rim, below the puzzle.
      for (let j = 0; j < 11; j++) {
        const f = (j / 11 + t * 0.11) % 1;
        const a = from + (tip - from) * f;
        const radius = dist + Math.sin(j * 3.7 + t * 2) * 13;
        ctx.save();
        ctx.translate(radius * Math.cos(a), radius * Math.sin(a));
        ctx.scale(1, 1 / floor);
        ctx.globalAlpha = Math.sin(f * Math.PI) * 0.9;
        star(ctx, 0, 0, 3 + (j % 4), '#ffffdb');
        ctx.restore();
      }
    }
    ctx.save();
    const head = progress > 0 ? tip : to;
    ctx.translate(Math.cos(head) * dist, Math.sin(head) * dist);
    ctx.scale(1, 1 / floor);
    ctx.globalAlpha = progress > 0 ? 1 : 0.58;
    if (progress > 0) halo(ctx, 0, 0, progress < 1 ? 93 : 52, hue, 0.98);
    star(ctx, 0, 0, progress > 0 ? (progress < 1 ? 25 : 16) : 9, progress > 0 ? '#fffde3' : hue);
    ctx.restore();
  }
}

/** Follow the completed stroke to the next portrait. Light travels behind the
 * numbers and never lands on a possible answer. Also used for the scene lighting. */
export function rimEnd(surface: Surface, solved: number, total: number): XY {
  const angle = Math.PI / 2 + (2 * Math.PI * solved) / total - 0.037;
  return {
    x: surface.x + surface.dist * Math.cos(angle),
    y: surface.y + surface.dist * surface.floor * Math.sin(angle),
  };
}
export function passLight({ x, y }: XY, to: XY, progress: number) {
  const f = Math.max(0, Math.min(1, progress));
  const arc = 2 * f * (1 - f);
  return {
    x: x + (to.x - x) * f + arc * 96,
    y: y + (to.y - y) * f - arc * Math.min(y - to.y, 247),
  };
}
export function drawHandoff(
  ctx: CanvasRenderingContext2D,
  from: XY,
  hue: string,
  to: XY,
  progress: number,
) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 13; i >= 0; i--) {
    const f = progress - i * 0.016;
    if (f < 0) continue;
    const { x, y } = passLight(from, to, f);
    const size = 1 - i / 14;
    const offset = Math.sin(i * 2.45) * i * 1.65;
    ctx.globalAlpha = size;
    halo(ctx, x, y + offset, (i === 0 ? 75 : 32) * size, hue);
    star(ctx, x, y + offset, (i === 0 ? 22 : 8) * size, '#fffde0');
  }
  ctx.restore();
}
