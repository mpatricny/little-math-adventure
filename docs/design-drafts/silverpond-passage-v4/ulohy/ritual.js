import { createNumberWebRound } from '../../../../src/systems/puzzles/NumberWebSession';
import { evaluateNumberWeb, numberWebIndex, validateNumberWeb, WEB_TEMPLATES } from '../../../../src/systems/puzzles/NumberWeb';
import webProgression from '../../../../public/assets/data/puzzles/number-web-progression.json';
import tuning from '../../../../public/assets/data/puzzles/tuning.json';

const colors = {red:'červená', blue:'modrá', green:'zelená', yellow:'žlutá'};
const mark = (p,key,solve) => {
  const value = (solve?p.solution:p.givens)[key];
  return key.startsWith('n:') ? key.slice(2).toUpperCase()+' '+(value??'□')
    : colors[key.slice(2)]+' '+(value===undefined?'□':(value>0?'+':'')+value);
};
const caption = (p,keys,solve) => keys.map(k=>mark(p,k,solve)).join(', ')+'.';

export const answer = r => Object.fromEntries(r.puzzle.unknowns.map(k=>[k,r.puzzle.solution[k]]));
export const inspect = (r, values) => evaluateNumberWeb(r.puzzle,values);

// The echo and colony go through the same production gate as other rituals.
// Each participant keeps their own arithmetic profile and proof. A mixed pair
// must not inherit the easier partner's personal web or a shared answer.
function chooseMode(job, profile) {
  if (job!=='echo' || profile.tier!==2) return undefined;
  const count = numberWebIndex(profile, {
    templates:webProgression.ritualPolicy.nodeTemplates,
    mode:'nodes', progressive:true, strategy:'paths', minDepth:2
  }).count;
  return count >= tuning.minimumPoolSize ? 'nodes' : undefined;
}
// Cycle through different layouts. The final colony ritual at tier 3
// includes a larger network. All templates still come from the ritual policy.
function chooseShape(job, profile, mode, seed, player) {
  const policy = webProgression.ritualPolicy;
  const available = mode==='nodes' ? policy.nodeTemplates : policy.templatesByTier[profile.tier];
  const shapes = profile.tier===3 ? available.filter(id=>{
    const nodes = WEB_TEMPLATES.find(t=>t.id===id).nodes.length;
    return job==='echo' ? nodes===4 : nodes>4;
  }) : available;
  const index = seed + player + (job==='echo' ? 0 : 1);
  const templateId = shapes[(index%shapes.length + shapes.length)%shapes.length];
  if (!templateId) return undefined;
  const filter = mode==='nodes' ? {mode:'nodes'} : {emptyLegend:true};
  const {count} = numberWebIndex(profile, {templates:[templateId],
    progressive:true, strategy:'paths', minDepth:2, ...filter});
  // A personal snapshot can support fewer shapes than a complete band.
  // Leave the selection to the production engine if this one is unavailable.
  return count ? templateId : undefined;
}
export function make({id,job,learners,seed,avoidIds=[]}) {
  const seen = [...avoidIds];
  const rounds = learners.map((learner,player) => {
    const {profile,id:ownerId} = learner;
    const mode = chooseMode(job, profile);
    const templateId = chooseShape(job,profile,mode,seed,player);
    const instance = createNumberWebRound(id+'-'+seed, id, [learner], {seed, mode, templateId, avoidIds:seen});
    const {puzzle,instanceId} = instance.owners[ownerId];
    const proof = validateNumberWeb(puzzle,profile);
    if (!proof.valid || !proof.unique) throw new Error(proof.errors.join(', ') || 'Nejednoznačná pavučina');
    seen.push(puzzle.id);
    return {ownerId,instanceId,profile,puzzle,steps:proof.steps};
  });
  const label = r => learners.length>1 ? r.ownerId+' · ' : '';
  return {rounds,
    example: rounds.map(r => {
      const t = r.puzzle.template;
      const keys = [...t.nodes.map(n=>'n:'+n.id), ...t.rules.map(n=>'r:'+n.id)];
      const paths = t.rules.map(rule => colors[rule.id]+' '+t.edges.filter(e=>e.rule===rule.id)
        .map(e=>e.from.toUpperCase()+'→'+e.to.toUpperCase()).join(', ')).join(' · ');
      return label(r)+caption(r.puzzle,keys,false)+' '+paths+'.';
    }).join(' '),
    solution: rounds.map(r=>label(r)+caption(r.puzzle,r.puzzle.unknowns,true)).join(' ')};
}
