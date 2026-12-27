import { ease, ritualStrokes } from './RitualProgress';
import { W, halo, star, type XY } from './scenery';

type Ink = CanvasRenderingContext2D;
type Side = -1 | 1;
const HALF_PI = Math.PI / 2;
const MID = W / 2;
const mint = '#00f4bb';
const pearl = '#ecfff3';

/** Paths are in the same 1672-wide local space as the room planes.
 * Author the left half, then reflect it at the floor's centre line. */
class Filigree {
  lines = new Path2D();
  fine = new Path2D();
  leaves = new Path2D();
  veins = new Path2D();
  wisps = new Path2D();
  private paint?: HTMLCanvasElement;

  constructor(lines = '', fine = '') {
    if (lines) this.lines = new Path2D(lines);
    if (fine) this.fine = new Path2D(fine);
  }

  leaf(x: number, y: number, angle: number, length: number, width: number) {
    const matrix = new DOMMatrix()
      .translate(x, y)
      .rotate(angle)
      .scale(length, width);
    this.leaves.addPath(leaf, matrix);
    this.veins.addPath(vein, matrix);
  }

  /** Both sides use the same engraving. Rasterise only the occupied strip
   * once per room, at the actual canvas density. The caller still applies
   * the moving reveal clip, mirror, parallax, glints and reflections. */
  draw(c: Ink, x: number, y: number, width: number, height: number) {
    const scale = c.canvas.width / W;
    if (!this.paint) {
      const sheet = document.createElement('canvas');
      sheet.width = Math.ceil(width * scale);
      sheet.height = Math.ceil(height * scale);
      const ink = sheet.getContext('2d');
      if (!ink) return this.stroke(c);
      ink.scale(scale, scale);
      ink.translate(-x, -y);
      this.stroke(ink);
      this.paint = sheet;
    }
    c.drawImage(this.paint, x, y, this.paint.width / scale, this.paint.height / scale);
  }

  private stroke(c: Ink) {
    // Coloured light spill, a saturated edge and a narrow, warm-white heart.
    // These are vector strokes so the same paths work at any pixel density.
    c.lineCap = c.lineJoin = 'round';
    const stroke = (path: Path2D, width: number, color: string) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(path);
    };
    stroke(this.wisps, 24, '#02ffb41f');
    stroke(this.wisps, 10, '#0cffcf40');
    stroke(this.lines, 39, '#00e5b516');
    stroke(this.lines, 21, '#02faca30');
    stroke(this.lines, 11, '#00f6c453');
    stroke(this.fine, 12, '#05ffd832');
    stroke(this.leaves, 21, '#00ebaf23');
    stroke(this.leaves, 9, '#0cffc94d');
    stroke(this.lines, 6, '#0af6cda8');
    stroke(this.fine, 5, '#00edb78f');
    c.fillStyle = '#78ffe0d4';
    c.fill(this.leaves);
    c.fillStyle = '#bdfff0';
    c.fill(this.wisps);
    stroke(this.leaves, 2.2, '#c6fff0');
    stroke(this.lines, 2.8, pearl);
    stroke(this.fine, 1.65, '#baffec');
    stroke(this.veins, 2.4, pearl);
  }
}

const leaf = new Path2D('M0 0 C.22 -.44 .38 -.63 1 -.24 C.62 -.14 .48 .61 0 0Z');
const vein = new Path2D('M.03 0 Q.33 .04 .82 -.24');

