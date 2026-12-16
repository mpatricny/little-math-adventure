// Track numbers refer to the audio album, not to the unrelated room IDs.
// The marked rooms keep the same music from the threshold to the exit.
const circleRooms=new Set(['T01','BX','P06','N06','D06']);
export const circleRoom=id=>circleRooms.has(id);

// A web can also appear as a single round in an otherwise unrelated room.
export function roomCue({id,world,boards,task,r,done,ring,e}){
 if(boards?.ritual||circleRoom(id)||circleRoom(e?.area))return 15;
 if(boards?.fighting)return 5;
 const working=(!world||world.mode==='task')&&!done;
 if(working&&(r?.kind==='number_web'||task?.kind==='number_web'))return 15;
 if(id==='P00-zvon'&&ring!=null)return 16;
 const area=e?.area??id;
 if(area[0]==='Z')return 10;
 if(working&&['K01','K01-spojky','P02','P03','P04'].includes(id))return 13;
 if(area[0]==='K')return 12;
 if(area[0]==='M'||area[0]==='P'||area==='BX')return 14;
 return 17;
}

export function approachCue(phase,mining,visit){
 // The portrait handoff and moving gate are part of the same lesson.
 if(circleRoom(visit)||['zoom','lock','partner','gear','lift'].includes(phase))return 15;
 if(!mining&&(phase==='duel'||phase==='hit'||phase==='reply'))return 5;
 return 11;
}
