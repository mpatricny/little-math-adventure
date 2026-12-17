import type Phaser from 'phaser';
import { outfitTexture } from '../../appearance/appearance.js';
import type { Artwork } from './scenery';
import { chapterSpeech, stopChapterSpeech } from '../../audio/ChapterSpeech';
import { gameAudio, sfx } from '../../audio/AudioDirector';
import { clip, type SchoolLine } from './Teaching';
import { GameStateManager } from '../../systems/GameStateManager';
import { CoopSessionManager } from '../../systems/CoopSessionManager';
import { SaveSystem } from '../../systems/SaveSystem';
import { ProgressionSystem } from '../../systems/ProgressionSystem';
import { migrateMathoriaProgress } from '../../systems/MathoriaProgress';
import {
    BOOK,
    networkFor,
    openWeb,
    POTION_COPPER,
    ritualAccess,
    submitWeb,
    type Reader,
} from '../../systems/puzzles/Pythia';
import { ritualNetworkLinks, type RitualSite } from '../../systems/puzzles/RitualNetwork';
import type { NumberWebRound } from '../../systems/puzzles/NumberWebSession';
import { forgePlan, ritualCrystal } from '../../systems/forge/GeodeSystem';
import type { PlayerState } from '../../types';

function readerId(p: PlayerState, slot: number | null) {
    return p.gameplayProfileId || 'slot-' + (slot ?? 'preview');
}

/** Keep the active slot stable during a co-op web. Never swap GameStateManager under the scene
 * to draw another child's web or record their first try. */
export class WorkshopVisit {
    private game = GameStateManager.getInstance();
    private coop = CoopSessionManager.getInstance();
    private slot = this.game.getActiveSlotIndex();
    private partnerSlot?: number;
    private started = new Map<string, number>();
    readonly player = this.game.getPlayer();
    readonly readers: Reader[];
    readonly identity = SaveSystem.getProfileIdentity(this.player, this.slot);
    readonly identities = [this.identity];
    constructor(private scene: Phaser.Scene) {
        const first = this.coop.getActivePlayer() === 'A';
        const a = this.coop.getPlayerAMasteryData(),
            b = this.coop.getPlayerBMasteryData();
        this.readers = [
            {
                id: readerId(this.player, this.slot),
                player: this.player,
                mastery: (this.coop.isCoopActive() && (first ? a : b)) || this.game.getMasteryData(),
            },
        ];
        if (this.coop.isCoopActive()) {
            this.partnerSlot = first ? this.coop.getPlayerBSlotIndex() : this.coop.getPlayerASlotIndex();
            const partner = SaveSystem.readSnapshot(this.partnerSlot)?.player;
            const mastery = first ? b : a;
            if (!partner || !mastery) throw new Error('Second ritual participant unavailable');
            migrateMathoriaProgress(partner);
            this.identities.push(SaveSystem.getProfileIdentity(partner, this.partnerSlot));
            this.readers.push({ id: readerId(partner, this.partnerSlot), player: partner, mastery });
        }
    }
    // The paint layer here is a separate Canvas from Phaser. Keep its original
    // art intact, even if both readers picked the same knight and different hair.
    private readonly heads = new WeakMap<PlayerState, HTMLCanvasElement>();
    portrait(art: Artwork, player: PlayerState = this.player) {
        const name = player.characterType === 'boy_knight' ? 'hero' : 'heroine';
        const source = art[name];
        if (!player.heroLook || !source) return source;
        let head = this.heads.get(player);
        if (!head) {
            head = outfitTexture(source, { ...player.heroLook, characterType: player.characterType }, 'catacomb-header-' + name);
            this.heads.set(player, head);
        }
        return head;
    }

