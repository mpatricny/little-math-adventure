// Camera plan shared by the two upper galleries. The visible paving ends
// at the upper edge of the battle dock. Move the rear line down by the
// requested fraction of that visible space, never by a fraction of the HUD.
export function galleryBands(floor,height=720){
 const {tracks,hud,fraction,ceiling,lanternBottom,wall,roofShare}=floor;
 const drop=Math.round((hud-tracks)*(1-fraction));
 const roof=Math.round(drop*roofShare);
 return [[0,ceiling,0,ceiling+roof],
  [ceiling,lanternBottom,ceiling+roof,lanternBottom+roof],
  [lanternBottom,wall,lanternBottom+roof,wall+drop],
  [wall,height-drop,wall+drop,height]];
}

export function paintBattleGallery(g,key,quiet){
 const {gallery:floor,battleLights}=g.builder.room;
 const c=g.c,base=g.host('floor'),plate=g.getAsset(key);
 const left=base.x-base.width/2,top=base.y-base.height/2;
 // Keep the actual floor grain, rail profile, fixtures and lantern shapes.
 // Only bare rock above the installation grows into the recovered space.
 for(const [a,b,u,v] of galleryBands(floor,base.height)){
  c.drawImage(plate,0,a*plate.height/base.height,plate.width,(b-a)*plate.height/base.height,
   left,top+u,base.width,v-u);
 }
 const shade=c.createLinearGradient(0,top,0,top+base.height);
 shade.addColorStop(0,'#02091c91');shade.addColorStop(.4,'#1c1c324b');
 shade.addColorStop(.68,'#12132917');shade.addColorStop(1,'#0a0a19ba');
 c.fillStyle=shade;c.fillRect(left,top,base.width,base.height);
 for(const [x,y,r=120,color='#ffc471']of battleLights){
  const light=quiet?.17:.17+.025*Math.sin(g.t*4.4+x)+.017*Math.cos(g.t*7);
  g.light(x,y,r,color,light);g.light(x,y,35,color,light*1.6);
 }
 if(quiet)return;
 c.save();
 for(const [x,y,r]of floor.grains)for(let i=0;i<15;i++){
  const t=(g.t*(.024+i%3*.009)+i*.931+x)%1;
  c.globalAlpha=.27*Math.sin(t*Math.PI);
  g.dot(x+.71*r*Math.cos(i*13.8+t*4)-t*64,y+232*t,.74+i%3*.36,'#ffdea4');
 }
 c.restore();
}
