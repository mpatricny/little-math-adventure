import Phaser from 'phaser';
import assets from '../../../public/assets/data/assets.json';
import layouts from '../../../public/assets/data/scenes.json';
import textures from '../../../public/assets/data/textures.json';
import profiles from '../../../src/data/arena-atmospheres.json';
import regions from '../../../src/data/arena-atmosphere-regions.json';
import { ArenaAtmosphere } from '../../../src/ui/ArenaAtmosphere';

const params = new URLSearchParams(location.search), level = params.get('arena') ?? '1';
const key = `arena-${level}-bg`, profile = (profiles as any)[key];
if (!profile) throw Error(`Arena ${level} is not ready`);
const elements = (layouts.scenes as any)[profile.layout].elements;
const select = document.querySelector<HTMLSelectElement>('#level')!;
for (const value of Object.values(profiles)) select.add(new Option(String(value.level),String(value.level),false,String(value.level)===level));
select.onchange = () => { params.set('arena',select.value); location.search = params.toString(); };
document.querySelector<HTMLImageElement>('#original')!.src = '/assets/' + (regions.arenas as any)[level].source;
let mode = 'motion', paused = false, particles = true;
class Preview extends Phaser.Scene {
    atmosphere!: ArenaAtmosphere;
    ready = false;
    constructor() { super('ArenaAtmospherePreview'); }
    preload(): void {
        for (const element of elements) {
            const def = element.asset.split('.').reduce((value: any, part: string) => value[part], assets);
            if (def.texture) {
                const path = (textures.images as any)[def.texture];
                this.load.image(def.texture, `/assets/${path.replace(/^library:/,'library/')}`);
            }
        }
    }
    create(): void {
        this.cache.json.add('assets',assets); this.cache.json.add('scenes',layouts);
        this.atmosphere = ArenaAtmosphere.create(this,key)!;
        this.ready = true; applyMode();
    }
}
const scene = new Preview();
const game = new Phaser.Game({type: params.get('renderer') === 'canvas' ? Phaser.CANVAS : Phaser.AUTO,
    parent:'stage',width:1280,height:720,scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},
    render:{antialias:true,roundPixels:false,powerPreference:'high-performance'},audio:{noAudio:true},scene});
function applyMode(): void {
    if (!scene.ready) return;
    const moving = mode === 'motion', fx = scene.atmosphere.backdrop;
    document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===mode)));
    document.querySelector<HTMLImageElement>('#original')!.hidden = mode!=='original';
    fx?.shader?.setVisible(moving);
    scene.atmosphere.background.setVisible(!moving || !fx?.shader);
    scene.atmosphere.motions.forEach(({image})=>image.setVisible(moving));
    fx?.particles.forEach(p=>p.image.setVisible(moving && particles));
    scene.atmosphere.setPaused(paused || !moving);
    scene.atmosphere.builder.get<Phaser.GameObjects.Image>('atmosphereFloor')?.setVisible(moving && !fx?.shader);
    if (!moving) scene.atmosphere.builder.get<Phaser.GameObjects.Image>('atmosphereLampImpact')?.setVisible(false);
}
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button=>button.onclick=()=>{mode=button.dataset.mode!;applyMode();});
document.querySelector<HTMLButtonElement>('#pause')!.onclick=event=>{paused=!paused;(event.currentTarget as HTMLButtonElement).textContent=paused?'Pokračovat':'Pozastavit';applyMode();};
document.querySelector<HTMLInputElement>('#particles')!.onchange=event=>{particles=(event.currentTarget as HTMLInputElement).checked;applyMode();};
document.querySelector<HTMLInputElement>('#focus')!.onchange=event=>scene.atmosphere.setMathActive((event.currentTarget as HTMLInputElement).checked);
let impactSequence=0;
for (const [id,damage,blocked] of [['hit',2,0],['block',0,2],['partial',1,1]] as const) {
    const button=document.querySelector<HTMLButtonElement>(`#${id}`)!;button.hidden=false;
    button.onclick=()=>scene.atmosphere.playImpact({id:`preview:${++impactSequence}`,x:640,y:530,damage,blocked});
}
const timer=setInterval(()=>{if(scene.ready)document.querySelector('#status')!.textContent=`${scene.atmosphere.backdrop?.shader?'WebGL':'Canvas / úsporný'} · ${Math.round(game.loop.actualFps)} fps`;},500);
window.addEventListener('pagehide',()=>{clearInterval(timer);game.destroy(true);},{once:true});
(window as any).__ARENA_PREVIEW__={game,scene};
