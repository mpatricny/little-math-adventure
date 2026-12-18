import type { XY } from './scenery';

export type PortraitSeat = XY & { width: number; height: number; depth: number };
export type PortraitPose = XY & { size: number; emphasis: number };

export function ease(f: number) {
  const x = Math.max(0, Math.min(1, f));
  return x * x * (3 - 2 * x);
}

/** Only completed puzzles count. A fractional value is the current stroke
 * travelling through the room, never a partial answer in the web. */
export function ritualStrokes(lit: number, total: number) {
  const steps = (lit * 6) / total;
  const amount = (i: number) => Math.min(1, Math.max(0, steps - i));
  // Solo lights the two sides together. A pair alternates left and right.
  const sides = (i: number) => total === 3 ? (amount(i) + amount(i + 1)) / 2 : amount(i);
  return {
    front: amount(0),
    back: amount(1),
    left: sides(2),
    right: total === 3 ? sides(2) : amount(3),
    leftCrown: sides(4),
    rightCrown: total === 3 ? sides(4) : amount(5),
  };
}

/** The front seat belongs to the turn, not to a particular save slot. On the
 * last solve both players go home instead of inviting another answer. */
export function portraitPose(
  seats: { active: PortraitSeat; second: PortraitSeat },
  home: PortraitSeat,
  playing: boolean,
  complete: boolean,
  flight: number,
): PortraitPose {
  const { active, second } = seats;
  const from = playing ? active : second;
  const to = complete ? home : playing ? second : active;
  const t = ease(flight);
  // Return along the outside edge. The newcomer follows the shorter inside
  // path. The two faces never cross, even next to a six-node web.
  const arc = playing ? 4 * t * (1 - t) : 0;
  // Lake portraits share the top margin, clear of the creature and every web.
  // Arc down only after passing the top-right node, so the two faces can trade places.
  const horizontal = Math.abs(active.y - second.y) < active.height / 2;
  const start = Math.min(from.width, from.height);
  const end = Math.min(to.width, to.height);
  return {
    x: from.x + (to.x - from.x) * t + (second.x - active.x) * (horizontal ? .35 : .66) * arc,
    y: from.y + (to.y - from.y) * t + (horizontal ? active.height * 1.235 : (active.y - second.y) * .21) * arc,
    size: start + (end - start) * t,
    emphasis: playing ? 1 - t : complete ? 0 : t,
  };
}
