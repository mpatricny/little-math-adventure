import {W,H,halo} from '../../../../../src/ui/pythia/scenery';
import seats from '../../../../../src/ui/pythia/landings.json';

// The actors stand on the existing left and right ritual seats. Keep each
// atlas cell square, including the margin authored for the bat's wing tips.
export function drawHabitat(ctx,art,bank,color,t,charge,view,still){
 if(art.circle){
  // The resident moves aside to let the fireflies link the four floor
  // inlays. Both figures keep their feet on the edge of the same ring.
  ctx.save();ctx.scale(W/1280,W/1280);
  for(const [a,im,dir,light] of [[art.hive.left,art.visitor,1,'#ae84fb'],[art.hive.right,art.BX,-1,color]]){
   const [x,y,w]=a,h=w*im.height/im.width;
   ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
   halo(ctx,0,-h/2,h*1.12,light,.16+.31*charge);
   ctx.drawImage(im,-w/2,-h,w,h);ctx.restore();
  }
  ctx.restore();return;
 }
 const zoom=W/1600/.986;
 ctx.save();
 ctx.translate(W/2-(800+view.dx*1600)*zoom,H/2-(450+view.dy*900)*zoom);
 ctx.scale(zoom,zoom);
 const resident=art[art.room],bat=art.room==='P06';
 const [x,y,size]=seats.pet_porcupine2.spot;
 const [left,ground,h]=seats.pet_demon.spot;
 const w=art.visitor.width*h/art.visitor.height;
 halo(ctx,left,ground-h*.45,h,'#ae84fb',.14+.24*charge);
 ctx.drawImage(art.visitor,left-w/2,ground-h,w,h);
 ctx.translate(x,y);
 ctx.scale(-1,1);
 halo(ctx,0,-size*.4,size,color,.14+.24*charge);
 if(bat){
  const cell=resident.width/4;
  const frame=still?0:[0,1,2,3,2,1][Math.floor(t*8)%6];
  const y=still?0:Math.sin(t*4)*10;
  ctx.drawImage(resident,frame*cell,0,cell,cell,-size/2,y-size,size,size);
 }else{
  const high=resident.height*size/resident.width;
  ctx.drawImage(resident,-size/2,-high,size,high);
 }
 ctx.restore();
}
