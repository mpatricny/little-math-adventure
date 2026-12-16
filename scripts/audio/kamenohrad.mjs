// Build offline, one title at a time. Originals in the supplied directory stay untouched.
// node scripts/audio/kamenohrad.mjs /path/to/selected/takes
// node scripts/audio/kamenohrad.mjs --sync  (refresh local preview from the published-size MP3s)
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {constants, existsSync} from 'node:fs';
import {readFile, writeFile, copyFile, rename, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';

const root=fileURLToPath(new URL('../..',import.meta.url));
const dir=join(root,'docs/design-drafts/silverpond-passage-v4/pribeh');
const manifest=join(root,'public/assets/data/audio.json');
const catalog=JSON.parse(await readFile(manifest,'utf8'));
const meta=join(root,'docs/audio/kamenohrad-stopy.json');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=obj=>JSON.stringify(obj,null,2)+'\n';
const [arg]=process.argv.slice(2);
const rate=48000;
const idOf=n=>Object.keys(catalog.music).find(id=>id.startsWith('m'+String(n).padStart(2,'0')+'_'));
// Each period is chosen by listening to the last cadence and the return of
// the opening figure. The final decay is allowed to ring over the pickup.
// Blue Caverns arrived encoded. Keep the packets, use two quiet streams
// to return to the opening harp before the loud standalone closing chord.
const cues=[
 ['m11_above_the_lake','Above the Lake.wav',161.34],
 ['m12_empty_marketplace','Empty Marketplace.wav',170.00],
 ['m13_wheel_and_rails','Wheel and Rails.wav',111.82],
 ['m14_blue_caverns','Blue Caverns.mp3',null],
 ['m15_in_the_circle','In the Circle.wav',75.47],
 ['m16_first_descent','First Descent.wav',103.60],
 ['m17_under_the_mountain','Under the Mountain.wav',176.37]
];
const ffmpeg=process.env.FFMPEG||'ffmpeg';
const args=['-nostdin','-hide_banner','-threads','1','-filter_threads','1','-filter_complex_threads','1'];
async function inspect(path){
 const scan=spawnSync(ffmpeg,[...args,'-i',path,'-vn','-af','ebur128=peak=true:framelog=verbose,astats=measure_perchannel=none:measure_overall=Number_of_samples','-f','null','-'],{encoding:'utf8'});
 if(scan.error)throw scan.error;
 const s=scan.stderr;
 const get=re=>Number(re.exec(s)?.[1]);
 const samples=get(/Number of samples:\s*([\d.]+)/);
 const lufs=get(/I:\s+(-?[\d.]+) LUFS/);
 const peak=get(/Peak:\s+(-?[\d.]+) dBFS/);
 if(scan.status||!s.includes('48000 Hz, stereo')||!(samples>40*rate&&peak<0&&lufs>-30&&lufs<-8))throw Error(s.slice(-1620));
 return {duration:samples/rate,lufs,peak};
}
async function build(from){
 const info=[];
 for(const [id,file,target] of cues){
  const path=join(from,file),original=await readFile(path);
  const title=file.slice(0,-4),input=await inspect(path);
  const url='/assets/audio/music/'+id+'.mp3',out=join(root,'public',url);
  const period=target&&Math.round(rate*target/1152)*1152;
  const tail=period?Math.round(rate*input.duration)-period:0;
  if(period&&tail<rate/2)throw Error('Zkontroluj nový střih '+file);
  const encoding=period?[
   '-filter_complex',[
    '[0:a]asplit[main][tail]',
    `[main]atrim=end_sample=${period},asetpts=PTS-STARTPTS,afade=in:ns=360[start]`,
    `[tail]atrim=start_sample=${period},asetpts=PTS-STARTPTS,afade=out:ns=${tail}:curve=qsin[end]`,
    '[start][end]amix=inputs=2:duration=first:normalize=0[out]'
   ].join(';'),'-map','[out]','-c:a','libmp3lame','-q:a','3','-ar','48000'
  ]:['-map','0:a:0','-c:a','copy'];
  execFileSync(ffmpeg,[...args,'-loglevel','error','-y','-i',path,'-vn',...encoding,'-map_metadata','-1','-write_xing','1','-f','mp3',out+'.tmp']);
  const result=await inspect(out+'.tmp'),bytes=await readFile(out+'.tmp');
  if(Math.abs(result.duration-(period?period/rate:input.duration))>.035)throw Error('Nesouhlasí délka '+file);
  const gain=+Math.min(.33,10**((-25.8-result.lufs)/20)).toFixed(3);
  catalog.music[id]={url,title,gain,crossfade:period?2:2.55,sha256:hash(bytes),duration:result.duration,loopStart:0,
   loopEnd:period?result.duration:173.68,loopMode:period?'circular':'overlap'};
  info.push({id,file,sourceSha256:hash(original),input,bytes:bytes.length,...result,overlapSeconds:period?tail/rate:2.55});
  console.log(file,bytes.length,result.duration,result.lufs,result.peak);
 }
 for(const [id]of cues){
  const dest=join(root,'public',catalog.music[id].url);
  await rename(dest+'.tmp',dest);
 }
 // Preserve changes to sound effects and voices made while converting music.
 const latest=JSON.parse(await readFile(manifest,'utf8'));
 for(const [id]of cues)latest.music[id]=catalog.music[id];
 await writeFile(manifest,json(latest));
 await writeFile(meta,json(info));
}
async function sync(){
 const tracks={};
 await mkdir(join(dir,'zvuk'),{recursive:true});
 for(const n of [5,8,10,11,12,13,14,15,16,17]){
  const id=idOf(n),t=catalog.music[id];
  const src=join(root,'public',t.url),digest=hash(await readFile(src));
  if(t.sha256!==digest)throw Error('Kontrolní součet nesouhlasí '+id);
  const file='pribeh/zvuk/hora-'+digest.slice(0,16)+'.mp3';
  const dest=join(dir,'..',file);
  if(!existsSync(dest)||digest!==hash(await readFile(dest)))await copyFile(src,dest,constants.COPYFILE_FICLONE);
  const gain=({5:.10,8:.097,10:.09})[n]??+(t.gain*.39).toFixed(4);
  tracks[n]={id,title:t.title,file,gain,circular:t.loopMode==='circular',end:t.loopEnd,fade:t.crossfade};
 }
 await writeFile(join(dir,'album.js'),'// Generated by scripts/audio/kamenohrad.mjs --sync. No embedded music bytes.\nexport const album='+JSON.stringify(tracks,null,1)+';\n');
}
if(!arg)throw Error('Zadej adresář s vybranými nahrávkami nebo --sync');
if(arg!=='--sync')await build(resolve(arg));
await sync();
