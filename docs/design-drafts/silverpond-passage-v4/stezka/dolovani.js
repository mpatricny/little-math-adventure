import layout from './scenes.json' with {type:'json'};
// An impact belongs to the topmost piece only. Board attempts are booked by
// the shared game, not here. Strength is work on the vein, not extra answers.
export function impact({done,batch,total,turns},stroke){
 if(done>=total||!stroke?.correct)return;
 const left=Math.min(total-done,batch-(done%batch));
 const strength=Math.min(left,1+Number(stroke.quick===true));
 return {index:done,turns:turns+1,done:done+strength,hit:strength===left,owner:stroke.owner-1,
  quick:stroke.quick===true,strength};
}
export function shiftTime(hit,switching=true){
 // Wait for either the falling piece or the full crossover of the two teams.
 return switching?(hit?1.92:1.04):(hit?1.32:.44);
}


export function mountPanel(parent,open){
 const {x,y,width,depth}=layout.mine.board,host=document.createElement('div');
 host.style.cssText='position:absolute;left:'+x/12.8+'%;top:'+y/7.2+'%;width:'+width/12.8+'%;height:'+width/12.8+'%;z-index:'+depth+';filter:drop-shadow(0 8px 9px #0e101c55)';
 parent.append(host);
 const session=open(host);
 return {...session,dispose(){session.dispose();host.remove()}};
}
