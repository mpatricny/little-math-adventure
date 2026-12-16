// A room is kept separate from the action (e.g. the fox can act in any battle).
// Never assume that the length, order or identity of encounters is fixed.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

import {places} from './board-context.js';
export {places,boardPlace} from './board-context.js';
export const kindOf=r=>r.context.startsWith('battle')?'battle':r.context;
export const proof=all=>createHash('sha256').update(JSON.stringify(all.map(r=>
  [r.i,r.sequenceIndex,r.timestamp,r.context,r.problemKey,r.responseTimeMs,r.correct,r.assisted]
))).digest('hex');

export function episodes(data, assignments){
  const blocks=[];
  assert.equal(assignments.length,data.all.length);
  for(const [j,row] of data.all.entries()){
    const item=assignments[j];
    if(!item){blocks.push(null);continue}
    const {id,visit}=item;
    assert(Object.hasOwn(places,id)&&places[id].kind===kindOf(row),'Místnost neodpovídá druhu příkladu.');
    let block=blocks.at(-1);
    if(block?.id!==id||block.visit!==visit){
      block={...places[id],id,visit,start:j+1,rows:[]};
      blocks.push(block);
    }
    block.rows.push(row);
    block.end=j+1;
    row.location=block.label;
    row.room=block.room;
  }
  return blocks.filter(Boolean);
}

// Imported annotations are private and pinned to one specific ordered history.
// A later playtest may include restarts, shorter battles and different exercises.
export function reconstruct(data, note){
  assert(note?.version===1&&note.proof===proof(data.all),'Tato rekonstrukce patří k jinému seznamu odpovědí.');
  const assignments=[];
  for(const [visit,{id,end}] of note.sections.entries()){
    assert(Number.isSafeInteger(end)&&end>assignments.length&&end<=data.all.length,'Neplatná hranice střetu.');
    while(assignments.length<end)assignments.push({id,visit});
  }
  const blocks=episodes(data,assignments);
  const windows=note.puzzles.map(({after,title,description,comment})=>{
    const a=data.all[after-1],b=data.all[after];
    assert([a,b].every(Boolean)&&blocks.some(e=>e.end===after),'Chybí časový bod.');
    if(comment)assert(Date.parse(comment)>a.timestamp&&Date.parse(comment)<b.timestamp);
    return {title,description,comment:comment&&Date.parse(comment),a,b,after};
  });
  return Object.assign(data,{blocks,windows,bridge:note.bridge===true,source:'reconstruction'});
}
