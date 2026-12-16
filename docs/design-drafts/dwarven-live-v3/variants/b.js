// Měděná kovárna. All interactions, animation and effects run on the lab clock.
export const notes = {
  build: [
    'Vlevo je vzor, vpravo již vyražené důlky. Pod každý sloupec vložte kámen s tolika tečkami, kolik ještě chybí, a spusťte buchar.',
    'Jeden pás je hotový už předem. Zasuňte pod něj hladký kámen, aby ho buchar přeskočil.',
    'Raznice se překlopí kolem svislého čepu. Sledujte hvězdu na jejím okraji, klepnutím můžete otočení zopakovat.',
    'Schody jsou na rubu raznice. Srovnejte hvězdy a do programu zahrňte jen nové údery.',
    'Zrcadlo doplní druhé křídlo mostu. Porovnejte obě poloviny se čtyřmi rozpracovanými pásy.'
  ],
  rail: [
    'Každá tečka posune vozík o jednu mezeru. Zastavte na rozcestí, použijte kámen s pákou a dojeďte přesně na hvězdu.',
    'Horní jezdec ukáže svou jízdu od dvojky. Dolní vozík vyjíždí ze trojky, po přehození výhybky musí oba háky lícovat.',
    'Přehoďte obě výhybky, cestou naberte krystal a dopravte ho do výtahu. Kameny lze přetahovat mezi lůžky, klepnutím lze jeden vyjmout.'
  ]
}

const TAU = Math.PI * 2
const gold = ['#fff6b8', '#ffbf54', '#ad4b21', '#f89739', '#7a3122']
const steel = ['#c5dae0', '#65748a', '#2b354b', '#15182b']
const blue = ['#557dad', '#2a4d77', '#152845', '#091328']
const brass = ['#542720', '#ffb452', '#ffe6a4', '#b95a28', '#793325', '#e79642']
const edge = '#261521'
const mint = '#85ffe1'
const rose = '#ff7070'
const mix = (x,y,k) => x+(y-x)*k
const clamp = k => Math.min(1,Math.max(0,k))
const ease = k => clamp(k)**2*(3-2*clamp(k))
const dx = (i,n,step) => (i-(n-1)/2)*step
const fixed = (i) => Math.abs(Math.sin(i*523.74+1.3)*1616.32)%1
function shade(c,x,y,u,v,colors) {
  const g = c.createLinearGradient(x,y,u,v)
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
  return g
}
function ink(c,fill,stroke,width) {
  if (fill) { c.fillStyle = fill; c.fill() }
  if (stroke) { c.lineWidth=width; c.strokeStyle=stroke; c.stroke() }
}
function rect(c,x,y,w,h,r,fill,line,width=2) {
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  ink(c,Array.isArray(fill)?shade(c,x,y,x,y+h,fill):fill,line,width)
}
function path(c,ps,fill,line,width=2) {
  c.beginPath()
  ps.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y))
  if (fill) c.closePath()
  ink(c,fill,line,width)
}
function disk(c,x,y,r,fill,line,width=2) {
  c.beginPath()
  c.arc(x,y,r,0,TAU)
  ink(c,Array.isArray(fill)?shade(c,x-r/3,y-r,x+r/3,y+r,fill):fill,line,width)
}
function bolt(c,x,y,r=5) {
  disk(c,x,y+1,r+1,'#251321')
  disk(c,x,y,r,gold)
  disk(c,x-r*.22,y-r*.53,r*.19,'#fff4ce')
}
function star(c,x,y,r,fill='#ffed87',rim='#763415') {
  path(c,Array.from({length:10},(_,i)=>{
    const a=TAU*i/10, l=i%2?r*.49:r
    return [x+l*Math.sin(a),y-l*Math.cos(a)]
  }),fill,rim,2)
}
function mount(c,x,y,w,h,body,trim=gold) {
  rect(c,x,y+6,w,h,20,'#281720',edge,6)
  rect(c,x,y,w,h,20,trim,'#42212b',3)
  rect(c,x+6,y+6,w-12,h-12,16,steel,edge,2)
  rect(c,x+16,y+16,w-32,h-32,8,body,'#0e1221',4)
  for(const a of [x+12,x+w-12]) for(const b of [y+12,y+h-12]) bolt(c,a,b,5)
}
function lever(c,x,y,k=0,size=1) {
  c.save()
  c.translate(x,y+size*10)
  c.scale(size,size)
  rect(c,-23,-6,46,19,7,steel,'#200f24',3)
  c.save()
  c.rotate(mix(-.51,.51,k))
  rect(c,-5,-28,10,31,3,shade(c,-5,0,5,0,brass),edge,2)
  disk(c,0,-27,12,['#ffdf84','#ff6841','#ad2336'],edge,3)
  disk(c,-3,-32,3,'#fff7b2')
  c.restore()
  bolt(c,0,2,8)
  c.restore()
}
const pits = [[], [[0,0]], [[-13,13],[13,-13]], [[-18,18],[0,0],[18,-18]]]
function stone(c,x,y,n,active=false,count=0) {
  c.save()
  c.translate(x,y)
  rect(c,-39,-34,78,78,15,'#2d1f28','#1e1021',3)
  rect(c,-39,-39,78,78,15,gold,active?'#fff5b4':'#40242b',3)
  rect(c,-34,-34,68,68,11,n==='S'?['#ffe696','#e09447','#923b25']:['#8fc5de','#4975a4','#284772','#202b4a'],edge,2.4)
  rect(c,-29,-29,58,58,8,null,'#f8f6df5c',1.5)
  path(c,[[-28,0],[0,-28],[-12,-28],[-28,-12]],'#fff9e414')
  if(n==='S') lever(c,0,2,count,1)
  else for(const [i,[u,v]] of pits[n].entries()) {
    disk(c,u,v+1,11,edge,'#f7f8e731',1)
    disk(c,u,v,8.5,i<count?mint:['#fffffc','#fff2bc','#ffcf69'])
    disk(c,u-2,v-4,2,'white')
  }
  c.restore()
}
function hand(c,x,y) {
  c.save()
  c.translate(x,y)
  c.beginPath()
  c.moveTo(-7,22)
  c.lineTo(-7,2)
  c.bezierCurveTo(-7,-8,7,-8,7,2)
  c.lineTo(7,15)
  c.quadraticCurveTo(14,11,18,18)
  c.quadraticCurveTo(25,15,28,21)
  c.quadraticCurveTo(40,19,38,34)
  c.lineTo(33,50)
  c.lineTo(7,50)
  c.bezierCurveTo(-5,47,-25,19,-18,17)
  c.quadraticCurveTo(-14,15,-7,22)
  ink(c,shade(c,0,0,0,47,['#fff','#ffefc3','#e28b44']),edge,3)
  rect(c,1,46,35,13,4,blue,edge,3)
  c.restore()
}

