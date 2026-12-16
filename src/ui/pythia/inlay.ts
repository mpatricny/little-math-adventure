import { type XY, halo, star } from './scenery';

type Brush = CanvasRenderingContext2D;
const paint: Record<string, string[]> = {
  yellow: ['#864207', '#ffba14', '#fffcae', '#ffda44'],
  blue: ['#0c466e', '#159eee', '#e2ffff', '#69d6ff'],
  green: ['#045144', '#17b77d', '#c8ffb7', '#50ffc0'],
  red: ['#872022', '#eb3d37', '#ffe3b6', '#ff8271'],
};
function gradient(c: Brush, y1: number, y2: number, colors: string[]) {
  const g = c.createLinearGradient(0, y1, 0, y2);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function disk(c: Brush, r: number, f: string | CanvasGradient) {
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fillStyle = f;
  c.fill();
}
function border(c: Brush, r: number, w: number, color: string | CanvasGradient) {
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}
function lens(c: Brush, x: number, y: number, r: number, warm: boolean) {
  c.save();
  c.translate(x, y);
  const inset = new Path2D('M0 -10 L7 0 0 10 -7 0 Z');
  c.scale(r / 10, r / 10);
  c.fillStyle = gradient(c, -8, 8, warm ? ['#fff2a1', '#ec681e', '#951d07'] : ['#e3ffac', '#00bea4', '#06463a']);
  c.strokeStyle = '#6b3811';
  c.lineWidth = 5;
  c.stroke(inset);
  c.lineWidth = 2;
  c.strokeStyle = '#ffdc85';
  c.stroke(inset);
  c.fill(inset);
  c.fillStyle = '#fffdba';
  c.fillRect(-2, -4, 2.7, 3.8);
  c.restore();
}
export class Inlay {
  private cache = new Map<string, HTMLCanvasElement>();
  constructor(
    private c: Brush,
    private texture: HTMLImageElement,
  ) {}
  // Each reusable surface shares one silhouette, hewn-stone texture and light direction.
  private face(warm: boolean, empty: boolean, pebble: boolean, rule: boolean) {
    const key = [warm, empty, pebble, rule].join(':');
    let art = this.cache.get(key);
    if (art) return art;
    art = document.createElement('canvas');
    art.width = art.height = 384;
    const c = art.getContext('2d')!;
    c.translate(192, 192);
    c.scale(2, 2);
    const gold = gradient(c, -73, 72, ['#ffefad', '#d79837', '#854718', '#ffdc78', '#a56222']);
    const metal = gradient(
      c,
      -76,
      78,
      warm ? ['#ffdf97', '#a65e25', '#54270d', '#cb7732'] : ['#feefbb', '#578179', '#23443e', '#98bc8b'],
    );
    c.save();
    c.translate(0, 5);
    disk(c, 71, '#281e15');
    border(c, 68, 4, '#42311f');
    c.restore();
    disk(c, 71, metal);
    border(c, 70, 2, '#48351f');
    border(c, 67, 1.8, '#fff0aac4');
    disk(c, 62, '#312a20');
    border(c, 62, 3, gold);
    c.save();
    c.beginPath();
    c.arc(0, 0, 59, 0, Math.PI * 2);
    c.clip();
    const cell = this.texture.naturalWidth / 2,
      h = this.texture.naturalHeight,
      ratio = cell / h;
    const d = pebble ? 239 : 160;
    c.drawImage(this.texture, pebble ? cell : 0, 0, cell, h, (-d * ratio) / 2, -d / 2, d * ratio, d);
    if (pebble) disk(c, 61, '#ffe7a187');
    const g = c.createRadialGradient(-7, -16, 11, 0, 0, 62);
    const colors = empty
      ? warm
        ? ['#6a3917df', '#4b291bec', '#1a1011fa']
        : ['#165653db', '#093836eb', '#051e23fb']
      : ['#fff5bfdd', '#ffe2a37d', '#9d693a52'];
    g.addColorStop(0, colors[0]);
    g.addColorStop(0.79, colors[1]);
    g.addColorStop(1, colors[2]);
    disk(c, 60, g);
    c.restore();
    border(c, 58, 1.7, empty ? '#dea95b' : '#ffedb5');
    if (empty && !rule) {
      c.setLineDash([6, 7.36]);
      border(c, 46.6, 2.7, '#ffecacb5');
      c.setLineDash([]);
    }
    c.strokeStyle = '#fff9bd';
    c.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI * 0.5);
      c.beginPath();
      c.arc(0, 0, 65, 0.19, 0.53);
      c.stroke();
      if (!pebble) lens(c, 0, -66, 7, warm);
    }
    this.cache.set(key, art);
    return art;
  }
  stone(
    x: number,
    y: number,
    r: number,
    warm: boolean,
    empty = false,
    lit = false,
    pebble = false,
    t = 0,
    rule = false,
  ) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    const d = (r * 96) / 71;
    if (lit) {
      halo(c, 0, 0, r * 1.72, warm ? '#ff9b27' : '#6dffdb', 0.72);
      c.shadowColor = '#ffe165';
      c.shadowBlur = 23;
    } else {
      c.shadowColor = '#061710bf';
      c.shadowBlur = 9;
      c.shadowOffsetY = 6;
    }
    c.drawImage(this.face(warm, empty, pebble, rule), -d, -d, d * 2, d * 2);
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    if (lit) {
      const bloom = c.createRadialGradient(0, 0, r * 0.5, 0, 0, r);
      bloom.addColorStop(0, '#ffdf8200');
      bloom.addColorStop(0.83, '#ffdf8294');
      bloom.addColorStop(1, '#fff9bafb');
      disk(c, r, bloom);
      border(c, r * 0.96, 3, '#ffef9e');
      border(c, r * 0.87, 2, '#fffbd9');
      const a = -1.85 + Math.sin(t * 1.5 + x) * 0.58;
      star(c, r * 0.92 * Math.cos(a), r * 0.92 * Math.sin(a), 9, '#fffedd');
    }
    c.restore();
  }
  // A shaft and a full arrowhead, both bevelled by the same light. Shape markings
  // remain distinct with colour removed. The short form is the key at the bottom.
  arrow(from: XY, to: XY, id: string, t: number, wrong = false, small = false, lit = false) {
    const c = this.c;
    const [ink, color, bright, shine] = paint[id] ?? paint.yellow;
    const span = Math.hypot(to.x - from.x, to.y - from.y),
      pad = small ? 0 : 76;
    const len = span - (small ? 0 : 64) - pad;
    if (len < 24) return;
    c.save();
    c.translate(from.x, from.y);
    c.rotate(Math.atan2(to.y - from.y, to.x - from.x));
    c.translate(small ? 0 : 64, 0);
    const head = Math.min(small ? 27 : 35, len * 0.46),
      half = small ? 8 : 9,
      h = small ? 18 : 20;
    const shape = new Path2D();
    shape.moveTo(0, -half);
    shape.lineTo(len - head * 0.79, -half);
    shape.lineTo(len - head, -h);
    shape.lineTo(len, 0);
    shape.lineTo(len - head, h);
    shape.lineTo(len - head * 0.79, half);
    shape.lineTo(0, half);
    shape.closePath();
    c.lineJoin = 'round';
    c.lineWidth = small ? 4 : 6;
    c.strokeStyle = '#211c16';
    c.stroke(shape);
    c.strokeStyle = lit ? '#ffe477' : ink;
    c.lineWidth = small ? 3 : 4;
    if (!small) {
      c.shadowColor = lit ? shine : color;
      c.shadowBlur = lit ? 22 : 9;
    }
    c.stroke(shape);
    c.shadowBlur = 0;
    c.fillStyle = gradient(c, -half - 1, half + 1, [bright, shine, color, color, ink]);
    c.fill(shape);
    c.save();
    c.clip(shape);
    if (!wrong && !small) {
      const f = (t * 0.28) % 1,
        spot = 11 + (len - 23) * f;
      halo(c, spot, 0, 19, bright, 0.8);
      c.fillStyle = bright;
      c.fillRect(spot - 4, -1, 8, 2);
    }
    c.restore();
    c.save();
    c.translate((len - head * 0.64) / 2, 0);
    c.strokeStyle = bright;
    c.lineWidth = 2.1;
    c.lineCap = 'round';
    c.beginPath();
    if (id === 'red') {
      c.moveTo(-6, -4);
      c.lineTo(-2, 4);
      c.moveTo(1, -4);
      c.lineTo(5, 4);
    } else if (id === 'blue') {
      c.moveTo(0, -5);
      c.lineTo(6, 0);
      c.lineTo(0, 5);
      c.lineTo(-6, 0);
      c.closePath();
    } else if (id === 'yellow') {
      c.arc(0, 0, 4, 0, Math.PI * 2);
    } else {
      c.moveTo(-6, 3);
      c.quadraticCurveTo(-3, -6, 6, -3);
      c.quadraticCurveTo(3, 5, -6, 3);
    }
    c.stroke();
    c.restore();
    if (wrong) {
      c.translate(len * 0.5, 0);
      c.beginPath();
      c.moveTo(-4, -15);
      c.lineTo(2, -6);
      c.lineTo(-4, 1);
      c.lineTo(3, 6);
      c.lineTo(-2, 14);
      c.strokeStyle = '#401520';
      c.lineWidth = 9;
      c.stroke();
      c.strokeStyle = '#ffffba';
      c.lineWidth = 3;
      c.stroke();
    }
    c.restore();
  }
  action(x: number, y: number, on: boolean, hover: boolean, warm: boolean) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    const shape = new Path2D(
      'M-159 0 Q-145 -9 -146 -26 Q-125 -27 -118 -42 L-35 -42 Q-15 -39 0 -49 Q15 -39 35 -42 H118 Q125 -27 146 -26 Q145 -9 159 0 Q145 9 146 26 Q125 27 118 42 H35 Q15 39 0 49 Q-15 39 -35 42 H-118 Q-125 27 -146 26 Q-145 9 -159 0Z',
    );
    c.shadowColor = on && hover ? '#ffd24a' : '#140e16cf';
    c.shadowBlur = on ? 20 : 9;
    c.shadowOffsetY = 5;
    c.strokeStyle = '#40200d';
    c.lineWidth = 13;
    c.stroke(shape);
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.strokeStyle = gradient(
      c,
      -43,
      43,
      on ? ['#fff3ad', '#b17325', '#ffda76', '#c9872c'] : ['#ccc4a0', '#776349', '#b49c69', '#726543'],
    );
    c.lineWidth = 8;
    c.stroke(shape);
    c.fillStyle = gradient(
      c,
      -42,
      43,
      on
        ? warm
          ? ['#e28933', '#ab4b17', '#732908', '#b35713']
          : ['#399178', '#0d6456', '#064037', '#165344']
        : ['#655b45', '#423d34', '#312d25', '#4c4635'],
    );
    c.fill(shape);
    c.scale(0.957, 0.84);
    c.strokeStyle = on ? '#ffe191' : '#ab9d72';
    c.lineWidth = 1.4;
    c.stroke(shape);
    if (on) {
      lens(c, 0, -51, 14, warm);
      lens(c, 0, 51, 9, warm);
      star(c, -133, -25, hover ? 13 : 7, '#fff9c6');
    }
    c.restore();
  }
}
