import type Phaser from 'phaser';
import { outfitTexture } from '../../appearance/appearance.js';
import type { Artwork } from './scenery';
import { lakeGuide } from '../../audio/LakeGuide';
import { chapterSpeech, stopChapterSpeech } from '../../audio/ChapterSpeech';
import { gameAudio, sfx } from '../../audio/AudioDirector';
import { clip, type SchoolLine } from './Teaching';
import { GameStateManager } from '../../systems/GameStateManager';
import { CoopSessionManager } from '../../systems/CoopSessionManager';
import { SaveSystem } from '../../systems/SaveSystem';
import { canEnterUnderwater, getUnderwaterSeals, canClaimDepthCrystal } from '../../systems/UnderwaterProgressSystem';
import { ProgressionSystem } from '../../systems/ProgressionSystem';
import { lakeNetwork, migrateLakeProgress, type WorkshopRegion } from '../../systems/SilverpondRituals';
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
import type { NumberWebRound, OwnedWeb } from '../../systems/puzzles/NumberWebSession';
import { hidePuzzle, showPuzzle, submitPuzzle } from '../../telemetry/PuzzleTracking';
import { createRecordId } from '../../utils/recordId';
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
    private shownWeb?: OwnedWeb;
    readonly player = this.game.getPlayer();
    readonly readers: Reader[];
    readonly identity = SaveSystem.getProfileIdentity(this.player, this.slot);
    readonly identities = [this.identity];
    readonly region: WorkshopRegion;
    get lake() { return this.region === 'silverpond'; }
    constructor(private scene: Phaser.Scene) {
        this.region = scene.scene.key === 'SilverpondPythiaWorkshopMockScene' ? 'silverpond' : 'mathoria';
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
            if (this.lake) migrateLakeProgress(partner);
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
    get heartReady() { return this.lake && canClaimDepthCrystal(this.player); }
    arrival(site: RitualSite) {
        if (!this.lake) return;
        if (site.prop < 5) {
            if (this.diveReady) lakeGuide(this.scene, 'five');
            else lakeGuide(this.scene,site.prop === 0 ? 'wheel' : 'lake');
        } else if (site.prop < 7) {
            lakeGuide(this.scene,site.prop === 5 ? 'sea' : 'shell',
                getUnderwaterSeals(this.player).length === 2 ? 'gate' : 'one');
        }
    }
    get diveReady() { return this.lake && canEnterUnderwater(this.player); }
    get forgeOpen() {
        return this.lake || this.player.arena?.completedArenaLevels?.includes(1) || this.player.unlockedPets.includes('arena_level_1');
    }
    crystalValue(id: string) {
        this.prices ??= forgePlan(this.readers[0].mastery, this.player, this.region).prices;
        return ritualCrystal(this.player, id)?.value ?? this.prices[id];
    }
    private mathoriaNetwork() {
        return networkFor(
            this.player,
            this.readers.map((r) => r.id),
        );
    }
    get network() {
        return this.lake ? lakeNetwork(this.player) : this.mathoriaNetwork();
    }
    get links() {
        return this.lake ? [] : ritualNetworkLinks(this.mathoriaNetwork());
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
        // The school demonstrates the same arithmetic in both books. Only
        // workshopTour and speak() contain directions specific to Mathoria.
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
        if (this.lake) return;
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
    // The next pair is saved before the handoff. Give each board its permanent
    // ID now, but start measuring only when it becomes the current turn.
    private identifyBoards(round?: NumberWebRound | null) {
        if (round) for (const owner of Object.values(round.owners)) owner.analyticsId ??= createRecordId();
    }
    open(siteId = BOOK) {
        if (!this.current()) return null;
        const id = 'web-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
        const round = openWeb(this.readers, siteId, id);
        this.identifyBoards(round);
        return round;
    }
    heartOpening() { lakeGuide(this.scene,'portal'); }
    heartWeb() { lakeGuide(this.scene,this.readers.length===2 ? 'web2' : 'web1'); }
    heartPulse(solved:number,total:number) {
        if (solved*3===total) lakeGuide(this.scene,'seed');
        if (solved*3===total*2) lakeGuide(this.scene,'reverse');
        if (solved===total) lakeGuide(this.scene,'pulse');
    }
    focus(round: NumberWebRound, who: string) {
        this.started.set(round.owners[who].instanceId, performance.now());
        this.showWeb(round, who);
    }
    showWeb(round: NumberWebRound, who: string) {
        const owner = round.owners[who];
        if (!this.current() || owner.completed) return;
        this.shownWeb = owner;
        showPuzzle(owner, round.siteId === BOOK ? 'number_web' : 'ritual_web', who);
    }
    hideWeb() {
        hidePuzzle(this.shownWeb);
        this.shownWeb = undefined;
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
        const owner = round.owners[who];
        submitPuzzle(owner, result.correct, owner.assisted, result.first);
        this.identifyBoards(result.nextRound);
        if (result.correct) this.shownWeb = undefined;
        if (result.correct) this.started.delete(round.owners[who].instanceId);
        this.save();
        if (
            other &&
            snapshot &&
            this.partnerSlot !== undefined &&
            (result.ritualCompletedNow || (who === other.id && (result.first || result.correct)))
        ) {
            // Keep the partner's live inventory. Recent web IDs are shared across
            // regions, while each map has its own completions and paused series.
            snapshot.player.puzzleProgress = other.player.puzzleProgress;
            snapshot.player.mathoriaRituals = other.player.mathoriaRituals;
            if (this.lake) snapshot.player.silverpondRituals = other.player.silverpondRituals;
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
