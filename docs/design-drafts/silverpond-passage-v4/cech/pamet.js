// Deliberately separate from any saved game. Only this in-memory store is
// reachable by the copy of the game bundled into the chapter workbook.
const slots=new Map();
let active=null;
export const SaveSystem=Object.freeze({
 getActiveSlot:()=>active,
 setActiveSlot:n=>{active=n},
 save:(n,player,mathStats)=>{slots.set(n,structuredClone({player,mathStats}));return true},
 readSnapshot:n=>structuredClone(slots.get(n)),
 load:n=>structuredClone(slots.get(n)),
});
