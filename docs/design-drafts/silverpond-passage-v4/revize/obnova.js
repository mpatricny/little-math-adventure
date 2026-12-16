// Author preview only. A failed board must not silently return the party
// to the map. Only a deliberate retry or skip can dismiss this checkpoint.
export function recoverable(open,options){
 const {host,onExit,onEvent}=options;
 const titles=({mine:['Těžba se přerušila','Přeskočit těžbu'],shop:['Obchod se nenačetl','Zpět'],guild:['Cech se nenačetl','Zpět'],ritual:['Rituál se přerušil','Přeskočit rituál'],seal:['Směna se přerušila','Zpět']})[options.activity]||['Souboj přerušen','Přeskočit boj'];
 let panel,board,last,closed=false,paused=false;
 const remove=()=>{panel?.remove();panel=null};
 function exit(result){
  if(closed)return;
  board=null;
  if(result.outcome!=='error'){closed=true;remove();onExit?.(result);return}
  last=result;
  const {reason='board',owner,answers,correct,stats,phase}=result;
  onEvent?.({type:'state',phase:'retry',reason,owner,answers,correct,stats,where:phase});
  panel=document.createElement('div');panel.className='practiceBoard authorRecovery';panel.setAttribute('role','alert');
  panel.style.cssText='position:absolute;inset:0;display:grid;align-content:center;justify-items:center;gap:12px;background:#06131dd9;color:#fff4dc;z-index:10;font:600 clamp(14px,2.1vw,22px) Georgia,serif';
  const notice=document.createElement('span');
  notice.textContent=titles[0];
  panel.append(notice);
  for(const [label,action]of [['Zkusit znovu',retry],[titles[1],skip]]){
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.style.cssText='min-height:44px;min-width:170px;font:inherit;color:#ffe4a3;background:#183345;border:1px solid #ad8b54;border-radius:8px;cursor:pointer;padding:9px 16px';
   b.onclick=()=>{if(!paused&&!closed)action()};
   panel.append(b);
  }
  host.append(panel);
  if(!paused)panel.querySelector('button').focus({preventScroll:true});
 }
 function retry(){
  if(closed||board)return;
  remove();
  onEvent?.({type:'state',phase:'boot',answers:0,correct:0});
  try{board=open({...options,owner:options.nextOwner?.()??options.owner,onExit:exit});if(paused)board?.pause(true)}
  catch{exit({outcome:'error',reason:'init-error',answers:0,correct:0})}
 }
 function skip(){
  if(closed)return false;
  if(board)return board.skip();
  if(!last)return false;
  exit({...last,outcome:'skipped'});return true;
 }
 retry();
 return {skip,finish:()=>board?.finish?.(),next:owner=>board?.next?.(owner),pause(v){paused=!!v;if(panel)panel.inert=paused;board?.pause(v)},dispose(){closed=true;remove();board?.dispose();board=null}};
}
