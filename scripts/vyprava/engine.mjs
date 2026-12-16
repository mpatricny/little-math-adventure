// Load the game's actual curriculum and progression code without booting Phaser,
// registering telemetry or letting a game singleton touch a development slot.
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

export const root = fileURLToPath(new URL('../..',import.meta.url));
export const draft = resolve(root,'docs/design-drafts/silverpond-passage-v4');
export const isolatedEngine={name:'expedition',setup(b){
      b.onResolve({filter:/^phaser$/},()=>({path:'phaser',namespace:'engine'}));
      b.onLoad({filter:/.*/,namespace:'engine'},()=>({contents:'export default {Scene:class {},Utils:{String:{UUID:()=>globalThis.crypto.randomUUID()}},Math:{Between:(a,b)=>a+Math.floor(Math.random()*(b-a+1))}}'}));
      b.onResolve({filter:/\/SaveSystem$/},()=>({path:resolve(draft,'cech/pamet.js')}));
      b.onResolve({filter:/\/AnalyticsClient$/},()=>({path:'skip',namespace:'trip'}));
      b.onLoad({filter:/.*/,namespace:'trip'},()=>({contents:'export const analytics=()=>null;export class AnalyticsClient {}'}));
    }};
export async function makeEngine() {
  const bundle = await build({
    absWorkingDir:root,entryPoints:['scripts/vyprava/math.js'],bundle:true,
    write:false,format:'cjs',metafile:true,charset:'utf8',platform:'node',target:'node20',
    define:{'import.meta.env':'{"MODE":"pilot","DEV":false,"PROD":false,"BASE_URL":"/"}'},
    plugins:[isolatedEngine]
  });
  const files=Object.keys(bundle.metafile.inputs);
  if(files.some(f=>/\/(SaveSystem|AnalyticsClient)\.ts$|(^|\/)(auth|server|prisma)\//.test(f)))throw Error('Závislost mimo výpravu.');
  const mod={exports:{}};
  const logger={...console,log:()=>{}};
  // This is the local, fixed entry point above. Player input is never executable.
  Function('module','exports','require','console',bundle.outputFiles[0].text)(mod,mod.exports,createRequire(import.meta.url),logger);
  return mod.exports;
}