// The two machines share a physical cassette. A blank chip is 0, an open socket is null.
function cassette(api,rail,n) {
  const choices = rail ? [1,2,3,'S'] : [0,1,2,3]
  const tray = choices.map((_,i)=>rail?76+94*i:147+110*i)
  const slots = Array.from({length:n},(_,i)=>rail?775+dx(i,n,95):878+dx(i,n,110))
  const y=608, go=1184
  const chips=Array(n).fill(null), fixed=Array(n).fill(false), bad=Array(n).fill(false)
  const idAt = (x,v) => {
    if(Math.hypot(x-go,v-y)<59) return 'play'
    if(Math.abs(v-y)>46) return
    const a=tray.findIndex(p=>Math.abs(p-x)<45)
    if(a>=0) return 't'+a
    const b=slots.findIndex((p,i)=>!fixed[i] && Math.abs(p-x)<45)
    if(b>=0) return 'p'+b
  }
  let press=null, focus=-1, hint=api.level===0?-.8:-Infinity,flash=0
  const open = () => focus>=0 && chips[focus]===null ? focus : chips.indexOf(null)
  const ready = () => rail ? chips.some(a=>a!==null) : !chips.includes(null)
  function down(x,v) {
    hint=-Infinity
    const id=idAt(x,v)
    if(!id) return false
    const i=+id[1], value=id[0]==='t'?choices[i]:chips[i]
    press={id,i,x,y:v,startX:x,startY:v,value,drag:false}
    return true
  }
  function move(x,v) {
    if(!press) return
    press.x=x; press.y=v
    if(press.value!=null && Math.hypot(press.startX-x,press.startY-v)>10) press.drag=true
  }
  function up(x,v,start,change) {
    if(!press) return
    move(x,v)
    const p=press, id=idAt(x,v)
    press=null
    if(!p.drag && id!==p.id) return
    if(p.id==='play') {
      if(ready()) start()
      else { flash=.6; api.sound('tap') }
      return
    }
    const from = p.id[0]==='p'?p.i:-1
    if(from>=0 && p.value===null) { focus=p.i; api.sound('tap'); return }
    let to=p.drag ? (id?.[0]==='p' ? +id[1] : -1) : from<0 ? open() : -1
    if(p.drag && to<0 && id?.[0]!=='t') return
    if(from<0 && to<0) {
      // A full program can still be edited with taps after a failed test.
      to=bad.findIndex((b,i)=>b && !fixed[i])
      if(to<0) { flash=.55; api.sound('tap'); return }
    }
    if(from===to) return
    for(const i of [from,to]) if(i>=0) { change(i); bad[i]=false }
    if(from>=0) chips[from]=to<0?null:chips[to]
    if(to>=0) chips[to]=p.value
    focus=to<0&&chips.some(v=>v!==null)?from:-1
    api.sound('stone')
  }
  function draw(c,t,dt,active,steps,locked,won) {
    const hover=locked?null:idAt(api.pointer.x,api.pointer.y)
    flash=Math.max(0,flash-dt)
    hint+=dt
    mount(c,10,514,1260,196,['#492a25','#331f24','#151421'])
    for(const xs of [tray,slots]) {
      const first=xs[0],last=xs.at(-1),pal=xs===tray
      rect(c,first-53,y-54,last-first+106,112,16,blue,'#130d1c',4)
      rect(c,first-51,y-52,last-first+102,108,14,null,'#ce804a',2)
      if(!pal) {
        const a=tray.at(-1)+53,b=first-53
        rect(c,a,y-12,b-a,24,3,steel,edge,2)
        disk(c,(a+b)/2,y,23,gold,edge,3)
        path(c,[[-7,-11],[8,0],[-7,11]].map(([u,v])=>[(a+b)/2+u,y+v]),edge,edge,3)
      }
      xs.forEach((x,i)=>{
        const id=(pal?'t':'p')+i, chip=pal?choices[i]:chips[i]
        const pressed=press?.id===id&&!press.drag&&hover===id
        const current=!pal&&active===i,good=!pal&&fixed[i], err=!pal&&bad[i]
        const next=!pal&&!locked&&(open()===i||press?.drag&&hover===id)
        const light=good?mint:err?rose:current?'#fff28d':next?'#ffcd57':null
        if(light) api.glow(x,y,82,light,.48)
        rect(c,x-42,y-41,84,86,13,'#0e1426',light||'#0009',light?4:2)
        if(chip==null||press?.drag&&press.id===id&&!pal) {
          c.setLineDash([9,8])
          rect(c,x-36,y-35,72,72,10,null,next?'#ffe9a8':'#7091a6',next?4:3)
          c.setLineDash([])
        } else {
          c.save()
          c.globalAlpha*=pal&&locked?.66:1
          stone(c,x,y+(pressed?3:hover===id?-4:0),chip,current||hover===id,current?steps:0)
          c.restore()
        }
        if(!pal) {
          if(good||err) {
            disk(c,x,y+66,14,good?mint:rose,edge,2)
            if(good) path(c,[[x-7,y+65],[x-2,y+71],[x+7,y+60]],null,'#104b3e',4)
            else for(const d of [-1,1]) path(c,[[x-6,y+66+6*d],[x+6,y+66-6*d]],null,edge,4)
          } else if(current||next) {
            path(c,[[x-14,685],[x,666],[x+14,685]],'#ffe474',edge)
          }
        }
      })
    }
    const canPlay=ready()&&!locked
    if(canPlay||won) api.glow(go,y,85,'#85ffc0',.7)
    disk(c,go,y+4,61,steel,edge,4)
    const Y=y+(hover!=='play'?0:press?.id==='play'?3:-3)
    disk(c,go,Y,58,gold,edge,3)
    disk(c,go,Y,49,canPlay||won?['#a1ffd0','#38aa8b','#056048']:steel,edge,4)
    if(won) path(c,[[go-21,Y],[go-5,Y+16],[go+22,Y-19]],null,'#fffae5',10)
    else path(c,[[go-13,Y-26],[go+25,Y],[go-13,Y+26]],canPlay?'#fffec7':'#bdc9d6',edge,3)
    if(flash>0) {
      const x=slots[open()<0?0:open()]
      disk(c,x,y,44+10*(1-flash/.6),null,'#ffe58f',3)
    }
    if(press?.drag) stone(c,press.x,press.y-14,press.value,true)
    else if(!locked && hint>=0 && hint<3) {
      // The unmarked back of the demonstration piece never enters the program.
      const k=ease((hint-.5)/1.2), i=open(), x=mix((tray[1]+tray[2])/2,i<0?go:slots[i],k)
      const v=y-8-83*Math.sin(Math.PI*k)
      c.save()
      c.globalAlpha*=Math.min(1,hint*6,(3-hint)*3)
      if(i>=0 && hint>.45 && hint<2) {
        rect(c,x-32,v-32,64,64,10,steel,'#fff8be',3)
        star(c,x,v,19)
      }
      hand(c,hint>2.12&&ready()?go:x,v)
      c.restore()
    }
  }
  return {chips,fixed,bad,slots,down,move,up,draw,
    cancel(){press=null},
    hint(){hint=0},
    silence(){hint=-Infinity}
  }
}


