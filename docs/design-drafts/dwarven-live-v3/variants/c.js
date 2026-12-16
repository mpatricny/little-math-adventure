/* Kamenohrad C – městská svážnice. Všechny souřadnice jsou v logických px.
   Nápověda má vlastní miniaturní mechaniku, nikdy nemění skutečný program. */
export const notes = {
  build: [
    'Od hvězdy porovnej modrý plánek se stojícími pilíři. Každá tečka na kameni přidá jednu kostku. Kameny klepnutím zařaď nebo přetáhni, pak spusť jeřáb.',
    'Rozděl šest kostek podle výšek v plánku. Na hotovou patku patří hladký kámen. Klepnutím vyndáš kámen, tažením vyměníš dva.',
    'Raznice se obrátí kolem závěsu. Její tečky označují jen nové díly nad čtyřmi shodnými patkami. Hvězda ukáže začátek.',
    'Svážnici vidíš v plánu z protější strany. Po otočení odečti už stojící díly a doplň schody až ke kabině.',
    'Polovina plánu se zrcadlí přes střed. Započítej každou patku zvlášť, aby se obě křídla viaduktu po dostavbě shodovala.',
  ],
  rail: [
    'Jedna tečka přejede k dalšímu zlatému nýtu. Zařaď kameny jízdy a na rozcestí páku. Projeď pod krystalem a dovez ho do výtahu.',
    'Horní jezdec ukáže dvě a tři mezery ze značky 2. U spodní trojky přestav výhybku a dojeď s krystalem přesně pod hák horního jezdce.',
    'Obě páky fungují jen při zastavení u příslušného rozcestí. Vyber větev s krystalem a pak kolej k výtahu. Prázdný vozík kabinu nezvedne.',
  ],
}

const TAU = Math.PI * 2, ink = '#161429', gold = '#ffd36e', frost = '#a2f5ff'
const clamp = x => Math.max(0, Math.min(1, x))
const ease = x => (x = clamp(x), x * x * (3 - 2 * x))
const mix = (a,b,f) => a + (b-a)*f
const slide = (a,b,f) => [mix(a[0],b[0],f),mix(a[1],b[1],f)]
const sum = list => list.reduce((a,b) => a+b,0)
const centered = (n,step) => Array.from({length:n}, (_,i) => 640 + (i-(n-1)/2)*step)