function stoneWings(foxes: boolean) {
  // The two porcupine sanctuaries share the steps but have no fox pedestals.
  const base = new Filigree(
    'M821 716 C708 746 655 669 519 685 S354 639 306 572 ' +
    'M490 684 C405 675 411 733 320 687 M386 645 C338 617 311 590 308 531 Q307 504 287 488 ' +
    (foxes
      ? 'M318 568 Q291 530 247 504 C190 472 183 507 123 471 ' +
        'M259 498 L285 467 272 425 245 450Z M226 447 L73 440 M226 447 L282 400'
      : 'M318 565 C284 494 305 421 224 376 Q122 344 98 283 M254 398 C212 360 131 418 76 351'),
    'M794 716 C727 751 670 703 590 704 M599 688 C448 661 482 746 373 732 ' +
    'M459 689 C411 688 384 704 354 689 M361 663 Q334 657 319 632 ' +
    'M477 680 C328 658 333 551 279 540 Q230 514 207 485 ' +
    (foxes ? 'M262 484 L277 466 269 440 253 455Z M259 515 Q226 495 197 499 Q130 505 104 470 M228 446 L241 498' :
      'M279 441 Q241 392 171 396 M191 363 Q138 339 126 316'),
  );
  for (const [x, y, angle, length, width] of [
    [504, 685, 164, 83, 10], [428, 704, 205, 64, 10],
    [386, 645, 213, 94, 13], [321, 584, 236, 83, 14], foxes ? [263, 504, 213, 68, 11] : [232, 379, 201, 60, 16],
  ]) base.leaf(x, y, angle, length, width);
  base.wisps = new Path2D(
    'M589 694 C446 681 434 780 328 713 C435 768 449 673 589 694Z ' +
    'M488 690 C361 720 413 676 311 644 C405 661 374 716 488 690Z ' +
    (foxes ? 'M324 589 Q286 494 220 488 Q293 495 324 589Z' : 'M318 554 C264 410 306 422 237 378 C329 418 258 414 318 554Z'),
  );
  const crown = new Filigree(
    'M307 538 C248 447 358 448 316 382 C286 337 370 357 329 258 ' +
    'M329 330 C376 270 320 253 346 160 M320 307 C311 260 271 266 276 166 ' +
    'M369 328 Q412 285 492 268 C531 233 468 209 486 127 ' +
    (foxes
      ? 'M86 412 Q153 417 222 420 Q252 402 267 388'
      : 'M224 376 C181 351 245 310 176 262 Q97 229 115 156 M125 382 Q68 353 61 280'),
    'M293 518 C244 452 348 439 307 392 S364 334 314 267 M320 347 Q374 320 419 312 ' +
    'M337 299 C363 279 333 226 378 183 M487 266 Q528 254 594 250 M498 249 Q450 223 420 240 ' +
    'M473 134 C465 180 523 190 489 230 ' +
    (foxes ? 'M115 313 Q150 280 153 240 M67 230 Q114 242 119 293' :
      'M127 382 C156 343 174 288 132 257'),
  );
  for (const [x, y, angle, length, width] of [
    [316, 386, 291, 54, 15], [331, 337, 229, 57, 15], [325, 293, 228, 87, 17],
    [337, 260, 256, 91, 13], [322, 310, 312, 72, 12], [495, 252, 227, 52, 9],
    [488, 216, 248, 72, 12], [496, 234, 295, 64, 13],
  ]) crown.leaf(x, y, angle, length, width);
  crown.wisps = new Path2D(
    'M362 315 C312 275 249 280 264 155 C252 268 324 272 362 315Z ' +
    'M327 285 C367 236 303 215 340 142 C308 220 380 227 327 285Z ' +
    'M478 258 C452 214 478 191 448 151 C489 194 455 217 478 258Z ' +
    (foxes ?
      'M112 393 C-6 320 116 262 42 218 C122 250 -1 322 112 393Z ' +
      'M41 218 C92 208 132 246 119 298 C124 247 94 214 41 218Z ' +
      'M105 348 C104 277 168 284 154 158 C172 286 113 284 105 348Z ' +
      'M106 407 L222 410 L267 382 L220 416Z' : ''),
  );
  return [base, crown];
}