// The die is viewed from the back in the middle two jobs.
const patterns = [
  {base:[0,1,2], design:[3,3,3]},
  {base:[1,0,1,2], design:[2,3,3,2]},
  {base:[0,0,0,0], design:[1,3,2,0], turn:true},
  {base:[1,1,0,1], design:[4,3,2,1], turn:true},
  {base:[1,0,2,1], design:[3,2], mirror:true}
]
const rowY = j => 416-j*54

function hole(c,x,y,kind) {
  if(kind==='gap') {
    c.setLineDash([6,5])
    disk(c,x,y,20,'#36192346','#ffe9b7',3)
    c.setLineDash([])
    return
  }
  if(kind==='die') {
    disk(c,x,y,22,'#06162b','#89d9ff',2.5)
    disk(c,x,y,16,['#fffbdd','#adfcff','#4fbde4'],'#e2feff',2)
    disk(c,x-4,y-8,4,'#fffffd')
    return
  }
  const fresh=kind==='hot'
  disk(c,x,y,23,fresh?['#992314','#ffce54','#fff1a7']:['#4a1a1c','#cf6441','#ffdc91'],'#5e271e',2)
  disk(c,x,y-1,18,['#1e1422','#221a28','#554050'],fresh?'#ff8e27':'#2e1726',2)
  if(kind==='gem') {
    const diamond=[[x,y-16],[x+15,y],[x,y+16],[x-15,y]]
    path(c,diamond,shade(c,x,y-16,x,y+16,['#e7ffff','#56eaf7','#1286ae']),'#9dffff')
    path(c,[diamond[3],diamond[0],[x,y]],'#fff9')
    path(c,[diamond[1],diamond[2],[x,y]],'#13478388')
  }
}
function flakes(c,hit,api) {
  const {x,y,age}=hit
  if(age>.62) return
  c.save()
  const pulse=clamp(1-age*4)
  c.globalCompositeOperation='lighter'
  if(pulse>0) {
    api.glow(x,y,95,'#ff912a',pulse)
    disk(c,x,y,52-34*pulse,null,'#fff7c0',pulse*4)
    path(c,[[x-88*pulse,y],[x,y-10*pulse],[x+88*pulse,y],[x,y+10*pulse]],'#ffe59d')
  }
  if(!api.reduced) {
    c.globalAlpha=clamp((.62-age)*3.2)
    for(let i=0;i<20;i++) {
      const vx=(fixed(i)*380+50)*(i%2?1:-1), vy=-fixed(23+i)*340
      const u=x+age*vx, v=y+age*vy+625*age*age
      path(c,[[u,v],[u-vx*.023,v-(vy+1250*age)*.023]],null,i%3?'#ffa23d':'#fff7b2',1+fixed(i+91)*3)
    }
  }
  c.restore()
}

