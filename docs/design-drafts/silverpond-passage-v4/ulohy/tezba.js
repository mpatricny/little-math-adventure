import { ProblemDatabase } from '../../../../src/systems/ProblemDatabase';
import { shuffle } from '../../../../src/systems/puzzles/PuzzleRandom';
import { allowsStep } from '../../../../src/systems/puzzles/PuzzleDifficulty';

// An authoring preview of four MathBoard questions, sampled from the canonical
// client catalogue. No imitated combat, independently awarded XP or player writes.
const bands = ['A','B','C','D','E'];
function deck({profile, unlocked}, rng) {
  const db = ProblemDatabase.getInstance();
  const atoms = bands.slice(0,bands.indexOf(profile.band)+1)
    .flatMap(band => profile.subtraction ? [band+'1',band+'2'] : [band+'1'])
    .filter(atom => !unlocked || unlocked.includes(atom));
  const pool = atoms.flatMap(atom => db.getProblemsForForm(atom,'result_unknown'))
    .filter(p=>allowsStep(profile,p.operand1,p.operator==='+'?p.operand2:-p.operand2));
  if (pool.length < 4) throw new RangeError('Chybí odemčená čtveřice pro těžbu');
  let remaining = [];
  return () => {
    const questions = [];
    for (let i=0; i<4; i++) {
      if (!remaining.length) remaining = shuffle(pool,rng);
      const fresh = p=>!questions.some(q=>q.key===p.key);
      const next = remaining.find(p=>fresh(p) && (i<profile.tier ? p.bandId===profile.band : p.bandId!==profile.band))
        ?? remaining.find(fresh);
      remaining.splice(remaining.indexOf(next),1);
      questions.push({...next});
    }
    return questions;
  };
}

export const answer = r => r.questions.map(q=>q.answer);
export function inspect(r, values) {
  if (!Array.isArray(values) || values.length>4) return {correct:false,reason:'answers'};
  const mismatches = r.questions.flatMap((q,i) => i<values.length && values[i]!==q.answer ? [i] : []);
  return {correct:!mismatches.length && values.length===4, mismatches};
}
const formula = q => q.operand1 + (q.operator==='+'?' + ':' − ') + q.operand2;

export function make({job,learners,rng,batches=6}) {
  const decks = learners.map(learner => deck(learner, rng));
  const rounds = Array.from({length:batches}, (_, i) => {
    const player = i%learners.length;
    return {
      ownerId:learners[player].id, layer:i+1, questions:decks[player](),
      effect:job==='nest' ? (i<3?'worker':'bat') : (i<3?'track':'ore')
    };
  });
  const samples = rounds.slice(0, learners.length);
  const label = r => learners.length>1 ? r.ownerId+' · ' : '';
  return {rounds,
    example:samples.map(r=>label(r)+r.questions.map(formula).join(', ')+'.').join(' '),
    solution:samples.map(r=>label(r)+answer(r).join(', ')+'.').join(' ')+' Celkem '+batches+' × 4 příklady.'};
}
