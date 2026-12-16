import { readFileSync } from 'node:fs';
import path from 'node:path';

// Canvas planes, actor sheets and fonts bypass Phaser's texture loader.
// Share the runtime manifest between the distribution and the offline worker.
export function pythiaFiles(root) {
    const file = path.join(root, 'src/data/pythia-art.json');
    const names = Object.values(JSON.parse(readFileSync(file, 'utf8')));
    const forge = Object.values(JSON.parse(readFileSync(path.join(root,'src/data/forge-art.json'),'utf8')));
    return [...new Set(names)].map(name => 'assets/ui/pythia/' + name)
        .concat(forge.map(name => 'assets/ui/forge/' + name));
}
