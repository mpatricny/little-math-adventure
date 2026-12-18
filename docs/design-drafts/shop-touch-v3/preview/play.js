import Phaser from 'phaser';
import {ShopScene} from '../../../../src/scenes/ShopScene';
import {SilverpondShopMockScene} from '../../../../src/scenes/SilverpondShopMockScene';
import {registerLoadedAnimations} from '../../../../src/systems/SceneAssetPlugin';
import {uiTemplateLoader} from '../../../../src/systems/UiTemplateLoader';
import {gameAudio} from '../../../../src/audio/AudioDirector';
import {GameStateManager} from '../../../../src/systems/GameStateManager';
import {MasterySystem} from '../../../../src/systems/MasterySystem';
import {CoopSessionManager} from '../../../../src/systems/CoopSessionManager';
import {initialGear} from '../../silverpond-passage-v4/revize/boj/dilna.js';
import {addLocalEquipment} from '../../silverpond-passage-v4/revize/boj/vystroj.js';
import {prepareShopD,mountShopD} from '../../silverpond-passage-v4/revize/varianty/obchod/obchod-d.js';
import {registerRoom,animateRoom} from '../../silverpond-passage-v4/revize/varianty/dilny/svetlo.js';

const local=globalThis.__training;
const {city,pair,shop,common,nine,layout,art,sounds}=local;
const {templates,tables,bank}=shop;
const mountain=city==='kamenohrad';
const silver=city==='silverpond';
const shopKey=silver?'SilverpondShopMockScene':'ShopScene';

let speaking;
function play(key) {
    const clip=sounds[key];
    if(!clip)return;
    const audio=new Audio(clip.url);
    audio.volume=clip.gain;
    audio.play().catch(()=>{});
    return audio;
}
local.sound=play;
const audio=gameAudio();
audio.cancel=()=>{speaking?.pause();speaking=null;};
audio.speak=key=>{audio.cancel();speaking=play(key);};

class Armory extends ShopScene {
    constructor(){super({cityId:'kamenohrad',showGuides:false});}
    create(){
        super.create();
        mountShopD(this);
        animateRoom(this,'shop');
    }
}

class Back extends Phaser.Scene {
    constructor(){super(silver?'SilverpondTownMockScene':'TownScene');}
    create(){local.home();}
}

function visitors(){
    const game=GameStateManager.getInstance();
    for(let i=0;i<(pair?2:1);i++){
        game.reset(i?'boy_knight':'girl_knight',i?'Borek':'Ada',i);
        const player=game.getPlayer();
        player.coins={copper:1000,silver:0,gold:0,pouch:0};
        player.seenGuides=['shop.intro.v1'];
        if(mountain)Object.assign(player,initialGear);
        game.getMasteryData();
        game.save();
    }
    MasterySystem.destroyInstance();
    if(pair && !CoopSessionManager.getInstance().startSession(0,1))throw Error('Chybí spoluhráč');
}

class Entry extends Phaser.Scene {
    constructor(){super('Entry');}
    preload(){
        if(mountain){
            tables.scenes=prepareShopD(tables.scenes,templates,bank.shopD);
            Object.assign(tables.textures.images,shop.enamel);
            registerRoom('shop',tables,bank);
            addLocalEquipment(common.items);
        } else {
            tables.scenes.scenes.ShopScene=layout;
            Object.assign(tables.textures.images,art);
            for(const key of ['courier','terraceView','sword-star','sword-amber','sword-iron','shield-star','shield-amber','shield-iron'])
                delete tables.textures.images[key];
        }
        for(const [key,value] of Object.entries({...common,...tables}))this.cache.json.add(key,value);
        this.registry.set('nineSlices',nine);
        uiTemplateLoader.templates=new Map(templates.map(t=>[t.id,t]));
        uiTemplateLoader.loaded=true;
        this.load.once('loaderror',event=>local.fail(new Error('Chybí '+event.key)));
        for(const [key,path] of Object.entries(tables.textures.images))this.load.image(key,bank[path]);
        for(const [key,def] of Object.entries(tables.textures.spritesheets)){
            const {frameWidth,frameHeight,frameCount}=def;
            this.load.spritesheet(key,bank[def.path],{frameWidth,frameHeight,...(frameCount?{endFrame:frameCount-1}:{})});
        }
    }
    create(){
        registerLoadedAnimations(this);
        visitors();
        this.scene.start(shopKey);
    }
}

async function start(){
    if(mountain && shop.face){
        const font=new FontFace('Kamenohrad','url(data:font/woff2;base64,'+shop.face+')');
        document.fonts.add(await font.load());
    }
    const game=new Phaser.Game({
        parent:'stage',type:Phaser.AUTO,width:1280,height:720,banner:false,
        backgroundColor:'#130e0c',audio:{noAudio:true},
        scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},
        scene:[Entry,mountain?Armory:silver?SilverpondShopMockScene:ShopScene,Back],
    });
    local.game=game;
    game.events.on('poststep',function ready(){
        if(!game.scene.isActive(shopKey))return;
        game.events.off('poststep',ready);
        document.getElementById('wait').hidden=true;
    });
}
start().catch(local.fail);
