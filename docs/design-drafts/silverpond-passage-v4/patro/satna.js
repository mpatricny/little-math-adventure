// The same compact wardrobe that is mounted in the new-player preview.
// The party is the only mutable field. Remain in the current room, including a
// half-completed task or a full cart. The book never loads a real save.
import {saveLooks,sanitizeLook} from '../dvojice/crew.js';
import {prepareArmour} from '../dvojice/armour.js';
import {disposeActions,drills} from './pult.js';
export function changeLooks(root,g,s,signal,resume){
 const parent=root.querySelector('.liveWindow'),canvas=parent.querySelector('canvas');
 const originalScroll=parent.closest('dialog')?.scrollTop||0;
 const {x,y,width,height,depth}=g.host('wardrobeStage'),frame=document.createElement('iframe');
 const profile=g.looks.slice(0,s.pair?2:1);
 const players=profile.map((look,i)=>({name:i?'Měsíc':'Slunce',characterType:look.characterType,look}));
 frame.title='Vzhled výpravy';frame.className='roomWardrobe';
 Object.assign(frame.style,{visibility:'hidden',position:'absolute',background:'#0a1720',border:'none',left:(x-width/2)/12.8+'%',top:(y-height/2)/7.2+'%',width:width/12.8+'%',height:height/7.2+'%',zIndex:depth});
 frame.src='dvojice/Satna.html';
 canvas.inert=true;
 const bar=root.querySelector('.labToolbar'),footer=root.querySelector('.labFooter');
 bar.inert=footer.inert=true;
 let started=false,ended=false,updating=false;
 const timeout=setTimeout(cancel,16000);
 function remove(){
  clearTimeout(timeout);ended=true;
  window.removeEventListener('message',message);signal.removeEventListener('abort',remove);
  frame.remove();canvas.inert=bar.inert=footer.inert=false;
  const dialog=parent.closest('dialog');if(dialog)dialog.scrollTop=originalScroll;
 }
 function cancel(){if(ended)return;remove();resume();canvas.focus({preventScroll:true})}
 async function message(event){
  const data=event.data;
  if(ended||updating||event.source!==frame.contentWindow||event.origin!==location.origin||data?.version!==1)return;
  if(data.type==='dvojice:ready'&&!started){
   started=true;
   frame.contentWindow.postMessage({type:'dvojice:init',version:1,players},location.origin);
  }else if(started&&data.type==='dvojice:shown'){
   clearTimeout(timeout);frame.style.visibility='visible';frame.focus();
  }else if(started&&data.type==='dvojice:cancel')cancel();
  else if(started&&data.type==='dvojice:done'&&Array.isArray(data.players)&&data.players.length===players.length){
   const looks=data.players.map((v,i)=>sanitizeLook(v?.look,i));
   updating=true;
   try{
    await prepareArmour(looks,drills.includes(s.id));
    if(ended)return;
    for(const [i,look] of looks.entries()){
     g.crew.setLook(i,look);g.looks[i]=look;
    }
    disposeActions(g);
    saveLooks(looks);
   }finally{cancel()}
  }
 }
 signal.addEventListener('abort',remove,{once:true});
 window.addEventListener('message',message);
 frame.addEventListener('error',cancel,{once:true});
 parent.append(frame);
 return cancel;
}
