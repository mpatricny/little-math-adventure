// Export the approved V2 frame and its two portrait rims at source resolution.
// The game supplies the faces, balances and active seat.
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
const out=name=>fileURLToPath(new URL('../../../public/assets/ui/town-hud-a/coop-'+name+'.png',import.meta.url));
const crop={left:1106,top:24,width:328,height:100};
const source=await sharp(fileURLToPath(new URL('v2.png',import.meta.url))).extract(crop).png().toBuffer();
const mask=(w,h,shape)=>Buffer.from(`<svg width="${w}" height="${h}">${shape}</svg>`);
const sockets=[2,49];
const edge=mask(328,100,'<path d="M1 14L14 1H315L327 14V87L316 99H13L1 87Z"/>');
const holes=mask(328,100,sockets.map(y=>`<circle cx="39.5" cy="${y+24}" r="23.6"/>`).join(''));
await sharp(source).composite([{input:edge,blend:'dest-in'},{input:holes,blend:'dest-out'}]).toFile(out('resources'));
const rim=mask(49,48,'<circle cx="24.5" cy="24" r="22.2" fill="none" stroke="white" stroke-width="4.3"/>');
for (const [i,top] of sockets.entries()) {
    await sharp(source).extract({left:15,top,width:49,height:48})
        .composite([{input:rim,blend:'dest-in'}]).toFile(out(i?'bronze':'gold'));
}
