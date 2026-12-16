import {randomBytes,randomInt,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {join,dirname,resolve} from 'node:path';
import {homedir} from 'node:os';
import {inspect,replace} from './members.mjs';

const require=createRequire(import.meta.url);
function codeImage(text){
  for(const path of ['qrcode-terminal',resolve(dirname(process.execPath),'../lib/node_modules/npm/node_modules/qrcode-terminal'),
    join(homedir(),'.npm-global/lib/node_modules/npm/node_modules/qrcode-terminal')]){
    try{
      const QR=require(path+'/vendor/QRCode');
      const code=new QR(0,0);
      code.addData(text);code.make();
      const n=code.getModuleCount();
      let d='';
      for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(code.isDark(y,x))d+='M'+x+' '+y+'h1v1h-1z';
      return `<svg width="365" height="365" viewBox="-4 -4 ${n+8} ${n+8}" shape-rendering="crispEdges" aria-label="QR kód" style="background:white;max-width:90vw;height:auto"><path d="${d}"/></svg>`;
    }catch{}
  }
  return '';
}
const digest=token=>createHash('sha256').update(token).digest('hex');
const random=()=>randomBytes(24).toString('hex');
const shell=body=>`<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cesta do Kamenohradu</title><link rel="icon" href="data:,"><style>body{margin:0 auto;max-width:650px;text-align:center;padding:2vh 12px;color:#eddfbb;background:#0a1f2c;font:18px/1.5 system-ui}h1{font: bold 32px Georgia;color:#ffd782}input,button{padding:.45em;font:24px system-ui;max-width:225px;border:1px solid #d5b979;border-radius:12px}button{background:#ffdf91}a{color:#7fe3de}b{font-size:28px;letter-spacing:.14em}p{margin:.6em 0}</style>${body}</html>`;
export const enter=shell(`<h1>Kamenohrad</h1><form><input inputmode="numeric" placeholder="Kód z Macu" autocomplete="one-time-code" maxlength="8" aria-label="Kód"> <button>Hrát ▶</button></form><p></p><script>
 const code=location.hash.slice(1);
 if(code)history.replaceState(null,'',location.pathname+location.search);
 const form=document.querySelector('form'),note=document.querySelector('p');
 async function send(token){
   try{
    const r=await fetch('/pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});
    if(r.ok){location.replace(location.pathname+location.search);return}
   }catch{}
   note.textContent='Načti nový kód';
 }
 form.onsubmit=e=>{e.preventDefault();send(form.elements[0].value.trim())};
 if(code)send(code);
 </script>`);
export async function makePairing(address,file){
  let keys=(file?await inspect(file,[]):[]).filter(k=>k.until>Date.now());
  let pending,misses=0,from=0;
  const cookie='vyprava_'+address.split(':').at(-1);
  return {
    page(){
      pending={secret:random(),pin:String(randomInt(10000000,100000000)),until:Date.now()+900000};
      const url='http://'+address+'/';
      return shell(`<h1>Kamenohrad na tabletu</h1><p>Na stejné Wi-Fi namiř foťák tabletu na kód.</p>
       ${codeImage(url+'#'+pending.secret)}
       <p>Nebo v tabletu otevři <strong>${url}</strong><br>a zadej <b>${pending.pin}</b></p>
       <p>Kód platí 15 minut pro jedno zařízení. Obnovením získáš nový.</p>
       <p><a href="/">Obě spolu</a> · <a href="/?solo=1">První sama</a> · <a href="/?solo=2">Druhá sama</a> · <a href="/?vzhled">Šatna</a> · <a href="/?nova">Od lodi</a></p>`);
    },
    authenticated(req){
      const token=req.headers.cookie?.split(/; */).find(k=>k.startsWith(cookie+'='))?.slice(cookie.length+1);
      return !!token&&keys.some(k=>k.until>Date.now()&&k.hash===digest(token));
    },
    async redeem(res,token){
      if(Date.now()>from+60000){misses=0;from=Date.now()}
      if(!pending||pending.until<Date.now()||++misses>10||![pending.secret,pending.pin].includes(token))return false;
      pending=null;
      const secret=random();
      keys=[...keys.slice(-7),{hash:digest(secret),until:Date.now()+604800000}];
      if(file)await replace(file,keys);
      res.setHeader('Set-Cookie',cookie+'='+secret+'; Max-Age=604800; Path=/; HttpOnly; SameSite=Strict');
      return true;
    }
  };
}