    private prices?: Record<string, number>;
    get forgeOpen() {
        return this.player.arena?.completedArenaLevels?.includes(1) || this.player.unlockedPets.includes('arena_level_1');
    }
    crystalValue(id: string) {
        this.prices ??= forgePlan(this.readers[0].mastery, this.player).prices;
        return ritualCrystal(this.player, id)?.value ?? this.prices[id];
    }
    get network() {
        return networkFor(
            this.player,
            this.readers.map((r) => r.id),
        );
    }
    get links() {
        return ritualNetworkLinks(this.network);
    }
    access(site: RitualSite) {
        return ritualAccess(this.player, site);
    }
    get balance() {
        return ProgressionSystem.getTotalCoinValue(this.player.coins);
    }
    get bought() {
        return this.player.potions > 0;
    }
    sound(id: string) {
        sfx(this.scene, id);
    }
    private lineOwner?: object;
    get speaking() { return !!this.lineOwner; }
    preloadLine(line: SchoolLine) {
        if (gameAudio().settings.voice) gameAudio().preload([clip(line)]);
    }
    silence() {
        if (this.lineOwner) gameAudio().cancel(this.lineOwner);
        this.lineOwner = undefined;
    }
    narrate(line: SchoolLine, onStart?: () => void) {
        if (!this.current()) return;
        this.silence();
        stopChapterSpeech(this.scene);
        const owner = this.lineOwner = {};
        void gameAudio().speak(clip(line), owner, undefined, onStart,
            () => this.lineOwner === owner && this.current()
        ).finally(() => {
            if (this.lineOwner === owner) this.lineOwner = undefined;
        });
    }
    rememberTour(ids: string[]) {
        if (!this.current()) return;
        this.player.seenGuides = [...new Set([...(this.player.seenGuides ?? []), ...ids])];
        this.save();
    }
    speak(cue: 'h02' | 'h04' | 'p01' | 'p08', delay: number, valid: () => boolean) {
        if (this.scene.scene.key === 'SilverpondPythiaWorkshopMockScene') return;
        chapterSpeech(this.scene, cue, {
            delay, valid: () => this.current() && valid(),
            afterEffects: cue === 'h04' ? ['puzzle.solved'] : undefined,
        });
    }
    private current() {
        return this.game.getPlayer() === this.player && this.game.getActiveSlotIndex() === this.slot;
    }
    buy() {
        if (!this.current() || this.bought || !ProgressionSystem.buyPotion(this.player, POTION_COPPER))
            return false;
        this.save();
        this.sound('item.potion');
        return true;
    }
    save() {
        if (this.current()) this.game.save();
    }
    open(siteId = BOOK) {
        if (!this.current()) return null;
        const id = 'web-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
        return openWeb(this.readers, siteId, id);
    }
    focus(round: NumberWebRound, who: string) {
        this.started.set(round.owners[who].instanceId, performance.now());
    }
    submit(round: NumberWebRound, who: string) {
        if (!this.current()) return null;
        const other = this.readers[1];
        const snapshot =
            round.siteId !== BOOK && this.partnerSlot !== undefined
                ? SaveSystem.readSnapshot(this.partnerSlot)
                : null;
        if (
            other &&
            round.siteId !== BOOK &&
            (!snapshot || snapshot.player.gameplayProfileId !== other.player.gameplayProfileId)
        )
            return null;
        const start = this.started.get(round.owners[who].instanceId);
        const result = submitWeb(this.readers, round, who, start === undefined ? 0 : performance.now() - start);
        if (!result?.accepted) return result;
        if (result.correct) this.started.delete(round.owners[who].instanceId);
        this.save();
        if (
            other &&
            snapshot &&
            this.partnerSlot !== undefined &&
            (result.ritualCompletedNow || (who === other.id && (result.first || result.correct)))
        ) {
            // Patch only the two fields this visit owns, preserving the fresh slot's other data.
            snapshot.player.puzzleProgress = other.player.puzzleProgress;
            snapshot.player.mathoriaRituals = other.player.mathoriaRituals;
            SaveSystem.save(this.partnerSlot, snapshot.player, snapshot.mathStats);
        }
        this.sound(
            !result.correct
                ? 'math.retry'
                : round.siteId === BOOK
                  ? 'mana.collect'
                  : result.ritualCompletedNow
                    ? 'puzzle.solved'
                    : 'math.correct',
        );
        return result;
    }
}
