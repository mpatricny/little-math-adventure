import {readProgress,writeProgress} from './zaznam.js';

// Only inspecting the forest seal gives the crew this clue. A direct jump
// starts without it. Pruchod isolates the flag per run via readProgress.
const key=duo=>'vystup5.'+(duo?'dva.':'')+'stopa-u-lesa';
export const sealKnown=duo=>readProgress(key(duo),false)===true;
export const rememberSeal=(duo,known)=>{
 if(sealKnown(duo)!==known)writeProgress(key(duo),known);
};

// Leave the original recordings intact. The boundaries below fall inside the
// pauses between sentences in both the knight's and the girl's recordings.
const cues={
 't01.1-v2':{until:1.48},
 'f02.2':{until:1.13}
};
export function clueTake(take,duo){
 const range=cues[take.id];
 if(!range||sealKnown(duo))return take;
 const at=take.text.search(/[!.?]\s/);
 if(at<0)return take;
 const text=range.from?take.text.slice(at+1).trim():take.text.slice(0,at+1);
 return {...take,text,range};
}
