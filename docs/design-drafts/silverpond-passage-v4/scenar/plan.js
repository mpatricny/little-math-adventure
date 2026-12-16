import {trail} from './trail.js';

// Each key is a physical room. Different visits have their own stable ids,
// script, shot and feedback but never acquire another set of exits.
export const main=[
 'S00','L00',...Object.keys(trail),'T03','F02','F01-ruda',
 ...'K00 K01 K00-sachta K05'.split(' '),
 ...'P00 P04-obhlidka P00-zadani P01 P02 P03-obhlidka P02-naklad P01-naklad P00-naklad K05-naklad K00-naklad K01-spojky K00-spojky K05-spojky P00-spojky P01-zpet P02-spojky P03 P04 P05 PX BX PX-zpet P05-zpet P04-zapojeni P00-zvon'.split(' '),
 ...'M00 M01 M02 M03 P06 M04 M05 MA M06 M00-teplo'.split(' '),
 ...'N00 N01 N02 N03 N04 N05 N06 N00-svetlo G00'.split(' '),
 ...'D00 D01 D02 D03 D04 D05 D06 D07 D08'.split(' '),
 ...'D07-zpet D04-zpet K05-domu K00-domu F01-domu T02-domu F03-domu T01-domu R01-domu S00-domu Z00'.split(' ')
];
export const branches={
 K01:['K00-poukaz','K02','K00-cech','K03'],
 M03:['MX','M03-zpet'],
 'M00-teplo':['K05-slitina','K00-slitina','K01-slitina','K06','K01-zpatky','K00-zpatky','K05-niz'],
 N03:['NX','N03-zpet'],
 D06:['DX','D06-zpet']
};
export const roomsOf=id=>id.split('-')[0];
export const archive=[{id:'K04',name:'Noclehárna · vyřazeno',concept:'K04'},{id:'K00-krb',name:'Ke krbu · vyřazeno',concept:'K00'},
 {id:'P06-expres',name:'Zpátky kolem netopýrů · vyřazeno',concept:'P06'}];