export function build(api) {
  const level=api.level, {base,design,turn,mirror}=patterns[level]
  const target=mirror ? [...design,...[...design].reverse()] : turn?[...design].reverse():design
  const n=target.length, deck=cassette(api,false,n), {slots,chips,bad,fixed:held}=deck
  const dieX=325, matX=878, w=n*110+34, idle=126
  const made=base.slice(), hits=[]
  let phase='edit', elapsed=0, active=-1, part=0, carryX=slots[0], hitY=idle
  let fromX=carryX, fromY=idle, turnTime=api.reduced?3:0, probe=false
  const pressable=turn||mirror
  const editing=()=>phase==='edit'
  function step(next) { phase=next; elapsed=0; fromX=carryX; fromY=hitY }
  function advance() {
    do { active++ } while(held[active])
    part=0
    if(active<n) step('seek')
    else {active=-1;step('compare')}
  }
  function start() {
    deck.silence()
    for(let i=0;i<n;i++) if(!held[i]) {made[i]=base[i];bad[i]=false}
    active=-1
    turnTime=3
    advance()
    api.sound('whoosh')
  }
  function update(dt) {
    turnTime+=dt
    elapsed+=dt
    for(const hit of hits) hit.age+=dt
    while(hits[0]?.age>.62) hits.shift()
    switch(phase) {
      case 'seek':
        carryX=mix(fromX,slots[active],ease(elapsed/.26))
        if(elapsed>=.26) {
          if(chips[active]===0) {api.sound('switch');step('skip')}
          else step('down')
        }
        break
      case 'skip':
        if(elapsed>.34) advance()
        break
      case 'down': {
        const y=rowY(made[active])
        hitY=mix(fromY,y,clamp(elapsed/.246)**2)
        if(elapsed>=.246) {
          hits.push({x:carryX,y,age:0})
          made[active]++
          part++
          api.sound('hit')
          step('rebound')
        }
        break
      }
      case 'rebound': {
        const repeat=part<chips[active]
        hitY=mix(fromY,repeat?Math.max(idle,fromY-121):idle,1-(1-clamp(elapsed/.212))**3)
        if(elapsed>=.212) {
          if(repeat) step('down')
          else advance()
        }
        break
      }
      case 'compare':
        if(elapsed>.27) {
          made.forEach((v,i)=>{held[i]=v===target[i];bad[i]=!held[i]})
          const mismatch=bad.indexOf(true)
          if(mismatch>=0) {
            api.fail(slots[mismatch],rowY(Math.min(made[mismatch],target[mismatch])))
            step('edit')
          } else {
            api.sound('bell')
            step('jewel')
          }
        }
        break
      case 'jewel':
        if(elapsed>1.3) {step('complete'); api.win(matX,300)}
        break
    }
  }
  function replay() {
    if(!pressable) return
    turnTime=api.reduced?3:.58
    api.sound('switch')
  }
  function onDie(x,y) {return pressable && Math.abs(x-dieX)<w/2 && y>42 && y<482}
  function drawDie(c,t) {
    const k=ease((turnTime-.74)/1.32)
    const rotation=turn?-Math.cos(k*Math.PI):1, width=Math.max(.026,Math.abs(rotation))
    const outline=rotation<0?[...target].reverse():target
    if(pressable) {
      rect(c,dieX-15,50,30,462,6,shade(c,dieX-15,0,dieX+15,0,brass),edge,3)
      api.glow(dieX,79,80,'#8de6ff',onDie(api.pointer.x,api.pointer.y)?.7:.32)
      disk(c,dieX,79,40,gold,edge,4)
      disk(c,dieX,79,33,blue,edge,3)
      c.save()
      c.translate(dieX,79+(probe?3:0))
      c.beginPath()
      c.ellipse(0,0,22,12,0,.3,Math.PI*1.9)
      c.strokeStyle='#e2ffff';c.lineWidth=4;c.stroke()
      path(c,[[9,-12],[24,1],[29,-17]],'#e2ffff')
      c.restore()
    }
    c.save()
    c.translate(dieX,0)
    c.scale(width,1)
    mount(c,-w/2,135,w,340,['#183664','#153354','#0e1931'],steel)
    for(let i=0;i<n;i++) {
      const x=dx(i,n,110)
      rect(c,x-51,158,102,294,6,shade(c,x-50,157,x+45,462,['#416e92','#1d4e79','#122742']),'#839ebb88')
      if(level<3) {
        for(let j=0;j<5;j++) path(c,[[x-48,rowY(j)],[x+48,rowY(j)]],null,'#9bdbff40',1.5)
        path(c,[[x,164],[x,449]],null,'#97d8ff46',1.5)
      }
      if(mirror && i>=2) {
        rect(c,x-50,158,100,294,6,shade(c,x-100,300,x+110,450,['#d5ffff62','#676af333','#b5fcff77','#34578422']))
      }
    }
    if(mirror) {
      rect(c,-7,132,14,346,5,shade(c,-7,0,7,0,brass),edge,2)
      for(const v of [150,460]) bolt(c,0,v,9)
    }
    outline.forEach((v,i)=>{
      const x=dx(i,n,110)*(mirror&&i>=2 ? -Math.cos(k*Math.PI) : 1)
      if(mirror && i>=2 && k<.05) return
      c.save()
      if(mirror&&i>=2) c.globalAlpha*=.78*ease(k*5)
      for(let j=0;j<v;j++) hole(c,x,rowY(j),'die')
      c.restore()
    })
    c.restore()
    const anchor=dieX+(turn?rotation:1)*(18-w/2)
    star(c,anchor,145,22)
  }
  function drawMat(c,t,finish) {
    mount(c,matX-w/2,135,w,340,['#5e2a2a','#351925','#752819'])
    for(const [i,x] of slots.entries()) {
      rect(c,x-32,472,64,43,5,shade(c,x-32,0,x+32,0,brass),edge,3)
      bolt(c,x,491)
      const glow=held[i]?mint:bad[i]?rose:active===i?'#ffda6d':'#ca7845'
      rect(c,x-49,154,98,301,7,shade(c,x-46,170,x+36,441,
        finish>.6?['#a55b2d','#ffe683','#d4923b','#ffca68']:['#853b30','#cb5831','#f49140','#ee6026','#b43123']),edge,3)
      rect(c,x-45,158,90,293,5,null,glow,active===i||bad[i]||held[i]?4:2)
      rect(c,x-41,160,82,287,4,shade(c,x-41,0,x+41,0,['#742327a0','#fff79819','#ff7b2322','#69232191']))
      for(let k=0;k<23;k++) {
        const u=x-38+fixed(k+i*10)*60, v=168+fixed(k+53*i+99)*271
        path(c,[[u,v],[u+fixed(k+71)*17,v-5]],null,k%2?'#ffe9a83b':'#340e1c2a',1)
      }
      for(let j=0;j<Math.max(made[i],target[i]);j++) {
        const y=rowY(j)
        if(j>=made[i]) {
          if(level<2||bad[i]) hole(c,x,y,'gap')
          continue
        }
        if(j>=base[i] && !held[i]) api.glow(x,y,41,'#ffd547',.62)
        hole(c,x,y,finish>(i+j+1)*.09?'gem':j<base[i]?'cold':'hot')
        if(bad[i]&&j>=target[i]) {
          path(c,[[x-12,y-12],[x+12,y+12]],null,rose,6)
          path(c,[[x-12,y+12],[x+12,y-12]],null,rose,6)
        }
      }
      if(finish>0) {
        const y=485-finish*410
        if(y>140) api.glow(x,y,85,'#fff488',.8)
      }
    }
    star(c,matX-w/2+18,145,22)
    if(phase==='skip') {
      c.setLineDash([7,8])
      rect(c,carryX-41,163,82,281,6,null,'#fff8cf',3)
      c.setLineDash([])
    }
  }
  function draw(c,t,dt) {
    update(dt)
    c.save()
    c.lineJoin=c.lineCap='round'
    const won=phase==='complete', finish=won?1:phase==='jewel'?elapsed/1.3:0
    const spin=api.reduced?0:t*.18
    api.sprite('cog',566,131,160,160,spin)
    api.sprite('cog',646,54,102,102,-spin*1.6)
    api.sprite('cog',1131,159,223,223,-spin)
    for(let i=0;i<4;i++) {
      const r=i%2?3:6
      rect(c,61-r,-8+i*11,r*2,16,r,null,edge,6)
      rect(c,61-r,-8+i*11,r*2,16,r,null,'#d3904e',3)
    }
    api.sprite('lamp',61,77,88,112)
    api.glow(61,98,92,'#ffb13f',.42)
    api.sprite('beam',325,294,495,390)
    api.sprite('beam',878,292,504,395)
    rect(c,596,31,545,44,7,steel,edge,3)
    rect(c,596,38,545,11,3,gold,edge)
    for(let i=0;i<31;i++) rect(c,607+i*17,56,9,13,1,'#130f20')
    drawDie(c,t)
    drawMat(c,t,finish)
    // Telescoping brass shaft follows the hammer, leaving earlier impressions visible.
    rect(c,carryX-20,20,40,Math.max(28,hitY-64),3,shade(c,carryX-20,0,carryX+20,0,brass),edge,3)
    rect(c,carryX-43,12,86,59,8,steel,edge,3)
    for(const d of [-1,1]) bolt(c,carryX+29*d,39,7)
    api.sprite('hammer',carryX,hitY-60,100,126)
    api.glow(carryX,hitY-3,63,'#ffbf43',.34)
    for(const hit of hits) flakes(c,hit,api)
    api.sprite('cliff',35,505,216,76)
    api.sprite('cliff',1220,505,222,76,0,true)
    c.beginPath()
    c.ellipse(1193,486,58,8,0,0,TAU)
    ink(c,'#190e2085')
    api.sprite('dwarf',1193,390,155,200,0,true)
    api.hero(64,487,145,1)
    if(n===3) {
      api.sprite('cliff',580,503,165,65)
      api.fox(577,491,80,1)
    }
    deck.draw(c,t,dt,active,part,!editing(),won)
    c.restore()
  }
  return {
    draw,
    down(x,y){ if(!editing()) return false; probe=onDie(x,y);return probe||deck.down(x,y) },
    move:deck.move,
    up(x,y) {
      if(probe) {probe=false; if(onDie(x,y)) replay();return}
      if(editing()) deck.up(x,y,start,i=>{made[i]=base[i]})
    },
    cancel(){probe=false;deck.cancel()},
    hint(){ if(editing()){replay();deck.hint()} },
    debug:()=>({phase,base,target,made,chips,held,bad,active,part})
  }
}


