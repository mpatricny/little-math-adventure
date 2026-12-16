// Private two-seat server. Default = loopback, in-memory rehearsal on copies.
// A deliberate --family launch is required for the home network and real saves.
import {createServer} from 'node:http';
import {networkInterfaces} from 'node:os';
import {join,extname} from 'node:path';
import {readFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {gzipSync,createGzip} from 'node:zlib';
import {pipeline,Readable} from 'node:stream';
import {makeEngine,draft} from './engine.mjs';
import {edition} from './vydani.mjs';
import {makeJournal} from './denik.mjs';
import {journalPage} from './prehled.mjs';
import {makeProgress} from './progress.mjs';
import {makePairing,enter} from './pair.mjs';
import {liveMembers,testCopies,home,archive} from './members.mjs';

const live=process.argv.includes('--family');
// Load a sealed set of player files once. Never expose the surrounding
// save directory, review tools, new drafts, or an unfinished build.
const packedMode=process.argv.includes('--hora');
const selected=process.argv.find(arg=>arg.startsWith('--verze='))?.slice(8);
let active=packedMode?await edition(selected):{};
if(packedMode)process.on('SIGUSR2',async()=>{
 // Finish in-flight requests using their original edition. All tablet
 // sessions, pending saves and pairing cookies survive a content update.
 try{
  const fresh=await edition(undefined,true);
  active=fresh;
  console.log('Aktivní vydání',fresh.release.version);
 }catch(e){console.error('Původní vydání zůstává aktivní.',e.message)}
});
const port=Number(process.env.TRIP_PORT||(live?8791:18889));
const wifi=networkInterfaces().en0?.find(i=>i.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address));
if(live&&!wifi)throw Error('Chybí domácí síť.');
const host=live?wifi.address:'127.0.0.1';
const peers=live?await liveMembers((process.env.TRIP_PLAYERS??'').split(',')):await testCopies();
const journal=makeJournal(live?join(home,'denik.json'):null);
const progress=makeProgress(await makeEngine(),peers,live?archive:undefined,journal);
const pair=await makePairing(host+':'+port,live?join(home,'devices.json'):null);
const boot=await progress.load();
console.log(live?'Rodinná výprava':'Zkouška na kopiích',boot.map(p=>[p.level,p.profile.mathStats.totalAttempts,p.profile.band]));
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg'};
const content=/^\/(?:vyprava\/(?:mereni\.js|hra\.js|satna\.(?:css|js)|rodina\.js)|dvojice\/Satna\.html|(?:Odpluti|Vystup|Cesta|Most-v3|Scenar)\.html|revize\/boj\/(?:index\.html|hra\.js)|scenar\/\.web\/(?:[a-f0-9]{24}\.webp|hudba-[a-f0-9]{24}\.mp3)|pribeh\/zvuk\/[a-zA-Z0-9_.-]+\.mp3)$/;
const fallback=`<script>if(!crypto.randomUUID)crypto.randomUUID=function(){const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;return Array.from(b,(v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('')}</script>`;
const num=ip=>ip.split('.').reduce((n,d)=>(n<<8)|Number(d),0);
async function body(req){
  let s='';req.setEncoding('utf8');
  for await(const d of req){s+=d;if(s.length>60000)throw new TypeError('Velká zpráva.')}
  return JSON.parse(s);
}
function service(local){
  const domain=(local?'127.0.0.1':host)+':'+port;
  return createServer(async(req,res)=>{
    const {release,bundle}=active;
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','SAMEORIGIN');
    res.setHeader('Permissions-Policy','microphone=(), camera=(), geolocation=()');
    const gzip=/(?:^|,)\s*gzip\s*(?:;\s*q=(?!0(?:\.0*)?(?:\s*,|\s*$))[\d.]+\s*)?(?:,|$)/i.test(req.headers['accept-encoding']||'');
    function compressed(source,mime){
      res.writeHead(200,{'Content-Type':mime,'Content-Encoding':'gzip'});
      if(req.method==='HEAD'){source.destroy();res.end();return}
      // Stream the static base64 art without synchronously holding up
      // the other player's answer receipt or a voice Range request.
      pipeline(source,createGzip({level:2}),res,error=>{if(error)res.destroy()});
    }
    function end(code,data='',mime='text/plain'){
      res.writeHead(code,{'Content-Type':mime});res.end(data);
    }
    function json(data){
      let bytes=Buffer.from(JSON.stringify(data));
      if(bytes.length>4096&&gzip){
        bytes=gzipSync(bytes,{level:2});res.setHeader('Content-Encoding','gzip');
      }
      end(200,bytes,'application/json');
    }
    try{
      if(req.headers.host!==domain||(!local&&((num(req.socket.remoteAddress)^num(host))&num(wifi.netmask))))return end(403);
      const url=new URL(req.url,'http://'+domain);
      const path=url.pathname;
      const post=req.method==='POST';
      if(post&&(req.headers.origin!=='http://'+domain||req.headers['content-type']!=='application/json'))return end(403);
      if(!['GET','HEAD','POST'].includes(req.method))return end(405);
      if(path==='/favicon.ico')return end(204);
      if(local&&!post&&path==='/rozbor'){
        res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");
        return end(200,journalPage(await journal.list(),boot.map(p=>p.name),Number(url.searchParams.get("vyprava"))),types['.html']);
      }
      if(local&&!post&&path==='/tablet')return end(200,pair.page(),types['.html']);
      if(post&&path==='/pair')return end(await pair.redeem(res,(await body(req)).token)?204:403);
      const fileKey=path.slice(1);
      const packed=release&&Object.hasOwn(release.files,fileKey);
      if(release)res.setHeader('X-Kamenohrad',release.version);
      const childBoard=path==='/revize/boj/hra.js'||packed&&/^revize\/boj\/(?:mesto|ritual|(?:obraz|misto)-[0-9a-f]{14})\.js$/.test(fileKey);
      if(!(local||pair.authenticated(req)||childBoard)){
        if(!post&&path==='/')return end(200,enter,types['.html']);
        return end(403);
      }
      if(post){
        if(path==='/study'){await journal.receive(await body(req));return end(204)}
        if(path!=='/progress')return end(404);
        return json(await progress.record(await body(req)));
      }
      if(path==='/family')return json(await progress.load(live));
      if(path==='/'){
        const html=await readFile(join(bundle||draft,'Vyprava.html'),'utf8');
        return end(200,html.replace('<html lang="cs">','<html lang="cs" data-study data-family'+(live?'':' data-rehearsal')+'>'),types['.html']);
      }
      if(release?!packed||path==='/Vyprava.html':!content.test(path))return end(404);
      const file=bundle?join(bundle,fileKey):join(draft,path==='/Scenar.html'?'scenar/.web/page.html':path);
      const mime=types[extname(file)];
      const {size,mtimeMs}=await stat(file);
      const tag=packed?'"'+release.files[fileKey]+'"':'"'+size+'-'+Math.floor(mtimeMs)+'"';
      const hashed=packed&&/^(?:revize\/boj\/(?:obraz|misto)-[a-f0-9]{14}\.js|scenar\/\.web\/[a-f0-9]{24}\.webp|pribeh\/zvuk\/hora-[a-f0-9]{16}\.mp3)$/.test(fileKey);
      res.setHeader('Cache-Control',hashed?'private, max-age=604800, immutable':'private, no-cache');
      const script=size>4096&&/\.(?:html|css|js)$/.test(path);
      if(script)res.setHeader('Vary','Accept-Encoding');
      const zipped=script&&gzip&&!req.headers.range;
      const etag=zipped?tag.slice(0,-1)+'-gzip"':tag;
      res.setHeader('ETag',etag);
      if(req.headers['if-none-match']===etag)return end(304);
      if(/^\/[A-Z].*\.html$/.test(path)){
        const template=await readFile(file,'utf8');
        const body=template.replace('<head>','<head>'+fallback);
        if(zipped)return compressed(Readable.from([body]),mime);
        return end(200,body,mime);
      }
      if(zipped)return compressed(createReadStream(file),mime);
      let start=0,last=size-1;
      const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
      if(range){
        start=Number(range[1]);if(range[2])last=Math.min(Number(range[2]),last);
        if(start>last)return end(416);
        res.setHeader('Content-Range','bytes '+start+'-'+last+'/'+size);
      }
      res.writeHead(range?206:200,{'Content-Type':mime,'Content-Length':last-start+1,'Accept-Ranges':'bytes'});
      if(req.method==='HEAD')return res.end();
      const stream=createReadStream(file,{start,end:last});
      stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
    }catch(error){
      const code=error?.code==='ENOENT'?404:error instanceof SyntaxError||error instanceof TypeError?400:503;
      console.warn('Výprava',code,live?'':String(error.message).slice(0,90));
      if(!res.headersSent)end(code);else res.destroy();
    }
  });
}
// Warm the new process before handing over the household tablet port.
// It must never choose another address or start another copy silently.
const handoverUntil=Date.now()+(process.argv.includes('--wait-port')?120000:0);
async function listen(local,addr){
  const server=service(local);
  let warned=false;
  await new Promise((resolve,reject)=>{
    const start=()=>server.listen(port,addr);
    const failed=error=>{
      if(error.code!=='EADDRINUSE'||Date.now()>=handoverUntil){reject(error);return}
      if(!warned){console.log('Připraveno. Čekám na uvolnění portu',port);warned=true}
      setTimeout(start,100);
    };
    server.on('error',failed);
    server.once('listening',()=>{server.off('error',failed);resolve()});
    start();
  });
  console.log('http://'+addr+':'+port+'/');
  return server;
}
const servers=[await listen(true,'127.0.0.1')];
if(live)servers.push(await listen(false,host));
// Allow an in-flight save to be confirmed before a normal restart.
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{
  for(const server of servers)server.close();
});
