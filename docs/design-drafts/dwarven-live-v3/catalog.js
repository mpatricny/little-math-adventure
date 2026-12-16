export const families = {
 build:{label:"Tečkové plány", icon:"block", count:5, titles:{a:"Most přes propast", b:"Runová kovárna", c:"Městský viadukt"}},
 rail:{label:"Důlní dráha", icon:"cart", count:3, titles:{a:"Krápníková trať", b:"Koleje slévárny", c:"Vysoká svážnice"}},
 walk:{label:"Volná chůze", icon:"lamp", count:1, titles:{a:"Horní ochoz", b:"Opuštěná stanice"}}
};
export const rooms=Object.entries(families).flatMap(([kind,f])=>Object.keys(f.titles).flatMap(letter=>Array.from({length:f.count},(_,i)=>({id:letter+'-'+kind+'-'+(i+1),name:f.titles[letter]+(kind==='walk'?'':' · '+(i+1)),concept:kind}))));
export const parseRoute = id => {
 if(!rooms.some(r=>r.id===id))id='a-build-1';
 const [letter,kind,n]=id.split('-');
 return {letter,kind,level:+n-1,id};
};
