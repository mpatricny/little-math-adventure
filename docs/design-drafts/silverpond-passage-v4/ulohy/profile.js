import { bandProfile, masteryPuzzleProfile, sharedPuzzleProfile }
  from '../../../../src/systems/puzzles/PuzzleDifficulty';
import { personalWebProfile } from '../../../../src/systems/puzzles/NumberWebSession';
import tuning from '../../../../public/assets/data/puzzles/tuning.json';

const {window: size, promoteSuccesses: pass, demoteErrors: fail} = tuning.adaptation;

// Read-only preview. The author can supply trial history or an explicit production
// snapshot. Loading a sheet must never touch a real save, award progress or record telemetry.
export function practiceTier(tier, attempts = []) {
  if (![1, 2, 3].includes(tier)) throw new RangeError('Neznámá obtížnost');
  const unique = new Set(), window = [];
  for (const attempt of attempts) {
    if (attempt?.demo || typeof attempt?.firstCorrect !== 'boolean') continue;
    if (attempt.id != null) {
      if (unique.has(attempt.id)) continue;
      unique.add(attempt.id);
    }
    window.push(attempt);
    if (window.length === size) {
      const good = window.filter(a => a.firstCorrect && !a.assisted).length;
      const errors = window.filter(a => !a.firstCorrect).length;
      if (good >= pass) tier = Math.min(3, tier + 1);
      else if (errors >= fail) tier = Math.max(1, tier - 1);
      window.length = 0;
    }
  }
  return tier;
}

export function participants(kind, options = {}) {
  const people = options.players ?? [options];
  if (!Array.isArray(people) || people.length < 1 || people.length > 2)
    throw new RangeError('Počet hráčů musí být jedna nebo dvě');
  const seen = new Set();
  const learners = people.map((p, index) => {
    const id = p.id ?? (index ? 'B' : 'A');
    if (!/^[a-zA-Z0-9_-]+$/.test(id) || typeof id !== 'string' || seen.has(id)
      || ['constructor', 'prototype', '__proto__'].includes(id)) throw new RangeError('Neplatný hráč');
    seen.add(id);
    const result = p.puzzleProgress?.results?.[kind];
    const tier = practiceTier(result?.tier ?? p.tier ?? options.tier ?? (p.mastery ? 1 : 2),
      result?.attempts ?? p.history?.[kind]);
    if (p.mastery) {
      const profile = kind === 'number_web' ? {...personalWebProfile(p.mastery, p.puzzleProgress), tier}
        : masteryPuzzleProfile(p.mastery, tier);
      const unlocked = kind === 'rubble' ? Object.keys(p.mastery.subAtoms).filter(key => p.mastery.subAtoms[key]?.state !== 'locked') : undefined;
      return {id, profile, unlocked};
    }
    const band = p.band ?? options.band ?? 'C';
    if (!/^[A-H]$/.test(band)) throw new RangeError('Neznámý číselný obor');
    const profile = bandProfile(band, tier);
    if ((p.subtraction ?? options.subtraction) === false) profile.subtraction = false;
    return {id, profile};
  });
  const profile = sharedPuzzleProfile(learners.map(x => x.profile));
  return {learners, profile};
}