function gradient(c,y,h,...colors) {
  const g = c.createLinearGradient(0,y,0,y+h)
  colors.forEach((value,i) => g.addColorStop(i/(colors.length-1),value))
  return g
}
function paint(c,fill,edge,w=2) {
  if (fill) { c.fillStyle = fill; c.fill() }
  if (edge) { c.strokeStyle = edge; c.lineWidth = w; c.stroke() }
}
function shape(c,pts,fill,edge,w) {
  c.beginPath()
  pts.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y))
  if (fill) c.closePath()
  paint(c,fill,edge,w)
}
function line(c,a,b,color,w) { shape(c,[a,b],null,color,w) }
function oval(c,x,y,rx,ry,col,edge,w) {
  c.beginPath(); c.ellipse(x,y,rx,ry,0,0,TAU); paint(c,col,edge,w)
}
function tile(c,x,y,w,h,r,fill,edge,border) {
  c.beginPath(); c.roundRect(x-w/2,y-h/2,w,h,r); paint(c,fill,edge,border)
}
function facet(c,x,y,w,h,k,fill,edge,border) {
  const l=x-w/2, r=x+w/2, t=y-h/2, b=y+h/2
  shape(c,[[l+k,t],[r-k,t],[r,t+k],[r,b-k],[r-k,b],[l+k,b],[l,b-k],[l,t+k]],fill,edge,border)
}
function metal(c,y,h) {
  return gradient(c,y-h/2,h,'#fff0ae','#edb352','#94522b','#51283c','#e49738')
}
function pin(c,x,y,r=6,lit=false) {
  oval(c,x,y,r,r,lit ? '#ffe99a' : metal(c,y,2*r),'#3a1c24',Math.max(1,r*.22))
  oval(c,x-r*.22,y-r*.36,r*.47,r*.3,lit ? '#fffddd' : '#ffe896')
}
function star(c,x,y,r,gem=false) {
  const n=gem ? 4 : 5
  const p = Array.from({length:2*n},(_,i) => {
    const a=TAU*i/(2*n), d=i%2 ? r*.5 : r
    return [x+Math.sin(a)*d,y-Math.cos(a)*d]
  })
  shape(c,p,gradient(c,y-r,r*2,...(gem ? ['#fff8ff','#f083ed','#743b9e'] : ['#ffffd3','#ffe263','#ec8729'])),ink,4)
  shape(c,p.map(([a,b]) => [mix(x,a,.84),mix(y,b,.84)]),null,gem?'#ffc9fa':'#ffffbc',1.8)
}
function badge(c,x,y,r,gem=false) {
  oval(c,x,y,r,r,metal(c,y,2*r),ink,3)
  oval(c,x,y,r-4,r-4,'#1f2747','#603228',2)
  star(c,x,y,.81*r,gem)
}
function board(c,x,y,w,h,k=16,col=['#415276','#223757','#142440','#0d1631']) {
  facet(c,x,y+5,w+5,h+4,k,'#311e31','#0e101d',4)
  facet(c,x,y,w,h,k,metal(c,y,h),'#301b22',3)
  facet(c,x,y-1,w-9,h-9,k-2,'#763f28','#ffca68',1.5)
  facet(c,x,y,w-18,h-17,k-4,gradient(c,y-h*.5,h,...col),'#150f22',3)
  facet(c,x,y,w-23,h-22,k-5,null,'#91acce70',1.5)
  for(const s of [-1,1]) for(const u of [-1,1]) pin(c,x+s*(w/2-k*.72),y+u*(h/2-k*.72),4)
}
function holes(c,x,y,n,size,color='#ffefb0') {
  const d=size*.18, r=size*(n===1?.139:.106)
  const pts = [[],[[0,0]],[[-1,1],[1,-1]],[[-1,1],[0,0],[1,-1]],[[-1,-1],[1,-1],[-1,1],[1,1]]][n]
  for(const [a,b] of pts) {
    const px=x+d*a, py=y+d*b
    oval(c,px,py+1,r+2,r+2,'#101427','#998a7d',1.3)
    oval(c,px,py,r-1,r-1,color)
    oval(c,px-r*.2,py-r*.3,.43*r,.35*r,'#ffffffbd')
  }
}
function lever(c,x,y,h,s=1) {
  const tip=[x+s*h*.28,y-h*.35]
  line(c,[x,y+h*.26],tip,ink,h*.22)
  line(c,[x,y+h*.26],tip,'#bc6b30',h*.14)
  line(c,[x-1,y+h*.26],[tip[0]-1,tip[1]],'#ffe0a2',h*.05)
  const r=h*.182
  oval(c,...tip,r,r,gradient(c,tip[1]-r,2*r,'#fff6b8','#ffa522','#ee4826','#701937'),ink,3)
  oval(c,tip[0]-3,tip[1]-r*.35,r*.44,r*.28,'#fff1c8')
  facet(c,x,y+h*.31,h*.8,h*.29,4,metal(c,y+h*.31,h*.29),ink,2.7)
  pin(c,x,y+h*.25,h*.13)
}
function key(c,x,y,v,size=84,style='normal',used=0) {
  const h=size*.9, active=style==='active', error=style==='error'
  const color=active ? '#fff6a2' : error ? '#ff8264' : style==='ok' ? '#6dffcb' : null
  const fill=error ? ['#b65546','#6f2b40','#47213a'] :
    active ? ['#43b0c1','#216692','#192d4c'] : ['#687b9b','#3e5073','#283758']
  facet(c,x,y+5,size,h,13,'#28182b',ink,4)
  facet(c,x,y,size,h,13,metal(c,y,h),color||'#412433',color?4:2)
  facet(c,x,y-2,size-10,h-10,11,gradient(c,y-h*.5,h,...fill),ink,2.3)
  facet(c,x,y-3,size-16,h-18,9,null,active ? '#fff3bb' : '#a9bdcdab',1.5)
  shape(c,[[x-size*.36,y-h*.2],[x-size*.27,y-h*.34],[x+size*.32,y-h*.34],[x-size*.05,y-h*.22]],'#c5e1fc26')
  if(v==='S') lever(c,x,y-1,size*.64)
  else {
    holes(c,x,y-2,v,size,color || '#ffeca5')
    if(used>0) for(let j=0;j<v;j++) oval(c,x+(j-(v-1)/2)*14,y+h*.36,4,3,j<used?'#fffbd9':'#293744')
  }
}
function runButton(c,x,y,run,ready,hot,press) {
  const r=run?55:44
  oval(c,x,y+6,r+2,r+2,ink,'#080e20',3)
  y+=press?4:hot?-4:0
  oval(c,x,y,r,r,metal(c,y,2*r),ink,3)
  oval(c,x,y,r-6,r-6,'#4e2f26','#ffe184',2)
  const colors=!ready ? ['#455975','#2b3759','#18203a'] :
    run ? ['#d4ff84','#64c24b','#0c7f5a','#07473e'] : ['#8ee1ff','#298db6','#184572']
  oval(c,x,y-2,r-10,r-10,gradient(c,y-r,2*r,...colors),'#0c182b',3)
  oval(c,x,y-2,r-14,r-14,null,hot?'#fffab4':'#e0ffcf8c',2)
  const face=ready?'#fffacf':'#93a3b8'
  if(run) shape(c,[[x-12,y-27],[x+24,y-2],[x-12,y+23]],face,ready?'#164135':ink,3)
  else {
    c.beginPath(); c.arc(x,y+3,14,-Math.PI*.56,Math.PI*.77)
    paint(c,null,face,7)
    shape(c,[[x-20,y-12],[x-2,y-24],[x,y-1]],face)
  }
}
function hand(c,x,y) {
  c.save(); c.translate(x,y); c.rotate(-.25)
  c.beginPath(); c.moveTo(-5,41)
  c.bezierCurveTo(-31,11,-17,9,-7,22)
  c.lineTo(-6,2); c.bezierCurveTo(-6,-8,6,-8,6,2); c.lineTo(6,13)
  c.bezierCurveTo(25,11,32,21,24,39); c.lineTo(21,46); c.lineTo(1,46); c.closePath()
  paint(c,gradient(c,0,43,'#fffdf2','#ffe5b6','#dc8f6f'),ink,3)
  tile(c,11,45,33,12,4,metal(c,45,12),ink,3)
  c.restore()
}

