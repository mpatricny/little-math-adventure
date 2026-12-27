import type { PuzzleCounts, PuzzleSummary } from '../../contracts/analytics.js';

type Interval = [number, number];
export function unionDuration(intervals: Interval[]): number {
  const sorted = intervals.filter(([a,b]) => b > a).sort((a,b) => a[0]-b[0]);
  let total = 0, end = -Infinity;
  for (const [a,b] of sorted) {
    total += Math.max(0, b - Math.max(a, end));
    end = Math.max(end, b);
  }
  return total;
}

export type PuzzleEvent = {
  browser_account_id: string; play_session_id: string | null; run_id: string; profile_id: string | null;
  kind: string; occurred_at: Date; seq: number | string; clock_quality: string;
  payload: Record<string, any>;
};
export type PuzzleActivity = {
  id: string; family: string; session: string; owner: string; scope: string;
  intervals: Interval[]; answeredAt: number[]; submissions: number; solved: boolean; partial: boolean;
};
const arithmetic = new Set(['number_web','ritual_web','geode','sequence','balance','true_equation',
  'sum_selection','bell','pump','reverse','current','routing']);

// One screen can display one puzzle at a time. A saved board can be reopened
// many times, in different sessions. Never bridge the time between those views.
export function puzzleActivities<T extends PuzzleEvent>(
  events: readonly T[], from: number, to: number,
  allowed: (event:T, time:number) => boolean = () => true,
  cuts: number[] = [], region?:string,
): PuzzleActivity[] {
  const runs = new Map<string,T[]>();
  for(const e of events) {
    if(!e.play_session_id)continue;
    const key=e.browser_account_id+':'+e.play_session_id+':'+e.run_id;
    const group=runs.get(key)??[];
    group.push(e);
    runs.set(key,group);
  }
  const result:PuzzleActivity[]=[];
  const completed = new Set<string>();
  const at=(e:T)=>e.occurred_at.getTime();
  for(const run of runs.values()) {
    if(!run.some(e=>e.kind.startsWith('puzzle_')))continue;
    run.sort((a,b)=>Number(a.seq)-Number(b.seq));
    const windows=run.filter(e=>e.kind==='activity_window'&&e.payload.state==='game-active');
    let sceneRegion:string|undefined;
    let view:{start:T; id:string; region:string|undefined; submissions:T[]; opened:boolean}|undefined;
    function finish(stop:number, done?:T) {
      if(!view)return;
      const {start,id,submissions,opened}=view;
      const inRegion=!region||region===view.region;
      view=undefined;
      if(done)completed.add(id);
      if(!inRegion||!start.profile_id)return;
      const includes=(event:T)=>at(event)>=from&&at(event)<to&&allowed(start,at(event));
      const solved=!!done&&includes(done);
      const answeredAt=submissions.filter(includes).map(at);
      const count=answeredAt.length;
      if(solved&&done)answeredAt.push(at(done));
      const intervals:Interval[]=[];
      let partial=!opened || start.clock_quality!=='observed' || (!!done && done.clock_quality!=='observed');
      if(!partial){
        for(const window of windows){
          const a=Math.max(from,at(start),window.payload.start);
          const b=Math.min(to,stop,window.payload.end);
          if(b<=a)continue;
          if(window.clock_quality!=='observed'||window.payload.uncertain){partial=true;continue;}
          const points=[a,...cuts.filter(x=>x>a&&x<b),b];
          for(let i=1;i<points.length;i++){
            const left=points[i-1]!,right=points[i]!;
            if(right>left&&allowed(start,(left+right)/2))intervals.push([left,right]);
          }
        }
      }
      if(!solved&&!count&&!intervals.length&&!includes(start))return;
      result.push({id,family:start.payload.family,scope:start.browser_account_id,owner:start.profile_id,
        session:start.browser_account_id+':'+start.play_session_id,intervals,answeredAt,solved,submissions:count,
        partial:partial||(!intervals.length&&stop>at(start))});
    }
    for (const e of run) {
      if(e.kind==='scene_entered'){
        sceneRegion=e.payload.region;
        // Phaser creates some boards before the scene-ready notification.
        if(view&&!view.region)view.region=sceneRegion;
      }
      if(e.kind==='scene_left'||e.kind==='play_ended'){
        finish(at(e));
        sceneRegion=undefined;
      }
      if(!e.kind.startsWith('puzzle_'))continue;
      const id=e.browser_account_id+':'+e.payload.instanceId;
      if(completed.has(id))continue;
      if(e.kind==='puzzle_started'){
        finish(at(e));
        view={start:e,id,region:sceneRegion,submissions:[],opened:true};
      }else if(e.kind==='puzzle_closed'){
        if(view?.id===id)finish(at(e));
      }else {
        if(view?.id!==id){
          // Old clients sometimes saved the board on another run. Its outcome
          // is evidence, but time spent on a missing start is unknown.
          finish(at(e));
          view={start:e,id,region:sceneRegion,submissions:[],opened:false};
        }
        if(e.kind==='puzzle_submitted')view.submissions.push(e);
        if(e.kind==='puzzle_completed')finish(at(e),e);
      }
    }
    finish(to);
  }
  return result;
}

function counts(records:PuzzleActivity[]):PuzzleCounts{
  const bySession=new Map<string,Interval[]>();
  const played=new Set<string>(),solved=new Set<string>();
  let submissions=0;
  for(const record of records){
    played.add(record.id);
    if(record.solved)solved.add(record.id);
    submissions+=record.submissions;
    if(!record.intervals.length)continue;
    const segments=bySession.get(record.session)??[];
    for(const interval of record.intervals)segments.push(interval);
    bySession.set(record.session,segments);
  }
  const activeMs=bySession.size?[...bySession.values()].reduce((sum,list)=>sum+unionDuration(list),0):null;
  return {played:played.size,solved:solved.size,submissions,activeMs,partial:records.some(r=>r.partial)};
}

export function summarizePuzzles(records:PuzzleActivity[]):PuzzleSummary {
  const families=[...new Set(records.map(r=>r.family))].sort();
  const group=(family:string)=>arithmetic.has(family)?'math':'other';
  const categories=(['math','other'] as const).flatMap(category=>{
    const members=records.filter(r=>group(r.family)===category);
    return members.length?[{category,...counts(members)}]:[];
  });
  return {...counts(records),categories,families:families.map(family=>({
    family,category:group(family),...counts(records.filter(r=>r.family===family))
  }))};
}
