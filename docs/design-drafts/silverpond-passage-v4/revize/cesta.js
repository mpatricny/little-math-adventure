// Author checkpoints only. Visiting one creates a new run. These keys do not
// prescribe an order of doors, flags or objectives in the playable world.
export const routeGroups=[
 ['Od Zyxovy lodi k hoře','S00 L00 R01 T01 F03 T02 F01 T03 F02'],
 ['Kamenohrad','K00 K01 K02 K03 K05'],
 ['Horní štoly','P00 P04 P01 P02 P03 P05 PX BX'],
 ['Po první jízdě','M00 P06']
].map(([label,ids])=>[label,ids.split(' ')]);
export const itinerary={
 S00:[['zacatek','Zyxova loď'],['pier','Molo Silverpondu']],
 L00:[['lake','Mapa větrů']],
 R01:[['landing','Přístaviště']],
 T01:[['ascent','Borový výstup'],['predvraty','Před vraty'],['vrata','První pavučina']],
 F03:[['gorge','Suchá soutěska'],['gorge-back','Zpět u ohně'],['fork','Odkopat zával']],
 T02:[['pass','Serpentiny'],['pass-back','Sestup s krumpáčem']],
 F01:[['gate','Před branou'],['return','Návrat s železem']],
 T03:[['ledge','Hornická římsa'],['bridge','Lávka a jeřáb']],
 F02:[['guardian','Hlídač žíly'],['mine','Těžba u žíly']],
 K00:[['K00','Velká terasa'],['K00-poukaz','Ke zbrojnici'],['K00-cech','Do cechu'],['K00-sachta','K výtahu'],['K00-naklad','S rudou do dílny'],['K00-spojky','Zpět ke schodům']],
 K01:[['K01','Hornická dílna'],['K01-spojky','Spojky a pojistka']],
 K02:[['K02','Zbrojnice']],K03:[['K03','Cech a katakomby']],
 K05:[['K05','Horní stanice výtahu'],['K05-naklad','Nahoru s rudou'],['K05-spojky','Dolů se spojkami']],
 P00:[['P00','Horní ochoz'],['P00-zadani','Od zvonu k otisku'],['P00-naklad','Na povrch s rudou'],['P00-spojky','Se spojkami'],['P00-zvon','První jízda']],
 P04:[['P04-obhlidka','Porucha u Bruma'],['P04','Seřídit brzdu'],['P04-zapojeni','S Brumem ke zvonu']],
 P01:[['P01','Zával nad tratí'],['P01-naklad','S nákladem ke zvonu'],['P01-zpet','Za otiskem']],
 P02:[['P02','Malá kaverna'],['P02-naklad','Do města přes lávku'],['P02-spojky','Přes lávku ke koleji']],
 P03:[['P03-obhlidka','Zlom na koleji'],['P03','Vozík a výhybka']],
 P05:[['P05','Štola modrých stop'],['P05-zpet','Návrat dělnic']],
 P06:[['P06','Netopýří hnízdo']],
 PX:[['PX','Výklenek dělnic'],['PX-zpet','Průvod ke koši']],
 BX:[['BX','Hnízdo královny']],M00:[['M00','Výstup v dolech']]
};
export const rooms=routeGroups.flatMap(([,ids])=>ids);
export const placeNames=Object.fromEntries(Object.values(itinerary).flat());
export const cityKeys=Object.keys(placeNames).filter(k=>/^[KPBM]/.test(k));
export const extras=routeGroups.slice(1).map(([label,ids])=>[label,ids.flatMap(id=>itinerary[id].map(([k])=>k))]);
export function runLink(key,pair=true,query=''){
 return 'Pruchod.html?start='+encodeURIComponent(key)+(pair?'&dva':'&solo')+(query?'&'+query:'')
}
export function localLink(address){
 return typeof address==='string'&&/^(?:(?:Revize|Pruchod)\.html\?|revize\/varianty\/[a-zA-Z0-9_/-]+\.html(?:\?|$))/.test(address);
}

// General previews inherit the current party. A comparison explicitly labelled
// for one, two or mixed levels must keep the seats specified by its author.
export function variantUrl({href,fixedParty},pair,base){
 if(!localLink(href))return null;
 const url=new URL(href,base);
 if(!fixedParty&&(url.searchParams.has('dva')||url.searchParams.has('solo'))){
  url.searchParams.delete('dva');url.searchParams.delete('solo');
  url.searchParams.set(pair?'dva':'solo','');
 }
 return url.href;
}
