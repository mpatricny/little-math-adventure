export const notes = [
  'Ťuknutím na kamenný ochoz nebo šipkami se projděte i do hloubky. U předáka zazvoňte na zvon. Až vyjede lávka, ťukněte na kabinu. Liška nastoupí za vámi. Lucernu lze rozhoupat tahem.',
  'U dřevěné konstrukce přepněte páku a sledujte vodopád. Druhé přepnutí proud uzavře. Zkuste se dotknout hub, slizu nebo lucerny. Kabinou vlevo se můžete vrátit nahoru.'
];

const tau = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function ease(p) {
  const u = clamp(p, 0, 1);
  return u * u * (3 - 2 * u);
}
const mod = (x, m) => ((x % m) + m) % m;
const step = (a, b, d) => a + clamp(b - a, -d, d);
function oval(c, x, y, rx, ry, color) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, tau);
  c.fillStyle = color; c.fill();
}
function line(c, x, y, u, v, color, w) {
  c.lineCap = 'round'; c.strokeStyle = color; c.lineWidth = w;
  c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke();
}
function crop(c, x, y, w, h) {
  c.beginPath(); c.rect(x, y, w, h); c.clip();
}
function shade(c, x, y, w, h, color) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color); g.addColorStop(1, 'transparent');
  c.save(); c.translate(x, y); c.scale(w, h);
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
}

