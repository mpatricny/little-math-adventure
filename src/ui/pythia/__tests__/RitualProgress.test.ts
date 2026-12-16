import { describe, expect, it } from 'vitest';
import scenes from '../../../../public/assets/data/scenes.json';
import progression from '../../../../public/assets/data/puzzles/number-web-progression.json';
import catalog from '../../../../public/assets/data/puzzles/number-webs.json';
import { portraitPose, ritualStrokes, type PortraitSeat } from '../RitualProgress';
import { workshopLayout } from '../WorkshopLayout';

const elements = scenes.scenes.PythiaAtelier.elements;
const get = (id: string) => elements.find(element => element.id === id);
const { ritual } = workshopLayout({ get, getElementDef: get } as Parameters<typeof workshopLayout>[0]);

describe('ritual illumination', () => {
  it('unlocks a distinct part on each success and pairs them in solo', () => {
    for (let solved = 0; solved <= 6; solved++) {
      const duo = ritualStrokes(solved, 6);
      expect(Object.values(duo)).toEqual(Array.from({ length: 6 }, (_, index) => Number(index < solved)));
      if (solved % 2 === 0) expect(ritualStrokes(solved / 2, 3)).toEqual(duo);
    }
    expect(ritualStrokes(1.5, 3)).toMatchObject({ left: 0.5, right: 0.5, leftCrown: 0, rightCrown: 0 });
  });

  it.each([3, 6])('only grows during the reveal, including the last of %i webs', total => {
    let last = ritualStrokes(0, total);
    for (let i = 1; i <= 20 * total; i++) {
      const current = ritualStrokes(i / 20, total);
      for (const k of Object.keys(last) as (keyof typeof last)[]) {
        expect(current[k]).toBeGreaterThanOrEqual(last[k]);
        expect(current[k]).toBeLessThanOrEqual(1);
      }
      last = current;
    }
  });
});

describe('ritual seat exchange', () => {
  const { active, first, second, graph } = ritual;
  const policy = progression.ritualPolicy;
  const ids = new Set([...Object.values(policy.templatesByTier).flat(), ...policy.nodeTemplates, 'p3']);
  const templates = catalog.templates.filter(template => ids.has(template.id));

  it('keeps the active child close to the board and returns both home after the last web', () => {
    for (const home of [first, second]) {
      const start = portraitPose(ritual, home, true, false, 0);
      expect(start).toMatchObject({ x: active.x, y: active.y, emphasis: 1 });
      expect(start.size).toBeGreaterThan(second.width * 1.25);
      expect(portraitPose(ritual, home, false, false, 1)).toEqual(start);
      expect(portraitPose(ritual, home, true, false, 1)).toMatchObject({ x: second.x, y: second.y, emphasis: 0 });
      expect(portraitPose(ritual, home, true, true, 1)).toMatchObject({ x: home.x, y: home.y, emphasis: 0 });
      expect(portraitPose(ritual, home, false, true, 1)).toMatchObject({ x: home.x, y: home.y, emphasis: 0 });
    }
  });

  it('clears every ritual node and the other face throughout both flight paths', () => {
    expect(templates.length).toBe(ids.size);
    const nodes = templates.flatMap(t => t.nodes.map(n => ({
      x: graph.x + (n.x - 0.5) * graph.width,
      y: graph.y + (n.y - 0.5) * graph.height,
    })));
    let clearance = Infinity, stationary = Infinity, separation = Infinity;
    for (const complete of [false, true]) {
      for (let i = 0; i <= 100; i++) {
        const pose = (home: PortraitSeat) => portraitPose(ritual, home, home === second, complete, i / 100);
        const a = pose(first), b = pose(second);
        separation = Math.min(separation, Math.hypot(a.x - b.x, a.y - b.y) - (a.size + b.size) / 2);
        for (const p of [a, b]) for (const node of nodes) {
          const dx = Math.abs(p.x - node.x), dy = Math.abs(p.y - node.y);
          // The ritual's node buttons are 146 units across. Check the square
          // targets when stationary and the visible disks during the flight.
          clearance = Math.min(clearance, Math.hypot(dx, dy) - 73 - p.size / 2);
          if (i === 0 || i === 100) stationary = Math.min(stationary, Math.max(dx, dy) - 73 - p.size / 2);
        }
      }
    }
    expect(stationary).toBeGreaterThan(0);
    expect(clearance).toBeGreaterThan(8);
    expect(separation).toBeGreaterThan(8);
  });
});