function waterWings() {
  const base = new Filigree(
    'M836 657 C746 626 723 688 626 665 C561 648 500 678 456 613 ' +
    'M451 611 C385 598 339 550 307 501 C295 423 207 455 198 391 ' +
    'M315 528 C265 501 309 431 258 380 Q208 342 253 297 Q278 275 307 291',
    'M827 662 C732 687 737 632 637 659 Q579 681 534 671 M690 654 Q632 628 588 655 ' +
    'M439 609 Q359 595 327 529 M311 515 Q286 448 325 415 ' +
    'M280 497 C294 429 199 361 242 312 Q260 288 307 300 M206 414 Q204 390 178 379',
  );
  for (const [x, y, angle, length, width] of [
    [821, 652, 195, 74, 16], [778, 653, 152, 74, 20], [753, 654, 207, 48, 16],
    [701, 664, 185, 87, 16], [481, 641, 199, 61, 13], [407, 597, 213, 62, 16],
    [352, 557, 242, 64, 17], [302, 492, 250, 35, 18], [284, 468, 312, 30, 12],
    [268, 429, 248, 36, 16], [240, 373, 252, 39, 13], [287, 294, 34, 33, 18],
  ]) base.leaf(x, y, angle, length, width);
  base.wisps = new Path2D(
    'M794 657 C685 600 650 747 562 672 C646 731 694 589 794 657Z ' +
    'M607 658 C541 695 525 639 457 652 C521 627 552 685 607 658Z ' +
    'M246 417 C203 398 235 355 194 353 C241 354 211 396 246 417Z',
  );
  const crown = new Filigree(
    'M8 441 C33 361 111 377 111 289 C112 225 159 152 232 151 C313 151 349 236 300 267 ' +
    'M81 361 C123 324 102 268 174 237 C217 218 231 277 277 266 ' +
    'M112 295 C57 199 154 148 147 74 Q145 29 177 -12 ' +
    'M137 211 C206 155 262 194 292 130 Q305 91 358 72 M280 172 C374 188 375 229 371 283',
    'M35 405 Q91 370 109 335 M116 230 C108 170 27 212 22 143 M109 272 C65 223 125 205 66 138 ' +
    'M114 288 C159 268 128 228 203 207 Q241 197 265 217 M112 299 Q124 258 161 255 ' +
    'M97 212 Q74 149 103 120 M157 167 Q199 124 218 143 M173 184 C182 117 248 141 261 78 ' +
    'M242 156 Q203 110 226 48 M240 158 C284 119 259 48 298 17 ' +
    'M246 175 Q299 166 335 127 M351 206 Q386 226 356 263 M178 234 Q229 210 263 247',
  );
  for (const [x, y, angle, length, width] of [
    [100, 235, 206, 47, 21], [84, 204, 266, 42, 19], [54, 188, 206, 50, 20],
    [37, 173, 259, 73, 29], [96, 167, 274, 42, 18], [72, 167, 230, 41, 22],
    [172, 218, 321, 41, 19], [202, 234, 334, 26, 13], [157, 189, 288, 41, 19],
    [195, 145, 297, 53, 17], [229, 127, 245, 58, 24], [217, 96, 305, 46, 18],
    [259, 116, 266, 54, 22], [274, 71, 260, 51, 22], [285, 53, 315, 39, 20],
    [300, 115, 343, 64, 27], [326, 90, 324, 76, 24], [335, 130, 337, 50, 16],
    [261, 178, 309, 28, 12], [305, 172, 340, 63, 24], [311, 171, 27, 38, 13],
    [318, 223, 229, 36, 16], [243, 264, 31, 48, 23], [107, 243, 283, 26, 12],
  ]) crown.leaf(x, y, angle, length, width);
  crown.wisps = new Path2D(
    'M16 423 C46 372 127 363 101 271 C135 375 57 362 16 423Z ' +
    'M109 275 C117 215 186 129 309 166 C180 111 112 215 109 275Z ' +
    'M228 221 Q318 233 279 330 Q309 238 228 221Z ' +
    'M121 167 C159 102 89 73 154 -12 C102 65 171 106 121 167Z',
  );
  return [base, crown];
}

/** A projected ellipse with a normal of constant visual length. This keeps
 * the braid open at the sides instead of crushing it with a y-scale. */
