// One wagon, not a local clone per visit. Saves already contain the facts
// that decide where it is. Only the short hand-off gestures are transient.
import { drawCart } from '../revize/varianty/koleje/model/vozik.js';
import { nearWheels } from '../revize/varianty/koleje/model/jizda.js';
import { fromNear, pitch, wheel, clipRim, oreInBox } from '../revize/varianty/koleje/model/osy.js';

const clamp = t => Math.max(0, Math.min(1, t));
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
const mix = (a, b, t) => a + (b - a) * t;
const transfers = new WeakMap();

export function wagonLoad(s) {
  const area = s.e?.area;
  if (!['P01', 'P02', 'P03'].includes(area) || !s.trip?.flags) return;
  const { flags, cartReady, incomingPlan, bridgeBuilt } = s.trip;
  const parked = !!(cartReady || incomingPlan || flags.has('P03-obhlidka'));
  if (flags.has('P03') || parked && area !== 'P03') return;
  // The board records the answer before the pick hits the rock. Use the
  // gallery's committed chunks while the strike is still being animated.
  const mined = (s.world?.mode === 'task' ? s.broken : s.boards?.excavation?.broken) ?? s.broken ?? [];
  const ore = parked ? 0 : flags.has('P01') ? 3 : mined.filter(i => i >= 3 && i < 6).length;
  const open = flags.has(area) || area === 'P02' && (bridgeBuilt || s.world?.mode === 'bridge');
  const jaws = flags.has('P02') && !(area === 'P02' && s.world?.mode === 'bridge');
  return { parked, ore, open, jaws, pin: parked && flags.has('K01-spojky') };
}

// limits() already subtracts 109 (two pairs) or 40 (one pair). Account for
// the 11 / 7 pixels of space between those bounds and the leading fox.
export function loadLimit(s, g, solo = false) {
  const load = wagonLoad(s);
  if (!load || !g.getAsset('cartBody')) return Infinity;
  const row = g.host('load' + s.e.area);
  const stop = load.parked ? row.dock : load.open ? row.rail.at(-1)[0] - row.height * .69 : row.stop;
  return stop - row.clearance + (s.pair && !solo ? 11 : 7);
}

// Each line contains surveyed points on the *near* rail. Keep both visible
// tyres in contact, even as the leading axle leaves a slope before the rear.
export function wagonPose(row, x) {
  const { rail, height } = row;
  const sample = u => {
    let dist = 0, y = rail[0][1];
    for (let i = 1; i < rail.length; i++) {
      const [a, b] = rail[i - 1], [c, d] = rail[i], t = clamp((u - a) / (c - a));
      y = mix(b, d, t);
      dist += Math.hypot(c - a, (d - b) / pitch) * t * 80 / height;
      if (t < 1) break;
    }
    return { y, dist };
  };
  const { y, dist } = sample(x);
  const reach = wheel.axle * height / 80;
  const yaw = Math.atan2(sample(x - reach).y - sample(x + reach).y, 2 * reach * pitch);
  const pose = fromNear(x, y, yaw, height);
  for (const [u, v] of nearWheels(pose)) pose.y += (sample(u).y - v) / 2;
  return { ...pose, dist };
}

// These are the same two jaws the child sees in the chest. Draw them behind
// the inside edge of the wooden box. The locking pin comes back from the smith.
function brakes(g, pose, amount, pin, show) {
  const c = g.c, m = pose.h / 80, pair = g.host('jawPair'), lock = g.host('lockPin');
  const { x, y } = pose;
  c.save();
  if (!show && amount === 1) {
    c.beginPath(); c.moveTo(x - pose.h, y - 2 * pose.h);
    for (const [dx, dy] of clipRim(pose.yaw)) c.lineTo(x + dx * m, y + dy * m);
    c.lineTo(x + pose.h, y - 2 * pose.h); c.closePath(); c.clip();
  }
  for (const d of [-1, 1]) {
    const tx = x + d * pair.x * m, ty = y + pair.y * m;
    const f = show?.size ?? 0;
    const k = amount < 1 ? ease((amount - (d === 1 ? .13 : 0)) / .87) : 1;
    const u = show ? mix(show.x + d * show.spread, tx, k) : tx;
    const v = show ? mix(show.y, ty, k) - 48 * Math.sin(Math.PI * k) : ty;
    g.image('pad', u, v,
      mix(f * .47, pair.width * m, k), mix(f, pair.height * m, k),
      { flip: -d, angle: -d * (1 - k) * .14, glow: 8 * (1 - k) });
  }
  if (pin) g.image('pin', x + lock.x * m, y + lock.y * m, lock.width * m, lock.height * m);
  c.restore();
}

