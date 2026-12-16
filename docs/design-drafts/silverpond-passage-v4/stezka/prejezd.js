// Cross-document transitions preserve the current review, the two maths
// profiles and the chosen fight. Never forward a preview's teleport options.
export function routeLink(destination,from=''){
 const next=new URL(destination,location.href);
 const current=new URLSearchParams(location.search);
 for(const key of ['boj','obor','obor2','uroven','uroven2']){
  const value=current.get(key);
  if(key==='boj'?value==='hra':key.startsWith('obor')?['10','20'].includes(value):['1','2','3'].includes(value))next.searchParams.set(key,value);
 }
 if(from)next.searchParams.set('od',from);
 return next.href;
}