// A single editor serves both machines. Build sockets keep their coordinates;
// train commands form a compact, variable-length tape.
function workshop(api,game) {
  const {xs,train}=game, palette=train?[1,2,3,'S']:api.level?[1,2,3,0]:[1,2,3]
  const choices=centered(palette.length,132)
  const slots=xs.map(()=>null), locked=xs.map(()=>false), errors=new Set()
  const run=[1124,642], undo=[160,642], sy=517, py=643
  const history=[]
  let at=0, busy=false, won=false, held=null, pointer=[-1,-1], help=-.6, time=0, started=false
  const occupied=i=>slots[i]!=null
  const next=()=>slots.findIndex((v,i)=>!locked[i] && v==null)
  const ready=()=>train ? occupied(0) : next()===-1
  const controls = {
    slots,locked,errors,
    fail(x,y) {
      api.fail(x,y); busy=false; history.length=0
      at=train?next():slots.findIndex((_,i)=>errors.has(i))
    },
    win(x,y) { if(!won){ won=true; api.win(x,y) } },
  }
  function hit(x,y) {
    if(busy||won) return null
    if(Math.hypot(x-run[0],y-run[1])<=57 && ready()) return {id:'run'}
    if(Math.hypot(x-undo[0],y-undo[1])<=47 && (history.length||slots.some((_,i)=>!locked[i]&&occupied(i)))) return {id:'undo'}
    if(Math.abs(y-py)<=47) {
      const i=choices.findIndex(cx=>Math.abs(x-cx)<=51)
      if(i>=0) return {id:'palette',i,v:palette[i]}
    }
    if(Math.abs(y-sy)<=43) {
      const i=xs.findIndex(cx=>Math.abs(x-cx)<=45)
      if(i>=0 && !locked[i] && (!train||occupied(i)||i===next())) return {id:'slot',i,v:slots[i]}
    }
    return null
  }
  function down(x,y) {
    const h=hit(x,y)
    if(!h) return false
    held={...h,x,y}; pointer=[x,y]; help=99; started=true
    return true
  }
  function move(x,y) {
    pointer=[x,y]
    if(held && held.v!=null && Math.hypot(x-held.x,y-held.y)>9) held.drag=true
  }
  function up(x,y) {
    const h=held, end=hit(x,y)
    held=null; pointer=[x,y]
    if(!h || !end || (!h.drag && (h.id!==end.id||h.i!==end.i))) return
    if(h.id==='run') {
      errors.clear(); busy=true; at=-1; api.sound('switch'); game.start(controls); return
    }
    if(h.id==='slot' && h.v==null) { at=h.i; api.sound('tap'); return }
    const before=slots.slice()
    if(h.id==='undo') {
      if(history.length) slots.splice(0,xs.length,...history.pop())
      else slots[slots.findLastIndex((_,i)=>occupied(i)&&!locked[i])]=null
    } else if(h.id==='palette') {
      const i=h.drag?(end.id==='slot'?end.i:-1):at
      if(i<0) return
      slots[i]=h.v
    } else if(h.drag && end.id==='slot') {
      if(train) {
        slots.splice(h.i,1)
        slots.splice(Math.min(end.i,slots.indexOf(null)<0?slots.length:slots.indexOf(null)),0,h.v)
      } else [slots[h.i],slots[end.i]]=[slots[end.i],slots[h.i]]
    } else if(!h.drag || end.id==='palette') {
      slots[h.i]=null
      if(train) { slots.splice(h.i,1); slots.push(null) }
    } else return
    if(h.id!=='undo') { history.push(before); if(history.length>80) history.shift() }
    if(train) errors.clear()
    else before.forEach((v,i)=>{ if(v!==slots[i]) errors.delete(i) })
    at=next()
    if(!train && at===-1) at=slots.findIndex((v,i)=>errors.has(i)&&!locked[i])
    game.edit(controls); api.sound('stone')
  }
  function draw(c,t,dt) {
    c.save(); c.lineJoin='round'; c.lineCap='round'
    time=t; help+=dt
    if(busy&&!won) game.tick(dt,controls)
    const anim=api.reduced?0:t
    game.paint(c,anim,controls,dt)
    const [px,py0]=pointer
    const over=api.pointer?.x<0&&!held ? null : hit(px,py0)
    const hot=(id,i)=>over?.id===id && over.i===i
    const press=(id,i)=>hot(id,i)&&held?.id===id && held.i===i
    const midW=train?Math.max(550,(xs.length-1)*100+190):xs.at(-1)-xs[0]+204
    board(c,640,643,694,124,23)
    board(c,640,sy,midW,113,18)
    line(c,[xs[0]-41,sy],[xs.at(-1)+41,sy],'#745032',9)
    line(c,[xs[0]-41,sy-2],[xs.at(-1)+41,sy-2],'#fcc06b',2.2)
    badge(c,xs[0]-68,sy,21)
    if(!train) badge(c,xs.at(-1)+68,sy,20,true)
    xs.forEach((x,i)=>{
      const active=busy && game.index===i, hovered=hot('slot',i)
      if(train&&!occupied(i)&&i!==at) {
        pin(c,x,sy,6); return
      }
      const lift=press('slot',i)?3:hovered?-4:0
      facet(c,x,sy,90,83,12,'#0e1c35','#845d49',2)
      if(occupied(i) && !(held?.drag && held.id==='slot' && held.i===i)) {
        const color=errors.has(i)?'error':active||hovered?'active':locked[i]||won?'ok':'normal'
        if(active) api.glow(x,sy,75,gold,.5)
        key(c,x,sy+lift,slots[i],81,color,active?game.used:0)
      } else {
        const lit=hovered||i===at
        c.setLineDash([11,9])
        facet(c,x,sy,80,73,11,null,errors.has(i)?'#ff986b':lit?'#fff2a3':'#a3cbe3',lit?4:2.5)
        c.setLineDash([])
        if(lit) api.glow(x,sy,46,gold,.12+.12*(1+Math.sin(anim*4)))
      }
    })
    for(let i=0;i<choices.length;i++) {
      const x=choices[i], lit=hot('palette',i), lift=press('palette',i)?4:lit?-4:0
      if(busy) c.globalAlpha=.6
      key(c,x,py+lift,palette[i],96,lit?'active':'normal')
      c.globalAlpha=1
    }
    game.stock(c,anim,controls)
    if(ready()&&!busy) api.glow(...run,95,'#9bff66',.45+.13*Math.cos(anim*5))
    runButton(c,...run,true,ready()&&!busy,hot('run'),press('run'))
    runButton(c,...undo,false,!!hit(...undo),hot('undo'),press('undo'))
    if(!busy && help>=0 && help<5.4) {
      if(ready()) {
        if(help<2.5) hand(c,run[0]+8,run[1]+6+6*Math.cos(help*9))
      } else {
        const target=xs[Math.max(at,0)]
        const auto=!started
        if(!api.reduced || !auto) {
          const p=ease((help-.5)/1.1), x=mix((choices[0]+choices[1])/2,target,p), y=mix(py,sy,p)
          c.globalAlpha=clamp((2.3-help)/.6)*.86
          // A blank glove indicates the transfer. No answer is shown in a socket.
          hand(c,x+8,y+5)
          c.globalAlpha=1
          if(!auto && help>=2.2) game.demo(c,help-2.2,controls)
        } else api.glow(target,sy,57,gold,.26)
      }
    }
    if(held?.drag) key(c,px,py0-16,held.v,87,'active')
    c.restore()
  }
  return {
    draw,down,move,up,
    cancel(){ held=null; pointer=[-1,-1] },
    hint(){ if(!busy){ started=true; help=0 } },
    debug:()=>({program:slots.slice(),locked:locked.slice(),errors:[...errors],busy,won,time,...game.debug()}),
  }
}