function buildBand(stone: boolean, back: boolean) {
  const shape = new Filigree();
  const rx = stone ? 510 : 524, ry = stone ? 215 : 206, y = stone ? 493 : 447;
  function point(f: number, offset = 0) {
    // Shorten the step near the wide front of the ellipse.
    const u = back ? 1 - f : f;
    const a = HALF_PI * u - 0.145 * Math.sin(Math.PI * u);
    const sn = Math.sin(a), cs = Math.cos(a) * (back ? -1 : 1);
    const d = Math.hypot(sn * ry, cs * rx);
    return {
      x: MID - rx * sn - (sn * ry * offset) / d,
      y: y + ry * cs + (cs * rx * offset) / d,
    };
  }
  function trace(path: Path2D, steps: number, offset: (i: number) => number) {
    for (let i = 0; i <= steps; i++) {
      const p = point(i / steps, offset(i));
      if (i) path.lineTo(p.x, p.y);
      else path.moveTo(p.x, p.y);
    }
  }
  if (stone) {
    for (const sign of [-1, 1]) {
      trace(shape.lines, 60, () => sign * 11.5);
      trace(shape.fine, 16, (i) => sign * (i % 2 ? 0 : i % 4 === 0 ? 10.5 : -10.5));
    }
    for (let i = 1; i < 16; i += 2) {
      const p = point(i / 16);
      shape.leaves.moveTo(p.x + 3, p.y);
      shape.leaves.arc(p.x, p.y, 3, 0, Math.PI * 2);
    }
  } else {
    for (const sign of [-1, 1]) {
      trace(shape.lines, 120, (i) => sign * 9.5 * Math.sin(i * Math.PI / 15));
      trace(shape.fine, 120, (i) => sign * 6.5 * Math.cos(i * Math.PI / 15));
    }
    for (let i = 1; i <= 14; i++) {
      const f = (i - 0.5) / 14;
      const p = point(f, 6), q = point(f + 0.04, 25 + 6 * (i % 2));
      const angle = 180 * Math.atan2(q.y - p.y, q.x - p.x) / Math.PI;
      shape.leaf(p.x, p.y, angle + (i % 2 ? 10 : -5), 27 + (i % 4) * 6, i % 3 === 0 ? 16 : 12);
      if (i % 3 === 0) {
        const a = point(f, -4), b = point(f + 0.04, -19);
        shape.leaf(a.x, a.y, 180 * Math.atan2(b.y - a.y, b.x - a.x) / Math.PI, 29, 11);
      }
    }
  }
  return { shape, point, rx, ry, y };
}

function jewel(c: Ink, y: number, strength: number, t: number) {
  c.save();
  c.translate(MID, y);
  const a = ease(strength * 4);
  c.scale(a, a);
  halo(c, 0, 0, 81 + Math.cos(t * 2) * 7, mint, 0.85);
  const outline = new Path2D('M0 -48 Q10 -11 60 0 Q10 12 0 49 Q-11 12 -60 0 Q-10 -11 0 -48Z');
  c.fillStyle = '#008b75';
  c.fill(outline);
  c.lineWidth = 9;
  c.strokeStyle = '#1effcab0';
  c.stroke(outline);
  c.lineWidth = 2.7;
  c.strokeStyle = '#cefff5';
  c.stroke(outline);
  c.scale(0.75, 0.75);
  c.fillStyle = '#4dffd4';
  c.fill(outline);
  c.stroke(outline);
  star(c, 0, 0, 32 + Math.sin(t * 3.2) * 4, '#ffffff');
  c.restore();
}

function shine(c: Ink, p: XY, size: number) {
  halo(c, p.x, p.y, size * 4.2, mint, 0.83);
  star(c, p.x, p.y, size, pearl);
}

/** One pair of authored paths per surface with live glints and reflections. */
export class RitualOrnament {
  private front;
  private back;
  private base;
  private crown;
  private dx: number;
  private dy: number;

  constructor(graph: XY, private stone: boolean, foxes: boolean) {
    this.front = buildBand(stone, false);
    this.back = buildBand(stone, true);
    [this.base, this.crown] = stone ? stoneWings(foxes) : waterWings();
    this.dx = graph.x - MID;
    this.dy = graph.y - 486.5;
  }

  /** Fly out of the newest stroke when passing to the other player. */
  handoffOrigin(solved: number): XY {
    const { x, y } = solved === 1 ? this.front.point(1)
      : solved === 2 ? this.back.point(1)
      : solved === 5 ? { x: 329, y: 170 }
      : this.stone ? { x: 265, y: 462 } : { x: 255, y: 296 };
    return { x: this.dx + (solved === 4 ? W - x : x), y: this.dy + y };
  }

  draw(c: Ink, t: number, lit: number, total: number, camera: { dx: number; dy: number }) {
    if (lit <= 0) return;
    const stage = ritualStrokes(lit, total);
    c.save();
    c.translate(this.dx, this.dy);
    for (const side of [-1, 1] as const) {
      c.save();
      if (side === 1) {
        c.translate(W, 0);
        c.scale(-1, 1);
      }
      this.ribbon(c, this.front, false, stage.front, t);
      this.ribbon(c, this.back, true, stage.back, t);
      const base = side === -1 ? stage.left : stage.right;
      const crown = side === -1 ? stage.leftCrown : stage.rightCrown;
      // Anchor the tendrils to the same parallax plane as the stone and roots.
      c.translate(side * camera.dx * W * 0.79, -camera.dy * W * 0.445);
      this.branches(c, this.base, base, false, t, side);
      this.branches(c, this.crown, crown, true, t, side);
      c.restore();
    }
    jewel(c, this.front.y + this.front.ry, stage.front, t);
    c.restore();
  }