export function lift(api) {
  const { art, sprite, hero, fox, glow, sound, burst, reduced, memory = {}, arriving } = api;
  const top = api.level === 0;
  // Only the movable boarding bridge occupies the open well. Its positive local
  // x points out of the landing in either room, and +y is towards the viewer.
  const side = top ? 1 : -1;
  const well = top ? 1060 : 220;
  const lip = well - side * 144;
  const dock = 475, landing = 534;
  const anchor = top ? 405 : 586, drop = top ? 168 : 186;
  const lampX = () => anchor - Math.sin(angle) * drop;
  const lampY = () => Math.cos(angle) * drop - 6;
  const firstCall = top && !arriving && !memory.summoned;
  const role = (x, y) => ({x, y, dir: 1, walking: false, inside: !!arriving, path: []});
  const girl = role(top ? 430 : 560, 511);
  const pet = role(girl.x - 72, 518);
  if (arriving) {
    girl.x = well - side * 26; pet.x = well + side * 26;
    girl.dir = pet.dir = -side;
    girl.y = pet.y = dock;
  }
  let phase = arriving ? 'arriving' : firstCall ? 'away' : 'ready';
  let offset = arriving ? side * 466 : firstCall ? 466 : 0;
  let bridge = arriving || firstCall ? 0 : 1, gate = bridge;
  let phaseTime = 0, action = '', tip = 0, time = 0, ambient = 0;
  let angle = 0, speed = 0, grip = false, beforeDrag = 0;
  let ring = 0, cheer = 0, spores = 0, bounce = 0;
  let running = !!memory.water, lever = +running, water = +running, spin = 0;
  let spill = water;
  let marker = null;
  const keys = new Set();
  const free = () => phase === 'ready' || (!arriving && ['away', 'calling', 'docking'].includes(phase));
  function stage(next) { phase = next; phaseTime = 0; }

  // Set a path only when the destination changes. Both actors must physically
  // cross the sill before the gate may close or the bridge may retract.
  function walk(a, dt) {
    const next = a.path[0];
    a.walking = !!next;
    if (!next) return;
    const dx = next[0] - a.x, dy = next[1] - a.y;
    const distance = Math.hypot(dx, dy * 1.8);
    const f = Math.min(1, dt * (a === girl ? 242 : 258) / Math.max(distance, .001));
    if (Math.abs(dx) > .3) a.dir = Math.sign(dx);
    a.x += dx * f; a.y += dy * f;
    if (f === 1 || distance < .001) {
      a.path.shift();
      if (next.length > 2) a.inside = next[2];
      a.walking = !!a.path.length;
    }
  }
  const floorX = x => top ? clamp(x, 88, lip - 36) : clamp(x, lip + 36, 1192);
  function go(x, y, task = '') {
    x = floorX(x); y = clamp(y, 469, 551);
    const direction = Math.abs(x - girl.x) < 3 ? girl.dir : Math.sign(x - girl.x);
    girl.path = [[x, y]];
    const behind = x - direction * 68;
    pet.path = [[floorX(behind) === behind ? behind : x + direction * 68, y + 6]];
    action = task;
    marker = task ? null : [x, y, time];
  }
  function board() {
    keys.clear(); tip = 0; marker = null; action = '';
    stage('approach');
    const threshold = lip - side * 42;
    girl.path = [[threshold, landing]];
    pet.path = [[threshold - side * 64, landing + 6]];
    sound('tap');
  }
  function disembark() {
    stage('leaving');
    girl.path = [[well - side * 28, landing, false], [lip - side * 45, landing], [lip - side * 176, 518]];
    pet.path = [[well + side * 21, landing + 6, false], [lip + side * 8, landing + 6], [lip - side * 108, 524]];
    sound('switch');
  }
  function activate() {
    const task = action; action = '';
    girl.dir = 1;
    if (task === 'call' || task === 'greet') {
      cheer = 1; sound('bell');
      if (task === 'call') {
        ring = 1; burst(839, 388, '#ffdc77', 16);
        if (phase === 'away') stage('calling');
      } else burst(709, 385, '#fff1aa', 13);
    }
    if (task === 'water') {
      memory.water = running = !running; sound('switch');
      burst(820, 427, '#ffd074', 14);
    }
  }
  function updateLift(dt) {
    phaseTime += dt;
    if (phase === 'calling' || phase === 'arriving') {
      const t = phaseTime / 1.64;
      // Enter at speed from beyond the viewport and brake at the platform.
      offset = side * 466 * (1 - ease(.32 + .68 * t)) / (1 - ease(.32));
      if (t >= 1) {
        stage('docking'); sound('hit'); burst(well, dock + 15, '#f4c278', 12);
      }
    } else if (phase === 'docking') {
      bridge = ease(phaseTime / .63);
      gate = ease((phaseTime - .51) / .4);
      if (gate === 1) {
        if (arriving) disembark();
        else {
          stage('ready'); memory.summoned = true;
          cheer = 1; api.win(well, 92);
        }
      }
    } else if (phase === 'approach' && !girl.walking && !pet.walking) {
      stage('boarding');
      girl.path = [[well + side * 17, landing], [well + side * 26, dock, true]];
      pet.path = [[well - side * 32, landing + 6], [well - side * 26, dock, true]];
    } else if (phase === 'boarding' && girl.inside && pet.inside) {
      stage('locking'); sound('switch');
    } else if (phase === 'leaving' && !girl.walking && !pet.walking) {
      stage('ready');
    } else if (phase === 'locking') {
      gate = 1 - ease(phaseTime / .4);
      bridge = 1 - ease((phaseTime - .44) / .65);
      if (bridge === 0) { stage('departing'); sound('whoosh'); }
    } else if (phase === 'departing') {
      const t = phaseTime / 1.64;
      offset = side * 466 * ease(t * .68) / ease(.68);
      if (t >= 1) {
        stage('gone'); memory.summoned = true;
        api.travel(top ? 'lift-2' : 'lift-1');
      }
    }
  }
  function advance(dt) {
    tip = Math.max(0, tip - dt);
    ring = Math.max(0, ring - dt * .79);
    cheer = Math.max(0, cheer - dt);
    bounce = Math.max(0, bounce - dt * 1.55);
    spores = Math.max(0, spores - dt * .62);
    if (!grip) {
      speed += (-5.8 * Math.sin(angle) - speed * .74 + (reduced ? 0 : .16 * Math.sin(1.7 * time))) * dt;
      angle = clamp(angle + speed * dt, -1.05, 1.05);
    }
    if (free() && keys.size) {
      const dx = +keys.has('right') - +keys.has('left'), dy = +keys.has('down') - +keys.has('up');
      go(girl.x + dx * 242 * dt, girl.y + dy * 134 * dt); marker = null;
    }
    const gx = girl.x, gy = girl.y, px = pet.x, py = pet.y;
    walk(girl, dt);
    if ((phase !== 'leaving' && phase !== 'boarding') || phaseTime > .18) walk(pet, dt);
    // Held arrows issue a new single-step destination on each frame. Reaching
    // one does not end the walking cycle until the key is released.
    if (keys.size) {
      girl.walking ||= gx !== girl.x || gy !== girl.y;
      pet.walking ||= px !== pet.x || py !== pet.y;
    }
    if (!girl.walking && action) activate();
    updateLift(dt);
    if (!top) {
      lever = step(lever, +running, dt * 2.8);
      spin += water * dt * .8;
      const previous = water;
      water = step(water, +(lever > .55), dt * 1.45);
      spill = step(spill, +(water > .85), dt * 1.7);
      if (water === 1 && previous < 1) {
        burst(1031, 435, '#baffff', 28); api.win(1031, 416);
      }
    }
  }

  function chain(c, x, y, end, phase, scale) {
    if (end <= y) return;
    c.save(); crop(c, x - 8, y, 16, end - y);
    const pitch = scale * 260;
    for (let i = y - pitch + mod(phase, pitch); i < end; i += pitch) {
      c.drawImage(art.chain, 0, 77, 114, 264, x - 57 * scale, i, 114 * scale, 264 * scale);
    }
    c.restore();
  }
  function oreCart(c, x) {
    // Both wheel centres, the contact line and the rail share track-local axes.
    const s = .17;
    c.save(); c.translate(x, 0); c.scale(s, s); c.translate(-180, -250);
    glow(175, 0, 175, '#69eaff', .42);
    sprite('crystal', 179, 2, 268, 134);
    c.drawImage(art.cart, 0, 0);
    for (const axle of [97, 255]) {
      c.save(); c.translate(axle, 203); c.rotate(-ambient * 75 / (47 * s));
      c.beginPath(); c.arc(0, 0, 45, 0, tau); c.clip();
      c.drawImage(art.cart, -axle, -203);
      c.restore();
    }
    c.restore();
  }
  function behind(c) {
    if (top) {
      // The tramway is one level behind and runs into the same rock face.
      c.save(); c.globalAlpha = .77;
      c.translate(0, 353); c.rotate(-.044);
      sprite('trestle', 793, 128, 1138, 275);
      line(c, 170, 3, 1370, 3, '#241b26', 6); line(c, 170, 1, 1370, 1, '#ffb770', 1.7);
      const wagon = 1320 - mod(ambient * 75 + 784, 1500);
      line(c, wagon + 18, -12, wagon + 54, -12, '#7f4b24', 4);
      oreCart(c, wagon); oreCart(c, wagon + 71);
      c.restore();
      c.save(); crop(c, 0, 0, 1280, 453);
      sprite('crag', 76, 268, 540, 790);
      c.restore();
      sprite('roof', 52, -30, 522, 193);
      sprite('crag', 1495, 328, 718, 975, 0, true);
    } else {
      sprite('crag', 1463, 322, 726, 920, 0, true);
      sprite('roof', 1090, -10, 617, 228, 0, true);
      sprite('roof', 590, -21, 364, 147);
      spillway(c); waterfall(c);
    }
  }

  // Reuse rows of the painted pavement at their native aspect. Successive
  // courses recede and move out of phase, giving the landing usable depth.
  function deck(c) {
    const key = top ? 'arcade' : 'trestle';
    const img = art[key];
    const front = 556;
    c.save(); c.translate(lip, 0); c.scale(side, 1);
    c.fillStyle = '#432931'; c.fillRect(-960, 450, 957, 116);
    if (top) {
      c.drawImage(art.pave, 0, 19, 1672, 193, -934, 450, 928, 107.12);
      c.fillStyle = '#51243d72'; c.globalCompositeOperation = 'multiply';
      c.fillRect(-934, 450, 928, 107); c.globalCompositeOperation = 'source-over';
    } else for (let i = 0; i < 6; i++) {
      const pitch = (front - 450) / 6;
      const s = .73 + .026 * i;
      const left = 96 + (i % 2) * 85;
      c.drawImage(img, left, 19, 928 / s, (pitch + .6) / s, -934, 450 + pitch * i, 928, pitch + .6);
      line(c, -929, 450 + pitch * i, -3, 450 + pitch * i, '#2b19297f', 1.3);
    }
    const fade = c.createLinearGradient(0, 450, 0, 564);
    fade.addColorStop(0, '#21162b9a'); fade.addColorStop(.82, '#ffd68116'); fade.addColorStop(1, '#251c3333');
    c.fillStyle = fade; c.fillRect(-940, 450, 934, 107);
    c.save(); c.translate(-30, 505); c.rotate(Math.PI / 2);
    c.drawImage(art.beam, 5, 7, 397, 70, -58, -29, 115.13, 20.3);
    c.restore();
    const w = 1040, h = img.height * w / img.width;
    sprite(key, 9 - w / 2, front - 10 + h / 2, w, h + 1);
    c.restore();
    if (top) {
      shade(c, 160, 461, 194, 25, '#0f0b1bcf');
      sprite('arch', 152, 353, 388, 228);
      glow(135, 408, 89, '#ff892b', .17);
      sprite('crystal', 26, 417, 174, 96);
      sprite('block', 276, 438, 54, 54, .12);
      sprite('block', 312, 444, 37, 37, -.1);
      sprite('mushroom', 265, 448, 106, 52);
    } else {
      sprite('crystal', 1251, 396, 273, 146);
      sprite('crystal', 443, 423, 149, 80);
      sprite('mushroom', 507, 443, 126, 62);
      glow(506, 432, 70, '#ffbd4d', .28 + spores * .65);
      if (spores) for (let i = 0; i < 17; i++) {
        const p = (1 - spores) * (1 + i % 4 * .2);
        if (p < 1) glow(493 + 36 * Math.sin(i + p * 3), 430 - 108 * p, 6, '#ffd97c', 1 - p);
      }
    }
  }
  function drawBridge(c) {
    if (!bridge) return;
    c.save(); c.translate(lip, 0); c.scale(side, 1);
    c.translate((bridge - 1) * 248, 0);
    const img = art.trestle;
    // A sliding platform emerges from the fascia below the main pavement.
    for (let i = 0; i < 4; i++) {
      c.drawImage(img, 1047 + i * 29, 17, 329, 23, -8, 491 + i * 17, 247, 17.27);
    }
    c.drawImage(img, 1300, 40, 343, 64, -8, 558, 257.25, 48);
    line(c, -6, 491, 206, 491, '#52301f', 3);
    line(c, -6, 493, 206, 493, '#ffd28c', 1.7);
    line(c, 239, 494, 239, 558, '#36212b', 5);
    line(c, 237, 495, 237, 558, '#e39044', 2);
    c.restore();
  }
  function cabin(c, y) {
    // All transforms, including passengers, share a single car datum at sole height.
    const pulley = 56;
    for (const d of [-1, 1]) chain(c, well + d * pulley, top ? 70 : -10, y - 164, y, .125);
    if (top) {
      sprite('roof', 1090, -5, 560, 209, 0, true);
      for (const d of [-1, 1]) {
        c.save(); c.translate(well + d * 133, 4); c.rotate(Math.PI / 2);
        c.drawImage(art.beam, 65, 20, 270, 58, -90, -19, 180, 38.67); c.restore();
      }
      sprite('beam', well, 105, 339, 188);
      for (const d of [-1, 1]) sprite('cog', well + d * pulley, 66, 78, 78, offset / 38);
      sprite('cog', well, 72, 43, 43, -offset / 20);
    }
    glow(well, y - 60, 117, '#83f8ff', .18);
    // Source size 311x389. Feet land on the board at source y=311.
    sprite('cage', well, y - 69.9, 186.6, 233.4);
  }
  function railing(c, y) {
    // Retracting halves sit in front of passengers, never across their faces.
    if (gate === 1) return;
    c.save(); c.translate(well, y); crop(c, -59, -23, 118, 38);
    for (const d of [-1, 1]) {
      c.save(); c.scale(d, 1); c.translate(gate * 62, 0);
      for (const x of [3, 34]) {
        line(c, x, -9, x, 11, '#41231c', 6);
        line(c, x, -9, x, 11, '#c27529', 3.2);
        line(c, x, -9, x, 11, '#ffe583', 1);
      }
      for (const [dy, color, weight] of [[0, '#391d16', 8], [0, '#ae6125', 5], [-1, '#ffc264', 3], [-2, '#fff2a1', 1]]) {
        c.beginPath(); c.moveTo(2, -10 + dy); c.quadraticCurveTo(32, -10 + dy, 61, -15 + dy);
        c.strokeStyle = color; c.lineWidth = weight; c.stroke();
      }
      oval(c, 3, -10, 4.3, 4.3, '#4d2414'); oval(c, 3, -11, 3.3, 3.3, '#ffc454');
      c.restore();
    }
    c.restore();
  }
  function party() {
    const first = pet.y < girl.y ? pet : girl;
    for (const a of [first, first === pet ? girl : pet]) {
      const h = 66 + (a.y - dock) * .105;
      const y = a.y + (a.inside ? offset : 0);
      if (a === girl) {
        const intoCage = phase === 'boarding' && a.walking && Math.abs(a.x-well)<43;
        hero(a.x, y, h, a.dir, a.walking,intoCage ? 4 + Math.floor(phaseTime*10)%4 : null);
      }
      else fox(a.x, y, h * .6, a.dir, a.walking);
    }
  }

  function spillway(c) {
    if (!spill) return;
    // The outlet is behind the footbridge. Its foam stays below the viewport.
    c.save();
    crop(c, 912, 559, 204, 194 * spill);
    glow(1013, 666, 156, '#4bd7f7', .33 * spill);
    sprite('cascade', 1014, 724, 296, 391);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 21; i++) {
      const p = mod(ambient * (1.3 + .11 * (i % 5)) + i * .381, 1);
      shade(c, 1019 + Math.cos(i * 2.4) * 41 - p * 11, 630 + p * 124, 2 + i % 4, 18 + p * 16, '#8de9ff73');
    }
    c.restore();
  }
  function flume(c) {
    // A flume runs from the right wall. The geared shutter reveals its mouth.
    c.save(); c.translate(1000, 149); c.rotate(-.08);
    c.drawImage(art.trestle, 11, 12, 731, 83, -24, -9, 365.5, 41.5);
    c.drawImage(art.water, 170 + mod(ambient * 60, 220), 40, 662, 21, .5, -11, 331, 10.5);
    line(c, 0, -2, 310, -2, '#4d3021', 4); line(c, 0, -3, 310, -3, '#eab360', 2);
    c.restore();
    sprite('support', 1028, 308, 532, 333);
    c.fillStyle = '#16131d'; c.fillRect(982, 159, 92, 44);
    c.drawImage(art.trestle, 11, 12, 731, 83, 888, 431, 279, 31.7);
    c.drawImage(art.water, 170 + mod(ambient * 57, 199), 40, 596, 34, 912, 427, 229, 13);
    shade(c, 1028, 427, 160, 31, '#12162aa1');
    line(c, 908, 441, 1143, 441, '#5b301f', 4);
    line(c, 908, 440, 1143, 440, '#eab977', 1.5);
  }
  function shutter() {
    sprite('rack', 1028, 183 - 26 * ease(lever), 112, 42);
    sprite('beam', 1028, 164, 166, 90);
    sprite('cog', 1137, 150, 88, 88, spin);
    sprite('cog', 1077, 151, 42, 42, -spin * 2.1);
  }
  function waterfall(c) {
    flume(c);
    const x = 1028, y = 155, h = 291;
    if (water > 0) {
      // The leading edge accelerates during a start, the tail drains from above.
      const draining = lever <= .55;
      const start = draining ? 1 - water : 0;
      const end = draining ? 1 : water;
      c.save(); crop(c, x - 165, y + start * start * h, 330, (end * end - start * start) * h);
      glow(x, y + h * .55, 187, '#4ddafb', .26);
      sprite('cascade', x, y + h / 2, 300, h);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 38; i++) {
        const p = mod(i * .618 + ambient * (1.14 + (i % 5) * .095), 1);
        const u = x + Math.sin(53 * i) * (31 + p * 6) + Math.sin(p * 7 + i) * 2;
        const v = y + h * (.32 * p + .68 * p * p);
        shade(c, u, v, 1 + i % 4, 8 + 22 * p, '#9deaff73');
      }
      c.restore();
      const splash = ease((end - .85) * 7) * (1 - start);
      if (splash > 0) {
        c.save(); c.globalAlpha = splash;
        shade(c, x, 432, 137, 34, '#56d8efce');
        for (let i = 0; i < 8; i++) {
          const p = mod(ambient * 1.77 + i * .4, 1);
          shade(c, x + Math.cos(i * 2.4) * 56, 427 - 29 * p, 45, 16, '#cfffff77');
        }
        for (let i = 0; i < 46; i++) {
          const p = mod(ambient * (1.1 + (i % 4) * .2) + i * .381, 1);
          const u = x + Math.cos(i * 6.9) * (35 + p * 59), v = 432 - (80 + i % 5 * 28) * p * (1 - p);
          oval(c, u, v, (1 - p) * 1.65, (1 - p) * 2.4, '#e8ffffb3');
        }
        c.restore();
      }
    }
    shutter();
  }
  function lamp(c) {
    c.save(); c.translate(anchor, -6); c.rotate(angle);
    chain(c, 0, 0, drop - 43, 0, .092);
    glow(0, drop, 130, '#ffa523', grip ? .53 : .3);
    sprite('lamp', 0, drop, 62, 105);
    glow(0, drop + 10, 41, '#ffb733', .49 + .08 * Math.sin(7 * ambient));
    c.restore();
  }
  function cue(c, x, y, down = true) {
    const a = Math.sin(4 * ambient);
    c.save(); c.translate(x, y + a * 4); if (!down) c.scale(1, -1);
    glow(0, 0, 32, '#ffc24a', .49 + .1 * a);
    line(c, -12, -5, 0, 5, '#533118', 10); line(c, 0, 5, 12, -5, '#533118', 10);
    line(c, -12, -6, 0, 4, '#ffe079', 5); line(c, 0, 4, 12, -6, '#ffe079', 5);
    c.restore();
  }
  function props(c) {
    const active = hover();
    if (active === 'lamp' || grip) glow(lampX(), lampY(), 94, '#ffb737', .39);
    if (active === 'ride') glow(well, dock - 41, 103, '#ffe887', .34);
    if (top) {
      if (active === 'greet') glow(709, 424, 72, '#ffd373', .42);
      if (active === 'call') glow(839, 388, 76, '#ffca41', .42);
      shade(c, 709, 465, 45, 8, '#140b16eb');
      sprite(cheer > .12 ? 'miner0' : 'miner1', 710, 425 - 8 * Math.sin(cheer * Math.PI), 80, 83, -.05 * Math.sin(cheer * 12));
      shade(c, 799, 461, 38, 8, '#180d19ec');
      c.save(); c.translate(777, 322); c.scale(.36, .36);
      c.drawImage(art.post, 0, 0, 219, 92, 0, 0, 219, 92);
      c.drawImage(art.post, 0, 92, 130, 312, 0, 92, 130, 312);
      c.restore();
      c.save(); c.translate(839, 349); c.rotate(ring * .52 * Math.sin(15 * ring));
      glow(0, 35, 57, '#ffb94b', .35 + ring * .38);
      sprite('bell', 0, 35, 60, 67); c.restore();
      if (phase === 'away') cue(c, 839, 318);
    } else {
      shade(c, 1025, 452, 107, 12, '#231731aa');
      if (spill) {
        c.save(); c.globalAlpha = spill;
        glow(1024, 453, 129, '#43d8ff', .27);
        shade(c, 1024, 462, 103, 15, '#70efff54');
        c.restore();
      }
      const leap = Math.sin(Math.PI * bounce);
      if (active === 'slime') glow(1115, 463 - 79 * leap, 63, '#b8ff65', .49);
      if (active === 'mushroom') glow(507, 430, 69, '#ffd87d', .49);
      if (active === 'water') glow(running ? 858 : 783, 376, 67, '#ffaf45', .48);
      shade(c, 1115, 481, 49 - 12 * leap, 9, '#1d161aa3');
      api.actor('slime', 1115 + 6 * Math.sin(ambient), 481 - leap * 79, 45, -1);
      const a = (ease(lever) - .5) * 1.06;
      shade(c, 820, 459, 50, 9, '#1b111ccc');
      sprite('block', 820, 445, 42, 42);
      c.save(); c.translate(820, 438); c.rotate(a);
      glow(0, -61, 58, '#ffaa31', .44);
      sprite('lever', 0, -37, 94, 103); c.restore();
      if (free() && !water && !running) cue(c, 788, 322);
    }
    if (phase === 'ready' && (top || running || tip || active === 'ride')) cue(c, well, dock - 78, top);
  }
  function foreground(c) {
    sprite(top ? 'mushroom' : 'crystal', 20, 681, 364, 189);
    sprite(top ? 'crystal' : 'mushroom', 1267, 692, 363, 193);
    glow(top ? 14 : 1258, 637, 107, '#ffaa35', .18 + .06 * Math.sin(ambient * 2));
    glow(top ? 1244 : 33, 640, 115, '#55c8fa', .2);
  }
  function hints(c) {
    if (marker) {
      const [x, y, t] = marker, p = (time - t) * 1.5;
      if (p > 1) marker = null;
      else {
        c.save(); c.globalAlpha = 1 - p;
        c.beginPath(); c.ellipse(x, y, 13 + p * 19, 5 + p * 6, 0, 0, tau);
        c.strokeStyle = '#fff29f'; c.lineWidth = 3; c.stroke(); c.restore();
      }
    }
    if (tip <= 0 || !free()) return;
    const ride = phase === 'ready' && (top || running);
    const x = ride ? well : top ? 839 : 793, y = ride ? dock - 52 : 388;
    c.save(); c.globalAlpha = Math.min(1, tip);
    for (let i = 0; i < 7; i++) {
      const v = mod(i + ambient * 2, 7) / 7;
      const u = girl.x + (x - girl.x) * v, h = girl.y + (ride ? landing - girl.y : 475 - girl.y) * v;
      oval(c, u, h, 4, 2.7, '#fff0ad');
    }
    const p = mod(ambient, 1);
    glow(x, y, 82, '#ffd272', .22);
    c.beginPath(); c.arc(x, y, 30 + 18 * p, 0, tau);
    c.strokeStyle = '#fff5a8'; c.lineWidth = 4 - 2 * p; c.stroke(); c.restore();
  }
  function draw(c, t, dt) {
    time = t; ambient = reduced ? 0 : t;
    advance(dt);
    behind(c); lamp(c); cabin(c, dock + offset); drawBridge(c); deck(c);
    props(c); hints(c); party(); railing(c, dock + offset); foreground(c);
  }

  function targetAt(x, y) {
    if (Math.abs(x - lampX()) < 50 && Math.abs(y - lampY()) < 70) return 'lamp';
    if (Math.abs(x - well) < 121 && y > 245 && y < 585) {
      return phase === 'ready' ? 'ride' : phase === 'away' ? 'call' : 'busy';
    }
    if (top && Math.abs(x - 831) < 63 && y > 286 && y < 473) return 'call';
    if (top && Math.abs(x - 709) < 52 && y > 351 && y < 469) return 'greet';
    if (!top && Math.abs(x - 820) < 80 && y > 297 && y < 473) return 'water';
    if (!top && Math.abs(x - 1115) < 54 && y > 340 && y < 496) return 'slime';
    if (!top && Math.abs(x - 507) < 64 && y > 397 && y < 474) return 'mushroom';
    return 'walk';
  }
  function hover() {
    return free() && api.pointer && targetAt(api.pointer.x, api.pointer.y);
  }
  function down(x, y) {
    if (!free()) return false;
    tip = 0; keys.clear();
    const target = targetAt(x, y);
    if (target === 'lamp') {
      grip = true; beforeDrag = angle; speed = 0; sound('tap');
    } else if (target === 'ride') board();
    else if (target === 'call') go(805, 495, 'call');
    else if (target === 'greet') go(648, 485, 'greet');
    else if (target === 'water') go(748, 490, 'water');
    else if (target === 'slime') {
      bounce = 1; sound('tap'); burst(x, y, '#aaff6c', 14);
    } else if (target === 'mushroom') {
      spores = 1; sound('bell'); burst(x, y, '#ffcf51', 13);
    } else if (target === 'walk') { go(x, y); sound('tap'); }
    return true;
  }
  function move(x, y) {
    if (!grip) return;
    const next = clamp(Math.atan2(anchor - x, Math.max(12, y + 6)), -1.05, 1.05);
    speed = clamp(9 * (next - angle), -2, 2);
    angle = next;
  }
  function up() {
    if (!grip) return;
    grip = false; if (Math.abs(beforeDrag - angle) < .05) speed += 1.62;
    sound('bell'); burst(lampX(), lampY() + 38, '#ffc250', 16);
  }
  function key(k, held) {
    const dir = {a:'left', d:'right', w:'up', s:'down'}[k] || k.replace(/^Arrow/, '').toLowerCase();
    if (!['left', 'right', 'up', 'down'].includes(dir)) return;
    if (held && free()) keys.add(dir); else keys.delete(dir);
  }
  return {
    draw, down, move, up, key,
    cancel() { grip = false; keys.clear(); },
    hint() { tip = 4; sound('tap'); },
    debug: () => ({
      phase, offset, gate, bridge, x: girl.x, y: girl.y, pet: pet.x, petY: pet.y,
      riders: +girl.inside + +pet.inside, moving: girl.walking, lampAngle: angle,
      running, water, spill, lever, ring, bounce, spores
    })
  };
}
