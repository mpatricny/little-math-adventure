// Load Phaser only while the child is in the observatory. The isolated,
// opaque-origin frame cannot access the book, the comments or game saves.
export function openChamber(canvas,host,args,signal,fx,done){
 const frame=document.createElement('iframe'),parent=canvas.parentElement;
 frame.title=args.mode==='practice'?'Procvičení':args.mode==='lesson'?'Lekce lišky':'Cechovní zkouška';
 frame.className='guildRoom';frame.setAttribute('sandbox','allow-scripts');
 const {x,y,width,height,depth}=host;
 frame.style.cssText='position:absolute;border:0;background:#100c1e;left:'+100*(x-width/2)/1280+
  '%;top:'+100*(y-height/2)/720+'%;width:'+100*width/1280+'%;height:'+100*height/720+'%;z-index:'+depth;
 const params=new URLSearchParams(location.search);
 frame.src='Cech.html'+(params.has('kontrola')?'?kontrola':'');
 let ended=false,started=false,leaveTimer;
 const remove=()=>{
  ended=true;clearTimeout(timer);clearTimeout(leaveTimer);
  window.removeEventListener('message',onMessage);
  signal.removeEventListener('abort',remove);frame.remove();canvas.removeAttribute('aria-hidden');
 };
 function close(result,error){
  if(ended)return;
  remove();canvas.focus({preventScroll:true});
  if(error){
   const msg=parent.closest('.authorLab').querySelector('[data-guild-state]');
   if(msg){msg.dataset.error='true';msg.textContent='Katakomby se nenačetly. Zkontroluj Cech.html vedle souboru Scenar.html.'}
  }
  done(result);
 }
 function onMessage(ev){
  if(ended||ev.origin!=='null'||ev.source!==frame.contentWindow||ev.data?.channel!=='cech-v1')return;
  const {type,key,state}=ev.data;
  if(type==='ready'&&!started){
   started=true;
   // This opaque frame has no serializable origin. The destination is
   // exclusively the iframe just created above, with an anonymous sample.
   frame.contentWindow.postMessage({channel:'cech-v1',type:'go',...args},'*');
  }else if(type==='open'&&started){
   clearTimeout(timer);frame.focus();
  }else if(type==='sound'&&started){
   fx(key==='math.correct'?'ozvena':key==='math.retry'?'kamen':'odil',.13)
  }else if(type==='exit'&&started){
   close(state?.previous?.player&&state?.next&&Array.isArray(state.next.completed)?state:undefined)
  }
 }
 const timer=setTimeout(()=>close(null,true),22000);
 signal.addEventListener('abort',remove,{once:true});
 window.addEventListener('message',onMessage);
 frame.addEventListener('error',()=>close(null,true),{once:true});
 canvas.setAttribute('aria-hidden','true');
 parent.append(frame);
 return ()=>{
  if(ended||leaveTimer)return;
  if(!started){close();return}
  // Preserve the last committed lesson even with the outside back button.
  frame.contentWindow.postMessage({channel:'cech-v1',type:'leave'},'*');
  leaveTimer=setTimeout(()=>close(),1500);
 }
}
