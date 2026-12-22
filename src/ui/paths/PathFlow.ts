import type Phaser from 'phaser';
import type { LearningMode } from '../../types';
import type { VictoryData } from '../../scenes/VictoryScene';
import type { VictoryDestination } from '../../loading/victory-destination';
import { PracticeSystem } from '../../systems/PracticeSystem';
import { rewardVoice, victoryReceipt } from '../../systems/MathoriaFeedback';
import { sharedArt } from './Guests';
import { resultCues, victoryCue } from './PathSpeech';
import { pathSequence, type Step } from './PathSequence';
import { PathSurface } from './PathSurface';
import { pathChoice } from './PathChoice';
import { personalCard } from './PathResults';
import { personalRewards, receiptPages, sharedResult } from './SharedResult';

export interface FlowOptions {
    shared?: boolean;
    afterJingle?: () => Promise<void>;
    visible?: (step: Step) => void;
    finish: () => void;
}

export class PathFlow {
    private surface: PathSurface;
    private sequence: Step[];
    private cursor = -1;
    private rewardPage = 0;
    private ready = false;
    private choose?: (mode: LearningMode) => void;

    constructor(private scene: Phaser.Scene, private data: VictoryData, private destination: VictoryDestination,
        private options: FlowOptions) {
        this.surface = new PathSurface(scene);
        this.sequence = pathSequence(data.learningResults!, options.shared);
        scene.input.keyboard?.on('keydown-SPACE', this.advance, this).on('keydown-ENTER', this.advance, this);
        this.surface.root.once('destroy', () => {
            scene.input.keyboard?.off('keydown-SPACE', this.advance, this).off('keydown-ENTER', this.advance, this);
        });
        this.next();
    }

    advance(): void {
        if (!this.ready || this.choose || !this.scene.sys.isActive()) return;
        this.ready = false;
        if (this.sequence[this.cursor].kind === 'shared' && ++this.rewardPage < receiptPages(this.data)) {
            this.cursor--;
        }
        this.next();
    }

    select(mode: LearningMode): void { if (this.scene.sys.isActive()) this.choose?.(mode); }

    private next() {
        this.choose = undefined;
        this.ready = false;
        const step = this.sequence[++this.cursor];
        const panel = this.surface;
        if (!step) {
            panel.destroy();
            this.options.finish();
            return;
        }
        panel.clear();
        const { kind, owner } = step;
        const player = this.data.players![owner]!;
        const result = this.data.learningResults![owner];
        const reward = this.data.coopMode ? owner ? this.data.practiceRewardB : this.data.practiceRewardA : this.data.practiceReward;
        panel.root.setData({ kind, owner, ready: false });
        if (kind === 'choice') {
            const profile = this.data.coopMode ? owner ? 'B' : 'A' : 'active';
            const target = PracticeSystem.getOverview(profile)?.practiceTargetId;
            if (!target) { this.next(); return; }
            this.choose = pathChoice(panel, player, target, result.after.progress?.targetId,
                mode => PracticeSystem.setMode(mode, undefined, profile, 'battle'), () => this.next(),
                !result.before.introduced, this.options.afterJingle);
            this.options.visible?.(step);
            return;
        }
        let paint: Promise<boolean>, button = 'Continue';
        const voice: string[] = [];
        if (kind === 'shared') {
            paint = sharedResult(panel, this.data, this.destination, this.rewardPage);
            if (this.rewardPage === 0) {
                voice.push(victoryCue(sharedArt(this.data), this.data));
                // No singular "you earned..." on a joint screen. Each portrait
                // can have a different payout or no crystals at all.
                if (this.data.coopMode) {
                    if (this.data.personalLoot?.length === 2 && this.data.personalLoot.every(loot => loot?.crystalDrops.length)) voice.push('vo.paths.win.crystals');
                } else {
                    const rewardId = rewardVoice(victoryReceipt(this.data, 0));
                    if (rewardId) voice.push(rewardId);
                }
            }
        } else {
            panel.owner(panel.host('Child'), player);
            if (kind !== 'level' || result.before.selection.mode !== 'practice' && !result.opened.length) {
                personalRewards(panel, this.data, owner);
            }
            const art = personalCard(panel, kind, result, reward);
            if (art === '06-cesta-k-cechu' || art === '07-cech-otevreny') button = 'GuildContinue';
            paint = panel.paint(art, [], false, result.after.progress?.percentage);
            voice.push(...resultCues(kind, result, reward?.journey, !!this.data.coopMode));
        }
        const forward = panel.button(button, 'Pokračovat', () => this.advance());
        forward.action.disableInteractive();
        panel.announce(voice, paint, this.options.afterJingle);
        const position = this.cursor;
        void Promise.all([paint, new Promise(resolve => this.scene.time.delayedCall(380, () => resolve(true)))]).then(() => {
            if (!panel.root.active || position !== this.cursor) return;
            forward.action.setInteractive({ useHandCursor: true });
            this.ready = true;
            this.options.visible?.(step);
        });
    }
}