// A pier consists of unoccluded oblique blocks. Its (x,y) is the centre
// of the foot, and the same projection is used in the material rack.
const H=49
function block(c,x,y,mode='new',scale=1) {
  c.save(); c.translate(x,y); c.scale(scale,scale)
  const base=mode==='base', bad=mode==='bad', ghost=mode==='ghost'
  const front=[[-52,-6],[13,9],[13,-40],[-52,-55]]
  const right=[[13,9],[52,-8],[52,-57],[13,-40]]
  const crown=[[-52,-55],[-14,-72],[52,-57],[13,-40]]
  if(ghost) {
    for(const f of [front,right,crown]) shape(c,f,'#69dfee22')
    c.setLineDash([6,5])
    for(const f of [front,right,crown]) shape(c,f,null,'#acffffc9',2)
    c.restore(); return
  }
  const palette=bad?['#ffcba3','#fd7860','#762a4e']:base?['#ddd4d0','#967f84','#574f66']:['#d7f0ff','#82aacc','#365079']
  const col=gradient(c,-60,70,...palette)
  shape(c,front,col,ink,3.8)
  shape(c,right,gradient(c,-58,66,palette[1],palette[2],'#262747'),ink,3.8)
  shape(c,crown,gradient(c,-72,32,'#fff2cd',palette[0],palette[1]),ink,3)
  shape(c,[[-45,-52],[9,-39],[9,2],[-47,-10]],null,palette[0],1.6)
  shape(c,[[18,-39],[47,-51],[47,-13],[18,1]],null,palette[1],1.5)
  shape(c,[[-48,-48],[-33,-45],[-39,-34],[-29,-31],[-40,-20],[-44,-15]],'#f6fbff20')
  shape(c,[[-23,-48],[-29,-37],[-20,-33],[-27,-23]],null,'#181e413d',1.8)
  shape(c,[[23,-28],[43,-46],[32,-30],[35,-26],[24,-18]],'#9cc9e425')
  line(c,[-49,-55],[13,-41],'#fff4d8',2.4)
  line(c,[15,-41],[50,-56],'#eefbff',1.7)
  if(scale>.48) {
    for(const [a,b] of [[-42,-15],[3,-31],[41,-20]]) pin(c,a,b,3.5)
  }
  c.restore()
}
function backdrop(c,api,t) {
  c.fillStyle=gradient(c,0,720,'#070e2200','#10173642','#0a112bbb','#080e21')
  c.fillRect(0,0,1280,720)
  for(const s of [-1,1]) {
    const x=640+s*594
    const dx=Math.sin(t*1.35+s)*6
    line(c,[x,-5],[x+dx,40],ink,6)
    api.glow(x+dx,56,108,'#ffb43e',.38+.06*Math.sin(t*3))
    api.sprite('lamp',x+dx,54,46,74,-dx/100)
  }
}
function pedestal(c,api,x,y,w) {
  facet(c,x,y+270,w-26,552,15,gradient(c,y,380,'#564a58','#29304d','#10192e'),ink,4)
  for(const s of [-1,1]) {
    const a=x+s*(w/2-34)
    tile(c,a,y+270,17,526,3,'#765042',ink,3)
    line(c,[a-5,y+21],[a-5,y+540],'#e7ac65',3)
    for(let i=1;i<=5;i++) pin(c,a,y+60*i,5)
  }
  // The purple banners on the lift towers hang behind all playable pieces.
  const pennant=[[x-53,y+26],[x+53,y+26],[x+43,y+231],[x,y+278],[x-43,y+231]]
  shape(c,pennant,gradient(c,y+25,243,'#321c36','#802d51','#48254c','#302046'),ink,6)
  shape(c,pennant.map(([a,b])=>[mix(x,a,.86),b-9]),null,'#ce834a',3)
  shape(c,[[x-25,y+168],[x,y+198],[x+25,y+168],[x,y+230]],metal(c,y+194,66),'#643443',2)
  api.sprite('cliff',x,y+w*.097,w,w*.33)
}
function rope(c,x,y,top=0) {
  line(c,[x,top],[x,y],ink,7)
  line(c,[x-1,top],[x-1,y],'#b77743',3.5)
  c.setLineDash([3,5]); line(c,[x,top],[x,y],'#ffd080',3); c.setLineDash([])
}
function hoist(c,api,x,y,t) {
  for(const d of [-22,22]) rope(c,x+d,y,131)
  facet(c,x,y,79,16,6,metal(c,y,16),ink,3)
  for(const d of [-1,1]) {
    const ax=x+d*37
    shape(c,[[ax-d*9,y],[ax+d*5,y],[ax+d*14,y+13],[ax+d*8,y+30],[ax+d*5,y+18],[ax-d*10,y+5]],metal(c,y+12,32),ink,2.4)
  }
  facet(c,x,135,112,29,8,metal(c,135,29),ink,4)
  for(const s of [-1,1]) api.sprite('cog',x+s*36,133,42,42,t)
  badge(c,x,135,20)
}
function axle(c,api,x,y,t) {
  for(const s of [-1,1]) {
    const a=[x+63*s,y+28], b=[x,y+97]
    line(c,a,b,ink,23); line(c,a,b,'#84472b',16)
    line(c,[a[0]-3,a[1]],[b[0]-3,b[1]],'#f7be64',3)
    pin(c,...a,10)
  }
  const cy=y+99
  oval(c,x,cy,51,51,'#241831',ink,5)
  oval(c,x,cy,50,50,null,'#b67a46',3)
  api.sprite('cog',x,cy,93,93,t*.22)
  pin(c,x,cy,8)
}
function approach(c,x,y,width) {
  const a=x-width/2, b=x+width/2
  facet(c,x,y+21,width+11,34,7,gradient(c,y,35,'#b58457','#6c463c','#392a34'),ink,3)
  for(const s of [-1,1]) {
    const px=x+s*(width/2-13)
    line(c,[px,y+26],[px-s*29,y+55],ink,15)
    line(c,[px,y+26],[px-s*29,y+55],'#ad7044',9)
    pin(c,px,y+26,6)
  }
  railSpan(c,[a,y],[b,y])
  for(let px=a+9;px<b;px+=24) pin(c,px,y+17,4)
}
function railSpan(c,[x,y],[a,b],active=true) {
  const edges=[[0,21,ink,15],[0,19,'#794631',10],[0,14,'#cd8554',3],[0,-3,ink,10],[0,-4,'#a2b3c9',5],[0,8,'#25192c',10],[0,7,'#adbeca',5],[0,6,active?'#ffeb96':'#d8efff',2]]
  for(const [dx,dy,col,w] of edges) line(c,[x+dx,y+dy],[a+dx,b+dy],col,w)
}
function cabin(c,api,x,y,h=183) {
  const w=h*.8
  for(const s of [-1,1]) rope(c,x+s*w*.31,y-h*.78)
  api.glow(x,y-h*.36,h*.77,'#ffc252',.38)
  api.sprite('cage',x,y-h*.37,w,h)
}
function cart(c,api,x,y,size,angle=0) {
  oval(c,x,y+3,size*.48,size*.08,'#090d1aad')
  api.sprite('cart',x,y-size*.34,size,size*.74,angle)
}
const plans=[
  {base:[0,1,2], dots:[3,3,3]},
  {base:[1,0,1,2], dots:[2,3,3,2]},
  {base:[1,1,1,1], dots:[1,3,2,0],flip:true,stamp:true},
  {base:[1,1,0,1], dots:[4,3,2,1],flip:true},
  {base:[1,0,2,1], dots:[3,2],mirror:true},
]
export function build(api) {
  const level=api.level, {base,dots,flip,mirror,stamp}=plans[level]
  const order=mirror?[...dots,...dots.slice().reverse()]:flip?dots.slice().reverse():dots
  const target=order.map((v,i)=>v+(stamp?base[i]:0))
  const xs=centered(base.length,base.length===3?212:166)
  const floor=xs.map(x=>435-(x-640)*.037)
  const rest=target.map((n,i)=>floor[i]-n*H-17)
  const track=[[208,rest[0]],...xs.map((x,i)=>[x,rest[i]]),[1083,rest.at(-1)]]
  const supply=sum(target)-sum(base), built=base.map(()=>0)
  let phase='idle', clock=0, head=307, from=head, idx=-1, used=0, intro=0, starved=-1
  const left=()=>supply-sum(built)
  const height=i=>base[i]+built[i]
  function enter(name) { clock=0; phase=name }
  function advance(g) {
    do idx++; while(idx<xs.length && g.locked[idx])
    if(idx===xs.length) {
      if(g.errors.size) {
        phase='check'; g.fail(xs[[...g.errors][0]],365)
      } else {
        api.sound('bell'); enter('connect')
      }
    } else {
      from=head; used=0; enter('move')
    }
  }
  function tick(dt,g) {
    clock+=dt
    if(phase==='move') {
      head=mix(from,xs[idx],ease(clock/.32))
      if(clock>=.32) enter('lower')
    } else if(phase==='lower' && clock>=.37) {
      if(used<g.slots[idx] && left()>0 && height(idx)<5) {
        built[idx]++; used++
        api.sound('hit'); api.burst(head,floor[idx]-height(idx)*H,'#ffd57f',8)
      }
      if(used===g.slots[idx] || left()===0 || height(idx)>=5) {
        if(used!==g.slots[idx] || height(idx)!==target[idx]) {
          g.errors.add(idx)
          if(used!==g.slots[idx] && !left()) starved=idx
        } else {
          g.locked[idx]=true; api.sound('stone')
        }
        enter('hold')
      } else clock=0
    } else if(phase==='hold' && clock>.16) advance(g)
    else if(phase==='connect' && clock>=.8) {
      api.sound('whoosh'); api.burst(640,291,gold,28); enter('cross')
    } else if(phase==='cross' && clock>=2.32) {
      phase='done'; api.burst(1083,rest.at(-1)-55,frost,24); g.win(1083,rest.at(-1)-69)
    }
  }
  function blueprint(c) {
    const p=ease((intro-.54)/1.32), sign=flip?2*p-1:1, span=xs.at(-1)-xs[0]+238
    c.save(); c.translate(640,57); c.rotate(-Math.atan(.037))
    board(c,0,0,span,79,14,['#277595','#1c4868','#152a56'])
    if(mirror||flip) {
      tile(c,0,0,14,81,4,metal(c,0,81),ink,2.4)
      pin(c,0,-28,5); pin(c,0,28,5)
    }
    function cell(x,v,f=1) {
      c.save(); c.globalAlpha=f
      facet(c,x,0,102,57,9,'#0e3052','#93cfe5',2)
      if(stamp) block(c,x-25,12,'base',.36)
      holes(c,x+(stamp?18:0),-1,v,74,'#bfffff')
      c.restore()
    }
    const show=flip ? clamp((Math.abs(sign)-.57)*4) : 1
    order.forEach((v,i)=>{
      const x=xs[i]-640
      if(mirror&&x>0) cell(x*mix(.7,1,p),v,p)
      else cell(x*sign,v,show)
    })
    for(const s of [-1,1]) badge(c,s*sign*(span/2-35),s*28*(1-Math.abs(sign)),22,s>0)
    c.restore()
  }
  function stock(c,t,g) {
    const cx=151, cy=520, empty=starved>=0
    board(c,cx,cy,239,92)
    const claim=phase==='idle'?sum(g.slots.map((v,i)=>g.locked[i]?0:v||0)):0
    for(let i=0;i<supply;i++) {
      const px=cx+(i-(supply-1)/2)*(supply===7?29:33)
      const reserved=i<left() && i>=left()-claim
      facet(c,px,cy,26,32,5,'#0b182c',empty?'#ff714f':reserved?gold:'#729bb1',1.4)
      if(i<left()) block(c,px,cy+9,'new',supply===7?.266:.302)
      if(reserved) line(c,[px-8,cy+21],[px+8,cy+21],gold,4)
    }
    if(empty) api.glow(cx,cy,91,'#ff8456',.35+.2*Math.cos(t*6))
  }
  function paintScene(c,t,g) {
    backdrop(c,api,t)
    const connected=['connect','cross','done'].includes(phase)
    const fit=phase==='connect'?ease(clock/.76):connected?1:0
    const l=rest[0], r=rest.at(-1)
    for(const [x,y] of [[94,l],[1194,r]]) {
      pedestal(c,api,x,y+2,354)
      axle(c,api,x,y,t)
    }
    cabin(c,api,1083,r+5,168)
    api.hero(82,l+4,115,1)
    api.sprite('dwarf',1212,r-51,92,111,0,true)
    api.sprite('cliff',638,499,862,282)
    for(const x of [236,1040]) {
      api.sprite('crystal',x,435,96,60)
      api.glow(x,432,51,'#48ceff',.33)
    }
    for(let i=0;i<xs.length;i++) {
      const x=xs[i], y=floor[i], top=rest[i], n=height(i)
      facet(c,x,y+11,128,22,6,metal(c,y+11,22),ink,3)
      if(g.errors.has(i)) api.glow(x,y-65,87,'#ff6251',.26+.1*Math.cos(t*5))
      for(let j=0;j<n;j++) block(c,x,y-j*H,j<base[i]?'base':j>=target[i]?'bad':'new')
      if(!connected) {
        const color=g.errors.has(i)?'#ff986b':frost
        if(level<=2||g.errors.has(i)) {
          for(let j=n;j<target[i];j++) block(c,x,y-j*H,'ghost')
        } else if(n<target[i]) {
          c.setLineDash([7,6])
          shape(c,[[x-52,y-n*H-7],[x-52,top+10],[x+52,top+10],[x+52,y-n*H-6]],null,color,2)
          c.setLineDash([])
        }
        const col=g.locked[i]?'#82ffca':color
        line(c,[x-63,top+9],[x+63,top+9],'#122541',8)
        line(c,[x-63,top+8],[x+63,top+8],col,4)
        for(const s of [-1,1]) pin(c,x+s*63,top+8,5,true)
        if(g.errors.has(i)&&n<target[i]) {
          const y0=y-n*H-26+Math.cos(t*5)*3
          shape(c,[[x-12,y0-7],[x-5,y0-7],[x-5,y0-19],[x+5,y0-19],[x+5,y0-7],[x+12,y0-7],[x,y0+5]],'#fff9cd',ink,2)
        }
      }
    }
    if(connected) {
      for(let i=1;i<track.length;i++) {
        const a=track[i-1], b=track[i], p=ease(fit*2-(i-1)/track.length)
        if(p>0) railSpan(c,a,slide(a,b,p))
      }
    } else {
      c.setLineDash([11,9])
      shape(c,track,null,'#cffaff88',3)
      c.setLineDash([])
    }
    approach(c,197,l,139); approach(c,1082,r,122)
    let x=phase==='cross'?mix(208,1083,ease(clock/2.3)):phase==='done'?1083:208
    const j=track.findIndex(([a])=>a>=x)
    const a=track[Math.max(0,j-1)], b=track[j], slope=(b[1]-a[1])/(b[0]-a[0]||1)
    const y=a[1]+(x-a[0])*slope
    for (const px of [192,1020]) rope(c,px,133)
    line(c,[192,136],[1020,136],ink,15)
    line(c,[192,134],[1020,134],'#bc783e',9)
    line(c,[192,131],[1020,131],'#ffc770',3)
    for (const px of [192,1020]) pin(c,px,134,10)
    blueprint(c)
    const feeding=phase==='lower'&&g.slots[idx]>used&&left()>0&&height(idx)<5
    const drop=feeding?ease(clock/.37):0
    const hook=feeding?mix(159,floor[idx]-height(idx)*H-78,drop):157
    if(feeding) block(c,head,hook+78,height(idx)>=target[idx]?'bad':'new')
    hoist(c,api,mix(head,307,fit),hook,phase==='move'?head*.03:0)
    cart(c,api,x,y+5,100,Math.atan(slope))
    api.fox(x,y-58,62,1)
  }
  return workshop(api,{
    xs,stock,tick,
    get index(){ return idx }, get used(){ return used },
    paint(c,t,g) {
      intro=api.reduced?3:t
      paintScene(c,t,g)
    },
    edit(g) {
      if(phase==='check') {
        built.forEach((_,i)=>{if(!g.locked[i]) built[i]=0})
        phase='idle'; starved=-1
      }
    },
    start(g) {
      idx=-1; starved=-1
      built.forEach((_,i)=>{if(!g.locked[i]) built[i]=0})
      advance(g)
    },
    demo(c,d) {
      c.save()
      c.globalAlpha=clamp((3.2-d)/.45)
      const x=160, y=549
      facet(c,x,520,215,68,11,'#122440')
      key(c,x-56,518,2,56,'active')
      for(let j=0;j<2;j++) {
        const p=ease((d-.18-j*.76)/.55)
        if(p>0) block(c,x+39,y-(1-p)*53-j*23,'new',.47)
      }
      c.restore()
    },
    debug:()=>({phase,base:base.slice(),built:built.slice(),reserve:left(),index:idx}),
  })
}