// Points are the actual sleepers. A fork's first successor is its rest position.
const yards = [
  {
    sockets:4, goal:5,
    points:[[116,338],[280,338],[444,338],[574,238],[704,138],[868,138],[1032,138],[1196,138],
      [608,338],[772,338],[936,338],[1100,338]],
    fork:{2:[8,3]}, ends:[7,11], channel:[[675,-12],[500,138],[557,245],[470,360],[560,505]]
  },
  {
    sockets:5, goal:4,
    points:[[256,282],[386,282],[516,282],[646,282],[776,282],[906,282],[1036,282],[1166,282],
      [620,360],[724,438]],
    fork:{2:[8,3]}, ends:[7,9], channel:[[-10,195],[238,173],[438,213],[641,176],[935,193],[1300,174]]
  },
  {
    sockets:7, goal:8, ore:4,
    points:[[104,338],[224,338],[344,338],[440,266],[536,194],[656,194],[752,266],[848,338],[968,338],[1088,338],
      [464,338],[584,338],[776,194],[896,194],[1016,194],[1136,194]],
    fork:{2:[10,3],5:[12,6]}, ends:[9,11,15], channel:[[335,-20],[321,146],[506,215],[658,245],[697,338],[622,545]]
  }
]
function slab(c,api,t,channel) {
  const shape=[[16,51],[55,13],[294,21],[391,8],[728,18],[1012,7],[1209,20],[1263,66],
    [1257,218],[1272,354],[1256,468],[1210,495],[867,490],[741,505],[373,492],[51,498],[17,459]]
  path(c,shape.map(([x,y])=>[x,y+10]),'#2a1c26','#17121c',8)
  path(c,shape,shade(c,0,20,0,503,['#544257','#44333e','#352739']),'#91604c',6)
  c.save()
  c.clip()
  for(let j=0;j<7;j++)for(let i=0;i<11;i++) {
    const x=125*i-56*(j%2), y=j*76, seed=10*j+i
    const light=Math.round(fixed(seed)*14)
    rect(c,x+1,y+1,123,74,7,[`rgb(${66+light},${57+light},${76+light})`,'#332d3e'],'#201724')
    path(c,[[x+12,y+4],[x+115,y+4],[x+120,y+10]],null,'#ad8e8045',2)
    if(seed%4===0) path(c,[[x+41,y+3],[x+69,y+29],[x+60,y+30],[x+73,y+44]],null,'#21162277',2)
    if(seed%3===0) bolt(c,x+15,y+15,4)
  }
  for(const [color,width] of [['#211625',96],['#93604c',83],['#382028',76],['#bb2d18',64],['#ff670f',53],['#ffa620',44],['#ffdf50',13]]) path(c,channel,null,color,width)
  // A slow current and incandescent flakes float under the rails.
  for(let i=0;i<72;i++) {
    const j=i%(channel.length-1)
    const [x,y]=channel[j], [u,v]=channel[j+1]
    const k=(fixed(i)+t*.11)%1, a=Math.atan2(v-y,u-x)
    c.save()
    c.translate(mix(x,u,k),mix(y,v,k))
    c.rotate(a)
    const q=(fixed(i+57)-.5)*53
    rect(c,-5,q,4+fixed(i+104)*18,3+fixed(i+23)*2,2,i%3?'#ffe272bb':'#e0361588')
    c.restore()
  }
  c.save()
  c.setLineDash([6,20,30,14,8,90])
  c.lineDashOffset=-t*33
  path(c,channel,null,'#fff6a2',7)
  c.restore()
  for(const [x,y] of channel) api.glow(x,y,114,'#f95804',.5)
  for(const [x,y,r] of [[45,30,84],[1241,454,98],[147,493,67]]) {
    api.sprite('cog',x,y,r*2,r*2,t*.12)
  }
  c.restore()
  for(const [x,y] of [[48,46],[1233,46],[44,464],[1233,466]]) bolt(c,x,y,10)
}
function crucible(c,api,x,y,t) {
  c.save()
  c.translate(x,y)
  for(const d of [-1,1]) {
    api.sprite('cog',d*70,23,71,71,d*t*.17)
    rect(c,d*58-12,-19,24,44,5,steel,edge,2)
    bolt(c,d*61,2,6)
  }
  disk(c,0,6,58,'#160d20aa')
  disk(c,0,0,55,steel,edge,4)
  disk(c,0,0,48,gold,edge,2)
  disk(c,0,0,39,['#581523','#ff481b','#ffbe22','#ff5625'],'#5a251f',4)
  for(let i=0;i<8;i++) {
    const a=TAU*i/8
    bolt(c,46*Math.cos(a),46*Math.sin(a),3)
    const s=a+.3*t, r=20+10*Math.sin(t+i)
    disk(c,Math.cos(s)*r,Math.sin(s)*r,3+Math.sin(i+t),'#ffd560')
  }
  api.glow(0,0,82,'#ff912a',.54+.12*Math.sin(t*5))
  for(let i=0;i<17;i++) {
    const u=(fixed(i)+t*.4)%1
    c.globalAlpha=1-u
    disk(c,60*(fixed(i+3)-.5)+13*Math.sin(i+t),-87*u,2.4,'#ffe898')
  }
  c.restore()
}
function tie(c,x,y,angle) {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  rect(c,-15,-40,34,87,5,'#180f1d')
  rect(c,-16,-43,32,86,5,shade(c,-16,0,16,0,['#f5bc63','#bc6931','#8c4628','#562621']),edge,3)
  for(const s of [-1,1]) {
    bolt(c,0,34*s,4)
    path(c,[[-8,4*s],[-6,34*s]],null,'#3b1a2759',2)
  }
  c.restore()
}
function track(c,points,edges) {
  for(const [i,j] of edges) {
    path(c,[points[i],points[j]],null,'#170f1dce',54)
    path(c,[points[i],points[j]],null,'#30232a',40)
  }
  points.forEach(([x,y],i)=>{
    const from=edges.find(e=>e[1]===i)?.[0]
    const angle=from==null?0:Math.atan2(y-points[from][1],x-points[from][0])
    tie(c,x,y,angle)
  })
  for(const [width,color] of [[14,'#170d19'],[10,'#70627a'],[6,'#a8bccc'],[2,'#fff4d4']]) {
    for(const [i,j] of edges) {
      const [x,y]=points[i], [u,v]=points[j], a=Math.atan2(v-y,u-x)
      for(const d of [-17,17]) {
        const ox=-d*Math.sin(a), oy=d*Math.cos(a)-(width===2?2:0)
        path(c,[[x+ox,y+oy],[u+ox,v+oy]],null,color,width)
      }
    }
  }
  for(const [x,y] of points) {
    disk(c,x,y,13,gold,edge,2)
    disk(c,x,y,8,'#fff2bb','#88402b',2)
  }
}
function stop(c,x,y) {
  rect(c,x+14,y-36,21,72,5,steel,edge,3)
  for(let v=-25;v<=20;v+=21) path(c,[[x+18,y+v+6],[x+31,y+v-1]],null,'#ffb25d',6)
}
function digit(c,n,x,y) {
  c.save()
  c.font='bold 27px Georgia'
  c.textAlign='center'
  c.textBaseline='middle'
  c.lineWidth=5
  c.strokeStyle='#211426'
  c.strokeText(n,x,y)
  c.fillStyle='#ffefbe'
  c.fillText(n,x,y)
  c.restore()
}
function forkSwitch(c,points,i,exits,k,danger) {
  const [x,y]=points[i]
  const angles=exits.map(j=>Math.atan2(points[j][1]-y,points[j][0]-x))
  const armY=i===2&&y===282?y+89:y-90
  const armX=x-17
  path(c,[[x,y],[armX,armY]],null,'#1c1423',12)
  path(c,[[x,y],[armX,armY]],null,'#c78c42',6)
  disk(c,x,y,32,gold,edge,3)
  disk(c,x,y,25,['#734a61','#2a1d37'],edge,2)
  c.save()
  c.translate(x,y)
  c.rotate(mix(angles[0],angles[1],k))
  path(c,[[7,-6],[43,-6],[43,-15],[65,0],[43,15],[43,6],[7,6]],'#ffda5a',edge,3)
  path(c,[[11,-3],[47,-3],[48,-7]],null,'#fffec7',2)
  c.restore()
  bolt(c,x,y,11)
  disk(c,armX,armY,39,danger?rose:gold,edge,4)
  disk(c,armX,armY,33,['#a05a3b','#79302b','#291e30'],edge,2)
  lever(c,armX,armY+3,k,1.1)
}
function trolley(c,api,x,y,a,ore,travel=0,upper=false) {
  c.save()
  c.translate(x,y)
  c.rotate(a)
  rect(c,-42,-26,89,65,10,'#0e0716a1')
  for(const u of [-25,25]) for(const v of [-29,29]) {
    rect(c,u-14,v-9,28,18,4,steel,edge,3)
    const p=(travel*6%1)*9
    for(const d of [-10,-1]) path(c,[[u+d+p,v-5],[u+d+p,v+5]],null,'#bcc9ce',1.8)
  }
  rect(c,-40,-27,80,54,9,upper?steel:gold,edge,3)
  rect(c,-33,-21,66,42,6,upper?blue:['#4c1a21','#8f4729','#311522'],edge,2)
  for(let i=-1;i<2;i++) path(c,[[-31,i*11],[30,i*11]],null,'#1d0b1c88',2)
  for(const d of [-1,1]) {
    bolt(c,-34,d*20,3)
    disk(c,38,d*16,6,'#fff7a6',edge,2)
    api.glow(41,d*16,22,'#ffb826',.55)
  }
  if(ore) gem(c,api,0,0,.72)
  else {
    path(c,[[-18,-14],[4,-14],[18,0],[4,14],[-18,14],[-5,0]],upper?'#9ae6ff':'#fff3b7',edge,2)
  }
  c.restore()
}
function gem(c,api,x,y,k=1) {
  c.save()
  c.translate(x,y)
  c.scale(k,k)
  api.glow(0,0,52,'#63dcff',.52)
  const outline=[[0,-31],[21,-8],[16,18],[0,30],[-16,18],[-21,-8]]
  path(c,outline,shade(c,-6,-30,5,24,['#deffff','#27efff','#2673e2','#5346ab']),'#cbffff',2)
  path(c,[outline[5],outline[0],[-7,-6],[0,22],outline[4]],'#efffff88')
  path(c,[outline[1],outline[2],outline[3],[6,-4]],'#3c29bc66')
  path(c,[outline[0],[6,-4],[-7,-6]],'#efffff88')
  c.restore()
}
function platform(c,api,x,y,t,progress) {
  const k=progress
  api.glow(x,y,99,k?mint:'#ffbf31',.52+.08*Math.sin(3*t))
  disk(c,x,y,52,gold,edge,4)
  disk(c,x,y,44,blue,edge,3)
  star(c,x,y,34,k?mint:'#fff18f')
  for(const d of [-1,1]) {
    const v=y+d*(57-18*k)
    rect(c,x-40,v-8,80,16,5,k?['#cbfff8','#34b89e']:steel,edge,3)
    for(const s of [-1,1]) bolt(c,x+27*s,v,4)
  }
}


