import fs from 'node:fs/promises';
import sharp from 'sharp';

const root = new URL('../', import.meta.url).pathname;
const spec = JSON.parse(await fs.readFile(`${root}src/data/arena-atmosphere-regions.json`, 'utf8'));
const levels = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(spec.arenas);
const width = 1280, height = 720;
const svg = body => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="black"/>${body}</svg>`);
const poly = p => `<polygon points="${p.map(p => p.join(',')).join(' ')}" fill="white"/>`;
const raster = async (body, blur = .3) => sharp(svg(body)).removeAlpha().greyscale().blur(blur).raw().toBuffer();
const circle = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="white"/>`;

for (const level of levels) {
    const config = spec.arenas[level];
    if (!config) throw new Error(`Unknown arena ${level}`);
    const source = `${root}docs/design-drafts/mathoria-arena-atmosphere-v1/arena-${level}/source`;
    const output = `${root}public/assets/images/arenas/atmosphere-v1/arena-${level}`;
    await fs.mkdir(output, { recursive: true });
    const original = await sharp(`${root}public/assets/${config.source}`).removeAlpha().raw().toBuffer();
    const generated = await sharp(`${source}/clean-source.png`).resize(width, height).removeAlpha().raw().toBuffer();
    const clean = Buffer.from(original), cleanup = Buffer.alloc(width * height), mechanicalRepair = Buffer.alloc(width * height), layers = [];
    for (const layer of config.layers) {
        const shape = () => layer.ellipse
            ? `<ellipse cx="${layer.ellipse[0]}" cy="${layer.ellipse[1]}" rx="${layer.ellipse[2]}" ry="${layer.ellipse[3]}" fill="white"/>`
            : poly(layer.polygon);
        const path = (extra = 0) => layer.chain?.length ? `<polyline points="${layer.chain.map(p => p.join(',')).join(' ')}" fill="none" stroke="white" stroke-width="${layer.width + extra}" stroke-linecap="round" stroke-linejoin="round"/>` : '';
        const body = shape().replace('fill="white"', 'fill="white" stroke="white" stroke-width="1.5" stroke-linejoin="round"') + path(2);
        const mask = await raster(body, .35);
        // Extend the repaired background beyond the moving silhouette, feathering the join.
        const repair = await raster(shape().replace('fill="white"', 'fill="white" stroke="white" stroke-width="12" stroke-linejoin="round"') + path(10), 1.1);
        if (mask.length !== width * height || repair.length !== width * height) throw new Error('Mask channel mismatch');
        for (let i = 0; i < cleanup.length; i++) { cleanup[i] = Math.max(cleanup[i], repair[i]); mechanicalRepair[i]=Math.max(mechanicalRepair[i],repair[i]); }
        let x0 = width, y0 = height, x1 = 0, y1 = 0;
        for (let i = 0; i < mask.length; i++) if (mask[i] > 1) {
            const x = i % width, y = Math.floor(i / width);
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(width - 1, x1 + 2); y1 = Math.min(height - 1, y1 + 2);
        const bounds = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
        const rgba = Buffer.alloc(bounds.width * bounds.height * 4);
        for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
            const from = (y + bounds.top) * width + x + bounds.left, to = (y * bounds.width + x) * 4;
            for (let c = 0; c < 3; c++) rgba[to+c] = original[from*3+c];
            rgba[to+3] = mask[from];
        }
        await sharp(rgba, { raw: { width: bounds.width, height: bounds.height, channels: 4 } }).png().toFile(`${output}/${layer.id}.png`);
        layers.push({ ...layer, bounds });
    }
    const light = await raster((config.cleanLight ?? []).map(poly).join('') + (config.particleClean ?? []).map(p => circle(...p)).join(''), 4);
    const repairs = await raster((config.cleanRegions ?? []).map(poly).join(''), .6);
    for (let i = 0; i < cleanup.length; i++) {
        cleanup[i] = Math.max(cleanup[i], light[i], repairs[i]);
        if (cleanup[i] < 2) cleanup[i] = 0;
    }
    // Match the generated repair to the original boundary in gradient space. The image model
    // supplies the missing wall texture; this removes colour seams without importing its layout.
    const active = [];
    for (let y = 1; y < height-1; y++) for (let x = 1; x < width-1; x++) if (cleanup[y*width+x]) active.push(y*width+x);
    const solution = Float32Array.from(original), gradient = new Float32Array(original.length);
    for (const i of active) for (let c = 0; c < 3; c++) {
        gradient[i*3+c] = config.harmonicMechanicalRepair && mechanicalRepair[i] > 0 ? 0
            : 4*generated[i*3+c] - generated[(i-1)*3+c] - generated[(i+1)*3+c] - generated[(i-width)*3+c] - generated[(i+width)*3+c];
    }
    for (let iteration = 0; iteration < 400; iteration++) {
        let error = 0;
        for (const i of active) for (let c = 0; c < 3; c++) {
            const at = i*3+c;
            const next = (solution[(i-1)*3+c] + solution[(i+1)*3+c] + solution[(i-width)*3+c] + solution[(i+width)*3+c] + gradient[at]) / 4;
            const delta = 1.65*(next-solution[at]); solution[at] += delta; error = Math.max(error,Math.abs(delta));
        }
        if (error < .015) break;
    }
    for (const i of active) for (let c = 0; c < 3; c++) {
        const a = cleanup[i] / 255;
        clean[i*3+c] = Math.max(0,Math.min(255,Math.round(original[i*3+c]*(1-a)+solution[i*3+c]*a)));
    }

    // Detect compact bright amber cores against their local stone, never the broad skylight.
    const blur = await sharp(original, { raw: { width, height, channels: 3 } }).blur(5).raw().toBuffer();
    const marked = new Uint8Array(width * height), lights = [];
    for (let y = 8; y < 312; y++) for (let x = 4; x < width - 4; x++) {
        const i = y * width + x, [r, g, b] = original.subarray(i * 3, i * 3 + 3);
        if (r > 173 && g > 96 && b < 125 && r - g > 25 && g - b > 37 && g - blur[i * 3 + 1] > 20) marked[i] = 1;
    }
    for (let start = 0; start < marked.length; start++) if (marked[start] === 1) {
        const queue = [start]; marked[start] = 2;
        let sx = 0, sy = 0, x0 = width, x1 = 0, y0 = height, y1 = 0;
        for (let q = 0; q < queue.length; q++) {
            const i = queue[q], x = i % width, y = Math.floor(i / width);
            sx += x; sy += y; x0 = Math.min(x0,x); x1 = Math.max(x1,x); y0 = Math.min(y0,y); y1 = Math.max(y1,y);
            for (const next of [i-1,i+1,i-width,i+width]) if (next >= 0 && next < marked.length && marked[next] === 1) { marked[next] = 2; queue.push(next); }
        }
        if (queue.length < 3 || queue.length > 260 || x1-x0 > 26 || y1-y0 > 26) continue;
        const x = sx / queue.length, y = sy / queue.length;
        // Moving gold objects receive their own highlights; do not leave their glow nailed to the wall.
        if (cleanup[Math.round(y) * width + Math.round(x)] > 10) continue;
        lights.push([x, y, Math.max(3, (Math.max(x1-x0,y1-y0) + 4) / 2)]);
    }
    if (config.lights) lights.splice(0, lights.length, ...config.lights);
    const amber = await raster(lights.map(p => circle(...p)).join(''), 2.4);
    const colored = await raster((config.coloredLights ?? []).map(p => circle(...p)).join('') + (config.coloredRegions ?? []).map(poly).join(''), 1.5);
    let floor = Buffer.alloc(width*height);
    if (config.floor) {
        const area = await raster(poly(config.floor.region), .4);
        const excluded = await raster(config.floor.exclude.map(poly).join(''), .4);
        const core = Buffer.alloc(width*height);
        for (let i=0;i<core.length;i++) {
            const [r,g,b] = clean.subarray(i*3,i*3+3);
            // Blue inlay under amber illumination is often R > B; compare with the local
            // sandstone colour ratios instead of testing whether blue simply exceeds red.
            const cool = Math.min(b-.60*r,g-.74*r);
            core[i] = Math.round(Math.max(0,Math.min(1,(cool-4)/18)) * area[i] * (1-excluded[i]/255));
        }
        const soft = await sharp(core,{raw:{width,height,channels:1}}).blur(1.05).greyscale().raw().toBuffer();
        for (let i=0;i<floor.length;i++) {
            floor[i] = Math.round(Math.max(core[i],soft[i]*.8)*(1-excluded[i]/255));
            if(floor[i]<2)floor[i]=0;
            if(!floor[i])continue;
            // Neutralise baked cyan without moving the engraved groove. All colour now comes
            // from the one runtime emitter, so orange cannot mix with an immutable blue line.
            const a=floor[i]/255, luminance=.3*clean[i*3]+.5*clean[i*3+1]+.2*clean[i*3+2];
            for(let c=0;c<3;c++)clean[i*3+c]=Math.round(clean[i*3+c]*(1-a)+luminance*[.77,.65,.44][c]*a);
            cleanup[i]=Math.max(cleanup[i],floor[i]);
        }
    }
    const emission = Buffer.alloc(width * height * 3);
    for (let i = 0; i < amber.length; i++) { emission[i * 3] = amber[i]; emission[i * 3+1] = colored[i]; emission[i*3+2] = floor[i]; }
    if(config.floor) {
        // Canvas fallback uses the same authored mask and preserves the same colour semantics.
        const rgba=Buffer.alloc(width*height*4);
        for(let i=0;i<floor.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=255;rgba[i*4+3]=floor[i];}
        await sharp(rgba,{raw:{width,height,channels:4}}).png().toFile(`${output}/floor-emission.png`);
    }
    await sharp(emission, { raw: { width, height, channels: 3 } }).png().toFile(`${output}/emission-mask.png`);
    await sharp(clean, { raw: { width, height, channels: 3 } }).webp({ lossless: true }).toFile(`${output}/clean.webp`);
    await sharp(cleanup, { raw: { width, height, channels: 1 } }).png().toFile(`${source}/cleanup-mask.png`);
    await sharp(original, { raw: { width, height, channels: 3 } }).composite([{ input: await sharp(emission,{raw:{width,height,channels:3}}).ensureAlpha(.5).png().toBuffer(), blend:'screen' }]).png().toFile(`${source}/emission-review.png`);
    let outsideDifference = 0, changedPixels = 0;
    for (let i = 0; i < cleanup.length; i++) {
        if (cleanup[i]) changedPixels++;
        else for (let c = 0; c < 3; c++) outsideDifference = Math.max(outsideDifference, Math.abs(original[i*3+c]-clean[i*3+c]));
    }
    const report = { level: Number(level), changedPixels, outsideDifference, lights, layers };
    await fs.writeFile(`${source}/asset-report.json`, JSON.stringify(report,null,2)+'\n');
    console.log({level,changedPixels,outsideDifference,lights:lights.length,layers:layers.length});
}
