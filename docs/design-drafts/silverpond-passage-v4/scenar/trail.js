// The book and the playable ascent consume the same outward and return legs.
export const trail = {
 R01:'landing', T01:'ascent', F03:'gorge', T02:'pass', F01:'gate',
 'T02-dolu':'pass-back', 'F03-zpet':'gorge-back', 'F03-zaval':'fork'
};
export const shots=Object.values(trail);
export const baseRoom=id=>id.replace(/-back$/,'');