export function rail(api) {
  const level=api.level, yard=yards[level], {points,fork,goal,ends}=yard
  const deck=cassette(api,true,yard.sockets), {chips,bad}=deck
  const edges=points.flatMap((_,i)=>ends.includes(i)?[]:(fork[i]||[i+1]).map(j=>[i,j]))
  const upper=Array.from({length:9},(_,i)=>[126+i*130,100])
  const upperEdges=upper.slice(1).map((_,i)=>[i,i+1])
  let node=0, next=0, steps=0, active=-1, cargo=false, gates={}, trail=[]
  let phase='edit', elapsed=0, reason=null, angle=0, previous=0, guide=api.reduced?5:0
  const editable=()=>phase==='edit'||phase==='failure'
  function step(nextPhase) {phase=nextPhase;elapsed=0}
  function reset() {
    node=next=steps=angle=previous=0
    active=-1; reason=null; gates={}; trail=[];cargo=false
    bad.fill(false)
    step('edit')
  }
  function fail(why) {
    bad[active]=true
    reason=why
    api.fail(...points[node])
    step('failure')
  }
  function travel() {
    if(ends.includes(node)) {fail('stop');return}
    next=fork[node]?fork[node][gates[node]?1:0]:node+1
    const [x,y]=points[node], [u,v]=points[next]
    previous=angle
    angle=Math.atan2(v-y,u-x)
    step('roll')
  }
  function advance() {
    const i=chips.findIndex((v,j)=>j>active&&v!==null)
    if(i===-1) {
      if(node!==goal||yard.ore!=null&&!cargo) {
        fail(ends.includes(node)?'stop':'place')
      } else {
        active=-1;api.sound('bell')
        step('dock')
      }
      return
    }
    active=i
    steps=0
    step('read')
  }
  function run() {
    reset();deck.silence()
    api.sound('whoosh')
    advance()
  }
  function update(dt) {
    elapsed+=dt
    guide+=dt
    switch(phase) {
      case 'read':
        if(elapsed>.13) {
          if(chips[active]==='S') step('switch')
          else travel()
        }
        break
      case 'roll':
        if(elapsed>=.42) {
          trail.push([node,next])
          node=next
          steps++
          api.sound('stone')
          if(node===yard.ore) {
            cargo=true
            api.burst(...points[node],'#7ffbff',22)
            api.sound('bell')
            step('load')
          } else step('rest')
        }
        break
      case 'load':
        if(elapsed>.45) step('rest')
        break
      case 'rest':
        if(elapsed>.07) {
          if(steps===chips[active]) advance()
          else travel()
        }
        break
      case 'switch':
        if(elapsed>=.54) {
          if(!fork[node]) {fail('lever');break}
          gates[node]=!gates[node]
          api.sound('switch')
          api.burst(...points[node],'#ffda79',10)
          advance()
        }
        break
      case 'dock':
        if(elapsed>=1.13) {api.win(...points[goal]);step('complete')}
        break
    }
  }
  function hooks(c,cartX,cartY,progress) {
    const n=[.15,.66,1.46,1.97,2.48].reduce((v,time)=>v+ease((guide-time)/.43),0)
    const head=126+n*130
    track(c,upper,upperEdges)
    for(const [a,b,color] of [[0,2,'#ffb255'],[2,5,'#85efff']]) {
      rect(c,132+130*a,25,(b-a)*130-12,26,10,blue,edge,2)
      for(let j=a;j<b;j++) {
        const x=126+j*130
        path(c,[[x+14,38],[x+116,38]],null,'#b09a7880',3)
        const k=clamp(n-j)
        if(k>0) path(c,[[x+14,38],[x+14+102*k,38]],null,color,5)
        disk(c,x+65,38,10,k>.56?color:'#ecd4a7',edge,2)
      }
    }
    for(let i=0;i<upper.length;i++) {
      const [x,y]=upper[i]
      if(i<Math.round(n)) disk(c,x,y,10,i<2?'#ffb255':'#72e9fa',edge,2)
    }
    stop(c,...upper.at(-1))
    c.setLineDash([6,8])
    path(c,[[head,133],[head,266]],null,'#a8f4ff',3)
    c.setLineDash([])
    for(let i=0;i<upper.length;i++) {
      const [x]=upper[i]
      disk(c,x,191,21,blue,'#dca969',2)
      digit(c,String(i+2),x,191)
    }
    if(progress>0) {
      for(const d of [-22,22]) path(c,[[head+d,100],[head+d,100+182*progress]],null,'#391e25',6)
      for(let j=0;j<7*progress;j++) rect(c,head-39,117+21*j,78,19,4,gold,edge,2)
    }
    for(const [x,y,d] of [[head,100,1],[cartX,cartY,-1]]) {
      const reach=51+progress*40
      rect(c,x-6,Math.min(y,y+d*reach),12,reach,4,gold,edge,2)
      c.beginPath()
      c.arc(x,y+d*reach,13,0,Math.PI*1.6)
      c.strokeStyle='#ffda65';c.lineWidth=7;c.stroke()
    }
    if(progress>.5) {
      disk(c,head,191,21,blue,mint,3)
      digit(c,7,head,191)
    }
    trolley(c,api,head,100,0,false,n,true)
  }
  function draw(c,t,dt) {
    update(dt)
    c.save()
    c.lineCap=c.lineJoin='round'
    const ambient=api.reduced?0:t
    const won=phase==='complete', progress=won?1:phase==='dock'?ease(elapsed/.94):0
    const k=phase==='roll'?ease(elapsed/.42):0
    const [x,y]=points[node], [u,v]=points[next], [gx,gy]=points[goal]
    const tx=mix(x,u,k),ty=mix(y,v,k)
    slab(c,api,ambient,yard.channel)
    if(level===0) crucible(c,api,222,141,ambient)
    if(level===1) crucible(c,api,996,411,ambient)
    if(level===2) crucible(c,api,187,154,ambient)
    track(c,points,edges)
    for(const [i,j] of trail) path(c,[points[i],points[j]],null,'#79ffffb0',5)
    if(k>0) path(c,[[x,y],[tx,ty]],null,'#79ffffb0',5)
    for(const i of ends) stop(c,...points[i])
    for(const [id,exits] of Object.entries(fork)) {
      let q=+!!gates[id]
      if(node===+id&&phase==='switch') q=mix(q,1-q,ease(elapsed/.43))
      forkSwitch(c,points,+id,exits,q,reason==='lever')
    }
    if(yard.ore!=null&&!cargo) {
      const [hx,hy]=points[yard.ore]
      api.glow(hx,hy,77,'#53baf9',.64)
      disk(c,hx,hy,38,blue,'#61daf2',4)
      gem(c,api,hx,hy)
    }
    platform(c,api,gx,gy,ambient,progress)
    if(level===1) hooks(c,tx,ty,progress)
    if(level===2) {
      for(const d of [-1,1]) {
        rect(c,gx+56*d-7,gy-65,14,130,6,steel,edge,3)
        for(const s of [-1,1]) bolt(c,gx+56*d,gy+55*s,5)
      }
    }
    if(reason) {
      const radius=49+4*Math.sin(ambient*7)
      c.beginPath()
      c.arc(x,y,radius,level===1?-1.12:0,level===1?4.26:TAU)
      ink(c,null,rose,5)
      if(reason==='place') {
        c.setLineDash([6,8])
        path(c,[[x,y],[gx,gy]],null,'#ffb3a5',4)
        c.setLineDash([])
      }
      const sy=y>385?y-78:y+75
      disk(c,x,sy,33,['#782e40','#321729'],rose,3)
      if(reason==='lever') lever(c,x,sy,.43,.9)
      path(c,[[x-17,sy-17],[x+17,sy+17]],null,rose,7)
      if(reason!=='lever') path(c,[[x-17,sy+17],[x+17,sy-17]],null,rose,7)
    }
    const turn=phase==='roll'?mix(previous,angle,ease(elapsed/.155)):angle
    trolley(c,api,tx,ty,turn,cargo,trail.length+k)
    if(progress>0) {
      api.glow(gx,gy,106,mint,progress*.6)
      star(c,gx,gy+85,23,'#fff291')
    }
    deck.draw(c,t,dt,active,steps,!editable(),won)
    c.restore()
  }
  return {
    draw,
    down(x,y){return editable()&&deck.down(x,y)},
    move:deck.move,
    up(x,y){if(editable()) deck.up(x,y,run,()=>{if(reason) reset()})},
    cancel:deck.cancel,
    hint(){ if(editable()){deck.hint();if(level===1&&!api.reduced)guide=0} },
    debug:()=>({phase,node,next,steps,active,cargo,gates,trail,reason,chips,bad})
  }
}
