// One rescued, trained fox in the authoring sample. Its owner is a seat in
// this walk and a practice band, never a game slot or a child's real name.
export const firstBonus=1;
export const bandOf=(s,i)=>(s.options.players?.[i]||s.options).band;
export const recordKey=(s,i)=>i+'-'+bandOf(s,i);
export const pupil=(s,i)=>s.trip.schoolhouse?.[recordKey(s,i)];