// x, y and the actual outgoing rails. The first rail is selected at rest.
// The high and low routes in the last trip rejoin before switch two.
const journeys=[
  {ore:3,end:5,cells:6, nodes:[
    [210,235,1],[361,280,2],[510,324,6,3],[681,222,4],[866,190,5],[1076,190],
    [681,387,7],[864,417],
  ]},
  {ore:5,end:7,cells:8, nodes:[
    [195,285,1],[317,281,2],[439,285,3],[561,304,8,4],[683,235,5],[805,234,6],[927,270,7],[1049,320],
    [683,370,9],[805,414,10],[933,412],
  ]},
  {ore:4,end:9,cells:11, nodes:[
    [184,248,1],[289,292,2],[394,337,10,3],[501,244,4],[608,194,5],[715,241,6],[822,337,13,7],
    [929,264,8],[1036,209,9],[1143,199],
    [501,401,11],[608,425,12],[715,402,6],[929,407,14],[1036,422],
  ]},
]
function jewel(c,x,y,w,empty=false,bad=false) {
  c.save(); c.translate(x,y); c.scale(w/50,w/50)
  const p=[[0,-31],[19,-13],[22,9],[0,30],[-22,9],[-19,-13]]
  if(empty) {
    shape(c,p,bad?'#732d37':'#261d47','#151124',9)
    c.setLineDash([6,5]); shape(c,[...p,p[0]],null,bad?'#ff8b67':'#ffcff7',4)
  } else {
    shape(c,p,gradient(c,-30,60,'#ffecff','#f06bff','#842af1','#361294'),ink,5)
    shape(c,p,null,'#ffc2ff',2.4)
    shape(c,[p[0],[-10,-10],[-8,10],p[3],[3,12],[6,-10]],'#ffdaffae')
    shape(c,[p[1],[6,-10],[3,12],p[2]],'#740aafbf')
    shape(c,[p[0],p[5],[-10,-10],[6,-10]],'#fff9ffb0')
    shape(c,[p[4],[-8,10],p[3]],'#b8a2ffb5')
    line(c,[-13,-11],[-3,-21],'#fff',3)
  }
  c.restore()
}
function trestle(c,x,y,w) {
  const foot=620
  for(const s of [-1,1]) {
    const a=[x+w*s,y+10], b=[x+w*1.6*s,foot]
    line(c,a,b,ink,18); line(c,a,b,'#734335',12)
    line(c,[a[0]-3,a[1]],[b[0]-3,b[1]],'#c87e45',3)
  }
  for(let j=0;y+103*j<foot;j++) {
    const top=y+103*j, r=w*(1+j*.12)
    for(const s of [-1,1]) {
      const a=[x+s*r,top+14], b=[x-s*(r+4),top+110]
      line(c,a,b,ink,12); line(c,a,b,'#81503a',8)
      line(c,[a[0],a[1]-2],[b[0],b[1]-2],'#be7442',1.8)
    }
    facet(c,x,top+12,2*r+24,15,4,metal(c,top+12,15),ink,2.4)
    pin(c,x-r,top+12,4); pin(c,x+r,top+12,4)
  }
}
function sleeper(c,x,y,r=1,used=false,on=false) {
  c.save(); c.translate(x,y); c.scale(r,r)
  shape(c,[[-25,27],[-7,-23],[21,-21],[10,28]],gradient(c,-23,54,'#ffcb74','#a44d25','#412336'),ink,3)
  line(c,[-21,23],[-6,-20],'#ffda82',3)
  line(c,[6,24],[17,-18],'#ad6937',2)
  oval(c,-4,12,17,17,metal(c,12,34),ink,3)
  oval(c,-4,12,12,12,on?'#fbffff':used?'#6affe9':'#ffde72','#643425',2.5)
  oval(c,-7,8,5,4,'#ffffdf')
  c.restore()
}
function stop(c,x,y) {
  for(const s of [-1,1]) line(c,[x+s*18,y],[x+s*18,y-38],ink,10)
  facet(c,x,y-29,66,25,5,gradient(c,y-43,27,'#f67849','#922e36'),ink,4)
  for(const s of [-1,0,1]) line(c,[x+17*s-5,y-23],[x+17*s+5,y-35],'#ffdc7f',6)
}
function points(c,origin,destination,f) {
  const [x,y]=origin, [a,b]=destination
  c.save()
  c.translate(x,y)
  c.rotate(Math.atan2(b-y,a-x))
  const length=Math.min(105,Math.hypot(a-x,b-y)*.77)
  const tip=mix(13,length,f), size=Math.min(1,f*2)
  line(c,[0,0],[tip-6,0],ink,14)
  line(c,[0,0],[tip-6,0],'#f79727',9)
  line(c,[0,-2],[tip-6,-2],'#ffe761',3)
  c.translate(tip,0); c.scale(size,size)
  shape(c,[[0,0],[-34,-20],[-26,0],[-34,20]],gradient(c,-20,40,'#fffbd9','#ffe34f','#f08420'),ink,4)
  shape(c,[[-25,-10],[-8,0],[-25,10]],null,'#fff5b4',2.6)
  c.restore()
}
function number(c,x,y,n) {
  oval(c,x,y,20,20,'#14223a',gold,3)
  c.font='bold 26px Georgia, serif'; c.fillStyle='#ffecac'
  c.textAlign='center'; c.textBaseline='middle'; c.fillText(n,x,y+1)
}
export function rail(api) {
  const {nodes,ore,end,cells}=journeys[api.level], tandem=api.level===1
  const xs=centered(cells,100), [gx,gy]=nodes[end], [ox,oy]=nodes[ore]
  const fork=i=>nodes[i].length===4, switches=nodes.map(()=>false)
  const path=[]
  let position, to, phase, time, sub, command, cargo, issue, raised, localTime=0, bypass
  function enter(name) { phase=name; time=0 }
  function reset() {
    position=0; to=-1; sub=0; command=0; cargo=false; issue=''; raised=0; bypass=null
    switches.fill(false); path.length=0; path.push(0)
    enter('idle')
  }
  reset()
  function next(i) { return nodes[i][switches[i]?3:2] }
  function refuse(g,reason) {
    issue=reason
    const badRoute=reason==='empty'||reason==='buffer'
    g.errors.add(badRoute&&bypass!=null?bypass:Math.min(command,g.slots.length-1))
    enter('error')
    const [x,y]=nodes[position]
    api.burst(x,y,'#ff8e4f',13); g.fail(x,y)
  }
  function read(g) {
    const v=g.slots[command]
    if(v==null) {
      if(position!==end) refuse(g,next(position)==null?'buffer':'short')
      else if(!cargo) refuse(g,'empty')
      else { enter('lift'); api.sound('bell') }
    } else if(v==='S') {
      if(!fork(position)) refuse(g,'lever')
      else { api.sound('switch'); enter('toggle') }
    } else {
      to=next(position)
      if(to==null) refuse(g,'buffer')
      else {
        if(fork(position)&&!switches[position]&&bypass==null) bypass=command
        enter('drive')
      }
    }
  }
  function step(g) {
    if(sub===g.slots[command]) { command++; sub=0 }
    enter('read')
  }
  function tick(dt,g) {
    time+=dt
    if(phase==='read' && time>=.16) read(g)
    else if(phase==='toggle' && time>=.47) {
      switches[position]=!switches[position]
      api.burst(nodes[position][0],nodes[position][1],'#ffed86',12)
      command++; enter('read')
    } else if(phase==='drive'&&time>=.375) {
      position=to; path.push(position); sub++; api.sound('tap')
      if(position===ore) { api.sound('whoosh'); enter('pickup') }
      else step(g)
    } else if(phase==='pickup'&&time>=.52) {
      cargo=true; api.sound('bell'); api.burst(ox,oy-63,'#ed85ff',17); step(g)
    } else if(phase==='lift') {
      raised=ease((time-.28)/1.14)
      if(time>=1.55) { enter('done'); g.win(gx,gy-136) }
    }
  }
  function overhead(c) {
    const a=439, l=122, y=86
    const p=localTime, movement=api.reduced?5:2*ease((p-.26)/.85)+3*ease((p-1.42)/1.2)
    const center=a+movement*l
    railSpan(c,[a-32,y],[gx+25,y])
    for(let i=0;i<6;i++) {
      const x=a+i*l
      sleeper(c,x,y,.74,i<movement)
      if([0,2,5].includes(i)) number(c,x+(i===5?84:0),y+49,2+i)
    }
    rope(c,center-21,y-17); rope(c,center+21,y-17)
    api.sprite('cog',center,y-25,68,68,movement*Math.PI)
    if(movement>=5) {
      const drop=gy-124-raised*75
      for(const s of [-1,1]) rope(c,gx+49*s,drop+18,y+16)
      facet(c,gx,drop+16,118,20,6,metal(c,drop+16,20),ink,3)
      pin(c,gx,drop+16,8)
      for(const s of [-1,1]) rope(c,gx+49*s,drop+124,drop+24)
      facet(c,gx,drop+134,119,15,4,metal(c,drop+134,15),ink,3)
    }
  }
  function paintScene(c,t,g,dt) {
    localTime+=dt
    backdrop(c,api,t)
    const [,sy]=nodes[0], lift=raised*(tandem?75:52)
    pedestal(c,api,72,sy+4,312)
    pedestal(c,api,1204,gy+10,256)
    api.hero(70,sy+3,105,1)
    if(api.level!==2) api.sprite('dwarf',1211,gy-42,80,100,0,true)
    else api.fox(1234,gy+8,68,-1)
    for(let i=1;i<nodes.length;i++) {
      if(i===end) continue
      if(api.level===2 && [3,4,5].includes(i)) continue
      trestle(c,nodes[i][0],nodes[i][1],28)
    }
    if(api.level===2) {
      for(const i of [3,4,5]) for(const s of [-1,1]) rope(c,nodes[i][0]+s*21,nodes[i][1]+3)
    }
    if(tandem) overhead(c)
    else cabin(c,api,gx,gy+8-lift,154)
    railSpan(c,[nodes[0][0]-60,sy],nodes[0])
    const edges=[]
    nodes.forEach(([x,y,...rest],i)=>rest.forEach(j=>edges.push([i,j])))
    edges.sort(([a,b],[d,e])=>nodes[a][1]+nodes[b][1]-nodes[d][1]-nodes[e][1])
    for(const [a,b] of edges) {
      const lit=path.some((v,i)=>v===a&&path[i+1]===b)
      railSpan(c,nodes[a],nodes[b],lit)
      if(lit) line(c,nodes[a],nodes[b],'#56ffd5',3.3)
    }
    for(const [a,b] of edges) {
      if(fork(a)) {
        const [x,y]=nodes[a], j=next(a)
        let f=j===b?1:0
        if(phase==='toggle'&&position===a) f=mix(f,1-f,ease(time/.46))
        if(f>0) points(c,[x,y],nodes[b],f)
      }
    }
    for(let i=0;i<nodes.length;i++) {
      const [x,y]=nodes[i]
      if(position===i||next(position)===i && issue==='short') api.glow(x,y+12,47,'#ffe085',.58)
      sleeper(c,x,y,1,path.includes(i),position===i)
      if(next(i)==null && i!==end) stop(c,x+30,y)
      if(fork(i)) {
        const val=switches[i]?-1:1, k=phase==='toggle'&&position===i?mix(val,-val,ease(time/.46)):val
        line(c,[x,y+20],[x,y+66],ink,12)
        line(c,[x,y+18],[x,y+66],gold,6)
        const z=issue==='lever'||position===i
        if(z) api.glow(x,y+72,58,'#ffb441',.57)
        oval(c,x,y+72,34,34,'#1c203c',z?'#fff793':'#ad6439',4)
        lever(c,x,y+72,49,k)
      }
    }
    if(tandem) {
      number(c,561,430,3); number(c,gx,gy+56,7)
    }
    if(position!==end) {
      api.glow(gx,gy-58,84,'#ee76ff',.26)
      jewel(c,gx,gy-56,48,true,issue==='empty')
    }
    const ratio=phase==='drive'?ease(time/.375):0
    const [x,y0]=phase==='drive'?slide(nodes[position],nodes[to],ratio):nodes[position]
    const y=y0-lift, x0=x+(issue&&!api.reduced?Math.sin(39*time)*6*clamp(1-time/.42):0)
    const cy=y-74
    const moving=phase==='drive'?Math.atan2(nodes[to][1]-nodes[position][1],nodes[to][0]-nodes[position][0]):0
    cart(c,api,x0,y+1,88,moving*Math.sin(Math.PI*ratio)*.57)
    if(!cargo && issue!=='empty') jewel(c,x0,cy,35,true)
    const grab=phase==='pickup'?ease(time/.52):cargo?1:0
    const cx=mix(ox,x0,grab), wy=mix(oy-90+Math.sin(t*2.7)*5,cy,grab)
    if(!cargo) {
      oval(c,ox,oy-44,29,6,'#7c3d95a0','#f4acff',2.5)
      const h=oy-36+Math.sin(t*4)*4
      shape(c,[[ox-11,h-1],[ox,h+11],[ox+11,h-1]],null,'#ffd9ff',5)
    }
    api.glow(cx,wy,62,'#ee77ff',.5+.13*Math.cos(t*4))
    jewel(c,cx,wy,mix(50,39,grab))
    if(issue) {
      if(issue==='lever') {
        key(c,x,y-136,'S',68,'error')
        line(c,[x-25,y-158],[x+25,y-114],ink,9)
        line(c,[x-25,y-158],[x+25,y-114],'#ff9673',6)
      } else if(issue==='buffer') {
        api.glow(x+24,y-25,87,'#ff6339',.48)
        stop(c,x+26,y)
      } else if(issue==='empty') {
        const p=(Math.cos(t*4)+1)*.5
        api.glow(gx,cy,75,'#ff7247',.23+p*.2)
        jewel(c,gx,cy,46,true,true)
        api.glow(ox,oy-90,85,'#ffc4ff',p*.45)
      }
    }
    c.fillStyle=gradient(c,429,109,'#0e173000','#080e22')
    c.fillRect(0,429,1280,291)
  }
  return workshop(api,{
    train:true,xs,tick,
    get index(){ return command },get used(){ return sub },
    start(){ reset(); enter('read') },
    edit(){if(phase==='error') reset()},
    paint:paintScene,
    stock(c,t) {
      api.glow(250,643,60,'#eb61fc',cargo?.43:.15)
      jewel(c,250,643,43,!cargo,issue==='empty')
    },
    demo(c,d) {
      c.save()
      c.globalAlpha=clamp((3.2-d)/.47)
      const x=261,y=34
      const k=ease((d-1)/.8)
      board(c,x,y+41,365,107)
      key(c,x-127,y+42,'S',68,'active')
      const a=[x-20,y+48], b=[x+140,y+16], v=[x+140,y+74]
      for(const to of [b,v]) {
        line(c,a,to,'#122037',11);line(c,a,to,'#acd5f6',5)
      }
      const z=slide(v,b,ease(d/.78))
      line(c,a,slide(a,z,.62),'#ffbf57',6)
      lever(c,x-64,y+55,43,1-2*ease(d/.78))
      cart(c,api,...slide(a,b,k),48)
      c.restore()
    },
    debug:()=>({phase,position,path:path.slice(),switches:switches.slice(),command,sub,cargo,issue}),
  })
}
