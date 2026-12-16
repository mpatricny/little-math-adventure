export const families={
 journey:{label:'Cesta',icon:'boat',titles:['Molo Silverpondu','Mapa větrů','Přístaviště','Borový výstup','Suchá soutěska','Serpentiny','Vysoká brána','Zával u ohniště','Hornická římsa','Most přes propast','Strážce žíly','Těžba železa','Návrat k bráně','Kamenohrad']},
 cubes:{label:'Krychle',icon:'block',titles:['Nákladní zdviž','Pohled shora','Tři přenosy','Chybějící plán','Poslední překlad']},
 forge:{label:'Kovárna',icon:'hot',titles:['Ozubení','Obrácený otisk','Dvojitý razník']},
 rails:{label:'Vozíky',icon:'cart',titles:['Slepá kolej','Dvě výhybky','Předání nákladu','Jedna kolej']},
 lift:{label:'Výtah',icon:'bell',titles:['Horní ochoz','Opuštěná stanice']}
};
export const storyIDs=['pier','lake','landing','ascent','gorge','pass','gate','fork','ledge','bridge','guardian','mine','return','city'];
const icons=['cottage','skiff','crab','pine','ram0','stairs','portal','pick','bee0','block','beetle','ore','doors','lamp'];
export const rooms=Object.entries(families).flatMap(([group,f])=>f.titles.map((name,i)=>{
 const story=group==='journey',id=story?storyIDs[i]:group+'-'+(i+1);
 const kind=id==='lake'?'lake':id==='bridge'?'cubes':group;
 return {group,kind,level:story&&kind!==group?0:i,order:i,id,name,icon:story?icons[i]:f.icon,concept:group};
}));
export const lookup=id=>rooms.find(r=>r.id===id)||rooms[0];
export const groupRooms=group=>rooms.filter(r=>r.group===group);
