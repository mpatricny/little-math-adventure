import {boardRows} from './board-context.js';
import {devSaveRollbackReasons,validDevSave} from '../../src/systems/devSaveProgress.mjs';
// Slot snapshots are plain data in both the home server and the game.
function sameData(a,b){
  if(Object.is(a,b))return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameData(a[k],b[k]));
}

function requireValid(value){if(!value)throw new TypeError('Neplatný postup.')}
const uuid=/^[a-f0-9]{32}$/;
export function makeProgress(engine,members,backup=async()=>{},journal=null){
  const lanes=members.map((member,seat)=>{
    let state,tail=Promise.resolve(),backed=false;
    const run=fn=>{const job=tail.then(fn);tail=job.catch(()=>{});return job};
    async function read(){
      const now=await member.read();
      if(!now.save||!validDevSave(now.save)||!now.save.mathStats.masteryData)throw Error('Chybí uložená hra.');
      if(state&&(state.revision>now.revision||state.save.player.gameplayProfileId!==now.save.player.gameplayProfileId||
        devSaveRollbackReasons(state.save,now.save).length))throw Error('Ochrana před starší verzí.');
      if(!backed){await backup(seat,now);backed=true}
      state=now;
      return now;
    }
    function apply(save,stream,events){
      const receipts=save.player.kamenohradVyprava?.receipts??{};
      const last=receipts[stream]??0;
      requireValid(events[0].seq<=last+1);
      const pending=events.filter(r=>r.seq>last);
      if(!pending.length)return null;
      const next=structuredClone(save);
      const answers=[],ends=[];
      const battles={...save.player.kamenohradVyprava?.battles};
      for(const row of pending){
        if(row.kind==='look')engine.dress(next.player,row.look);
        else if(row.kind==='answer'){
          if(row.duo!=null){
            requireValid(typeof row.duo==='string'&&uuid.test(row.duo)&&typeof row.context==='string'&&row.context.startsWith('battle'));
            battles[stream]=row.duo;
          }else delete battles[stream];
          answers.push(row);
        }else if(row.kind==='duoEnd'){
          // Only the stream which submitted the fight can close it. The
          // anonymous marker contains no rank or room supplied by the child.
          requireValid(typeof row.duo==='string'&&uuid.test(row.duo)&&battles[stream]===row.duo);
          ends.push(answers.length);
          delete battles[stream];
        }
        else if(row.kind==='soloEnd')requireValid(row.result&&typeof row.bout==='string'&&uuid.test(row.bout));
        else requireValid(['practice','purchase','trialEnd','examEnd','assign'].includes(row.kind));
      }
      const detailed=pending.some(r=>r.bout||r.test||['purchase','practice','trialEnd','examEnd','assign'].includes(r.kind));
      engine.study(next,answers,ends,detailed?{stream,events:pending}:undefined);
      requireValid(next.mathStats.totalAttempts===save.mathStats.totalAttempts+answers.length&&
        next.mathStats.correctAnswers===save.mathStats.correctAnswers+answers.filter(r=>r.correct).length);
      next.timestamp=Math.max(Date.now(),save.timestamp+1);
      next.player.kamenohradVyprava={...next.player.kamenohradVyprava,receipts:{...receipts,[stream]:pending.at(-1).seq},
        ...(Object.keys(battles).length?{battles}:{})};
      // Only a reference to the real sequence, never a second math answer.
      const refs=boardRows(seat,save,next,answers).map(({sequenceIndex,kind,room,stone,started,context})=>
        ({sequenceIndex,kind,room,started,context,...(stone?{stone}:{})}));
      if(refs.length){
        const ledger=next.player.kamenohradVyprava;
        ledger.locations=[...(ledger.locations??[]),...refs].slice(-600);
      }
      if(!Object.keys(battles).length)delete next.player.kamenohradVyprava.battles;
      requireValid(validDevSave(next)&&!devSaveRollbackReasons(save,next).length);
      const changes=new Set(['level','heroLook','characterType','dailyProgressLog','kamenohradVyprava']);
      if(detailed)for(const key of ['coins','mana','hp','maxHp','attack','crystals','lastPracticeManaBattleId'])changes.add(key);
      if(detailed)for(const key of ['catacombFoxJourney','catacombFoxBonus','activePet','ownedPets','unlockedPets','pet'])changes.add(key);
      for(const key of Object.keys(save.player)){
        if(!changes.has(key))requireValid(sameData(save.player[key],next.player[key]));
      }
      return {next,answers};
    }
    return {
      async load(refresh){return run(async()=>{
        if(refresh||!state)await read();
        return engine.project(state.save,seat);
      })},
      async record(stream,events){return run(async()=>{
        requireValid(typeof stream==='string'&&uuid.test(stream)&&Array.isArray(events)&&events.length>0&&events.length<=40);
        events.forEach((v,i)=>requireValid(Number.isSafeInteger(v.seq)&&v.seq>0&&(!i||v.seq===events[i-1].seq+1)));
        for(let i=0;i<3;i++){
          const {save,revision}=state??await read();
          const change=apply(save,stream,events);
          if(change){
            const {next,answers}=change;
            // A lost response is ambiguous. Before retrying, re-read this
            // profile and compare its receipt. A second player's lane is independent.
            let written;
            try{written=await member.write(revision,next)}
            catch(e){
              await read();
              if((state.save.player.kamenohradVyprava?.receipts?.[stream]??0)<events.at(-1).seq)throw e;
              // The write succeeded and only its reply was lost.
              written=state.revision;
            }
            if(!written){await read();continue}
            if(state.revision!==written)state={save:next,revision:written};
            // Reporting is independent. A report failure can never cause a
            // confirmed answer to be submitted again or roll back the profile.
            if(journal&&answers.length)try{await journal.confirmed(seat,save,next,answers)}
            catch{console.warn('Deník úloh se nepodařilo doplnit. Postup je uložen.')}
          }
          return {seq:events.at(-1).seq,total:state.save.mathStats.totalAttempts};
        }
        throw Error('Souběžné uložení.');
      })}
    };
  });
  return {
    load:(refresh=false)=>Promise.all(lanes.map(lane=>lane.load(refresh))),
    record:({seat,stream,events})=>{
      requireValid(Number.isInteger(seat)&&seat>=0&&seat<lanes.length);
      return lanes[seat].record(stream,events);
    }
  };
}
