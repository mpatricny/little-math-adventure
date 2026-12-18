import { evaluate } from '../../systems/forge/geodes.js';
import { boardMark } from './markers.js';
const clamp = (n) => Math.min(1, Math.max(0, n)),
  ease = (n) => {
    const x = clamp(n);
    return x * x * (3 - 2 * x);
  };
const ink = '#4c2b21',
  cream = '#fff0cc',
  sage = '#bce1ae';
export function paint(c, img, v, s, model, picking) {
  c.scale(c.canvas.width / 960, c.canvas.height / 540);
  const host = (id) => v.scene.get(id);
  const at = (x, y, f) => {
    c.save();
    c.translate(x, y);
    f();
    c.restore();
  };
  const fade = (alpha, f) => {
    c.save();
    c.globalAlpha *= clamp(alpha);
    f();
    c.restore();
  };
  function shadow(d = 4) {
    c.shadowColor = '#210d0abd';
    c.shadowBlur = d * 2;
    c.shadowOffsetY = d * 1.1;
  }
  function brush(fill, stroke, size) {
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = size || 1.7;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function oval(x, y, w, h, fill, stroke, size) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    brush(fill, stroke, size);
  }
  function line(points, col, width = 2) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    brush(null, col, width);
  }
  function glow(x, y, r, col, a) {
    fade(a, () => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'transparent');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  function frame(x, y, w, h, r, fill, stroke, size) {
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, r);
    brush(fill, stroke, size);
  }
  function pic(key, x, y, w, h = w, drop = 0) {
    const im = img[key],
      k = Math.min(w / im.width, h / im.height);
    c.save();
    if (drop) shadow(drop);
    c.drawImage(im, x - (im.width * k) / 2, y - (im.height * k) / 2, im.width * k, im.height * k);
    c.restore();
  }
  function cover(key, x, y, w, h, vert = 0.5) {
    const im = img[key],
      k = Math.max(w / im.width, h / im.height);
    c.drawImage(
      im,
      (im.width - w / k) / 2,
      (im.height - h / k) * vert,
      w / k,
      h / k,
      x - w / 2,
      y - h / 2,
      w,
      h,
    );
  }
  function label(msg, x, y, n, color = ink, stroke = null, number = false) {
    if (v.blind && !number) return;
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = (number ? '800 ' : '') + n + 'px ' + (number ? 'nunito' : 'bree-serif');
    const m = c.measureText(msg);
    y += (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    if (stroke) {
      c.lineWidth = Math.max(2, n * 0.16);
      c.strokeStyle = stroke;
      c.strokeText(msg, x, y);
    }
    c.fillStyle = color;
    c.fillText(msg, x, y);
    const matrix = c.getTransform(),
      px = (matrix.e * 960) / c.canvas.width + x,
      py = (matrix.f * 540) / c.canvas.height + y;
    v.measures.push([
      msg,
      px - m.width / 2,
      py - m.actualBoundingBoxAscent,
      px + m.width / 2,
      py + m.actualBoundingBoxDescent,
    ]);
    c.restore();
  }
  const num = (n, x, y, size, color = ink, stroke = '#fff2c499') => label(n, x, y, size, color, stroke, true);
  function stone(p, x, y, h, polished = false) {
    // All four clusters have one central point. Place the etched sign in
    // that face, and stay inside the narrower table of the final pendant.
    const pearl = p.lake && p.site.unlock === 'heart' && !polished;
    const raw = pearl ? 'lake-pearl' : 'raw' + (p.mineral === 2 ? 0 : p.mineral);
    pic(polished ? 'gem' + p.mineral : raw, x, y, h, h, h > 90 ? 7 : 3);
    if (h >= 35) boardMark(c, num, p, x, y, h, polished);
  }
  function actor(p, x, base, w, h, moving = false) {
    const m = p.m;
    const n = 1 + Math.floor((m.end - m.start) / 4),
      count = m.reverse ? n * 2 - 2 : n;
    const frame = Math.floor((v.t * 6) % (count + m.pause * 6)),
      f = !moving || v.still || frame >= count ? 0 : frame < n ? frame : count - frame;
    const k = Math.min(w / m.span, h / m.height),
      size = m.source * k;
    at(x, base, () => {
      if ([4, 6].includes(p.site.prop)) c.scale(-1, 1);
      shadow(4);
      c.drawImage(
        img['idle-' + p.id],
        (f % 4) * 256,
        Math.floor(f / 4) * 256,
        256,
        256,
        -m.anchor[0] * k,
        -m.anchor[1] * k,
        size,
        size,
      );
    });
  }
  const hover = (id) => v.over === id && !v.buttons[id]?.disabled;
  const lift = (id) => (hover(id) ? (v.press === id ? 2 : -2) : 0);
  const surface = (id, fn) => {
    const a = v.buttons[id];
    if (a) at(a.x, a.y + lift(id), () => fn(a.w, a.h, a));
  };
  function button(id, render, selected = false) {
    surface(id, (w, h, b) => {
      const r = Math.min(w, h) * 0.47;
      if (selected) oval(0, 0, r, r, '#b8762d', '#ffe7a4', 2.4);
      pic('wood', 0, 0, 2 * r, 2 * r, 4);
      if (hover(id) || selected) fade(0.82, () => pic('woodLit', 0, 0, 2 * r, 2 * r));
      fade(b.disabled ? 0.36 : 1, () => render(r, b));
    });
  }
  function arrow(x, y, w, col = ink) {
    line(
      [
        [x - w, y],
        [x + w, y],
      ],
      col,
      3.8,
    );
    line(
      [
        [x + w * 0.28, y - w * 0.66],
        [x + w, y],
        [x + w * 0.28, y + w * 0.66],
      ],
      col,
      3.8,
    );
  }
  function check(x, y, w, col) {
    line(
      [
        [x - w, y],
        [x - w * 0.28, y + w * 0.66],
        [x + w, y - w * 0.76],
      ],
      col,
      w * 0.36,
    );
  }
  function tick(x, y, r = 12) {
    oval(x, y, r, r, '#416345', '#ffeab4', 2);
    check(x, y, r * 0.54, '#fff5ce');
  }
  function hand(x, y) {
    at(x, y, () => {
      shadow(3);
      c.fillStyle = '#ffedcd';
      c.strokeStyle = '#583113';
      c.lineWidth = 2;
      const path = new Path2D(
        'M 2 24 L -3 13 Q -4 9 0 10 L 5 15 L 0 3 Q -1 -3 4 0 L 10 11 Q 11 6 15 9 Q 18 5 21 9 Q 25 6 28 11 L 32 19 Q 35 26 29 32 L 13 36 Z',
      );
      c.fill(path);
      c.stroke(path);
      c.rotate(-0.25);
      frame(11, 38, 22, 8, 2, '#357e77', '#ffa854', 2);
    });
  }
  function pulse() {
    return v.still ? 0.55 : (1 + Math.sin(v.t * 3)) * 0.5;
  }
  function room(p) {
    for (const k of ['wall', 'wheel', 'bench', 'slate']) {
      const box = host(k === 'wheel' ? 'wall' : k);
      cover(k, box.x, box.y, box.w, box.h);
      if (k === 'wall' && !v.still) {
        const w = host('window');
        glow(w.x + 27, w.y - 4, 188, '#ffec92', 0.115 + 0.038 * Math.cos(v.t * 1.2));
        for (let i = 0; i < 42; i++) {
          const phase = (i * 0.775 + v.t * 0.041) % 1;
          const x = w.x - 42 + ((i * 79) % 254) + phase * 60;
          const y = w.y + 174 - phase * 209 + 3 * Math.sin(v.t * 0.6 + i);
          fade(0.57 * Math.sin(phase * Math.PI) ** 2, () => oval(x, y, 1.2, 1.2, '#fff5c3'));
        }
      }
    }
    const working = v.screen === 'forge';
    const pet = host(working ? 'workingPet' : 'pet'),
      basket = host(working && !v.finish ? 'workingStone' : 'basket');
    oval(pet.x, pet.y - 1, pet.w * 0.45, 8, '#2d150b73');
    if (p.known) actor(p, pet.x, pet.y, pet.w, pet.h, true);
    const elapsed = v.still ? 5 : v.t - v.stamp,
      first = v.finish === 'cut';
    const axle = host('wheel'),
      arm = host('arm'),
      handle = host('handle');
    const phase = first ? ease((elapsed - 0.185) / 1.2) * Math.PI * 2 : 0;
    at(axle.x, axle.y, () => {
      c.rotate(phase);
      pic('arm', arm.x, arm.y, arm.w, arm.h, 1);
      // The crank rotates in the plane of the wheel. The grip stays parallel to its axle.
      at(-2, 51.8, () => {
        c.rotate(-phase);
        pic('handle', handle.x, handle.y, handle.w, handle.h, 1.3);
      });
    });
    if (first && elapsed < 1.6) {
      const u = ease(elapsed * 2) - ease((elapsed - 1.1) * 2),
        wheel = host('wheel');
      const x = basket.x + (wheel.x - 42 - basket.x) * u,
        y = basket.y - 221 * u;
      stone(p, x, y, basket.h, elapsed >= 0.9);
      for (let i = 0; i < 11; i++) {
        let j = (elapsed * 2 + i * 0.1) % 1;
        fade(u * (1 - j), () =>
          line(
            [
              [253 + j * 42, 251 + j * (i - 6) * 5],
              [256 + j * 42, 251 + j * (i - 6) * 5],
            ],
            cream,
            1.5,
          ),
        );
      }
    } else if (!v.finish && p.known) {
      const u = v.still || v.screen !== 'forge' ? 1 : ease((v.t - v.entered) * 1.95);
      stone(p, basket.x, basket.y - (1 - u) * 110, basket.h, model.ready(p));
    }
    if (v.screen === 'forge') {
      orders();
    }
    surface('journal', () => pic('journal', 0, 0, 62, 65, 4));
  }
  // Match the six edges of the number crystal in every interaction state.
  function socket(x, y, size, fill, stroke, width) {
    const r = size / 2;
    c.beginPath();
    for (const [u, v] of [
      [0, -1],
      [0.98, -0.44],
      [0.98, 0.49],
      [0, 1],
      [-0.98, 0.49],
      [-0.98, -0.44],
    ])
      c.lineTo(x + r * u, y + r * v);
    c.closePath();
    brush(fill, stroke, width);
  }
  function node(x, y, size, val, type = 'fixed', selected = false) {
    if (type === 'gap') {
      socket(x, y, size * 0.97, '#2c2125f0', '#c9a98966', 1.35);
      c.save();
      c.setLineDash([6, 4.3]);
      socket(
        x,
        y,
        size * 0.93,
        selected ? '#fac28436' : null,
        selected ? '#ffe192' : cream,
        selected ? 3.5 : 2.1,
      );
      c.restore();
      return;
    }
    if (selected) socket(x, y, size + 5, '#e1ac685d', '#ffe19d', 2.4);
    const heart = type === 'heart';
    pic(heart ? 'tile3' : type === 'fixed' ? 'tile1' : 'tile0', x, y, size, size, 3);
    num(
      val,
      x,
      y + size * 0.025,
      size * (val > 99 ? 0.335 : val > 9 ? 0.475 : 0.535),
      heart ? '#402614' : '#332437',
      '#fff9f26e',
    );
  }
  function guide(a, b, t = 0, color = '#f6e2baa0', width = 2.3) {
    c.save();
    c.setLineDash([4.3, 3]);
    c.lineDashOffset = -t;
    line(
      [
        [a.x, a.y],
        [b.x, b.y],
      ],
      color,
      width,
    );
    c.restore();
  }
  function tutorial() {
    const t = Math.max(0, v.t - v.stamp) % 15.6,
      asc = t >= 3.9 && model.course.profile.subtraction,
      phase = v.still ? (t % 3.9 < 1.9 ? 0.75 : 2.9) : t % 3.9;
    const g = host('example'),
      x = g.x,
      y = g.y,
      dx = 82,
      dy = 66;
    if (t >= 7.8) {
      const splitting = t >= 11.7;
      const u = ease((phase - 1) / 1.35);
      const mix = splitting ? u : 1 - u;
      const top = { x, y: y - 76 },
        left = { x: x - 114, y: y + 72 },
        right = { x: x + 114, y: y + 72 };
      branch(top, left, splitting);
      branch(top, right, splitting);
      node(top.x, top.y, 76, null, 'gap');
      for (const point of [left, right]) node(point.x, point.y, 76, null, 'gap');
      if (mix < 0.42) {
        node(top.x, top.y, 75, 3, 'moving');
        dots(3, top.x, top.y - 49);
      } else
        for (const [i, p] of [left, right].entries()) {
          const x = top.x + (p.x - top.x) * mix,
            y = top.y + (p.y - top.y) * mix;
          node(x, y, 74, i + 1, 'moving');
          dots(i + 1, x, y + 49);
        }
      label(splitting ? 'Rozdělit' : 'Spojit', x, y - 150, 23, cream, ink);
      if (phase > 2.65) tick(x + 61, y - 80, 16);
      button('skip', (r) => arrow(0, 0, r * 0.5, cream));
      return;
    }
    const poses = [
      { x: x - dx, y: y - dy },
      { x: x + dx, y: y - dy },
      { x, y: y + dy },
    ];
    const missing = asc ? 1 : 2;
    const from = host('bank'),
      to = poses[missing],
      u = ease((phase - 1.25) / 1.23);
    for (let i = 0; i < 2; i++) guide(poses[i], poses[2], t * 16, cream, 3);
    const counts = [2, 1, 3];
    function dots(n, x, y) {
      for (let j = 0; j < n; j++)
        oval(
          x + (j - (n - 1) / 2) * 15,
          y,
          5.6,
          5.6,
          j === 2 || n === 1 ? '#e79257' : '#9fced5',
          '#3d2923',
          1.3,
        );
    }
    poses.forEach(({ x, y }, i) => {
      node(x, y, 75, counts[i], i === missing ? 'gap' : 'fixed', i === missing);
      if (i !== missing || u === 1) dots(counts[i], x, y - 49);
    });
    let px = from.x + (to.x - from.x) * u,
      py = from.y + (to.y - from.y) * u - 28 * Math.sin(u * Math.PI);
    node(px, py, 75, counts[missing], 'moving');
    if (u < 1) dots(counts[missing], px, py - 48);
    if (u < 1) hand(px + 6, py + 12);
    if (phase > 2.65) tick(x + 57, y + 76, 17);
    button('skip', (r) => arrow(0, 0, r * 0.5, cream));
  }

  function backSymbol() {
    line(
      [
        [8, -11],
        [-7, 0],
        [8, 11],
      ],
      cream,
      4,
    );
  }
  // A single, stable grain pattern for the leather. Shapes and stitches follow
  // the editor's frame rather than stretching an illustration with the grid.
  function grainPattern() {
    const paper = document.createElement('canvas');
    paper.width = paper.height = 256;
    const g = paper.getContext('2d');
    let seed = 283;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 16500; i++) {
      const x = random() * 256,
        y = random() * 256;
      const len = 2 + random() ** 6 * 12,
        rise = (random() - 0.45) * len;
      g.strokeStyle = i % 2 ? 'rgba(255,209,127,0.091)' : 'rgba(28,5,0,0.211)';
      g.lineWidth = 0.5 + random() * 1.7;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len * 0.6, y + rise + 0.8, x + len, y + rise);
      g.stroke();
    }
    const pattern = c.createPattern(paper, 'repeat');
    pattern.setTransform(new DOMMatrix().scale(0.54));
    return pattern;
  }
  const leather = grainPattern();
  function stitched(box, slate = false) {
    const { x, y, w, h } = box;
    at(x, y, () => {
      const edge = c.createLinearGradient(0, -h / 2, 0, h / 2);
      edge.addColorStop(0, '#e5a159');
      edge.addColorStop(0.095, '#964c24');
      edge.addColorStop(0.8, '#53250f');
      edge.addColorStop(1, '#341506');
      at(0, 2, () => {
        shadow(10);
        frame(0, 0, w, h, 28, edge, '#351505', 2.4);
      });
      const field = c.createRadialGradient(-w * 0.1, -h * 0.19, 0, 0, 0, w * 0.64);
      field.addColorStop(0, slate ? '#43373b' : '#6b3924');
      field.addColorStop(0.78, slate ? '#30282b' : '#492112');
      field.addColorStop(1, slate ? '#261f21' : '#291008');
      frame(0, 0, w - 7, h - 8, 25, field, '#2c100b', 2.8);
      c.save();
      c.clip();
      if (slate) {
        const im = img.slate;
        const sw = im.width * 0.38,
          sh = (sw * h) / w;
        fade(0.48, () => c.drawImage(im, im.width * 0.525, im.height * 0.15, sw, sh, -w / 2, -h / 2, w, h));
      } else {
        c.fillStyle = leather;
        c.fillRect(-w / 2, -h / 2, w, h);
      }
      c.restore();
      frame(0, 0, w - 17, h - 17, 20, null, '#2c120cc9', 3.8);
      c.setLineDash([4.3, 4.2]);
      frame(0, -0.55, w - 17, h - 17, 20, null, slate ? '#d79e66' : '#e6a969', 1.45);
    });
  }
  function showBag() {
    const movingBack = v.drag?.moved && v.drag.from != null;
    const open = v.bagOpen || v.demo;
    if (open) stitched(host('mat'));
    const draw = (w, h) => {
      if (hover('bag') || movingBack) glow(0, 2, 66, '#ffe898', 0.72);
      pic('purse', 0, 0, open ? w : w * 0.8, open ? h : h * 0.8, 5);
    };
    if (v.demo) {
      const bag = host('bag');
      at(bag.x, bag.y, () => draw(bag.w, bag.h));
      return;
    }
    surface('bag', draw);
    if (!open) return;
    for (const { id, count, value, off, selected } of v.groups) {
      surface(id, (w, h, a) => {
        const hiding = !!v.drag?.moved && v.drag.stone === a.stone;
        const left = count - Number(hiding);
        const size = Math.min(w, h) - 6;
        if (!left) return socket(0, 0, size, '#28191866', '#fff5d95a', 1.5);
        if (v.flash?.values.includes(value))
          glow(0, 0, size * 0.9, '#ffe992', 1 - ease((v.t - v.flash.time) / 1.45));
        if (hover(id)) glow(0, 0, size * 0.7, '#ffe8b0', 0.68);
        fade(off ? 0.42 : 1, () => {
          const shift = left > 1 ? -2 : 0;
          node(shift, shift * 0.7, size, value, 'fixed', selected);
          if (left > 1) {
            const r = Math.max(10, Math.min(14, size * 0.19));
            const width = left >= 100 ? r + 6 : left >= 10 ? r + 2 : r;
            const x = Math.min(size * 0.345, w / 2 - width - 1),
              y = Math.min(size * 0.32, h / 2 - r - 1);
            frame(x, y, width * 2, r * 2, r, '#39211b', '#ffe1a3', 1.7);
            num(left, x, y, r * (left >= 100 ? 1.27 : left >= 10 ? 1.45 : 1.61), cream, null);
          }
        });
      });
    }
  }
  function shelf(p) {
    room(p);
    const title = host('title');
    label('Co vybrousíme?', title.x, title.y, 26, cream, '#241612');
    button('prev', backSymbol);
    button('next', () => arrow(0, 0, 12, cream));
    button('town', backSymbol);
    button('switch', (r) => pic('loop-light', 0, 0, r * 1.12));
    const { x, y, w, h } = host('range');
    at(x, y, () => {
      frame(0, 0, w - 5, h - 7, 22, '#46291fec', '#d5a367', 2);
      label('do', -25, 0, 19, cream);
      num(model.course.profile.max, 14, 0, 23, cream, null);
    });
    for (const pet of v.list) {
      const id = 'recipe-' + pet.index;
      surface(id, (w, h, b) => {
        const focus = hover(id),
          ready = model.ready(pet),
          done = model.awake(pet);
        const shade = ready ? '#21433783' : '#29171946';
        oval(
          0,
          0,
          w * 0.479,
          h * 0.47,
          focus ? '#9a63336b' : shade,
          focus ? '#ffe3a2' : ready ? '#c3d9ae' : '#cfbda378',
          2.4,
        );
        oval(0, 1, w * 0.461, h * 0.445, null, '#fff0c72e', 1);
        if (focus) glow(29, 0, 81, '#ffb661', 0.25);
        actor(pet, -24, 36, 99, 81, true);
        stone(pet, 48, 0, 88, true);
        if (b.disabled) {
          oval(67, 24, 15, 15, '#352420', '#e6ce9f', 2);
          oval(67, 20, 4, 4, cream);
          line(
            [
              [67, 20],
              [67, 29],
            ],
            cream,
            4,
          );
        }
        if (ready) tick(72, 34);
        else if (s.work?.id === pet.id) pic('mill', -70, 32, 31, 31, 3);
        if (done) tick(-70, -33, 9);
      });
    }
  }
  function opSymbol(id, invert) {
    button(id, () => {
      if (invert) c.rotate(Math.PI);
      for (const d of [-1, 1]) {
        oval(12 * d, -11, 5.6, 5.6, cream);
        line(
          [
            [10 * d, -2],
            [0, 6],
          ],
          '#fbe5be',
          3.1,
        );
      }
      oval(0, 14, 5.6, 5.6, cream);
    });
  }
  function dots(n, x, y, col = cream) {
    const width = Math.min(10, n);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 10);
      oval(
        x + ((i % 10) - (Math.min(n - 10 * row, width) - 1) / 2) * 11,
        y + row * 11,
        4.2,
        4.2,
        col,
        '#2b1d1b',
        1.2,
      );
    }
  }
  function branch(a, b, fromTop) {
    guide(a, b, v.still ? 0 : v.t * 18, '#f8dda6', 3);
    const target = fromTop ? b : a,
      source = fromTop ? a : b;
    const angle = Math.atan2(target.y - source.y, target.x - source.x);
    at(target.x - 55 * Math.cos(angle), target.y - 55 * Math.sin(angle), () => {
      c.rotate(angle);
      line(
        [
          [-10, -7],
          [0, 0],
          [-10, 7],
        ],
        cream,
        3.8,
      );
    });
  }
  function task() {
    const o = v.op,
      split = o.kind === 'split';
    const a = host('single'),
      b = host('branch');
    const l = { ...b, x: b.x - b.w / 2 },
      r = { ...b, x: b.x + b.w / 2 };
    stitched(host('overlay'), true);
    const t = host('opTitle');
    label(split ? 'Rozdělit' : 'Spojit', t.x, t.y, 22, cream, ink);
    if (o.pairs && !o.part) {
      node(a.x, a.y, a.h, o.source, 'fixed');
      dots(o.source, a.x, a.y + 42);
      for (const [big, small] of o.pairs) {
        const id = 'pair-' + small;
        surface(id, (w, h) => {
          const dx = Math.min(38, w / 4);
          frame(
            0,
            0,
            w - 2,
            h - 4,
            18,
            hover(id) ? '#ad774977' : '#2f2023aa',
            hover(id) ? cream : '#c6a67c',
            1.8,
          );
          const size = Math.min(h - 27, dx * 1.73);
          const hideOther = model.course.profile.subtraction && model.course.known(o.source, -small);
          node(-dx, -5, size, small, 'fixed');
          node(dx, -5, size, big, hideOther ? 'gap' : 'fixed');
          if (o.source <= 10) {
            const span = Math.min(9, (w - 14) / o.source);
            for (let i = 0; i < o.source; i++)
              oval(
                (i - (o.source - 1) / 2) * span,
                h / 2 - 13,
                span * 0.38,
                span * 0.38,
                i < small ? '#f5c282' : '#b0d7e6',
              );
          }
        });
      }
      if (o.pairs.length <= 3) {
        for (const d of [-1, 1])
          line(
            [
              [a.x + d * 51, a.y + 29],
              [a.x + d * 85, a.y + 77],
              [a.x + d * 94, a.y + 73],
            ],
            '#ebc387',
            2.7,
          );
      }
    } else {
      const poses = split ? [a, l, r] : [l, r, a];
      const values = split
        ? [o.source, o.part, null]
        : [...o.inputs.map((i) => v.q.bank[i]), null, null, null];
      for (const n of [l, r]) branch(a, n, split);
      for (const [i, pos] of poses.entries()) {
        const value = values[i];
        node(
          pos.x,
          pos.y,
          pos.h,
          value,
          value ? 'moving' : 'gap',
          !value && i === (o.answers ? 2 : o.inputs.length),
        );
        if (value != null) dots(value, pos.x, pos.y + 45, i === 1 ? '#e4ad79' : cream);
      }
      if (o.answers) {
        for (const value of o.answers) {
          const id = 'result-' + value;
          surface(id, (w, h) => {
            const bad = o.wrong === value;
            node(0, 0, 60, value, 'moving', hover(id));
            if (bad) socket(0, 0, 65, null, '#ff9065', 3);
          });
        }
      }
    }
    button('cancel', () => {
      for (const sign of [-1, 1])
        line(
          [
            [-10, -10 * sign],
            [10, 10 * sign],
          ],
          cream,
          5.5,
        );
    });
    button('back-op', backSymbol);
  }
  function orders() {
    surface('orders', (w, h) => {
      if (v.screen === 'forge') {
        frame(0, 0, w - 2, h - 7, 20, hover('orders') ? '#79442b' : '#482923ed', '#d5a367', 1.8);
        for (let i = 0; i < 3; i++) pic('gem' + [0, 3, 2][i], (i - 1) * 21, 0, 28, 33, 1);
      } else {
        pic('wood', 0, 0, 50, 51, 3);
        pic('mill', 0, 0, 36, 35, 2);
      }
    });
  }
  function showTransfer() {
    const fx = v.flash;
    if (!fx) return;
    const t = v.t - fx.time;
    if (t >= 1.35 || t < 0 || v.still || v.op || v.finish || v.bad) return;
    const values = fx.values;
    const b = host('branch'),
      a = host('single');
    const progress = ease(t / 0.73);
    values.forEach((value, i) => {
      const target = v.buttons['bank-' + value];
      if (!target) return;
      const from = fx.kind === 'split' ? { x: b.x + ((i === 0 ? 1 : -1) * b.w) / 2, y: b.y } : a;
      const x = from.x + (target.x - from.x) * progress;
      const y = from.y + (target.y - from.y) * progress - 23 * Math.sin(progress * Math.PI);
      if (progress < 1)
        fade(1 - progress * 0.44, () => node(x, y, 66 - 10 * progress, value, 'moving', true));
      else fade(1 - ease((t - 0.8) * 2), () => tick(target.x - 21, target.y - 17, 10));
    });
  }

  function forge(p) {
    room(p);
    if (v.demo) {
      if ((v.t - v.stamp) % 15.6 < 7.8) showBag();
      tutorial();
      return;
    }
    const elapsed = v.still ? 5 : v.t - v.stamp;
    if (v.finish && elapsed >= 1.6) {
      const show = host('reveal');
      label(p.name, show.x, show.y - 115, 31, cream, '#34221b');
      at(show.x, show.y + 2, () => {
        const a = ease((elapsed - 1.42) * 2.1);
        stone(p, 0, 8 * (1 - a), 144 + 26 * a, true);
        tick(49, 56, 16);
      });
      if (v.finish === 'cut') {
        const { x, y } = host('spark');
        pic('mana', x - 22, y, 29, 37, 2);
        num('+' + model.payout(p), x + 14, y, 26, cream, '#34221b');
      }
      surface('take', () => {
        pic('journal', 27, 0, 77, 76, 5);
        arrow(-43, 2, 16, cream);
        if (!v.blind) label('K Pythii', 27, 52, 19, cream, ink);
      });
      button('again', (r) => pic('loop-light', 0, 0, r * 1.07));
      return;
    }
    button('demo', (r) => pic('play-light', 2, 0, r * 1.15));
    const { q, d, nodes, buttons: b } = v,
      ev = evaluate(q, d.ids);
    const bad = v.bad;
    c.save();
    if (v.op) c.globalAlpha = 0.35;
    for (const edge of q.links) {
      const [a, b, t] = edge;
      const error = bad && bad[2] === t;
      const ok = v.finish;
      const active = edge.includes(q.slots[v.target ?? -1]);
      for (const i of [a, b]) {
        const col = error ? '#ff9572' : ok ? '#c9e8bc' : active ? '#ffe9a8' : '#f1dbcda3';
        guide(nodes[i], nodes[t], v.still ? 0 : active ? v.t * 8 : 0, col, active || error ? 3.9 : 2.6);
      }
    }
    for (const [id, a] of nodes.entries()) {
      const slot = q.slots.indexOf(id),
        gap = slot !== -1 && (ev.val[id] == null || (v.drag?.moved && v.drag.from === slot));
      const isTarget =
        slot !== -1 &&
        (slot === v.target ||
          (v.drag?.moved && Math.abs(a.x - v.drag.x) < a.w / 2 && Math.abs(a.y - v.drag.y) < a.h / 2));
      const accent = isTarget || (gap && v.held != null);
      const rise = slot !== -1 ? lift('slot-' + slot) : 0;
      const w = a.h - 3;
      node(
        a.x,
        a.y + rise,
        w,
        ev.val[id],
        gap ? 'gap' : slot >= 0 ? 'moving' : id === q.heart ? 'heart' : 'fixed',
        accent,
      );
      if (bad?.includes(id)) socket(a.x, a.y + rise, w + 4, null, '#ff976e', 3);
      if (v.finish) tick(a.x + w * 0.39, a.y + w * 0.2, 9);
    }
    c.restore();
    if (v.finish) return;
    showBag();
    opSymbol('merge', false);
    opSymbol('split', true);
    button('more', (r) => pic('loop-light', 0, 0, r * 1.18));
    button('undo', (r) => {
      line(
        [
          [-11, -5],
          [4, -5],
          [10, 2],
          [6, 9],
          [-8, 9],
        ],
        cream,
        3.4,
      );
      line(
        [
          [-5, -11],
          [-12, -5],
          [-5, 1],
        ],
        cream,
        3.4,
      );
    });
    button(
      'test',
      (r, button) => {
        check(0, 0, r * 0.5, button.disabled ? cream : sage);
      },
      ev.full,
    );
    if (v.op) return task();
    showTransfer();
    if (bad) {
      const [a, b] = bad;
      const box = host('correction');
      at(box.x, box.y, () => {
        shadow(5);
        frame(0, 0, box.w, box.h, 20, '#392b28f5', '#d38967', 3);
        c.shadowColor = 'transparent';
        for (const [id, dx] of [
          [a, -31],
          [b, 31],
        ]) {
          guide({ x: dx, y: -27 }, { x: 0, y: 28 }, v.still ? 0 : v.t * 12, cream, 3);
          node(dx, -27, 47, ev.val[id]);
        }
        const value = ev.val[a] + ev.val[b];
        if (model.course.known(ev.val[a], ev.val[b]) || model.course.known(ev.val[b], ev.val[a]))
          node(0, 28, 48, value, 'heart');
        else {
          node(0, 28, 48, null, 'gap');
          num('?', 0, 28, 27, cream, null);
        }
      });
    }
    if (v.drag?.moved) node(v.drag.x, v.drag.y - 6, 73, q.bank[v.drag.stone], 'moving', true);
  }
  return () => {
    v.measures = [];
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.fillStyle = '#392416';
    c.fillRect(0, 0, 960, 540);
    if (v.screen === 'forge') forge(picking());
    else if (v.screen === 'shelf') shelf(picking());

    c.restore();
  };
}
