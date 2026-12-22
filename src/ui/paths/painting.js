'use strict';
// Same light, expression timing and motion for Phaser and the offline review.
// Materials are injected so a preview design can never be loaded by accident.
globalThis.createPathPainting=(()=>{
 const W=1360,H=765,T=Math.PI*2;
 const tau=(t,p=0)=>Math.sin(t+p);
 const sat=x=>Math.max(0,Math.min(1,x));
 const smooth=x=>sat(x)**2*(3-2*sat(x));
 const GOLD=[255,155,48],ICE=[39,182,255],FIRE=[255,111,19],MINT=[43,250,231],WHITE=[255,235,156],VIOLET=[192,95,255];
 const canvas=(w=W,h=H)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const ctx=c=>c.getContext('2d',{alpha:true});
 const centered=(g,img,x,y,w)=>g.drawImage(img,x-w/2,y-w*img.height/img.width/2,w,w*img.height/img.width);
 function pixels(img){
   const work=canvas(img.width,img.height),g=ctx(work);
   g.drawImage(img,0,0);
   return g.getImageData(0,0,img.width,img.height).data;
 }
 // Bodové světlo. Nahoru míří +Y. V mapách z Flow míří +X doleva v červeném kanálu.
 // Barvu světla vyhodnotíme pro každou normálu. V čase měníme intenzitu jednotlivých zdrojů.
 function stamp(src,normal,depth,width,height,x,y,radius,hue,depthLight,group){
   const left=Math.max(0,Math.floor(x-radius)),top=Math.max(0,Math.floor(y-radius));
   const w=Math.min(width-left,Math.ceil(radius*2)),h=Math.min(height-top,Math.ceil(radius*2));
   const out=canvas(w,h),g=ctx(out),image=g.createImageData(w,h),dst=image.data;
   const inv=1/radius;
   for(let v=0;v<h;v++){
     const yy=v+top,ly=(yy-y)*inv;
     for(let u=0;u<w;u++){
       const xx=u+left,lx=(x-xx)*inv,dist=lx*lx+ly*ly;
       if(dist>1)continue;
       const i=(yy*width+xx)*4,j=(v*w+u)*4;
       if(src[i+3]===0)continue;
       const z=depth?depth[i]/255:.5;
       const lz=Math.max(.08,.31+(depthLight-z)*.5);
       const len=1/Math.sqrt(dist+lz*lz);
       const nx=1-normal[i]/127.5,ny=normal[i+1]/127.5-1,nz=normal[i+2]/127.5-1;
       const dot=Math.max(0,(nx*lx+ny*ly+nz*lz)*len);
       const gloss=Math.max(0,(nx*lx*len+ny*ly*len+nz*(1+lz*len))/Math.sqrt(2+2*lz*len));
       const ao=1/(1+Math.abs(z-depthLight)*1.5);
       const falloff=(1-dist)**2*ao;
       const spec=.34*Math.min(1,gloss)**18;
       for(let ch=0;ch<3;ch++){
         dst[j+ch]=hue[ch]*falloff*(spec+(.15+src[i+ch]/305)*(.10+.9*dot));
       }
       dst[j+3]=src[i+3];
     }
   }
   g.putImageData(image,0,0);
   return {out,left,top,group};
 }
 const common=[.5,.04,.09,ICE,.82,.29];
 // Normalizované středy bodových světel v každé čisté malbě. Rozsah se měří vůči výšce.
 const lightSet={
  '02-trenink':[[.643,.57,.24,GOLD,.63,.85,'lamp'],[.829,.57,.21,GOLD,.63,.85,'lamp']],
  '01-liska':[[.739,.593,.34,GOLD,.42,1.10,'gate'],[.606,.67,.22,ICE,.72,.44,'fox']],
  '06-cesta-k-cechu':[[.776,.52,.25,GOLD,.60,.59],[.19,.67,.23,ICE,.59,.63]],
  '07-cech-otevreny':[[.776,.615,.32,ICE,.5,1.06,'gate'],[.19,.67,.23,ICE,.62,.56]],
  '08-jen-liska':[[.686,.556,.32,GOLD,.50,1.15,'gate'],[.348,.417,.18,ICE,.58,.47]],
  '08-oboje':[[.686,.556,.32,GOLD,.46,1.2,'gate'],[.35,.517,.29,ICE,.51,1.18,'guild']],
  '07-katakomby':[[.843,.503,.40,GOLD,.49,1.1,'gate'],[.349,.352,.26,FIRE,.59,.89,'lamp'],[.97,.35,.20,FIRE,.59,.75,'lamp']],
  '12-zamek':[[.35,.350,.27,FIRE,.59,.95,'lamp'],[.97,.347,.22,FIRE,.60,.84,'lamp'],[.766,.434,.20,GOLD,.61,.74,'lamp'],[.933,.434,.20,GOLD,.61,.80,'lamp']],
  '06-zyx':[[.414,.386,.30,GOLD,.74,.87,'apple'],[.75,.464,.32,ICE,.63,1.03,'guild'],[.122,.45,.21,VIOLET,.74,.57]],
  '09-tezba':[[.707,.548,.31,GOLD,.53,1.22,'gate'],[.07,.62,.16,ICE,.40,.65],[.864,.636,.18,FIRE,.45,.86,'lamp']],
  '05-uroven':[[.74,.459,.37,GOLD,.54,1.02,'star'],[.6,.716,.23,ICE,.52,.55]],
  '10-hotovo':[[.074,.391,.35,FIRE,.51,1.12,'lamp'],[.925,.391,.35,FIRE,.51,1.12,'lamp'],[.50,.34,.33,GOLD,.48,.90,'star'],[.49,.62,.50,ICE,.55,.69,'fox']],
  '11-spolu':[[.659,.47,.30,GOLD,.76,1,'star'],[.664,.744,.23,[218,255,86],.67,.67]],
  '10b-les':[[.663,.433,.28,WHITE,.76,.98,'star'],[.667,.66,.29,ICE,.76,.48]],
  '10c-pod-hladinou':[[.665,.452,.30,MINT,.6,.87,'star'],[.712,.554,.20,VIOLET,.67,.89],[.633,.69,.34,ICE,.7,.65]],
  '10d-kamenohrad':[[.664,.441,.30,GOLD,.68,.94,'star'],[.675,.603,.19,VIOLET,.7,1.18],[.589,.705,.24,FIRE,.4,1.22,'lamp'],[.076,.36,.15,GOLD,.3,.85,'lamp'],[.919,.36,.15,GOLD,.3,.85,'lamp']],
  '10e-tezba':[[.667,.648,.32,GOLD,.46,1.55,'gate'],[.776,.59,.21,GOLD,.57,.73]],
  '10f-most':[[.657,.425,.30,GOLD,.74,.9,'star'],[.658,.74,.26,ICE,.53,.60]],
  '10g-lod':[[.623,.49,.28,GOLD,.71,.99,'star'],[.608,.694,.18,[231,254,112],.71,.7]],
  '10h-vodni-arena':[[.66,.434,.26,GOLD,.69,.98,'star'],[.619,.725,.31,ICE,.68,.91],[.716,.592,.19,VIOLET,.77,.62]]
 };
 const runes=[.302,.378,.452,.529,.606];
 const starAnchors={'11-spolu':[.662,.431],'10b-les':[.654,.415],'10c-pod-hladinou':[.663,.413],'10d-kamenohrad':[.658,.417],'10f-most':[.668,.408],'10g-lod':[.618,.419],'10h-vodni-arena':[.665,.407]};
 const gateAnchors={'01-liska':[.74,.56,.154],'07-cech-otevreny':[.774,.611,.113,ICE],'08-jen-liska':[.694,.51,.127],'08-oboje':[.694,.51,.127],'07-katakomby':[.846,.478,.151],'09-tezba':[.708,.521,.125],'10e-tezba':[.677,.65,.089]};
 const flicker=t=>.92+.046*tau(t*7)+.035*tau(t*10.4+.3)+.049*tau(t*5.2);
 function emission(type,t,art){
   switch(type){
     case 'lamp':return flicker(t);
     case 'star':return smooth((t-(art==='05-uroven'?.60:.16))/.32)*(.95+.06*tau(3.2*t));
     case 'gate':return smooth((t-(art==='08-oboje'?.65:.12))/.58)*(.95+.07*tau(3*t));
     case 'guild':return smooth((t-.05)/.43)*(.95+.07*tau(3.2*t));
     case 'apple':return .92+.11*tau(t*3);
     case 'fox':return .88+.10*tau(t*2.7);
     case 'rune':return smooth((t-.15)/.56);
     default:return .94+.06*tau(2.6*t);
   }
 }
 // The fifth stone on the closed road has an unlit engraving. Reuse its
 // centre for the dark portion of each rune, leaving the stone edges intact.
 function road(base,steps){
   if(steps>=4)return base;
   const picture=canvas(),g=ctx(picture);
   g.drawImage(base.albedo,0,0,W,H);
   const cx=Math.round(runes[4]*W),cy=Math.round(.667*H);
   for(let i=0;i<4;i++){
     if(steps>=i+1)continue;
     const x=Math.round(runes[i]*W);
     g.save();g.beginPath();g.ellipse(x,cy,30,30,0,0,T);g.clip();
     const h=Math.round(60-54*sat(steps-i));
     g.drawImage(base.albedo,cx-30,cy-30,60,h,x-30,cy-30,60,h);
     g.restore();
   }
   return {...base,albedo:picture};
 }
 function illuminate(entry,art,steps){
   const lights=lightSet[art].slice();
   if(art.startsWith('06-cesta')||art.startsWith('07-cech')){
     const count=Math.ceil(steps);
     runes.slice(0,count).forEach((x,i)=>lights.push([x,.674,.119,ICE,.63,1.1*sat(steps-i),i===count-1?'rune':'']));
   }
   if(!art.includes('katakomby')&&!art.includes('zamek')&&!art.includes('hotovo')&&!art.includes('zyx'))lights.push(common);
   const s=pixels(entry.albedo),n=pixels(entry.normals),d=pixels(entry.depth);
   return lights.map(([x,y,r,h,z,amount,group])=>({...stamp(s,n,d,W,H,x*W,y*H,r*H,h,z,group),amount}));
 }
 // Všechny světelné stopy kreslí samostatná průhledná plocha.
 function glow(g,x,y,w,h,rgb,alpha){
   if(alpha<=0)return;
   g.save();g.translate(x*W,y*H);g.scale(w*H,h*H);g.globalCompositeOperation='lighter';
   const f=g.createRadialGradient(0,0,0,0,0,1);
   for(const [at,p] of [[0,1],[.22,.72],[.58,.24],[1,0]])f.addColorStop(at,'rgba('+rgb.join(',')+','+sat(p*alpha)+')');
   g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore();
 }
 function spark(g,x,y,r,alpha,shade='#ffe59b'){
   if(alpha<.02)return;
   g.save();g.translate(x*W,y*H);g.globalAlpha=sat(alpha);g.fillStyle=shade;
   g.shadowBlur=r*1.1;g.shadowColor=shade;g.beginPath();g.moveTo(0,-r);
   g.quadraticCurveTo(.12*r,-r*.12,r*.74,0);g.quadraticCurveTo(.1*r,r*.12,0,r);
   g.quadraticCurveTo(-.12*r,.1*r,-r*.74,0);g.quadraticCurveTo(-.12*r,-.12*r,0,-r);
   g.fill();g.restore();
 }
 function scatter(g,t,x,y,rx,ry,num,k,shade='#ffd373'){
   for(let i=0;i<num;i++){
     const phase=(i*.618+t*(.16+.019*(i%7)))%1;
     const a=i*2.39,b=.35+.64*(.5+.5*tau(3.21*i));
     const px=x+rx*(Math.cos(a)*b+.025*tau(t*2+i)),py=y+ry*(.68*tau(a)-.64*phase+.20);
     spark(g,px,py,(i%5===1?9:4.7)*(.68+.32*tau(4*t+i)),k*Math.sin(phase*Math.PI)**2,shade);
   }
 }
 function beam(g,x,y,r,t,cold,k){
   if(k<=0)return;
   g.save();g.globalCompositeOperation='lighter';g.translate(x*W,y*H);
   const sh=cold?'64,192,255':'255,180,51';
   for(let i=0;i<15;i++){
     g.rotate(T/15+.006*tau(i*2.1+t));const rad=H*r*(.84+.16*tau(i*1.77+t*.86));
     const light=g.createLinearGradient(0,0,0,rad);
     light.addColorStop(0,'rgba('+sh+','+(.57*k)+')');light.addColorStop(1,'rgba('+sh+',0)');
     g.fillStyle=light;g.beginPath();g.moveTo(0,0);g.lineTo(-rad*.038,rad);g.lineTo(rad*.04,rad);g.closePath();g.fill();
   }
   g.restore();
 }
 function portal(g,t,x,y,r,c=GOLD,v=1){
   glow(g,x,y,.79*r,r,c,.67*v);glow(g,x,y+.015,.32*r,.62*r,c,.83*v);
   glow(g,x,y+.024,.21*r,.25*r,WHITE,.76*v);
   beam(g,x,y+.012,r*.98,t,c===ICE,v);
   glow(g,x,y+r*.98,.62*r,.14*r,c,.67*v);
   for(let i=0;i<4;i++)glow(g,x,y+r*(.295+i*.215),r*(.27+i*.049),.008,c,(.74-.09*i)*v);
   scatter(g,t,x,y+.02,r*.56,r,19,v,c===ICE?'#c2fffe':'#fff0a7');
 }
 function fire(g,t,x,y,h){
   const f=flicker(t+x);glow(g,x,y-.28*h,h*1.92,h*2.05,FIRE,.57*f);glow(g,x,y-.29*h,h*.64,h*.82,GOLD,.85*f);
   g.save();g.translate(x*W,y*H);g.scale(h*H,h*H);
   for(let i=0;i<3;i++){
     let w=.275-i*.069,v=(1-i*.246)*f,a=.15*tau(t*5+x*70+i*.76);
     g.fillStyle=['#ff9023','#ffdb39','#ffffd5'][i];g.beginPath();g.moveTo(0,.02);
     g.bezierCurveTo(-w*2,-.08,-w*.58+a,-.48*v,a,-v);
     g.bezierCurveTo(-a*.4,-.54*v,w*1.98,-.10,.10,.01);g.fill();
   }
   g.restore();scatter(g,t,x,y-h,.024,h,6,.87);
 }
 function bubble(g,t,x,y,rx,ry){
   g.save();
   for(let i=0;i<18;i++){
     // Keep the phase in [0,1) even for a frame just before the start.
     const phase=t*(.09+.02*(i%5))+i*.618;
     const u=phase-Math.floor(phase),size=Math.sin(Math.PI*u);
     if(size<=0)continue;
     const px=(x+rx*tau(i*4.5)+.004*tau(4*u+i*4))*W,py=(y+ry*(.5-u))*H;
     const r=(2.8+1.6*(i%6))*size;
     g.globalAlpha=size*.64;g.lineWidth=1.5;g.strokeStyle='#77e0ff';g.beginPath();g.arc(px,py,r,0,T);g.stroke();
     g.fillStyle='#edffff';g.beginPath();g.arc(px-r*.32,py-r*.35,r*.23,0,T);g.fill();
   }
   g.restore();
 }
 function extras(g,t,art,star,steps){
   const onset=emission('star',t,art),entrance=emission('gate',t,art);
   if(gateAnchors[art]){
     const [x,y,r,c]=gateAnchors[art];portal(g,t,x,y,r,c,entrance);
   }
   if(art==='08-oboje')portal(g,t,.35,.513,.126,ICE,emission('guild',t,art));
   if(art==='02-trenink'){
     for(const x of [.643,.829])glow(g,x,.563,.036,.063,GOLD,.99*flicker(t+x));
     glow(g,.737,.756,.166,.038,GOLD,.58);
   }
   if(art==='07-katakomby'||art==='12-zamek'){
     fire(g,t,.35,.34,.058);fire(g,t,.971,.338,.058);
     if(art==='12-zamek')for(const x of [.766,.933])glow(g,x,.434,.038,.071,GOLD,.82*flicker(t+x));
   }
   if(['01-liska','09-tezba','07-katakomby','08-oboje','08-jen-liska'].includes(art)){
     const x=art==='01-liska'?.58:art==='07-katakomby'?.731:art==='09-tezba'?.551:.584;
     scatter(g,t,x,.646,.077,.138,23,entrance);glow(g,x,.684,.076,.028,WHITE,.32);
   }
   if(art==='09-tezba')fire(g,t,.864,.659,.055);
   if(art==='06-zyx'){
     glow(g,.414,.391,.142,.133,GOLD,.28);glow(g,.744,.306,.118,.123,GOLD,.66);
     portal(g,t,.758,.467,.104,ICE,.94);glow(g,.413,.664,.111,.022,GOLD,.55);
     for(const x of [.325,.43])glow(g,x,.584,.03,.063,GOLD,.85*flicker(t));
     scatter(g,t,.412,.426,.084,.173,26,.76);scatter(g,t,.744,.343,.090,.145,25,.89);
     const phase=t%4;
     if(phase<1.6){
       const a=phase*T/1.6; spark(g,.415+.064*Math.cos(a),.39+.103*Math.sin(a),12,Math.sin(phase/1.6*Math.PI));
     }else{
       const u=(phase-1.6)/2.4;glow(g,.726+.02*tau(u*11),.663-.288*u,.071,.04,WHITE,.86*Math.sin(u*Math.PI));
     }
   }
   if(art.startsWith('06-cesta')||art.startsWith('07-cech')){
     const count=Math.ceil(steps);
     runes.slice(0,count).forEach((x,i)=>{
       const v=i===count-1?emission('rune',t,art)*sat(steps-i):1;
       glow(g,x,.667,.064,.076,ICE,.56*v);glow(g,x,.719,.068,.017,MINT,.65*v);
       spark(g,x+.016,.633,5.9,.76*v*(.5+.5*tau(t*2+i)),'#affcff');
     });
     glow(g,.773,.46,.115,.115,GOLD,.51);glow(g,.194,.668,.094,.084,GOLD,.3);
     scatter(g,t,.773,.455,.096,.12,18,.8);beam(g,.775,.47,.128,t,false,.71);
   }
   if(starAnchors[art]){
     const [x,y]=starAnchors[art];
     for(let i=-1;i<=1;i++){
       const k=smooth((t-.05-(i+1)*.11)/.34),dy=i===0?0:.038;
       const cx=x+.052*i,cy=y+dy+.012*(1-k)+.0023*tau(2*t+i);
       glow(g,cx,cy,.069,.069,GOLD,.54*k);g.save();g.globalAlpha=k;
       if(k>0)centered(g,star,cx*W,cy*H,(i===0?50:30)*(.76+.24*k));g.restore();
     }
     scatter(g,t,x,y+.132,.16,.149,31,onset);
     if(art==='10c-pod-hladinou'||art==='10h-vodni-arena'){
       bubble(g,t,.674,.61,.151,.407);glow(g,.67,.769,.23,.05,MINT,.31);
     }
     if(art==='10d-kamenohrad'){
       glow(g,.676,.604,.05,.05,VIOLET,.86);glow(g,.588,.702,.077,.057,FIRE,.94*flicker(t));
       scatter(g,t,.605,.68,.069,.089,13,.83,'#ffcb71');
       for(const x of [.077,.921])glow(g,x,.382,.087,.11,GOLD,.87*flicker(t));
     }
     if(art==='11-spolu'||art==='10g-lod'){
       glow(g,x,.742,.143,.025,GOLD,.57);glow(g,x,.65,.215,.21,[170,238,85],.14);
       scatter(g,t,x,.621,.192,.196,31,.91,'#5de9ff');
     }
   }
   if(art==='10e-tezba')scatter(g,t,.656,.573,.17,.22,31,.85);
   if(art==='10-hotovo'){
     fire(g,t,.074,.416,.083);fire(g,t,.925,.417,.086);
     glow(g,.5,.534,.43,.341,ICE,.305);beam(g,.501,.334,.27,t,true,.6);
     for(const x of [.191,.812])glow(g,x,.802,.210,.055,GOLD,.32*flicker(t+x));
     scatter(g,t,.5,.607,.267,.254,65,.93);
   }
 }
 // Z materiálu postavy se vybere vždy stejná buňka pro barvu i normálu.
 function figure(m,x,y,hue){
   const {albedo:a,normals:n}=m;
   const out=canvas(a.width,a.height),g=ctx(out);
   g.drawImage(n,0,0);g.globalCompositeOperation='destination-in';g.drawImage(a,0,0);
   const p=pixels(a),np=pixels(n),cols=a.width===1632?4:1,rows=cols===4?2:1;
   const w=a.width/cols,h=a.height/rows;
   const lit=canvas(a.width,a.height),lg=ctx(lit);
   for(let index=0;index<cols*rows;index++){
     const left=(index%cols)*w,top=Math.floor(index/cols)*h;
     const s=stamp(p,np,null,a.width,a.height,left+x*w,top+y*h,h*.96,hue,.72);
     lg.save();lg.beginPath();lg.rect(left,top,w,h);lg.clip();lg.drawImage(s.out,s.left,s.top);lg.restore();
   }
   return {a,lit,normal:out,w,h,cols};
 }
 function paintActor(g,actor,mode,frame,x,y,w,k){
   const h=w*actor.h/actor.w;
   const dx=Math.round(x*W-w/2),dy=Math.round(y*H-h/2);
   const blit=img=>g.drawImage(img,(frame%actor.cols)*actor.w,Math.floor(frame/actor.cols)*actor.h,actor.w,actor.h,dx,dy,w,h);
   g.save();
   if(mode==='normal')blit(actor.normal);
   else if(mode==='depth'){
     g.shadowColor='white';g.shadowBlur=0;g.shadowOffsetX=4096;g.translate(-4096,0);blit(actor.a);
   }else{
     if(mode!=='effects')blit(actor.a);
     if(mode!=='plain'){
       g.globalCompositeOperation='lighter';g.globalAlpha=sat(k);
       blit(actor.lit);
     }
   }
   g.restore();
 }
 const poseAt=t=>[.19,.33,.45,.56,.67,.785,.92].reduce((n,at)=>n+(t>=at?1:0),0);
 function characters(g,t,art,mode,actor,star){
   if(!actor||mode==='back')return;
   const hero=art==='05-uroven',fx=mode==='game'||mode==='effects';
   const v=emission('star',t,art),cx=hero?.743:.5,cy=(hero?.437:.305)+(fx?.006*tau(2.98*t):0);
   const frame=hero?poseAt(t):0;
   if(fx){
     const amount=hero?smooth((t-.44)/.41):1;
     glow(g,cx,cy,.184,.174,GOLD,.51*v);
     beam(g,cx,cy,hero?.128:.183,t,false,amount*.79);
     scatter(g,t,cx,cy,.117,.127,24,v);
   }
   if(mode==='game'||mode==='plain'){
     g.save();g.fillStyle=hero?'#090e2799':'#080824b0';
     g.filter='blur(6px)';g.beginPath();g.ellipse((hero?.625:.5)*W,(hero?.773:.661)*H,hero?86:135,hero?9:18,0,0,T);g.fill();g.restore();
   }
   if(hero)paintActor(g,actor,mode,frame,.628,.579,303,.44*v);
   else paintActor(g,actor,mode,0,.499,.563,293,.17+.05*tau(3.1*t));
   const width=hero?89:154,appear=hero?smooth((t-.49)/.29):1;
   if(appear>.01){
     const r=hero?appear*(1+.11*Math.exp(-((t-.78)**2)/.012)):1;
     const x=cx-(hero?.034*(1-appear):0),y=cy+(hero?.09*(1-appear):0);
     paintActor(g,star,mode,0,x,y,width*r,.3*v);
     if(fx)spark(g,x+.006,y-.056,14,.63+.35*tau(t*4.2),'#fffae2');
   }
   if(hero&&fx&&t>.68){
     const q=smooth((t-.68)/.65);
     for(let i=0;i<11;i++){
       let s=sat((t-.68-i*.035)/.76);
       spark(g,.743-.326*s,.438+.058*s-.078*Math.sin(Math.PI*s)-i*.0012,9*Math.sin(Math.PI*s),1-s*.8);
     }
     if(q<1)glow(g,.743-q*.326,.438+.058*q-.078*Math.sin(q*Math.PI),.052,.052,GOLD,.47);
   }
 }

 const podium={
   '11-spolu':[.67,.784], '10b-les':[.662,.782], '10c-pod-hladinou':[.663,.768],
   '10d-kamenohrad':[.666,.798], '10f-most':[.668,.727], '10g-lod':[.616,.766],
   '10h-vodni-arena':[.663,.77]
 };
 // A brief, silent thank-you, also readable on masked and armoured faces.
 function thanks(g,x,y,beat,small){
   const q=(beat-.42)/1.52;
   if(q<0||q>1)return;
   const a=smooth(q*5)*smooth((1-q)*4);
   const r=(small?11:15)*(1+.12*tau(14*q));
   g.save();g.translate(x*W+5*tau(6*q),Math.max(.454,y-.061*q)*H);
   g.rotate(-.16);g.scale(r,r);g.globalAlpha=a;
   g.shadowColor='#ff6861';g.shadowBlur=10;
   g.beginPath();g.moveTo(0,.92);g.bezierCurveTo(-1.85,-.37,-.67,-1.36,0,-.55);
   g.bezierCurveTo(.67,-1.36,1.85,-.37,0,.92);g.closePath();
   const pink=g.createLinearGradient(0,-.7,0,1);
   pink.addColorStop(0,'#ffb4a1');pink.addColorStop(.47,'#ff4a69');pink.addColorStop(1,'#c71a58');
   g.fillStyle=pink;g.fill();g.shadowBlur=0;g.strokeStyle='#ffeca7';g.lineWidth=.11;g.stroke();
   g.fillStyle='#fff5dc';g.beginPath();g.ellipse(-.51,-.39,.19,.095,-.64,0,7);g.fill();g.restore();
 }
 function company(g,t,mode,art,friends){
    const [x0,floor]=podium[art]||[.668,.774];
    const count=friends.length;
    const fx=mode==='game'||mode==='effects';
    const water=art==='10c-pod-hladinou'||art==='10h-vodni-arena';
    friends.forEach(({frames,rest,motion,anchor},index)=>{
      const x=anchor?.x??x0+(index-(count-1)/2)*(count===2?.124:.092);
      const ground=anchor?.y??floor;
      const elapsed=t+.43*index;
      const beat=elapsed%4.83, blink=beat>2.36&&beat<2.66||beat>2.78&&beat<2.91;
      const chuckle=beat>.38&&beat<.93;
      const frame=frames[Number(blink||chuckle)^rest]??frames[0];
      const float=water||motion==='swim'||motion==='wing';
      const drift=float?(motion==='wing'?7*tau(4.6*elapsed):9*tau(2.2*elapsed)):0;
      // Ballistic hop, anchored landing. Grounded giants only change expression.
      const hop=motion==='hop'?Math.max(0,1-((beat-.56)/.24)**2)*14:0;
      const maxW=anchor?.width??(count===1?258:count===2?174:141);
      const maxH=anchor?.height??Math.min(count===1?234:178,(ground-.464)*H);
      const w=Math.min(maxW,maxH*frame.w/frame.h),h=w*frame.h/frame.w;
      const foot=ground-(drift+hop+(float?13:0))/H;
      if(mode==='game'||mode==='plain'){
        g.save();
        const gradient=g.createRadialGradient(0,0,1,0,0,1+Math.min(w*.46,98));
        gradient.addColorStop(0,'rgba(6,14,30,.74)');gradient.addColorStop(1,'rgba(5,9,24,0)');
        g.translate(x*W,ground*H);g.scale(1,.17);g.fillStyle=gradient;
        g.fillRect(-120,-120,240,240);g.restore();
      }
      if(fx){
        glow(g,x,foot-h*.53/H,w/W*.73,h/H*.86,water?ICE:GOLD,.25);
        if(beat>.62&&beat<1.6){
          const q=(beat-.62)/.98;
          for(let k=0;k<6;k++){
            const angle=k*2.4;
            spark(g,x+w/W*.59*Math.cos(angle)*q,foot-h/H*(.2+.65*q)-.05*tau(angle),
              8*Math.sin(q*Math.PI),.9,'#ffefac');
          }
        }
      }
      paintActor(g,frame,mode,0,x,foot-h*.5/H,w,.17+.095*tau(2.8*elapsed));
      if(fx)thanks(g,x+Math.min(w/W*.43,count===1?.066:.029),foot-h/H-.012,beat,count>1);
    });
 }
 return async function create(surface,art,get,guests=[],progress=0){
   const [material,star,actor,wreath]=await Promise.all([
     get(art),get('hvezda').then(f=>figure(f,.66,.08,WHITE)),
     art==='05-uroven'?get('hrdinka').then(f=>figure(f,.87,.13,GOLD)):
       art==='10-hotovo'?get('liska').then(f=>figure(f,.39,-.08,WHITE)):null,
     art==='10-hotovo'?get('vavrin'):null
   ]);
   // A repeated member of a wave only needs its own animation phase.
   const poses=new Map();
   const friends=guests.map(({images,rest=0,motion,anchor})=>{
     if(!poses.has(images))poses.set(images,images.map(m=>figure(m,.27,.12,art==='10c-pod-hladinou'?MINT:WHITE)));
     return {rest,motion,anchor,frames:poses.get(images)};
   });
   const closed=art==='06-cesta-k-cechu';
   const steps=closed?Math.min(4.95,sat(progress/100)*5):5;
   // The fifth engraving is still dark on the closed source. Copy a lit
   // centre from the fourth only for the fraction already earned.
   let base=closed?road(material,steps):material;
   if(closed&&steps>4){
     const picture=canvas(),g=ctx(picture),y=Math.round(.667*H);
     const x=Math.round(runes[4]*W),h=Math.ceil((steps-4)*54);
     g.drawImage(material.albedo,0,0,W,H);
     g.beginPath();g.ellipse(x,y,30,30,0,0,T);g.clip();
     g.drawImage(material.albedo,Math.round(runes[3]*W)-30,y+27-h,60,h,x-30,y+27-h,60,h);
     base={...material,albedo:picture};
   }
   const current={base,art,screen:ctx(surface),lights:illuminate(base,art,steps),star,figure:actor,wreath};
 function draw(t,mode="game"){
   const {screen:g,base,art,lights,figure:actor,star,wreath}=current;
   const fx=mode==='game'||mode==='effects';
   if(mode==='effects'){g.fillStyle='#061426';g.fillRect(0,0,W,H)}
   else g.drawImage(mode==='normal'?base.normals:mode==='depth'?base.depth:base.albedo,0,0,W,H);
   if(fx){
     g.save();g.globalCompositeOperation='lighter';
     for(const a of lights){
       g.globalAlpha=sat(a.amount*emission(a.group,t,art));g.drawImage(a.out,a.left,a.top);
     }
     g.restore();extras(g,t,art,star.a,steps);
   }
   if(wreath&&(mode==='game'||mode==='plain'))g.drawImage(wreath.albedo,504,151);
   characters(g,t,art,mode,actor,star);
   if(friends.length && mode!=='back')company(g,t,mode,art,friends);
 }

   return draw;
 };
})();
