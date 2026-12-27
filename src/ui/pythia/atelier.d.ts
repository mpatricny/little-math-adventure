import type { WorkshopVisit } from './WorkshopVisit';
import type { AtelierArt } from './art';
import type { WorkshopLayout } from './WorkshopLayout';
import type { RitualSite } from '../../systems/puzzles/RitualNetwork';
import type { NumberWebRound } from '../../systems/puzzles/NumberWebSession';

export interface AtelierElements {
    root: HTMLElement;
    sheet: HTMLCanvasElement;
    backdrop: HTMLCanvasElement;
    targets: HTMLElement;
    accelerated: boolean;
    signal: AbortSignal;
    hide: boolean;
}
export interface WorkshopActions {
    town(): void;
    heart(): void;
    dive(): void;
    ritualPetId?: string;
    replayRitual?: (done: () => void) => void;
    forge(petId?: string): void;
    playerSwitch?: boolean;
    switchPlayer(): void;
}
export function openAtelier(
    view: AtelierElements,
    visit: WorkshopVisit,
    art: AtelierArt,
    layout: WorkshopLayout,
    actions: WorkshopActions & {
        repeatWelcome?(): void;
        webMusic?(active: boolean): void;
        ritual(site: RitualSite, round: NumberWebRound, close: (toHeart?: boolean) => void): void;
    },
): (time: number) => void;
