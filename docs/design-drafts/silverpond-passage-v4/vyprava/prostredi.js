// Both reports share names and visit IDs, never rows, player IDs or storage.
// A visit matters here. The same forge makes a pick and later repairs the rail.
export const rooms={
 S00:'Molo v Silverpondu',L00:'Jezero',T01:'Kamenná vrata',T02:'Serpentiny',T03:'Most k žíle',
 K01:'Nová hlavice','K01-spojky':'Spojky a pojistka',P02:'Lávka k mláděti',P03:'Překladiště',
 P04:'Strojovna',BX:'Broučí rituál','P00-zvon':'U zvonu',P06:'Netopýří rituál'
};
const tasks={
 fish:['Světla na molu','S00'],wind:['Číselná plavba','L00'],web:['Pavučina','T01','BX','P06'],
 scales:['Váhy','T02'],bridge:['Most','T03'],stamp:['Kování','K01','K01-spojky'],
 blocks:['Kostky','P02'],joints:['Spojky','P03'],cart:['Vozík','P03'],brake:['Brzda','P04'],
 balance:['Protizávaží','P00-zvon']
};
export const labels=Object.fromEntries(Object.entries(tasks).map(([k,[label]])=>[k,label]));
export function knownTask(kind,room){
 return typeof kind==='string'&&Object.hasOwn(tasks,kind)&&tasks[kind].includes(room,1);
}