function handoff(g, pose, index, from, toCart, k) {
  const seat = oreInBox(pose, index), t = toCart ? ease(k) : 1 - ease(k);
  const x = mix(from.x, seat.x, t), y = mix(from.y, seat.y, t) - 66 * Math.sin(Math.PI * t);
  g.image('greenRock', x, y, seat.size, seat.size, { angle: t * index * 1.859, glow: 5 });
}

// Draw before the actors. Walking, keyboard steering, a scripted crossing and
// a revisit all use their real positions. No input, save or reward is faked.
export function drawLoad(s, g, team = [], { box, roll } = {}) {
  const load = wagonLoad(s);
  if (!load || !s.world || !g.getAsset('cartBody')) return;
  const area = s.e.area, row = g.host('load' + area), w = s.world;
  const front = Math.max(...team.map(a => a.x));
  const atDock = area === 'P03' && roll != null;
  const initial = w.center + (s.pair ? 97 : 33) + row.clearance;
  const end = load.open ? Infinity : row.stop;
  let x = Math.min(end, team.length ? front + row.clearance : row.stop);
  if (area === 'P01') x = Math.max(row.yard, x);
  if (atDock) x = mix(Math.min(row.stop, initial), row.dock, roll);
  if (load.parked) x = row.dock;
  const pose = wagonPose(row, x), c = g.c;
  const anim = transfers.get(w) ?? { ore: load.ore, jaws: load.jaws };
  if (load.ore > anim.ore && area === 'P01') anim.take = s.t;
  if (load.jaws && !anim.jaws && area === 'P02') anim.lift = s.t;
  anim.ore = load.ore; anim.jaws = load.jaws;
  transfers.set(w, anim);
  const take = !load.ore || s.reduced ? 1 : clamp((s.t - (anim.take ?? -10)) / .44);
  let count = load.ore - (take < 1 ? 1 : 0);
  const age = (s.t - w.since) * (s.reduced ? 1.52 : 1);
  const unloading = atDock && !load.parked && w.mode === 'cargo';
  const release = i => clamp((age - 1.26 - (2 - i) * .29) / .56);
  if (unloading) while (count && release(count - 1) > 0) count--;
  c.save();
  c.beginPath(); c.rect(row.rail[0][0], 0, row.rail.at(-1)[0] - row.rail[0][0], 720); c.clip();
  drawCart(c, { cartBody: g.getAsset('cartBody'), ore: g.getAsset('greenRock') }, pose, pose.dist, count);
  if (take < 1 && count >= 0) {
    const site = g.host('excavationP01').stones[s.lastBlock] ?? g.host('excavationP01').stones[3];
    handoff(g, pose, count, { x: site.x, y: site.base - site.width * .42 }, true, take);
  }
  if (unloading && !s.reduced) {
    const hero = team.at(-2);
    for (let i = 0; i < load.ore; i++) {
      const k = release(i);
      if (k > 0 && k < 1) handoff(g, pose, i, { x: hero.x, y: hero.y - hero.h * .48 }, false, k);
    }
  }
  if (area === 'P02' && box != null && box > .07) {
    const chest = g.host('boxLedge'), [u, v, spread] = row.reveal;
    const t = ease((box - .07) / .19) * (load.jaws ? 1 : 1 - ease((box - .64) / .36));
    const show = { x: mix(chest.x - 4, u, t), y: mix(chest.y - 86, v, t), spread: spread * t, size: 62 + 91 * t };
    const k = load.jaws ? clamp((box - .63) / .35) : 0;
    if (t > 0) brakes(g, pose, k, false, k < 1 ? show : null);
  } else if (load.jaws) {
    const k = s.reduced ? 1 : clamp((s.t - (anim.lift ?? -10)) / .7);
    const a = k < 1 ? g.host('boxLedge') : null;
    brakes(g, pose, k, load.pin, a && { x: a.x, y: a.y - 86, spread: 19, size: 70 });
  }
  c.restore();
  return pose;
}
