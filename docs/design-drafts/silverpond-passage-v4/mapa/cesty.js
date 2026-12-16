import {main,edge,shortcuts,roomsOf,trials} from '../scenar/plan.js';
import layout from './scenes.json' with {type:'json'};
export {layout};
const errands={
 F01:'F02','T02-dolu':'F02','F03-zpet':'T03','F03-zaval':'T03',F02:'F01',
 K00:'K01','K00-poukaz':'K02','K00-cech':'K03','K00-sachta':'K05',
 P01:'P02','P02-naklad':'K01','P01-naklad':'K01','P01-zpet':'P03','P02-spojky':'P03','P03-obhlidka':'K01','P00-naklad':'K01','K05-naklad':'K01','K00-naklad':'K01',
 'K01-spojky':'P03','K00-spojky':'P03','K05-spojky':'P03','P00-spojky':'P03',
 'P04-obhlidka':'P01',P04:'P05',P05:'PX',BX:'P04','PX-zpet':'P04','P05-zpet':'P04','P00-zvon':'M00',M06:'M00','M00-teplo':'N00','K05-niz':'N00',
 'N00-svetlo':'G00','D06-zpet':'D08',D06:'D08',D08:'K05','D07-zpet':'K05','D04-zpet':'K05',
 'K05-domu':'K00','K00-domu':'R01','F01-domu':'R01','T02-domu':'R01','F03-domu':'R01','T01-domu':'R01','R01-domu':'S00','S00-domu':'Z00'
};
export function objective(e){
 return errands[e.id]||(e.next?roomsOf(e.next):null);
}
// Bookmarks are a reproducible snapshot of the itinerary, not an implicit
// grant of progress in another branch. Real players can pass the actual set.
export function completed(e,events){
 const flags=new Set(main.slice(0,e.key+1));
 if(e.branch){
  for(const entry of Object.values(events)){
   if(entry.branch===e.branch)flags.add(entry.id);
   if(entry.id===e.id)break;
  }
  if(e.branch==='M00-teplo')flags.add('MX');
 }
 return flags;
}
export const engineReady=flags=>['P04','BX','P04-zapojeni'].every(id=>flags.has(id));
export const liftReady=flags=>engineReady(flags)&&flags.has('P00-zvon');
export function lock(key,flags){
 if(layout.lifts.includes(key)&&!liftReady(flags))return !flags.has('P04')?'Brum musí vyzkoušet brzdu':!flags.has('BX')?'Královna musí svolat dělnice':!engineReady(flags)?'Sejít s Brumem ke zvonu':'Vyvážit koš a zazvonit';
 const gates={
  'N00-N01':['N00','Najít stopu černého skla'],'N01-N02':['N01','Uvolnit stěnu'],'N02-N03':['N02','Dostavět schody'],
  'N03-N04':['N03','Přinést misku'],'N04-N05':['N04','Rozlišit dva tepy'],'N05-N06':['N05','Vyzvednout archivní sklo'],
  'D00-D01':['D00','Spojit díly mapy'],'D01-D02':['D01','Zvednout čtyři stupně'],'D02-D03':['D02','Najít kotvy'],
  'D03-D04':['D03','Dokončit most'],'D04-D05':['D04','Přivolat výtah'],
  'D05-D06':['D05','Uvolnit splaz'],'D06-D07':['D06','Zaměřit třetí ozvěnu'],
  'M01-M02':['M01','Odkrýt měděný pás a těsnění'],'M02-M03':['M02','Spustit čerpadlo a najít lampu'],'M04-M05':['M04','Uvolnit strážcovu ruku'],'M05-MA':['M05','Vykovat hrot'],'M06-MA':['MA','Otočit ventilem k domům']};
 const gate=gates[key];if(gate&&!flags.has(gate[0]))return gate[1];
 if(key==='P02-P03'&&!flags.has('P02'))return 'Doplnit lávku k čelistem';
 if(key==='K01-K06'&&(!flags.has('MX')||!flags.has('M05')))return 'Slitina ze skladu a nástroj z kovárny';
 if(key==='P03-P04'&&!flags.has('P03'))return flags.has('K01-spojky')?'Upevnit spojky a převézt čelisti':'Na zlomenou kolej patří dvě spojky';
 if(key==='P00-P01'&&!flags.has('P04-obhlidka'))return 'Zjistit u Bruma, co je třeba přivézt';
 if(key==='P00-P01'&&!flags.has('K01'))return 'Pevná hlavice z dílny';
 if(key==='D00-G00'&&!trials.every(id=>flags.has(id)))return 'Všech osmnáct pečetí';
 const rule=shortcuts[key];
 if(rule&&!flags.has(rule[0]))return rule[1];
 return null;
}
export function track(rooms,start,goal,flags){
 if(!goal||!rooms[start]||!rooms[goal])return [];
 const seen=new Set([start]),paths=[[start]];
 for(const path of paths){
  const here=path.at(-1);
  if(here===goal)return path;
  for(const to of rooms[here].neighbors){
   if(seen.has(to)||lock(edge(here,to),flags))continue;
   seen.add(to);paths.push([...path,to]);
  }
 }
 return [];
}
export function journey(rooms,events,id,selection,progress){
 const e=events[id],flags=progress||completed(e,events);
 const target=selection===undefined?objective(e):selection;
 // A visible obstruction can be the next action. Never grant passage for the forecast.
 const forecast=flags.has('F01')&&!flags.has('F03-zaval')?new Set([...flags,'F03-zaval']):flags;
 const path=track(rooms,e.area,target,forecast);
 const obstacles=path.slice(1).map((b,i)=>edge(path[i],b)).filter(k=>lock(k,flags));
 return {here:e.area,target,flags,path,obstacles};
}
export function graph(rooms){
 const links=[];
 for(const a in rooms)for(const b of rooms[a].neighbors){
  if(a>=b)continue;
  const key=edge(a,b),lift=layout.lifts.includes(key);
  const [x,y]=layout.rooms[a],[X,Y]=layout.rooms[b];
  const shaft=layout.elements.find(e=>e.id==='shaft').x;
  const points=[[x,y],...(lift?[[shaft,y],[shaft,Y]]:layout.waypoints[key]||[]),[X,Y]];
  links.push({key,a,b,points,lift});
 }
 return links;
}
