import { lakeAtlas } from './lake/atlas.js';
import { boardMark } from '../forge/markers.js';
import { webgl } from './attic.js';
import { BookLesson, coverWeb } from './BookLesson';
import { TeachingSequence, workshopTour } from './Teaching';
import { teachingHand } from './TeachingHand';
import { keys } from './number-pad';
import { LESSON_MANA, RITUAL_MANA, POTION_COPPER, residents, lakeResidents } from '../../systems/puzzles/Pythia';
import { RITUAL_MAP } from '../../systems/puzzles/RitualNetwork';
import { energyColumn, energyRay } from './EnergyEffects';
import original from './windows.json';
import aquatic from './lake-motion.json';

// All painter state, press targets and artwork belong to this particular scene visit.
export function openAtelier(view, visit, assets, layout, actions) {
  const { sheet, targets, backdrop, root, accelerated, signal, hide } = view;
  const art = assets.images,
    c = sheet.getContext('2d');
  const byId = (id) => targets.querySelector('#' + id);
  const room = layout.room;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let still = media.matches;
  let settledLesson = false;
  media.addEventListener(
    'change',
    () => {
      still = media.matches;
      settledLesson = false;
    },
    { signal },
  );
  let lesson;
  const motion = visit.lake ? aquatic : original;
  const allSites = (visit.lake ? lakeResidents : residents).map((site) => ({ ...site, m: motion[site.petId] }));
  let network = visit.network,
    links = visit.links;
  const sites = allSites.filter((s) => network.discoveredSiteIds.includes(s.id));
  const entries = sites, marks = allSites;
  const known = (site) => entries.includes(site);
  const awakened = (site) => network.awakenedSiteIds.includes(site.id);
  let selected = Math.max(
    0,
    sites.findIndex((s) => visit.access(s).ready),
  );
  if (sites.length && !sites.some((s) => visit.access(s).ready))
    selected = Math.max(
      0,
      sites.findIndex((s) => !awakened(s)),
    );
  // Reloading after the last web must still offer the short trip to the
  // crystal. An explicit selection in the book or forge wins below.
  if (visit.heartReady) selected = Math.max(0, sites.findIndex(s => s.unlock === 'heart'));
  const focus = sites.findIndex(s => s.petId === actions.ritualPetId);
  let switching = actions.playerSwitch;
  let tour = !switching && focus < 0 && workshopTour(visit, sites);
  let tourSequence = tour ? new TeachingSequence(tour.steps) : null;
  const tourSpot = () => {
    const step = tourSequence?.step;
    if (step?.line === 'hello') return tourSequence.elapsed < 3.2 ? 'learn' : 'potion';
    return step?.spot;
  };
  function finishTour() {
    if (!tourSequence) return;
    tourSequence = null;
    visit.silence();
    if (tour.seen.length) visit.rememberTour(tour.seen);
  }
  function repeatTour() {
    visit.silence();
    tour = workshopTour(visit, sites, true);
    tourSequence = new TeachingSequence(tour.steps);
    if (!tour.seen.length && tour.steps[0].line === 'portal') actions.repeatWelcome?.();
  }
  signal.addEventListener('abort', () => { visit.hideWeb(); visit.silence(); }, { once: true });
  if (focus >= 0) selected = focus;
  let destination = sites[selected] || allSites[0];
  let status = visit.access(destination);
  const toHeart = () => destination.unlock==='heart' && visit.heartReady;
  let page = focus >= 0 ? 'guide' : 'room',
    phase = null,
    pending = null,
    revealFrom = null,
    returnFromMap = 'room';
  let studyOrigin = 'room',
    hover = '',
    down = '',
    keyboard = '',
    lights = {},
    time = 0,
    now = performance.now() / 1000;
  let arrived = -100,
    inRitual = false,
    entering = false,
    failed = false;
  let lamp = { x: 480, y: 235, moved: -100 };
  root.addEventListener(
    'pointermove',
    (ev) => {
      const [x, y] = pointer(ev);
      lamp = { x, y, moved: now };
    },
    { signal },
  );
  let atticRenderer;
  function initBackdrop() {
    if (!accelerated) return;
    try {
      atticRenderer = webgl(backdrop);
      atticRenderer?.scene(
        [0, 1, 2, 3, 4, 'depth', 'normal'].map((k) => art['a' + k]),
        room,
      );
    } catch (error) {
      console.warn('[Pythia] Using the canvas room', error);
      atticRenderer = null;
    }
  }
  backdrop.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      atticRenderer = null;
    },
    { signal },
  );
  backdrop.addEventListener('webglcontextrestored', initBackdrop, { signal });
  initBackdrop();

  const W = 960,
    H = 540,
    pi = Math.PI,
    left = layout.left,
    right = layout.right;
  const ink = '#193e41',
    auburn = '#633415',
    cream = '#fff2bf';
  const source = (k) => (typeof k === 'string' ? art[k] : k);
  function at(x, y, draw) {
    c.save();
    c.translate(x, y);
    draw();
    c.restore();
  }
  function shadow(color = '#34180c63', blur = 9, offset = 3) {
    c.shadowColor = color;
    c.shadowBlur = (blur * sheet.width) / W;
    c.shadowOffsetY = (offset * sheet.width) / W;
  }
  function sprite(k, x, y, w, h = w) {
    const a = source(k),
      ratio = Math.min(w / a.width, h / a.height);
    c.drawImage(a, x - (a.width * ratio) / 2, y - (a.height * ratio) / 2, a.width * ratio, a.height * ratio);
  }
  function glow(x, y, r, colour, power = 0.5, ratio = 1) {
    at(x, y, () => {
      c.globalAlpha *= power;
      c.scale(1, ratio);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, colour);
      g.addColorStop(0.4, colour + '99');
      g.addColorStop(1, colour + '00');
      c.fillStyle = g;
      c.fillRect(-r, -r, r * 2, r * 2);
    });
  }
  function gleam(x, y, r, color = '#ffda65') {
    at(x, y, () => {
      glow(0, 0, r * 2.35, color, 0.92);
      c.beginPath();
      c.moveTo(0, -r);
      for (const [a, b] of [
        [r * 0.77, 0],
        [0, r],
        [-r * 0.77, 0],
        [0, -r],
      ])
        c.quadraticCurveTo(0, 0, a, b);
      c.fillStyle = '#fffee6';
      c.fill();
    });
  }
  function type(str, x, y, sz, col = ink, number = false, maxWidth = 315) {
    if (hide && !number && typeof str === 'string' && !/^\+?[0-9]+(?:\/[0-9]+)?$/.test(str)) return;
    c.save();
    c.font = number ? '800 ' + sz + 'px nunito' : '400 ' + sz + 'px bree-serif';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    const m = c.measureText(str);
    if (m.width > maxWidth) {
      const fit = Math.floor((sz * maxWidth) / m.width);
      c.font = number ? '800 ' + fit + 'px nunito' : '400 ' + fit + 'px bree-serif';
    }
    c.fillStyle = col;
    c.fillText(str, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    c.restore();
  }
  const number = (n, x, y, s, col) => type(n, x, y, s, col, true);
  function title(s, x) {
    // Leave the margin and clasp clear even for the longest home names.
    let size = 31;
    c.save();
    do {
      c.font = '400 ' + size + 'px bree-serif';
      if (c.measureText(s).width <= 198) break;
      size--;
    } while (size > 21);
    c.restore();
    type(s, x, 96, size, ink, false, 198);
    ornament(x, 129);
  }
  let printed;
  function background() {
    if (!printed) {
      c.save();
      c.filter = 'blur(4px)';
      for (let i = 0; i < 5; i++) sprite('a' + i, 480, 270, 1000, 565);
      c.restore();
      c.fillStyle = '#121224ab';
      c.fillRect(0, 0, W, H);
      c.save();
      shadow('#100717ce', 21, 10);
      sprite('book', ...layout.spread);
      c.restore();
      printed = snapshot();
    } else c.drawImage(printed, 0, 0, W, H);
  }
  function snapshot() {
    const target = document.createElement('canvas');
    target.width = sheet.width;
    target.height = sheet.height;
    target.getContext('2d').drawImage(sheet, 0, 0);
    return target;
  }
  function chapterMarks(cx, y) {
    if (entries.length > 1) {
      sign('previous');
      sign('following');
    }
    for (let i = 0; i < marks.length; i++)
      at(cx + (i - (marks.length - 1) / 2) * 16, y, () => {
        const active = marks[i] === entries[selected];
        c.fillStyle = active ? ink : known(marks[i]) ? '#ba854c' : '#bb945f55';
        const radius = active ? 6 : 3;
        c.rotate(pi / 4);
        c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
        if (active) {
          c.fillStyle = '#fae1ac';
          c.fillRect(-2, -2, 4, 4);
        }
      });
  }
  function petFrame(site, t) {
    const m = site.m,
      n = 1 + (m.end - m.start) / 4,
      len = m.reverse ? 2 * n - 2 : n;
    const pos = Math.floor((t * 6) % (len + m.pause * 6));
    return pos >= len ? 0 : pos < n ? pos : len - pos;
  }
  function animal(site, x, y, w, flip = false, frame = 0) {
    const m = site.m,
      s = w / m.span;
    at(x, y, () => {
      if (flip) c.scale(-1, 1);
      glow(0, -1, w * 0.56, '#281816', 0.73, 0.14);
      for (const f of m.feet) glow(f * w, -1, w * 0.18, '#230f16', 0.71, 0.32);
      shadow('#28122943', 3, 1);
      const a = art[site.petId],
        cell = a.width / 4;
      c.drawImage(
        a,
        (frame % 4) * cell,
        Math.floor(frame / 4) * cell,
        cell,
        cell,
        -s * m.anchor[0],
        -s * m.anchor[1],
        s * m.source,
        s * m.source,
      );
    });
  }
  function gemstone(site,x,y,h) {
    const mineral = visit.lake ? (site.unlock === 'heart' ? 3 : 2) : site.id === 'fox-den' ? 3 : 0;
    sprite('gem' + mineral, x, y, h);
    const p = {cost: visit.crystalValue(site.petId), index: allSites.indexOf(site), lake: visit.lake, mineral};
    boardMark(c, number, p, x, y, h, true);
  }
  // Print the lake illustration with the book's original irregular ink edge.
  const plates = new Map();
  function lakePlate(site, portrait) {
    const key = portrait ? 'portrait' + site.prop : site.prop;
    if (plates.has(key)) return plates.get(key);
    const view = art['lake-page-' + site.biome];
    const page = document.createElement('canvas');
    const w = page.width = 672;
    const h = page.height = Math.round(w * art.grove.height / art.grove.width);
    const ink = page.getContext('2d');
    const scale = Math.max(w / view.width, h / view.height) * (portrait ? 1.48 : 1);
    // Opposite banks of the same home frame the creature and the destination.
    ink.drawImage(view, (w - view.width * scale) * (portrait ? .09 : .87),
      (h - view.height * scale) * (portrait ? .15 : .5), view.width * scale, view.height * scale);
    ink.globalCompositeOperation = 'destination-in';
    ink.drawImage(art.grove,0,0,w,h);
    plates.set(key,page);
    return page;
  }
  function guide() {
    const site = entries[selected];
    if (!site) {
      title('Tvorové', left);
      title(visit.lake ? 'Silverpond' : 'Mathoria', right);
      sprite('grove', left, 261, 321, 216);
      sprite('atlas-ink', right, 270, 209);
      pen(0, left, 399, 29);
      return;
    }
    title(site.petName, left);
    title(site.name, right);
    sprite(visit.lake ? lakePlate(site,true) : 'grove', left, 257, 336, 232);
    if (visit.lake) glow(238,250,101,site.color,.48);
    const size = Math.min(151, (149 * site.m.span) / site.m.height);
    animal(site, 237, 319, size, site.prop === 6 || site.prop === 4, petFrame(site, time));
    glow(365, 295, 43, '#380f11', 0.56, 0.18);
    gemstone(site, 366, 246, 114);
    if (status.crystal) {
      glow(393, 292, 19, '#ffec99', 0.95);
      sprite('check-ink', 393, 292, 32);
    } else if (visit.forgeOpen) {
      sprite('mill', 373, 329, 73);
    }
    if (awakened(site)) {
      energyColumn(c, left, 305, 139, 52, time, site.color, 0.75, still);
    }
    chapterMarks(left, 407);
    if (site.id === 'fox-den') sprite('path', right, 257, 336, 232);
    else {
      // V6 habitat cutouts double as the destination illustration and the gate landmark.
      sprite(visit.lake ? lakePlate(site,false) : landscape(site).v, right, 257, 336, 232);
      for (let i = 0; i < 9; i++)
        gleam(right + 101 * Math.sin(i * 7), 229 + Math.sin(i * 8) * 73, 2 + 1.6 * Math.sin(i * 3 + time * 3));
    }
    sign('atlas');
  }
  function money(n, x, y, w) {
    sprite('coin', x - w * (n > 9 ? 0.82 : 0.54), y, w);
    number(n, x + w * 0.55, y, w * 0.92, auburn);
  }
  function shop() {
    title('Lektvar', left);
    title('Měďáky', right);
    sprite('herbs', left, 293, 323, 218);
    glow(left, 346, 75, '#602017', 0.56, 0.14);
    at(left, 252, () => {
      shadow('#812d243a', 5, 4);
      sprite('bottle', 0, 0, 172, 204);
    });
    gleam(352, 227, 5 + 2 * Math.cos(time * 3));
    money(POTION_COPPER, left, 406, 42);
    glow(right - 33, 276, 66, '#59210e', 0.4, 0.15);
    sprite('purse', right - 47, 211, 137, 123);
    money(visit.balance, right + 78, 217, visit.balance >= 1000 ? 24 : visit.balance >= 100 ? 30 : 37);
    if (visit.bought) {
      glow(right, 347, 102, '#ffc635', 0.6, 0.69);
      sprite('bottle', right, 343, 94, 105);
      number('+1', right + 78, 344, 30, ink);
      gleam(right + 29, 326, 8 + 2 * Math.sin(time * 4));
      gleam(right - 28, 362, 7);
      return;
    }
    for (let i = 0; i < POTION_COPPER; i++) {
      const x = right + 53 * (i - 2);
      at(x, 319, () => {
        shadow('#9e632e8c', 3, 2);
        if (i >= visit.balance) c.globalAlpha *= 0.27;
        sprite('coin', 0, 0, 42);
      });
    }
    c.save();
    if (visit.balance < POTION_COPPER) c.globalAlpha *= 0.27;
    sign('buy');
    c.restore();
  }
  function reward() {
    web();
    manaPage();
    sign('next');
  }
  function manaPage() {
    title('Mana', right);
    sprite('stars', right, 255, 339, 231);
    glow(right - 30, 254, 96, '#5ff5ff', 0.61);
    at(right - 31, 249, () => {
      shadow('#143868', 6, 2);
      sprite('mana', 0, 0, 116, 143);
    });
    at(right + 47, 255, () => {
      shadow('#0c1e49', 4, 1);
      number('+' + LESSON_MANA, 0, 0, 45, '#fff6bd');
    });
    gleam(right - 61, 244, 10 + 2 * Math.sin(5 * time));
    gleam(right + 3, 202, 7 + 2 * Math.cos(4 * time));
  }
  function attic() {
    const power = still ? 0 : Math.max(0, 1 - (now - lamp.moved) / 1.8);
    const dx = still ? 0 : (lamp.x - 480) * 0.006 * power + Math.sin(time * 0.4) * 1.1;
    const dy = still ? 0 : (lamp.y - 270) * 0.005 * power + Math.sin(time * 0.57) * 0.8;
    if (atticRenderer) {
      c.clearRect(0, 0, W, H);
      atticRenderer.paint({
        t: time,
        dx,
        dy,
        x: lamp.x,
        y: lamp.y,
        point: power * 0.85,
        lit: true,
        pulse: light('travel'),
      });
    } else {
      for (let i = 0; i < 5; i++) sprite('a' + i, 480 - dx * room.depths[i], 270 - dy * room.depths[i], 974, 548);
      if (power) glow(lamp.x, lamp.y, 119, '#ffc471', power * 0.21);
    }
    const [x, y] = room.price;
    glow(x, y, 37, '#281022', 0.95, 0.74);
    if (!visit.bought) {
      sprite('coin', x - 11, y, 26);
      number(POTION_COPPER, x + 12, y, 21, cream);
    } else sprite('check-light', x, y, 41);
    // Tiny illustration printed on the book standing in the workshop.
    const [, px, py, , , a, b, d, e, mx, my] = room.book;
    at(px - 4, py - 5, () => {
      c.transform(a, b, d, e, 0, 0);
      c.scale(0.3, 0.3);
      c.translate(-left, -263);
      diagram(coverWeb, {});
    });
    sprite('mana', mx + 9, my - 3, 39, 47);
    number('+' + LESSON_MANA, mx + 8, my + 28, 20, ink);
    for (const [x, y, r] of room.lights) glow(x, y, r, '#ffd57d', 0.29 + 0.08 * Math.sin(4 * time + x));
    for (let i = 0; i < 18; i++) {
      const u = frac(time * 0.2 + rand(i));
      gleam(480 + 78 * Math.sin(7 * u + i), 341 - 199 * u, Math.sin(pi * u) * (1 + 4 * rand(i + 8)), '#72fff6');
    }
    for (const [id, [x, y, w, h]] of Object.entries(room.actions)) {
      if (light(id) > 0) {
        glow(x, y, w * 0.55, '#ffcb71', light(id) * 0.44, h / w);
        gleam(x + w * 0.24, y - h * 0.28, 12 * light(id));
      }
    }
  }

  // The heavy downstrokes and fine upstrokes share one set of numerals on both pages.
  // Open 4, crossed 7, curved 1. No font fallback, and no answer baked into an image.
  const glyphs = [
    'M15 0 C31 -1 24 35 10 36 C-6 37 -1 1 15 0 Z M15 3 C7 3 2 33 10 33 C18 33 23 2 15 3 Z',
    'M3 10 Q12 6 16 0 L20 1 Q15 19 14 31 Q14 34 21 32 L20 35 Q10 34 2 36 L3 33 Q8 33 8 31 L12 8 L4 13 Z',
    'M3 10 C3 -3 26 -4 24 8 C23 16 10 24 5 31 C11 28 17 34 24 28 L22 34 C15 39 8 32 1 36 L0 33 C5 25 18 15 18 8 C19 1 9 2 8 7 C13 14 3 16 3 10 Z',
    'M3 9 C4 -2 25 -4 23 7 C23 11 18 15 13 16 C32 19 19 41 3 35 C-5 32 2 23 6 29 C4 35 15 35 16 25 C17 20 12 18 7 19 L8 16 C18 13 21 2 12 3 Q7 4 6 10 Z',
    'M14 0 L20 1 Q12 12 4 21 L14 21 L16 13 L22 11 L20 21 L25 20 L24 25 L19 25 L18 35 L12 36 L14 25 L0 26 L0 22 Z',
    'M6 1 C12 -1 19 4 25 0 L22 6 C17 8 13 5 9 6 L6 15 C28 7 26 36 8 36 C-3 36 -1 25 5 28 C7 29 6 32 5 32 C15 39 24 8 2 20 Z',
    'M22 5 C17 -1 9 10 8 17 C20 7 30 23 18 33 C7 41 -2 33 1 18 C3 8 14 -3 24 1 Z M14 17 C5 17 3 34 11 33 C18 33 21 17 14 17 Z',
    'M2 8 L4 1 C10 -1 17 4 25 0 L25 4 L16 18 L23 17 L22 21 L15 21 L9 36 L3 35 Q6 27 10 21 L4 22 L5 18 L12 18 L20 6 C13 8 8 3 2 8 Z',
    'M9 17 C-4 9 10 -4 21 1 C29 5 23 13 17 16 C35 29 11 43 2 33 C-3 27 1 21 9 17 Z M15 14 C27 5 16 0 11 5 Q6 10 15 14 Z M11 19 C-2 28 9 38 16 31 Q22 25 11 19 Z',
    'M1 31 C5 38 15 26 16 19 C5 29 -6 14 6 3 C16 -5 27 2 23 18 C20 31 9 39 0 35 Z M10 19 C19 19 22 2 14 3 C7 3 4 19 10 19 Z',
    'M0 16 L10 16 L11 6 L15 5 L14 16 L24 15 L23 20 L14 20 L13 30 L9 31 L10 20 L0 21 Z',
  ].map((d) => new Path2D(d));
  function pen(value, x, y, size, color = ink) {
    const chars = String(value).split('');
    at(x, y, () => {
      c.scale(size / 36, size / 36);
      c.translate(-12 - 14 * (chars.length - 1), -18);
      c.fillStyle = color;
      for (const ch of chars) {
        c.fill(glyphs[ch === '+' ? 10 : Number(ch)], 'evenodd');
        c.translate(28, 0);
      }
    });
  }
  function ornament(x, y) {
    at(x, y, () => {
      for (const flip of [1, -1]) {
        c.scale(flip, 1);
        c.fillStyle = '#885023';
        c.fill(
          new Path2D(
            'M5 0 C18 -8 19 5 34 1 S58 -7 66 -1 C54 -5 43 2 31 3 C18 5 18 -6 5 1Z M17 0 Q28 -2 30 -9 Q22 -8 17 0 M39 1 Q43 8 53 5 Q49 2 39 1 M7 1 Q13 7 22 6 Q17 1 7 1',
          ),
        );
      }
      c.fillStyle = '#156260';
      c.fill(new Path2D('M0 -9 Q1 -2 8 0 Q1 1 0 9 Q-2 2 -8 0 Q-1 -2 0 -9Z'));
    });
  }
  function sign(id) {
    const [kind, x, y, w] = layout.buttons[id];
    mark(id, kind, x, y, w);
  }
  function choice(i) {
    const { firstY, dx, dy } = layout.numbers;
    if (lesson.max <= 5)
      return i === 6
        ? [right + dx * 1.5, firstY + dy]
        : [right + ((i % 3) - 1.5) * dx, firstY + dy * (0.5 + Math.floor(i / 3))];
    if (lesson.max === 8)
      return i === 9
        ? [right + dx * 1.5, firstY + dy]
        : [right + ((i % 3) - 1.5) * dx, firstY + dy * Math.floor(i / 3)];
    return [right + ((i % 4) - 1.5) * dx, firstY + Math.floor(i / 4) * dy];
  }
  // Mask the moving glint to the painted pixels. This does not brighten the rectangular bitmap.
  const nib = document.createElement('canvas'),
    wash = nib.getContext('2d');
  nib.width = 384;
  nib.height = 300;
  function goldLeaf(kind, width, progress) {
    const film = art[kind + '-light'],
      w = film.width,
      h = film.height;
    wash.clearRect(0, 0, nib.width, nib.height);
    wash.globalCompositeOperation = 'source-over';
    wash.drawImage(film, 0, 0);
    wash.globalCompositeOperation = 'source-atop';
    const p = w * (progress * 1.72 - 0.36),
      shine = wash.createLinearGradient(p - w * 0.18, 0, p + w * 0.18, h * 0.16);
    shine.addColorStop(0, '#fffada00');
    shine.addColorStop(0.52, '#fffde4');
    shine.addColorStop(1, '#fffada00');
    wash.fillStyle = shine;
    wash.fillRect(0, 0, w, h);
    c.drawImage(nib, 0, 0, w, h, -width / 2, (-width * h) / (2 * w), width, (width * h) / w);
  }
  function mark(id, kind, x, y, width, n = null, demoPower = 0, lifted = false) {
    const amount = Math.max(light(id), demoPower);
    const pressed = down === id || pending?.id === id;
    const h = (width * art[kind + '-ink'].height) / art[kind + '-ink'].width;
    const gold = id === 'exitMap';
    at(x, y, () => {
      if (!still) c.translate(0, amount * (pressed ? 1.2 : -1.6));
      if (n !== null && phase?.kind === 'demo' && !demoPower) c.globalAlpha *= 0.69;
      if (n !== null) c.rotate(0.115 * (rand(n + 40) - 0.5));
      if (id === 'previous' || id === 'returnDemo') c.scale(-1, 1);
      if (amount > 0) {
        glow(0, 0, width * 0.67, '#ffb21f', amount * 0.96, 0.86);
        glow(0, 0, width * 0.44, '#fffbd9', amount, 0.9);
      }
      c.save();
      if (amount > 0) {
        shadow('#8c410a', 1.8 * amount, 1.1 * amount);
        c.translate(0, 0.66 * amount);
      }
      sprite(kind + (gold ? '-light' : '-ink'), 0, 0, width);
      c.restore();
      if (amount > 0) {
        const u = frac((time - (lights[id]?.since || 0)) * 0.59);
        c.save();
        c.globalAlpha *= amount * 0.98;
        shadow('#b76204', 1.7, 0.1);
        goldLeaf(kind, width, u);
        c.restore();
        // A bead of light follows the ink while the actual input target stays still.
        const angle = pi * (u * 2 - 0.55);
        const sx = kind === 'loop' ? 0.342 * width * Math.cos(angle) : (u - 0.5) * width * 0.83;
        const paths = {
          check: u < 0.27 ? 0.1 + u * 1.1 : 0.4 - 1.17 * (u - 0.27),
          close: 0.4 - u * 0.81,
          arrow: 0.114 * Math.sin(u * 5.7),
          play: 0.11 - 0.23 * u,
        };
        const sy = kind === 'loop' ? 0.396 * h * Math.sin(angle) : (paths[kind] ?? 0.11 * Math.sin(6 * u)) * h;
        gleam(sx, sy, (pressed ? 13 : 9) * amount);
        for (let j = 0; j < 5; j++) {
          const f = frac(time * 0.84 + j * 0.632);
          gleam(
            width * (rand(13 * j + 7) - 0.5) * 1.13,
            h * (0.51 - 1.08 * f),
            (2 + j * 0.64) * Math.sin(f * pi) * amount,
            '#fff799',
          );
        }
      }
      if (n !== null && !lifted) {
        if (amount > 0) glow(0, 0, 24, '#fff8cd', amount * 0.93);
        pen(n, 0, 0, n === 10 ? 25 : 29, ink);
      }
    });
  }
  // The two equal short hops use a red loop. The direct hop has a blue split nib.
  // The same silhouettes repeat below the web, including when colours are indistinguishable.
  function strokeArrow(start, end, rule, margin = 39, thin = 1) {
    const dx = end[0] - start[0],
      dy = end[1] - start[1];
    at(...start, () => {
      c.rotate(Math.atan2(dy, dx));
      c.translate(margin, 0);
      c.scale(thin, thin);
      const l = (Math.hypot(dx, dy) - 2 * margin) / thin;
      const paint = c.createLinearGradient(0, -14, 2, 13);
      const short = rule !== 'blue';
      const tones =
        rule === 'yellow'
          ? ['#835011', '#bd7616', '#8c5412']
          : short
            ? ['#982413', '#ce3a22', '#902114']
            : ['#11406b', '#116f9a', '#103958'];
      tones.forEach((v, i) => paint.addColorStop(i / 2, v));
      c.fillStyle = paint;
      c.save();
      c.scale((l - 14) / 100, 1);
      c.fill(
        new Path2D(
          short
            ? 'M0 2 C13 -8 35 5 44 5 C64 8 66 -13 54 -11 C34 -8 53 2 74 -1 Q89 -4 102 -4 L102 3 Q81 2 71 3 C43 6 36 -14 54 -14 C73 -14 65 11 45 10 C28 10 17 -1 0 2 Z'
            : 'M0 -3 C29 -11 60 15 102 -4 L102 3 Q72 16 31 3 Q14 -2 0 -3 M4 0 Q28 5 54 11 Q74 15 96 8 Q81 18 53 13 T4 0 Z',
          'evenodd',
        ),
      );
      c.restore();
      c.translate(l, 0);
      c.fill(new Path2D('M0 0 Q-13 -2 -25 -15 Q-22 -8 -17 -4 L-20 -4 L-20 3 L-17 3 Q-24 10 -25 15 Q-13 4 0 0 Z'));
    });
  }
  const ring = new Path2D(
    'M-16 -23 C0 -42 35 -28 32 2 C31 20 16 32 -2 32 C-22 32 -37 18 -32 -4 C-29 -21 -7 -37 11 -26 C-7 -32 -28 -15 -28 2 C-28 18 -15 30 2 28 C19 27 30 13 27 -6 C24 -23 3 -36 -16 -23 M-28 -18 C-15 -39 7 -39 21 -29 C4 -37 -14 -35 -28 -18',
  );
  function field(point, n, editable, active, hoverPower, won, legend = false) {
    at(...point, () => {
      const size = legend ? 0.76 : 1;
      c.scale(size, size);
      const color = won ? '#175e41' : active ? '#096b68' : editable ? '#174b51' : '#713e20';
      if (active || won || hoverPower) {
        glow(0, 0, 45, '#ffb517', active ? 0.99 : won ? 0.68 : hoverPower * 0.52);
        glow(0, 0, 34, '#fff5b9', active ? 0.96 : 0.63);
      }
      if (n === undefined && !active) {
        c.strokeStyle = hoverPower ? '#176663' : '#965323';
        c.lineWidth = 2.8;
        c.setLineDash([6, 6.1]);
        c.lineCap = 'round';
        c.beginPath();
        c.arc(0, 0, 29, 0, 2 * pi);
        c.stroke();
      } else {
        c.fillStyle = color;
        c.fill(ring);
        if (active) {
          c.lineWidth = 1.6;
          c.strokeStyle = '#c08310';
          c.beginPath();
          c.arc(0, 0, 25, 0, 2 * pi);
          c.stroke();
        }
      }
      if (n !== undefined) pen(n, 0, 0, n >= 100 ? 17 : n >= 10 ? 23 : 30, editable ? color : '#592d17');
      if (active || won) {
        gleam(22, -21, 8 + 1.5 * Math.sin(time * 5));
        if (active) gleam(-23, 19, 5 + Math.cos(time * 4));
      }
    });
  }
  function diagram(task, answers, options = {}) {
    const { active, won, interactive, bad = [], transfer, trace } = options;
    const point = (key) => pointFor(task, key);
    const values = { ...task.givens, ...answers };
    const net = task.template;
    const dense = net.nodes.length === 6;
    function paintField(key, rule = false) {
      const editable = task.unknowns.includes(key),
        emphasize = active === key;
      field(
        point(key),
        transfer?.key === key ? undefined : values[key],
        editable,
        emphasize,
        interactive ? light(slotId(key)) : 0,
        won && editable,
        rule,
      );
    }
    net.edges.forEach(({ from, to, rule }, i) => {
      const a = point('n:' + from),
        b = point('n:' + to);
      const failed = bad.includes(i);
      if (failed) {
        const x = (a[0] + b[0]) / 2,
          y = (a[1] + b[1]) / 2;
        glow(x, y, 39, '#ff9b53', 0.85);
      }
      strokeArrow(a, b, rule, dense ? 36 : 39, dense ? 0.68 : 1);
      if (failed || trace === i) {
        const progress = frac((time - badAt) * (failed ? 1.3 : 0.6));
        const f = still ? 0.5 : 0.27 + 0.46 * (options.reverse ? 1 - progress : progress);
        gleam(a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), 9, failed ? '#ff8e4a' : '#ffe267');
        if (failed)
          at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, () => {
            glow(0, 0, 17, '#ffeed1', 1);
            glow(0, 0, 16, '#ffeed1', 1);
            c.strokeStyle = '#982413';
            c.lineWidth = 4;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(-6, -6);
            c.lineTo(6, 6);
            c.moveTo(-6, 6);
            c.lineTo(6, -6);
            c.stroke();
          });
      }
    });
    for (const n of net.nodes) paintField('n:' + n.id);
    for (const { id } of net.rules) {
      const key = 'r:' + id,
        [x, y] = point(key);
      const col = { red: '#a32a17', blue: '#0c597c', yellow: '#945714' }[id];
      strokeArrow([x - 114, y], [x - 62, y], id, 0, 0.78);
      if (task.unknowns.includes(key)) {
        pen('+', x - 40, y, 23, col);
        paintField(key, true);
      } else pen('+' + values[key], x - 18, y, values[key] > 9 ? 21 : 25, col);
    }
  }
  // During a guided pause only the pointing hand moves. Save the small
  // patch beneath it once, at native pixel alignment, including its shadow.
  let handPaper, refreshHand;
  function rememberHand(x, y) {
    const sx = sheet.width / W, sy = sheet.height / H;
    if (!handPaper) {
      handPaper = document.createElement('canvas');
      handPaper.width = Math.ceil(128 * sx);
      handPaper.height = Math.ceil(128 * sy);
    }
    const { width, height } = handPaper;
    const left = Math.max(0, Math.min(sheet.width - width, Math.round((x + 12) * sx - width / 2)));
    const top = Math.max(0, Math.min(sheet.height - height, Math.round((y + 31) * sy - height / 2)));
    handPaper.getContext('2d').drawImage(sheet, left, top, width, height, 0, 0, width, height);
    refreshHand = () => {
      c.drawImage(handPaper, left / sx, top / sy, width / sx, height / sy);
      pointAt(x, y);
    };
  }
  // The ritual hand points at the same anchors as the real hit targets.
  function pointAt(x, y) {
    if (settledLesson && !still && !refreshHand) rememberHand(x, y);
    const press = still ? 0 : Math.max(0, Math.sin(time * 4)) * 5;
    at(x + 12, Math.min(H - 32, y + 31 + press), () => {
      c.scale(0.72, 0.72);
      teachingHand(c, 0, 0);
    });
  }
  function web() {
    const demo = phase?.kind === 'demo',
      done = page === 'reward' || phase?.kind === 'correct';
    const flying = flightOfInk && now - flightOfInk.start < 0.26 ? flightOfInk : null;
    const view = demo
      ? phase.sequence.frame(lesson.demoTask, lesson.max)
      : {
          task: lesson.puzzle,
          answers: lesson.answers,
          active: drag?.moved ? drag.key : lesson.entry.target,
          interactive: !done,
          bad: now - badAt < 5 ? lesson.badEdges : [],
          transfer: flying,
          preview: lesson.preview,
          won: done,
        };
    title(demo ? 'Ukázka' : 'Pavučina', left);
    diagram(view.task, view.answers, view);
    if (!done) {
      if (demo) sign('returnDemo');
      else sign('play');
    }
    return view;
  }
  function eraseMark(x, y, enabled) {
    at(x, y, () => {
      const p = enabled ? light('erase') : 0;
      if (!enabled) c.globalAlpha *= 0.35;
      c.translate(0, still ? 0 : p * (down === 'erase' ? 1 : -1.6));
      if (p) glow(0, 0, 40, '#ffb219', p);
      c.strokeStyle = p ? '#ac6315' : ink;
      c.lineJoin = 'round';
      c.lineWidth = 2.6;
      c.stroke(new Path2D('M-29 1 Q-22 -8 -12 -18 Q6 -20 26 -18 Q27 -1 25 17 Q9 19 -12 18 Z'));
      sprite(p > 0.5 ? 'close-light' : 'close-ink', 6, 0, 24);
    });
  }
  function displayPad(view) {
    const demo = phase?.kind === 'demo',
      invalid = now - invalidAt < 0.5;
    title('Doplň čísla', right);
    for (const {
      id,
      value,
      xy: [x, y],
    } of pad()) {
      if (id === 'erase') {
        eraseMark(x, y, !demo && view.preview !== null);
        continue;
      }
      if (id === 'number-preview') {
        at(x, y, () => {
          if (invalid) glow(0, 0, 31, '#ff9441', 0.88);
          c.fillStyle = invalid ? '#982413' : ink;
          c.fill(new Path2D('M-26 20 Q0 16 26 19 Q7 22 -26 20'));
          if (!view.transfer && view.preview !== null && view.preview !== undefined)
            pen(view.preview, 0, -3, view.preview >= 100 ? 21 : 26, invalid ? '#982413' : ink);
        });
        continue;
      }
      const hot = demo ? view.pressed === value : lesson.max <= 10 && lesson.entry.loose === value;
      const lifted = lesson.max <= 10 && view.transfer?.value === value;
      mark(id, 'loop', x, y, layout.numbers.width, value, hot ? 1 : 0, lifted);
    }
    const [mx, my] = layout.graph.mana;
    if (!demo) {
      sprite('mana', mx - 24, my, 34, 41);
      pen('+' + LESSON_MANA, mx + 15, my, 23);
    }
    c.save();
    const confirm = demo ? view.confirm : lesson.ready;
    if (!confirm) c.globalAlpha *= 0.31;
    const [kind, x, y, w] = layout.buttons.submit;
    const miss = !demo && now - badAt < 0.43;
    mark(
      'submit',
      kind,
      x + (!still && miss ? 4 * Math.sin((now - badAt) * 40) : 0),
      y,
      w,
      null,
      confirm && demo ? 1 : 0,
    );
    c.restore();
    if (drag?.moved) floatingInk(...drag.xy, drag.value);
    else if (view.transfer) {
      const { from, key, value, start } = view.transfer;
      const to = pointFor(view.task, key),
        u = (now - start) / 0.26,
        p = u * u * (3 - 2 * u);
      floatingInk(from[0] + (to[0] - from[0]) * p, from[1] + (to[1] - from[1]) * p - Math.sin(pi * p) * 23, value);
    }
  }
  function floatingInk(x, y, value) {
    glow(x, y, 35, '#ffc946', 1);
    glow(x, y, 25, '#fff5b9', 1);
    pen(value, x, y, value >= 10 ? 22 : 29);
    gleam(x + 12, y - 13, 7);
  }
  function practice() {
    const view = web(),
      t = elapsed(),
      correct = phase?.kind === 'correct';
    if (correct && t >= 0.48) {
      const u = still ? 1 : Math.min(1, (t - 0.48) / 0.54);
      c.save();
      c.globalAlpha = u * u * (3 - 2 * u);
      manaPage();
      c.restore();
      if (!still)
        for (let i = 0; i < 15; i++) {
          const a = (i * 2 * pi) / 15;
          gleam(right + 163 * u * Math.cos(a), 252 + 104 * u * Math.sin(a), 6 * Math.sin(pi * u));
        }
      return;
    }
    c.save();
    if (correct && !still) c.globalAlpha = 1 - Math.max(0, (t - 0.2) / 0.28);
    displayPad(view);
    c.restore();
    if (correct || pending || drag?.moved) return;
    if (phase?.kind === 'demo') {
      if (view.confirm) pointAt(...layout.buttons.submit.slice(1, 3));
      else if (view.pressed !== undefined) pointAt(...pad().find(k => k.value === view.pressed).xy);
      else if (view.active && view.preview === undefined) {
        const [x, y] = pointFor(view.task, view.active);
        pointAt(x - (view.active.startsWith('r:') && !view.task.unknowns.includes(view.active) ? 18 : 0), y);
      }
    } else if (lesson.pointer) pointAt(...pointFor(view.task, lesson.pointer));
    else if (lesson.ready && lesson.round.study?.phase === 'guided' && !lesson.badEdges.length)
      pointAt(...layout.buttons.submit.slice(1, 3));
  }

  // Portal artboard. Seven foreground cutouts are placed on the existing V6 region.
  const frac = (x) => x - Math.floor(x);
  const rand = (i) => frac(9817 * Math.sin(37 * i + 0.58));
  const habitats = [],
    scenery = [];
  // Keep the map, the book and the gate keyed to the same landmark. A soft fade
  // joins the cut trunk to the canopy at the edge of the original V6 atlas.
  function landscape(site) {
    const n = site.prop;
    if (scenery[n]) return scenery[n];
    const cut = document.createElement('canvas'),
      p = cut.getContext('2d');
    cut.width = cut.height = 360;
    p.drawImage(art.biomes, (n % 4) * 360, Math.floor(n / 4) * 360, 360, 360, 0, 0, 360, 360);
    if (n === 4) {
      p.globalCompositeOperation = 'destination-in';
      const fade = p.createLinearGradient(0, 0, 0, 88);
      fade.addColorStop(0, '#0000');
      fade.addColorStop(1, '#000');
      p.fillStyle = fade;
      p.fillRect(0, 0, 360, 360);
    }
    habitats[n] = cut;
    const panel = document.createElement('canvas'),
      b = panel.getContext('2d');
    panel.width = 960;
    panel.height = 640;
    const forest = [0, 3, 4].includes(n);
    const a = forest ? art.springs : art.sunset;
    const sw = a.height * 1.5;
    b.drawImage(a, (a.width - sw) * (0.27 + 0.08 * n), 0, sw, a.height, 0, 0, 960, 640);
    const s = [670, 605, 579, 665, 645, 559, 595][n],
      base = [669, 602, 584, 651, 596, 571, 571][n];
    // Paint a vegetated foreground under the meadow, roots and mountain sites.
    if (n !== 0) {
      const ground = document.createElement('canvas'),
        floor = ground.getContext('2d');
      ground.width = 960;
      ground.height = 640;
      const h = art.grove.height * (1160 / art.grove.width);
      floor.drawImage(art.grove, -100, 673 - h, 1160, h);
      const blend = floor.createLinearGradient(0, 224, 0, 517);
      blend.addColorStop(0, '#0000');
      blend.addColorStop(1, '#000');
      floor.globalCompositeOperation = 'destination-in';
      floor.fillStyle = blend;
      floor.fillRect(0, 0, 960, 640);
      b.drawImage(ground, 0, 0);
    }
    b.save();
    b.shadowColor = '#18201aec';
    b.shadowBlur = 24;
    b.shadowOffsetY = 9;
    b.drawImage(cut, 480 - s / 2, base - s, s, s);
    b.restore();
    const v = document.createElement('canvas');
    v.width = 960;
    v.height = 640;
    const ctx = v.getContext('2d');
    ctx.drawImage(panel, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    const k = 960 / art.grove.width;
    ctx.drawImage(art.grove, 0, (640 - art.grove.height * k) / 2, 960, art.grove.height * k);
    return (scenery[n] = { panel, v });
  }
  function habitat(site, x, y, size) {
    landscape(site);
    sprite(habitats[site.prop], x, y, size);
  }
  const atlas = visit.lake && lakeAtlas(c, art);
  const [chartX, chartY, chartWidth] = layout.chart;
  const chartScale = chartWidth / 1672;
  const deep = () => destination.prop >= 5;
  const onChart = (site) => !atlas || (site.prop >= 5) === deep();
  function lakeMarker(site) {
    const host = layout.markers.get(site.biome);
    return { x: host.x, y: host.y + 23, flip: host.data.flip, host };
  }
  function landing(site) {
    if (atlas) return [chartX + (site.map.x-836)*chartScale, chartY + (site.map.y-470.5)*chartScale];
    return [(site.map.x * H) / layout.map.height + mapShift(), (site.map.y * H) / layout.map.height];
  }
  function treeGate(t) {
    const { scale: s, x, y } = layout.portal,
      site = destination,
      focus = light('enter');
    at(x, y, () => {
      c.scale(s, s);
      c.translate(-557, -705);
      c.save();
      shadow('#0c0d13ec', 49, 24);
      c.beginPath();
      c.roundRect(185, 188, 730, 1028, 280);
      c.fillStyle = '#153f3d';
      c.fill();
      c.restore();
      c.save();
      c.beginPath();
      c.moveTo(218, 1131);
      c.lineTo(218, 539);
      c.bezierCurveTo(221, 99, 866, 76, 893, 520);
      c.lineTo(894, 1131);
      c.closePath();
      c.clip();
      if (visit.lake) {
        const view = art['lake-page-' + site.biome] ?? art[deep() ? 'lake-deep' : 'lake-map'];
        const w = 1080 * view.width / view.height;
        c.drawImage(view, 560 - w / 2, 125, w, 1080);
        if (known(site)) {
          const width = Math.min(484, 492 * site.m.span / site.m.height);
          glow(555,680,359,site.color,.58);
          animal(site,555,status.ready || status.awake ? 933 : 845,width,[4,6].includes(site.prop),petFrame(site,t));
        }
      } else {
      const view = [0, 3, 4].includes(site.prop) ? art.springs : art.sunset;
      const sw = view.height * 0.73;
      c.drawImage(view, (view.width - sw) / 2, 0, sw, view.height, 175, 148, 765, 1050);
      if (site.id === 'fox-den') c.drawImage(art.path, 310, 47, 292, 400, 202, 179, 703, 963);
      else c.drawImage(landscape(site).panel, 264, 0, 432, 640, 174, 124, 774, 1080);
      }
      if (focus) glow(554, 745, 536, '#ffffb3', 0.34 * focus, 1.3);
      // Soft shafts of sunlight in the gate, with a handful of pollen specks.
      c.globalCompositeOperation = 'screen';
      for (let i = 0; i < 5; i++) {
        const shift = 12 * Math.sin(t * 0.8 + i) + i * 46;
        const band = c.createLinearGradient(319, 263, 576, 909);
        band.addColorStop(0, '#ffec9e8c');
        band.addColorStop(1, '#ffea9b00');
        c.fillStyle = band;
        c.beginPath();
        c.moveTo(300 + shift, 215);
        c.lineTo(336 + shift, 215);
        c.lineTo(717 + shift, 947);
        c.lineTo(606 + shift, 934);
        c.fill();
      }
      for (let i = 0; i < 38; i++) {
        const u = frac(rand(i) + t * (0.09 + 0.04 * rand(i + 8)));
        gleam(
          241 + rand(i + 20) * 591 + 13 * Math.cos(u * 7),
          1045 - u * 728,
          Math.sin(pi * u) * (5 + 9 * rand(5 * i + 2)),
        );
      }
      c.restore();
      c.save();
      if (focus > 0) shadow('#ffdb73', 42 * focus, 2);
      else shadow('#3a1c17b2', 16, 5);
      sprite('gate', 557.5, 705.5, 1115, 1411);
      c.restore();
      glow(560, 1085, 339, '#fff0ab', 0.74, 0.22);
      gleam(558, 126, 37 + 10 * Math.sin(3 * t), '#67ffed');
      gleam(949, 625, 23 + 9 * Math.sin(2 * t));
    });
    const label = known(site) ? site.name : visit.lake ? (deep() ? 'Hlubina' : 'Hladina') : site.prop === 6 ? 'Katakomby' : 'Aréna ' + (site.prop < 3 ? 1 : 2);
    type(label, x, y + 578 * s, label.length > 14 ? 21 : 24, cream, false, 224);
    if (focus) {
      for (let i = 0; i < 5; i++) {
        const u = frac(t * 0.52 + i / 5);
        gleam(x + 107 * Math.cos(pi * u), y - 42 - 109 * Math.sin(pi * u), 11 * focus * Math.sin(pi * u));
      }
    }
  }
  let mapPaper, fullMap;
  function mapBase() {
    const k = H / layout.map.height,
      shift = mapShift();
    c.drawImage(art.map, shift, 0, 1672 * k, 540);
    if (!network.forestCrystalLocated) {
      const side = c.createLinearGradient(605, 0, 890, 0);
      side.addColorStop(0, '#061c2800');
      side.addColorStop(0.83, '#062029');
      side.addColorStop(1, '#071e28');
      c.fillStyle = side;
      c.fillRect(0, 0, 960, 540);
      const shade = c.createRadialGradient(364, 260, 44, 340, 259, 516);
      shade.addColorStop(0, '#08293c12');
      shade.addColorStop(0.62, '#09212724');
      shade.addColorStop(1, '#051629bb');
      c.fillStyle = shade;
      c.fillRect(0, 0, 917, 540);
      c.save();
      const veil = c.createLinearGradient(781, 0, 894, 0);
      veil.addColorStop(0, '#071e2800');
      veil.addColorStop(1, '#071e28');
      c.fillStyle = veil;
      c.fillRect(781, 0, 179, 540);
      c.restore();
      glow(773, 265, 261, '#1c9a9b', 0.42, 1.3);
      glow(775, 436, 200, '#050b1a', 0.91, 0.37);
    }
  }
  // Both charts use the same portal, access checks and buttons as the forest.
  function lakeChart(t) {
    const under = deep();
    // Keep islands at the atlas scale all the way to the edges. Hide the
    // eastern join behind the portal and its shadow, not a second map window.
    const east = chartX + chartWidth / 2;
    const view = art[under ? 'lake-deep' : 'lake-map'];
    c.save();
    c.translate(2*east,0);
    c.scale(-1,1);
    c.drawImage(view, chartX-chartWidth/2,chartY-470.5*chartScale,chartWidth,941*chartScale);
    c.restore();
    c.save();
    c.translate(chartX,chartY);
    c.scale(chartScale,chartScale);
    c.translate(-836,-470.5);
    c.beginPath();c.rect(0,0,1672,941);c.clip();
    atlas(under,t,allSites.map(awakened),destination.prop,still ? 10 : now-arrived,visit.diveReady);
    c.restore();
    const shade = c.createLinearGradient(650,0,W,0);
    shade.addColorStop(0,'#05172900');
    shade.addColorStop(.52,'#031521cc');
    shade.addColorStop(1,'#031521bf');
    c.fillStyle=shade;
    c.fillRect(650,0,W-650,H);
    for(const s of allSites.filter(onChart)) {
      const [x,y]=landing(s), yes=s===destination;
      const marker=lakeMarker(s);
      if (!known(s)) {
        const lx=marker.x, ly=marker.y-23;
        glow(lx,ly,31,'#031421',.9);
        keyhole(lx,ly,1);
        continue;
      }
      const f=light('pet'+s.prop);
      const {x:px,y:py,flip}=marker;
      if (yes||f) glow(px,py-22,53,'#ffec93',yes?.71:.36*f);
      const size=Math.min(yes?66:55, (yes?65:53)*s.m.span/s.m.height);
      animal(s,px,py,size,flip,petFrame(s,t));
      if (awakened(s)) {
        energyColumn(c,x,y,Math.min(83,y-26),21,t,s.color,.84,still);
        glow(px+19,py-3,13,'#102517',.95);
        sprite('check-light',px+19,py-3,23);
      }
      if(yes){
        gleam(px-23,py-10,6+Math.cos(t*2));
        gleam(px+26,py-43,6+Math.sin(t*3));
      }
    }
    if (visit.diveReady) {
      const [x,centre]=under ? layout.depthPier : layout.surfacePier;
      const y=centre-13;
      glow(x,y,58,'#063445',.88);
      glow(x,y,47,'#5efdee',.45+.32*light('dive'));
      sprite('lake-scale',x,y,55,61);
      at(x,y+39+Math.sin(4*t)*4,()=>{
        c.rotate(pi/2);
        shadow('#082721',4,1);
        sprite('play-light',0,0,31);
      });
    }
    if (visit.diveReady || under) {
      const [x,y]=layout.chartSwitch;
      glow(x,y,116,'#031421',.98,.44);
      glow(x,y,84,'#031421',.98,.5);
      glow(x-37,y,46,'#38ddec',.25+light('chartSwitch')*.59);
      sprite('atlas-light',x-(hide ? 12 : 49),y,49,47);
      if(!hide) type(under ? 'Hladina' : 'Hlubina',x+8,y,19,cream);
      at(x+(hide ? 24 : 62),y+Math.sin(t*3)*2,()=>{
        c.rotate(under?-pi/2:pi/2);sprite('play-light',0,0,25);
      });
    }
    treeGate(t);price();counter();sign('exitMap');
  }
  function mapArt(t = 0) {
    if (atlas) return lakeChart(t);
    if (!mapPaper || fullMap !== network.forestCrystalLocated) {
      fullMap = network.forestCrystalLocated;
      mapBase();
      mapPaper = snapshot();
    } else c.drawImage(mapPaper, 0, 0, W, H);
    if (!fullMap) {
      for (let i = 0; i < 85; i++) {
        const p = frac(rand(i) + t * (0.06 + 0.024 * rand(i * 7)));
        const x = 613 + rand(i + 19) * 365;
        gleam(x + 12 * Math.sin(7 * p), 510 - p * 510, (1 + rand(2 * i + 6) * 3.1) * Math.sin(pi * p), '#b2f3e7');
      }
    }
    leyLines(t);
    for (const s of allSites) {
      const yes = !network.forestCrystalLocated && s === destination,
        strength = light('pet' + s.prop);
      const { prop } = s,
        [x, baseY] = landing(s),
        y = baseY + (yes ? 13 : 0),
        w = yes ? 138 : 107;
      if (strength) glow(x, y, 72, '#ffd250', strength * 0.96);
      if (yes) {
        c.save();
        c.globalCompositeOperation = 'screen';
        const sun = c.createLinearGradient(x, 0, x, y + 51);
        sun.addColorStop(0, '#fff4c60a');
        sun.addColorStop(1, '#f8cb5a96');
        for (const [a, b] of [
          [-90, -75],
          [-71, -63],
          [-59, -35],
        ]) {
          c.fillStyle = sun;
          c.beginPath();
          c.moveTo(x + a, 0);
          c.lineTo(x + b, 0);
          c.lineTo(x + b + 94, y + 32);
          c.lineTo(x + a + 70, y + 32);
          c.closePath();
          c.fill();
        }
        c.restore();
        glow(x, y, 104, '#ffd250', 0.66);
      }
      glow(x, y + 21, 77, '#0a1a1b', 0.92, 0.56);
      c.save();
      shadow('#0c0e18e6', 4, 4);
      if (!known(s)) {
        c.filter = 'grayscale(.85)';
        c.globalAlpha = 0.72;
      }
      habitat(s, x, y + 6, w);
      c.restore();
      if (!known(s)) {
        glow(x, y + 15, 28, '#0c1820', 0.95);
        keyhole(x, y + 17, 1);
        continue;
      }
      const petWidth = [53, 53, 52, 61, 57, 52, 79][prop];
      const atRest = prop === 1 || prop === 4;
      animal(
        s,
        x + (atRest ? 8 : 0),
        y + (yes ? 35 : 25),
        petWidth,
        prop === 4 || prop === 6,
        yes ? petFrame(s, t) : 0,
      );
      if (awakened(s)) {
        energyColumn(c, x, y - 10, Math.min(96, y - 10), 25, t, s.color, 0.92, still);
        glow(x + 31, y + 24, 16, '#102517', 0.96);
        sprite('check-light', x + 31, y + 23, 28);
      }
      if (yes) {
        for (let i = 0; i < 22; i++) {
          const f = frac(rand(i) + t * (0.21 + rand(i + 7) * 0.15));
          gleam(
            x + (i % 2 ? -1 : 1) * (31 + 25 * rand(i + 10)) + Math.sin(f * 5 + i) * 6,
            y + 40 - 90 * f,
            (2 + 5 * rand(i * 3)) * Math.sin(f * pi),
          );
        }
        // Glints on the runes, rather than a marker enclosing the creature.
        gleam(x - 32, y - 17, 6 + Math.cos(t * 2));
        gleam(x + 37, y - 34, 6 + Math.sin(t * 3));
      }
    }
    if (!network.forestCrystalLocated) {
      treeGate(t);
      price();
    } else forest(t);
    counter();
    sign('exitMap');
  }
  // V2 page reveal, using the last rendered spread as the lower layer.
  function reveal(t, lower) {
    if (t >= 1 || still) return;
    c.save();
    const e = t * t * (3 - 2 * t),
      edge = 996 - e * 1080;
    const curve = (y) =>
      edge + 0.00155 * (y - 265) ** 2 - 0.22 * Math.min(140, y) + 10 * Math.sin(y * 0.025 + 4 * t) - 40;
    const points = Array.from({ length: 109 }, (_, i) => [curve(5 * i), 5 * i]);
    c.beginPath();
    c.moveTo(-2, 0);
    for (const [x, y] of points) c.lineTo(x, y);
    c.lineTo(-2, H);
    c.closePath();
    c.clip();
    c.drawImage(lower, 0, 0, W, H);
    c.restore();
    c.save();
    c.globalCompositeOperation = 'screen';
    for (const [x, y] of points) glow(x, y, 62, '#ffc554', 0.13);
    for (let i = 0; i < 195; i++) {
      const y = rand(7 * i) * 567 - 7,
        x = curve(y) + Math.sin(22 * i + 3 * t) * rand(i) * 117;
      const size = 1 + rand(5 * i) * 5 * Math.abs(Math.sin(t * 7 + i));
      gleam(x, y, size, '#ffe184');
    }
    const h = Math.sin(pi * t);
    glow(711, 259, 220, '#ffb134', 0.35 * h);
    c.restore();
  }

  function mapShift() {
    return network.forestCrystalLocated
      ? (W - (RITUAL_MAP.mapSize.width * H) / layout.map.height) / 2
      : layout.map.shift;
  }
  function keyhole(x, y, k) {
    at(x, y, () => {
      c.scale(k, k);
      shadow('#071f25', 4, 2);
      c.strokeStyle = '#ffdb87';
      c.lineWidth = 3.3;
      c.beginPath();
      c.arc(0, -5, 7, pi, 0);
      c.lineTo(7, 2);
      c.stroke();
      c.fillStyle = '#ffdc85';
      c.beginPath();
      c.roundRect(-11, -3, 22, 17, 4);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = '#452621';
      c.beginPath();
      c.arc(0, 4, 2.4, 0, 2 * pi);
      c.fill();
      c.fillRect(-1, 4, 2, 6);
    });
  }
  function roomMarks() {
    const [bx, by] = layout.back,
      [lx, ly] = layout.forge;
    at(bx, by, () => {
      glow(0, 0, 60, '#120916', 0.83, 0.6);
      c.scale(-1, 1);
      shadow('#0c0811', 3, 2);
      sprite('arrow-light', 0, 0, 64 + light('leave') * 6);
    });
    if (visit.forgeOpen) at(lx, ly, () => {
      const active = light('toForge');
      glow(0, 0, 143, '#170914', 0.97, 0.28);
      glow(-7, 1, 99, '#25131e', 0.87, 0.36);
      if (active) glow(0, 0, 115, '#d88516', 0.76 * active, 0.36);
      shadow('#210f0e', 3, 2);
      c.translate(0, -2 * active);
      sprite('mill', hide ? 0 : -55, 0, 53);
      type('Brusírna', 21, 0, 23, cream);
    });
    if (visit.readers.length === 2) {
      const [x, y] = layout.switch;
      at(x, y, () => {
        glow(0, 0, 90, '#1c1120', 0.96, 0.62);
        if (light('switch')) glow(0, 0, 80, '#f3bf3e', light('switch') * 0.67, 0.62);
        sprite(visit.portrait(art), -18, 0, 61, 63);
        sprite('loop-light', 28, -5, 42);
        number(visit.identity.number, 22, 17, 19, cream);
      });
    }
  }
  function counter() {
    const [x, y] = layout.counter;
    at(x, y, () => {
      glow(0, 0, 69, '#0c2022', 0.98, 0.56);
      shadow('#14200b', 3, 1);
      const layer=allSites.filter(onChart);
      number(layer.filter(awakened).length + '/' + layer.length, 0, 0, 27, cream);
    });
  }
  function price() {
    const [x, y] = layout.price;
    at(x, y, () => {
      glow(0, 0, 160, '#081522', 0.95, 0.38);
      if (!status.known) {
        keyhole(0, 0, 1.35);
        return;
      }
      if (status.awake) {
        glow(0, 0, 71, destination.color, 0.38, 0.51);
        if (toHeart()) {
          glow(0, 0, 63, '#ffe4ad', light('heartCrystal') * .6, .7);
          sprite('lake-pearl', -24, 0, 51);
          sprite('play-light', 25, 0, 39);
          return;
        }
        sprite('check-light', 0, 0, 57);
        return;
      }
      const enough = status.mana >= RITUAL_MANA;
      const crystalX = -93;
      const cost = (ready, xx) => {
        if (ready) {
          sprite('check-light', xx + 21, 13, 22);
        } else keyhole(xx + 21, 12, 0.69);
      };
      if (light('getCrystal')) glow(-92, 0, 74, '#ffb934', light('getCrystal') * 0.6, 0.7);
      gemstone(destination, crystalX, 0, 64);
      cost(status.crystal, crystalX);
      if (light('getMana')) glow(41, 0, 87, '#65d6ff', 0.6 * light('getMana'), 0.5);
      sprite('mana', -4, 0, 38, 47);
      at(45, 0, () => {
        shadow('#05172b', 3, 1);
        number(status.mana + '/' + RITUAL_MANA, 0, 0, status.mana > 99 ? 19 : 23, enough ? cream : '#ffd198');
      });
      if (!enough) sprite('play-light', 111, 0, 41);
      else sprite('check-light', 106, 0, 36);
      if (!status.ready) {
        const lockY=visit.lake ? -131 : -220;
        glow(0, lockY, 61, '#241625', 0.93);
        if (atlas && !status.mechanism && ['current','shell'].includes(destination.unlock)) {
          sprite('seal-'+destination.unlock, -7, lockY, 56);
          keyhole(19,lockY+12,1);
        } else keyhole(0, lockY, 2.05);
      }
    });
  }
  function leyLines(t) {
    const coord = (id) => allSites.find((s) => s.id === id).map;
    const f = still ? 10 : now - arrived;
    const amount = (v) => Math.min(1, Math.max(0, v));
    c.save();
    c.translate(mapShift(), 0);
    c.scale(H / layout.map.height, H / layout.map.height);
    for (const { from, to } of links) {
      c.save();
      c.globalAlpha = network.forestCrystalLocated ? 0.32 : 0.93;
      energyRay(c, coord(from), coord(to), t, to === network.activationOrder.at(-1) ? amount(f) : 1, false, still);
      c.restore();
    }
    if (network.forestCrystalLocated) {
      const { convergence, forestTarget } = RITUAL_MAP;
      for (const site of allSites) energyRay(c, site.map, convergence, t, amount((f - 0.65) / 1.8), false, still);
      if (f > 2.25) {
        energyColumn(c, convergence.x, convergence.y, 145, 52, t, '#faf1ab', 1, still);
        energyRay(c, convergence, forestTarget, t, amount((f - 2.25) / 1.7), true, still);
      }
    }
    c.restore();
  }
  function forest(t) {
    const { forestTarget, landmarks } = RITUAL_MAP;
    const k = H / layout.map.height;
    const [x, y] = [mapShift() + forestTarget.x * k, forestTarget.y * k];
    if (still || now - arrived > 3.9) {
      glow(x, y, 67, '#fff79a', 0.6);
      const frames = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6];
      const f = frames[Math.floor(t * 6) % frames.length],
        size = art.guardian.width / 6;
      c.drawImage(art.guardian, (f % 6) * size, Math.floor(f / 6) * size, size, size, x - 88, y - 40, 83, 83);
      sprite('heart', x - 11, y, 44);
      gleam(x - 7, y - 14, 6 + Math.sin(4 * t));
    }
    const village = landmarks[0];
    at(mapShift() + village.x * k, village.y * k + 55, () => {
      glow(0, 0, 113, '#092327', 0.98, 0.38);
      shadow('#12150e', 3, 1);
      type('Do vesnice', 0, 0, 24, cream);
      sprite('arrow-light', 0, 31, 65 + light('village') * 6);
    });
  }

  // The hit areas don't move while a numeral travels. Rebuild only on page
  // changes, so a second digit can arrive immediately from touch or a keyboard.
  const slotId = (key) => 'slot-' + key.replace(':', '-');
  const pad = () =>
    keys(lesson.max).map((k, i) => ({
      id: k.value === undefined ? k.id : 'num' + k.value,
      value: k.value,
      xy: choice(i),
    }));
  const pointFor = (task, key) => {
    const { template } = task;
    if (key.startsWith('r:'))
      return [layout.graph.legendX[template.rules.findIndex((r) => key === 'r:' + r.id)], layout.graph.legendY];
    const positions = layout.graph[template.id.replace('-blue', '')];
    return positions[template.nodes.findIndex((n) => key === 'n:' + n.id)];
  };
  let flightOfInk = null,
    badAt = -10,
    invalidAt = -10,
    drag = null;
  function cancelEdit() {
    lesson?.entry.reset();
    drag = flightOfInk = null;
    badAt = invalidAt = -10;
  }
  function syncPractice() {
    if (phase || page !== 'learn') return;
    settledLesson = false;
    for (const key of lesson.puzzle.unknowns) {
      const button = byId(slotId(key)),
        active = lesson.entry.target === key;
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute(
        'aria-label',
        button.dataset.label + (lesson.answers[key] === undefined ? '' : ' · ' + lesson.answers[key]),
      );
    }
    byId('erase').disabled = lesson.preview === null;
    byId('submit').disabled = !lesson.ready;
    if (byId('number-preview')) byId('number-preview').disabled = lesson.preview === null;
  }
  function movedNumber(key, value, from) {
    flightOfInk = still ? null : { key, value, from, start: now };
  }
  function pickSlot(key) {
    const n = lesson.entry.loose;
    if (n !== null)
      movedNumber(key, n, pad().find((k) => (lesson.max > 10 ? k.id === 'number-preview' : k.value === n)).xy);
    else flightOfInk = null;
    lesson.select(key);
    invalidAt = -10;
    syncPractice();
  }
  function writeDigit(n, physical = false) {
    const key = lesson.entry.target;
    const button = pad().find((k) => k.value === n);
    if (!button) return;
    lights[button.id] = { since: time, amount: 1 };
    if (!lesson.input(n, physical)) {
      invalidAt = now;
      return;
    }
    invalidAt = -10;
    if (key)
      movedNumber(
        key,
        lesson.answers[key],
        lesson.max > 10 ? pad().find((k) => k.id === 'number-preview').xy : button.xy,
      );
    syncPractice();
  }
  function erase() {
    flightOfInk = null;
    invalidAt = -10;
    lesson.erase();
    syncPractice();
  }
  function submit() {
    if (phase || !lesson.ready) return;
    const result = lesson.submit();
    if (!result?.accepted) return;
    cancelEdit();
    if (result.correct) {
      phase = { kind: 'correct', start: now };
      drawTargets();
    } else {
      badAt = now;
      syncPractice();
    }
  }
  function demonstrate() {
    if (phase) {
      if (phase.kind === 'demo') go('learn');
      return;
    }
    cancelEdit();
    visit.silence();
    visit.hideWeb();
    phase = { kind: 'demo', start: now, sequence: lesson.demo() };
    drawTargets();
  }
  function practiceTargets() {
    if (phase?.kind === 'correct') return;
    command(phase ? 'returnDemo' : 'play', phase ? 'Zpět' : 'Ukázka', demonstrate);
    if (phase) return;
    const task = lesson.puzzle;
    for (const key of task.unknowns) {
      const size = key.startsWith('n:') ? layout.graph.nodeSize : layout.graph.slotSize;
      const label = key.startsWith('n:')
        ? 'Uzel ' + key.slice(2).toUpperCase()
        : 'Šipka ' + { red: 'červená', blue: 'modrá', yellow: 'žlutá' }[key.slice(2)];
      const el = target(slotId(key), label, [...pointFor(task, key), size, size], () => pickSlot(key), false, true);
      el.dataset.label = label;
    }
    for (const { id, value, xy } of pad()) {
      const area = [...xy, layout.numbers.hitWidth, layout.numbers.hitHeight];
      if (id === 'erase') target('erase', 'Smazat', area, erase, true, true);
      else {
        const isPreview = value === undefined;
        const button = target(
          id,
          isPreview ? 'Zadané číslo' : String(value),
          area,
          () => {
            if (isPreview) {
              if (lesson.entry.target) {
                lesson.entry.reset();
                syncPractice();
              }
            } else writeDigit(value);
          },
          false,
          true,
        );
        allowDrag(button, () => (isPreview ? lesson.preview : value));
      }
    }
    const [, x, y, , w, h] = layout.buttons.submit;
    target('submit', 'Zkontrolovat', [x, y, w, h], submit, true, true);
    syncPractice();
  }
  function practiceKey(e) {
    if (e.isComposing) return false;
    if (phase) {
      if (phase.kind === 'demo' && e.key === 'Escape') {
        go('learn');
        return true;
      }
      return false;
    }
    // Number entry moves keyboard focus to the edit session. An old button
    // must not be re-activated by Enter after focus moves to another slot.
    if ((/^\d$/.test(e.key) || e.key === 'Backspace' || e.key === 'Delete') && e.target.closest?.('button'))
      e.target.blur();
    if (/^\d$/.test(e.key)) writeDigit(+e.key, true);
    else if (['Backspace', 'Delete'].includes(e.key)) erase();
    else if (e.key === 'Escape' && (lesson.entry.target || lesson.entry.loose !== null)) {
      cancelEdit();
      syncPractice();
    } else if (e.key === 'Enter' && !e.target.closest?.('nav') && !keyboard) {
      const free = lesson.puzzle.unknowns.find((k) => lesson.answers[k] === undefined);
      if (free) pickSlot(free);
      else submit();
    } else return false;
    e.preventDefault();
    return true;
  }
  function pointer(e) {
    const box = sheet.getBoundingClientRect();
    return [((e.clientX - box.left) * W) / box.width, ((e.clientY - box.top) * H) / box.height];
  }
  function allowDrag(button, number) {
    let moved = false;
    button.style.touchAction = 'none';
    button.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || button.disabled || phase || number() === null) return;
      moved = false;
      const xy = pointer(e);
      drag = { id: e.pointerId, from: xy, xy, key: null, value: number(), moved: false };
      button.setPointerCapture(e.pointerId);
    });
    const locate = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const [x, y] = (drag.xy = pointer(e));
      moved ||= Math.hypot(x - drag.from[0], y - drag.from[1]) > 9;
      drag.moved = moved;
      drag.key = lesson.puzzle.unknowns.find((key) => {
        const [cx, cy] = pointFor(lesson.puzzle, key);
        return Math.hypot(x - cx, y - cy) < 38;
      });
    };
    button.addEventListener('pointermove', locate);
    button.addEventListener('pointerup', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      locate(e);
      const held = drag;
      drag = null;
      if (!moved) return;
      if (held.key) {
        lesson.place(held.key, held.value);
        invalidAt = -10;
        flightOfInk = null;
        syncPractice();
      }
    });
    button.addEventListener('lostpointercapture', (e) => {
      if (drag?.id === e.pointerId) drag = null;
    });
    button.addEventListener(
      'click',
      (e) => {
        if (moved && e.detail > 0) e.stopImmediatePropagation();
        moved = false;
      },
      true,
    );
  }

  const elapsed = () => (phase ? now - phase.start : 0);
  const light = (id) => lights[id]?.amount || 0;
  function updateInk(dt) {
    const active = pending?.id || down || keyboard || tourSpot() || hover;
    if (active && !lights[active]) lights[active] = { since: time, amount: 0 };
    for (const [id, s] of Object.entries(lights)) {
      const focus = id === active;
      s.amount = still ? Number(focus) : Math.max(0, Math.min(1, s.amount + dt * (focus ? 9 : -6)));
      if (s.amount === 0 && !focus) delete lights[id];
    }
  }
  function target(id, label, [x, y, w, h], action, disabled = false, immediate = false) {
    const el = document.createElement('button');
    el.id = id;
    el.dataset.ink = id;
    el.type = 'button';
    el.setAttribute('aria-label', label);
    el.disabled = disabled;
    Object.assign(el.style, {
      left: (x / W) * 100 + '%',
      top: (y / H) * 100 + '%',
      width: (w / W) * 100 + '%',
      height: (h / H) * 100 + '%',
    });
    el.onpointerenter = (ev) => {
      if (!el.disabled && ev.pointerType !== 'touch') {
        keyboard = '';
        hover = id;
      }
    };
    el.onpointerdown = (ev) => {
      if (el.disabled || !ev.isPrimary || ev.button !== 0) return;
      keyboard = '';
      down = id;
      if (ev.pointerType === 'touch') hover = '';
      lights[id] = { since: time, amount: 1 };
    };
    el.onpointerout = el.onpointercancel = () => {
      if (hover === id) hover = '';
      if (down === id) down = '';
    };
    el.onpointerup = () => {
      down = '';
    };
    el.onfocus = () => {
      if (el.matches(':focus-visible')) keyboard = id;
    };
    el.onblur = () => {
      if (keyboard === id) keyboard = '';
    };
    el.onclick = () => {
      if (el.disabled || pending || inRitual || entering || revealFrom || signal.aborted || !el.isConnected) return;
      if (page === 'room' && id !== 'guideReplay') finishTour();
      if (page === 'learn') visit.silence();
      lights[id] = { since: time, amount: 1 };
      down = '';
      if (immediate) action();
      else pending = { id, action, due: now + (still ? 0.085 : 0.205) };
    };
    targets.append(el);
    return el;
  }
  function command(id, label, action, disabled) {
    const [, x, y, , w, h] = layout.buttons[id];
    target(id, label, [x, y, w, h], action, disabled);
  }
  function resetLights() {
    lights = {};
    down = hover = keyboard = '';
    pending = null;
  }

  function drawTargets() {
    settledLesson = false;
    targets.replaceChildren();
    resetLights();
    status = visit.access(destination);
    root.dataset.page = page;
    actions.webMusic?.(page === 'learn' || page === 'reward');
    root.dataset.site = destination.id;
    if (page === 'room') {
      if (!tourSequence && !switching) visit.speak('h02', 1350, () => page === 'room' && !tourSequence && !pending && !root.inert);
      switching = false;
      target('leave', visit.lake ? 'Do města' : 'Do vesnice', layout.back, actions.town);
      if (!visit.lake) target('guideReplay', 'Zopakovat ukázku', layout.replay, repeatTour);
      if (visit.forgeOpen) target('toForge', 'Brusírna', layout.forge, () => actions.forge());
      if (visit.readers.length === 2) target('switch', 'Vyměnit hráče', layout.switch, actions.switchPlayer);
      for (const [id, label] of Object.entries({
        learn: 'Pavučina',
        potion: 'Lektvar',
        guide: 'Tvorové',
        travel: 'Mapa',
      }))
        target(id, label, room.actions[id], () => go(id === 'travel' ? 'map' : id));
      return;
    }
    if (page === 'map') {
      if (!network.forestCrystalLocated) {
        if (atlas && visit.diveReady) {
          target('dive','Ponořit se',deep() ? layout.depthPier : layout.surfacePier,actions.dive);
        }
        // The pier is on both charts, at different coordinates. Change the
        // targets in the tap itself so a quick second tap uses the new pier.
        if (atlas && (visit.diveReady || deep())) target('chartSwitch', deep()?'Hladina':'Hlubina', layout.chartSwitch, () => {
          const next = allSites.filter(s => !onChart(s));
          destination = next.find(s=>visit.access(s).ready) ?? next.find(known) ?? next[0];
          if (known(destination)) selected=sites.indexOf(destination);
          arrived=-100;
          visit.sound('ui.page');
          drawTargets();
          lights.chartSwitch = { since: time, amount: 1 };
        }, false, true);
        for (const s of allSites.filter(onChart)) {
          const [x, y] = landing(s);
          const marker = atlas && lakeMarker(s);
          const b = target('pet' + s.prop, known(s) ? s.petName : 'Neobjevený domov', atlas ?
             [marker.host.x, marker.host.y, marker.host.width, marker.host.height]
              : [x, y + 8, 104, 101], () => {
            if(s !== destination) arrived=-100;
            destination = s;
            if (known(s)) selected = sites.indexOf(s);
            visit.sound('ui.page');
            drawTargets();
          }, false, !!atlas);
          b.setAttribute('aria-pressed', String(destination === s));
        }
        const { x, y, hitWidth, hitHeight } = layout.portal;
        target(
          'enter',
          'Vstoupit · ' + destination.name,
          [x, y, hitWidth, hitHeight - 34],
          toHeart() ? actions.heart : teleport,
          !status.ready && !toHeart(),
        );
        if (toHeart()) target('heartCrystal', 'K srdci', layout.price, actions.heart);
        if (status.known && !status.awake) {
          const [px, py] = layout.price;
          if (!status.crystal)
            target('getCrystal', 'Krystal', [px - 92, py, 102, 63], () => visit.forgeOpen ? actions.forge(destination.petId) : go('guide'));
          if (status.mana < RITUAL_MANA) target('getMana', 'Pavučina', [px + 54, py, 176, 63], () => go('learn'));
        }
      } else {
        const v = RITUAL_MAP.landmarks[0],
          k = H / layout.map.height;
        target('village', 'Do vesnice', [mapShift() + v.x * k, v.y * k + 35, 180, 145], actions.town);
      }
      command('exitMap', 'Zavřít mapu', () => go(returnFromMap));
      return;
    }
    command('close', 'Zavřít knihu', closeBook);
    if (page === 'guide') {
      if (destination.id === 'slime-spring' && entries[selected]) {
        visit.speak('p01', 380, () => page === 'guide' && destination.id === 'slime-spring' && !pending && !entering && !inRitual);
      }
      const turn = (step) => {
        selected = (selected + step + entries.length) % entries.length;
        destination = entries[selected];
        visit.sound('ui.page');
        drawTargets();
      };
      if (entries.length > 1) {
        command('previous', 'Předchozí tvor', () => turn(-1));
        command('following', 'Další tvor', () => turn(1));
      }
      if (sites.length) {
        assets
          .portrait(destination.petId)
          .catch((error) => console.warn('[Pythia] Keeping the smaller portrait', error));
        command('atlas', 'Mapa', () => go('map'));
        if (!status.crystal && visit.forgeOpen)
          target('forge', 'Brousit', [left, 259, 313, 216], () => actions.forge(destination.petId));
        target('home', destination.name, [right, 259, 318, 216], () => go('map'));
      } else target('atlas', 'Mapa', [right, 270, 240, 197], () => go('map'));
    }
    if (page === 'potion' && !visit.bought)
      command(
        'buy',
        'Koupit za ' + POTION_COPPER + ' měďáků',
        () => {
          visit.buy();
          drawTargets();
        },
        visit.balance < POTION_COPPER,
      );
    if (page === 'learn') practiceTargets();
    if (page === 'reward')
      command('next', 'Další pavučina', () => {
        lesson.next();
        go('learn');
      });
  }
  function closeBook() {
    if ((page === 'learn' || page === 'reward') && studyOrigin === 'map') go('map');
    else go('room');
  }
  function go(name) {
    if (signal.aborted || inRitual || entering) return;
    if (page === 'learn' && name !== 'learn') visit.hideWeb();
    visit.silence();
    if (name === 'map' && (page === 'room' || page === 'guide')) returnFromMap = page;
    if (name === 'learn' && (page === 'map' || page === 'room')) studyOrigin = page;
    if (name === 'guide' && entries[selected]) destination = entries[selected];
    if (name === 'map' && destination.unlock==='heart' && visit.access(destination).ready) visit.heartOpening();
    revealFrom = !still && name === 'map' && page === 'guide' ? { img: snapshot(), start: now } : null;
    if (name !== page) visit.sound(name === 'room' ? 'ui.back' : 'ui.page');
    cancelEdit();
    if (name === 'learn') {
      if (!lesson) lesson = new BookLesson(visit);
      else if (lesson.pupil.completed && page !== 'learn') lesson.next();
    }
    page = name;
    const fromDemo = phase?.kind === 'demo';
    phase = null;
    failed = false;
    if (page === 'learn') {
      if (!fromDemo && lesson.automaticDemo) {
        demonstrate();
        return;
      }
      lesson.beginPractice();
    }
    drawTargets();
    targets.inert = !!revealFrom;
  }
  async function teleport() {
    if (entering || !visit.access(destination).ready || signal.aborted) return;
    entering = true;
    failed = false;
    targets.inert = true;
    visit.sound('machine.activate');
    try {
      await assets.habitat(destination, network.awakenedSiteIds.length === allSites.length - 1);
      if (signal.aborted) return;
      const round = visit.open(destination.id);
      if (!round) {
        drawTargets();
        return;
      }
      visit.save();
      if (destination.unlock==='heart') visit.heartWeb();
      actions.ritual(destination, round, (returnToHeart) => {
        inRitual = false;
        network = visit.network;
        links = visit.links;
        // The last pair can be several boards newer than the one we entered with.
        const awakened = network.awakenedSiteIds.includes(destination.id);
        arrived = awakened ? performance.now() / 1000 : -100;
        if (returnToHeart && awakened && toHeart()) {
          actions.heart();
          return;
        }
        if (awakened) visit.arrival(destination);
        if (awakened && network.forestCrystalLocated) {
          visit.speak('p08', 1250, () => page === 'map' && !pending && !inRitual);
        }
        if (awakened) visit.sound(network.forestCrystalLocated ? 'reward.milestone' : 'reward.crystal');
        go('map');
      });
      inRitual = true;
    } catch (error) {
      failed = true;
      console.error('[Pythia] Cannot enter habitat', error);
    } finally {
      entering = false;
      targets.inert = false;
    }
  }
  function tick(clock, initial = false) {
    if (signal.aborted || inRitual) return;
    const dt = Math.max(0.001, Math.min(0.2, clock - now));
    now = clock;
    time = still ? 0 : now;
    if (pending && now >= pending.due) {
      const run = pending.action;
      pending = null;
      run();
      if (signal.aborted || inRitual) return;
    }
    if (!initial && !pending && !document.hidden) {
      if (tourSequence && !tourSequence.advance(dt, visit)) finishTour();
      if (phase?.kind === 'demo') {
        if (!phase.sequence.advance(dt, visit)) go('learn');
      } else if (phase?.kind === 'correct') {
        if (elapsed() >= 1.41) go('reward');
      } else if (page === 'learn') lesson.wait(dt);
    }
    updateInk(dt);
    const line = tourSequence?.step?.line ?? '';
    if (root.dataset.tour !== line) root.dataset.tour = line;
    // Keep the teaching clock and hints running even while the child is
    // thinking. Leave the last frame on the canvas once all ink has settled.
    const settled = page === 'learn' && !phase && !pending && !drag && !Object.keys(lights).length &&
      now - invalidAt >= 0.5 && now - badAt >= 5 && (!flightOfInk || now - flightOfInk.start >= 0.26) &&
      (still || (!lesson.entry.target && lesson.entry.loose === null));
    if (settled && settledLesson) {
      refreshHand?.();
      return;
    }
    refreshHand = null;
    settledLesson = settled;
    c.setTransform(sheet.width / W, 0, 0, sheet.height / H, 0, 0);
    c.imageSmoothingQuality = 'high';
    const hideBackdrop = page !== 'room' || !atticRenderer;
    if (backdrop.hidden !== hideBackdrop) backdrop.hidden = hideBackdrop;
    if (page === 'map') {
      mapArt(time);
      if (revealFrom) {
        const f = (now - revealFrom.start) / 1.18;
        reveal(f, revealFrom.img);
        if (f >= 1 || still) {
          targets.inert = false;
          revealFrom = null;
        }
      }
      if (entering || failed) {
        const { x, y } = layout.portal;
        glow(x, y, 132, '#f8e6ac', 0.74);
        at(x, y, () => {
          if (entering) {
            c.rotate(time * 2);
            gleam(0, 0, 39);
          } else type('Znovu', 0, 0, 29);
        });
      }
    } else if (page === 'room') {
      attic();
      roomMarks();
      if (!visit.lake) {
        const [x, y, w, h] = layout.replay;
        const lightness = light('guideReplay');
        at(x, y + (down === 'guideReplay' ? 1.5 : -2 * lightness), () => {
          sprite('guide-speaker-idle', 0, 0, w, h);
          c.globalAlpha *= lightness;
          sprite('guide-speaker-lit', 0, 0, w, h);
        });
      }
      const spot = tourSpot();
      if (spot) {
        const [x, y, , h] = spot === 'toForge' ? layout.forge : room.actions[spot];
        // The entire plume opens the map. Point at the actual cauldron below it.
        pointAt(x, spot === 'travel' ? y + h * 0.3 : y);
      }
    } else {
      background();
      ({ learn: practice, guide, potion: shop, reward })[page]();
      sign('close');
    }
  }
  window.addEventListener(
    'blur',
    () => {
      down = keyboard = hover = '';
      drag = null;
    },
    { signal },
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        root.inert ||
        inRitual ||
        entering ||
        revealFrom ||
        pending
      )
        return;
      if (page === 'learn' && practiceKey(e)) return;
      if (e.key === 'Escape') {
        if (page === 'room') actions.town();
        else if (page === 'map') go(returnFromMap);
        else closeBook();
      }
      if (page === 'guide' && ['ArrowLeft', 'ArrowRight'].includes(e.key))
        byId(e.key === 'ArrowLeft' ? 'previous' : 'following')?.click();
    },
    { signal },
  );
  drawTargets();
  tick(now, true);
  return tick;
}