  private ribbon(c: Ink, band: ReturnType<typeof buildBand>, back: boolean, f: number, t: number) {
    if (f <= 0) return;
    c.save();
    if (f < 1) {
      const tip = band.point(f);
      // Reveal both halves outwards from the front jewel, then around the far rim.
      c.beginPath();
      c.moveTo(MID, band.y);
      c.lineTo(MID - (back ? 2000 : 0), band.y + (back ? 0 : 2000));
      c.lineTo(MID + (tip.x - MID) * 5, band.y + (tip.y - band.y) * 5);
      c.closePath();
      c.clip();
    }
    // Include the outward leaves and widest glow stroke at both ends.
    band.shape.draw(c, MID - band.rx - 80, band.y - (back ? band.ry : 0) - 80, band.rx + 160, band.ry + 160);
    c.restore();
    if (f < 1) shine(c, band.point(f), 17);
    for (let i = 0; i < 7; i++) {
      const u = (i / 7 + t * 0.056) % 1;
      if (u > f) continue;
      const p = band.point(u, 9 * Math.sin(t * 1.65 + i));
      c.save();
      c.globalAlpha = Math.sin(u * Math.PI) * (0.76 + 0.22 * Math.sin(t * 2 + i));
      shine(c, p, 6 + (i % 3) * 2);
      c.restore();
    }
    if (!this.stone) this.reflections(c, band, t, f);
  }

  private reflections(c: Ink, band: ReturnType<typeof buildBand>, t: number, f: number) {
    c.save();
    c.globalCompositeOperation = 'screen';
    for (let i = 0; i < 18; i++) {
      const u = (i + 0.5) / 18;
      if (u > f) continue;
      const p = band.point(u);
      const phase = t * 2.7 + 7.3 * i;
      c.globalAlpha = 0.24 + 0.1 * Math.cos(phase);
      c.save();
      c.translate(p.x, p.y + 21);
      c.scale(0.32, 1);
      halo(c, 0, 0, 57, mint, 0.8);
      c.restore();
      c.fillStyle = '#82ffea';
      for (let j = 0; j < 5; j++) {
        const dx = Math.sin(phase + j * 2.53);
        c.fillRect(p.x + dx * 7 - 7, p.y + 13 + 7 * j + dx * 2, 14 - 2 * j, 2.5);
      }
    }
    c.restore();
  }

  private branches(c: Ink, shape: Filigree, f: number, high: boolean, t: number, side: Side) {
    if (f <= 0) return;
    const y0 = high ? (this.stone ? 542 : 454) : 744;
    const y1 = high ? (this.stone ? 119 : -24) : (this.stone ? 322 : 282);
    const head = y0 + (y1 - y0) * f;
    c.save();
    if (f < 1) {
      c.beginPath();
      c.rect(-30, head, MID + 64, 820 - head);
      c.clip();
    }
    if (high) shape.draw(c, -40, -80, 680, 660);
    else shape.draw(c, 0, 200, 896, 600);
    c.restore();
    // Rising motes along the activated bank only.
    for (let i = 0; i < 9; i++) {
      const phase = (i / 9 + t * 0.092 + (side + 1) * 0.125) % 1;
      if (phase > f) continue;
      const y = y0 + phase * (y1 - y0);
      const x = (high ? 219 : 308 + Math.max(0, y - 548) * 1.6) + Math.cos(i * 7.1 + t * 0.43) * (high ? 148 : 59);
      c.save();
      c.globalAlpha = Math.sin(phase * Math.PI) ** 2 * 0.85;
      shine(c, { x, y }, 3.7 + i % 5);
      c.restore();
    }
    if (f < 1) shine(c, { x: high ? 286 : 316 + Math.max(0, head - 555) * 1.6, y: head }, 18);
  }
}
