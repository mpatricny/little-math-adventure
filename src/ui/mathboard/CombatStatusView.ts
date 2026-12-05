import Phaser from 'phaser';
import { combatStatusLayout, type CombatStatusState, type StatusBounds } from './CombatStatusLayout';
import bounds from '../../../public/assets/ui/combat-status-v3/alpha-bounds.json';
import numberFont from '../../../public/assets/ui/combat-status-v3/number-font.json';
import { statusNumber } from './StatusNumberFont';

// Literal texture keys are discovered by the production/offline asset collector.
export const STATUS_TEXTURES:Record<string,string>={
    hero:'combat-status-hero-v3','hero-active':'combat-status-hero-active-v3',
    sword:'combat-status-sword-v3','sword-active':'combat-status-sword-active-v3',
    shield:'combat-status-shield-v3','shield-active':'combat-status-shield-active-v3',
    paw:'combat-status-paw-v3','paw-active':'combat-status-paw-active-v3',
    threat:'combat-status-threat-v3','threat-active':'combat-status-threat-active-v3',
    'slot-empty':'combat-status-slot-empty-v3','slot-ok':'combat-status-slot-ok-v3',
    'slot-quick':'combat-status-slot-quick-v3','slot-miss':'combat-status-slot-miss-v3',
    'slot-current':'combat-status-slot-current-v3',seal:'combat-status-seal-v3',link:'combat-status-link-v3',
    'parchment-patch':'combat-status-parchment-patch-v3','exam-parchment-patch':'combat-status-exam-parchment-patch-v3',
    'exam-empty':'combat-status-exam-empty-v3','exam-ok':'combat-status-exam-ok-v3',
    'exam-miss':'combat-status-exam-miss-v3','exam-current':'combat-status-exam-current-v3',
    numbers:'combat-status-numbers-v3',
};

export function renderCombatStatus(scene:Phaser.Scene,root:Phaser.GameObjects.Container,state:CombatStatusState){
    root.removeAll(true);
    const layout=combatStatusLayout(state,bounds as Record<string,StatusBounds>);
    for(const p of layout.parts){
        const layer=p.tile?scene.add.tileSprite(p.x,p.y,p.width,p.height,STATUS_TEXTURES[p.key])
            :scene.add.image(p.x,p.y,STATUS_TEXTURES[p.key]);
        layer.setOrigin(0);
        if(!p.tile)layer.setScale(p.width/layer.width);
        root.add(layer);
    }
    for(const label of layout.labels)root.add(statusNumber(scene,label.value,label.x,label.y,label.size,numberFont));
    root.setData('statuses',layout.statuses).setData('value',layout.value).setData('visibleWidth',layout.width);
    return layout;
}
