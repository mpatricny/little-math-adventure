import type { ForgeSession } from '../../systems/forge/ForgeSession';

export function attachBench(view: {
    root: HTMLElement;
    art: HTMLCanvasElement;
    controls: HTMLElement;
    pictures: Record<string, HTMLImageElement>;
    scene: { get(id: string): { x: number; y: number; w: number; h: number; depth: number } };
    model: ForgeSession;
    speak?(cue: 'demo' | 'split' | 'finished', valid: () => boolean, petId?: string): void;
    actions: { petId?: string; cut?(id: string): void; town(): void; book(id: string): void; swap?: () => void };
    signal: AbortSignal;
    blind: boolean;
}): (time: number) => void;