export const trials=['P','M','N'].flatMap(letter=>[1,2,3,4,5,6].map(n=>letter+'0'+n));
export const acts=[
 ['Od jezera k městu','S00',21,70],
 ['Kamenohrad','K00',63,29],
 ['Horní štoly','P00',70,48],
 ['Opuštěné doly','M00',70,59],
 ['Síně měřičů','N00',70,71],
 ['Hlubina','D00',62,86],
 ['Cesta ke hvězdám','D07-zpet',11,80]
];
// Geographical plates. Boundary rooms are cross-links, not extra locations.
// Short labels are only used on the chart. The index always has the full names.
export const plates=[
 ['Lake','Stezka a město',[
 ['S00',100,342,'Silverpond'],['L00',100,215,'Jezero'],['R01',278,215,'Přístaviště'],['T01',455,215,'Kamenná vrata'],
 ['F03',628,215,'Soutěska'],['T02',628,88,'Reliéf a vlajky'],['F01',885,88,'Vysoká brána'],
 ['T03',628,376,'Oprava mostu'],['F02',885,376,'Žíla'],['Z00',100,459,'Zyxova loď'],['K00',885,215,'Terasa']
 ]],
 ['City','Město',[
 ['F01',101,98,'Vysoká brána'],['K00',403,250,'Velká terasa'],['K01',403,98,'Dílna'],['K06',679,98,'Brusírna'],
 ['K02',101,252,'Zbrojnice'],['K03',106,417,'Cech'],['K05',679,250,'Šachta'],
 ['P00',895,250,'Horní ochoz'],['M00',895,95,'Do dolů'],['N00',895,413,'Spodní ochoz'],['G00',678,415,'Předpolí']
 ]],
 ['Upper','Horní štoly',[
 ['K05',103,81,'Šachta'],['P00',103,232,'Horní ochoz'],['P01',134,411,'Zával'],['P02',366,411,'Kaverna'],
 ['P03',333,235,'Překladiště'],['P04',428,81,'Strojovna'],['P05',666,81,'Modré stopy'],
 ['PX',885,235,'Dělnice'],['BX',885,411,'Královna'],['M00',598,411,'Stanice']
 ]],
 ['Mines','Opuštěné doly',[
 ['P00',102,80,'Horní ochoz'],['M00',365,81,'Stanice'],['K05',103,216,'Šachta'],['M01',365,224,'Zával'],
 ['M02',365,404,'Pumpa'],['M03',526,404,'Měchy'],['MX',111,405,'Sklad slitiny'],['P06',691,404,'Netopýři'],['M04',856,404,'Hlídka'],
 ['M05',849,247,'Kovárna'],['MA',849,88,'Ochoz'],['M06',608,83,'Rozvodna'],['N00',608,233,'Spodní ochoz']
 ]],
 ['Lower','Síně měřičů',[
 ['M06',108,87,'Rozvodna'],['N00',338,87,'Spodní ochoz'],['K05',108,234,'Šachta'],['N01',338,231,'Stěna'],
 ['N02',338,405,'Schodiště'],['N03',591,405,'Hlídka'],['NX',112,405,'Sklad štítu'],['N04',853,405,'Optika'],
 ['N05',853,249,'Archiv'],['N06',853,87,'Uzel'],['G00',594,87,'Prastará brána'],['D00',594,231,'Práh předků']
 ]],
 ['Depth','Hlubina',[
 ['G00',106,82,'Prastará brána'],['D00',302,82,'Druhá deska'],['D01',498,82,'Tři řemesla'],['D02',693,82,'Schody'],
 ['D03',887,82,'Most předků'],['D04',887,242,'Kolej'],['D05',887,408,'Splaz'],['D06',669,408,'Jezírko'],
 ['DX',440,408,'Poklad'],['D07',669,242,'Předěl'],['D08',440,242,'Srdce hory'],['K05',106,242,'Šachta']
 ]]
];
// P06 keeps its original identifier for feedback and seals after moving below the lift.
export const region=id=>roomsOf(id)==='P06'?3:({I:0,K:1,P:2,M:3,N:4,G:4,D:5,B:2,Z:0,R:0,T:0,F:0,S:0,L:0})[id[0]];
export const shortcuts={
 'R01-S00':['R01','Převoz zdarma'], 'S00-Z00':['S00-domu','K lodi s krystalem'],
 'F03-T03':['F03-zaval','Krumpáč a zával'], 'F01-F02':['F02','Servisní stezka po těžbě'],
 'F01-K00':['F01-ruda','Po dodání železa'], 'K01-K06':['M05','Slitina ze skladu a nástroj z kovárny'],
 'P01-P02':['P01','Uvolnit červené lanko a odtěžit zával'],
 'P03-P04':['P03','Dvě spojky, pojistka a převoz čelistí'], 'P04-P05':['P04','Brum ukáže modré stopy po zkoušce brzdy'],
 'P05-PX':['P05','Uvolnit dělnici a odkrýt průlez'], 'BX-PX':['PX','Následovat roháče ke královně'],
 'M00-P00':['P00-zvon','Vyvážit koš a zazvonit'], 'K05-M00':['M00','Kabina po první návštěvě'],
 'M03-P06':['M03','Zprovoznit měchy a následovat mládě'], 'M04-P06':['P06','Zaměřit první ozvěnu'],
 'M00-M03':['M03','Servisní lávka'], 'M00-M06':['M06','Opravený rozvod'], 'M03-MX':['M03','Lampa a lávka'],
 'M00-N00':['M06','Opravený rozvod'], 'K05-N00':['M06','Další patro'], 'N00-N03':['N03','Schody zpět'],
 'N00-N06':['N06','Po spuštění světel'], 'N03-NX':['N03','Za policí'],
 'G00-N00':['N06','K předpolí'], 'G00-K05':['G00','Výtah před bránu'], 'D00-G00':['G00','18 pečetí a tři nástroje'],
 'D07-D08':['D06','Po třetím měření'], 'D04-K05':['D04','Poslední stanice'], 'D04-D07':['D07','Rychlá plošina'], 'D06-DX':['D06','Čočka a lampa']
};
export const edge=(a,b)=>[a,b].sort().join('-');
export function makeBook(raw){
 const rooms={};
 for(const line of raw.trim().split(/\r?\n/).slice(1)){
  const [act,id,name,neighbors,enemy,battle,work,puzzle,action]=line.split('\t');
  rooms[id]={id,act,name,neighbors:neighbors.split(','),enemy:+battle?enemy:null,battle:+battle,work:+work,puzzle:puzzle==='–'?null:puzzle,action};
 }
 const events={};
 function add(id,key,prev,next,branch=null){
  const area=roomsOf(id);
  const act=acts.reduce((a,[,start],i)=>key>=main.indexOf(start)?i:a,0);
  events[id]={id,area,key,act,prev,next,branch,side:branches[id]?.[0],name:rooms[area].name};
 }
 main.forEach((id,i)=>add(id,i,main[i-1],main[i+1]));
 for(const [from,seq] of Object.entries(branches))seq.forEach((id,i)=>add(id,main.indexOf(from),seq[i-1]||from,seq[i+1]||events[from].next,from));
 return {rooms,events};
}
