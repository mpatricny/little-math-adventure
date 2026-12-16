import type { CharacterType } from '../types';
export interface HeroLook {
    characterType: CharacterType;
    hair: number;
    color: number;
    height: number;
}
export interface AppearanceColor {
    name: string;
    hex: string;
    dark: string;
}
export const DEFAULTS: readonly HeroLook[];
export const COLORS: readonly AppearanceColor[];
export const HAIR: readonly AppearanceColor[];
export const HEIGHTS: readonly number[];
export function defaultLook(type?: CharacterType): HeroLook;
export function sanitizeLook(value: unknown, player?: number, fallbackType?: CharacterType): HeroLook;
export function outfitTexture(
    image: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
    look: HeroLook, key: string
): HTMLCanvasElement;
export function recolor(
    pixels: Uint8ClampedArray, tile: number, frame: number, look: HeroLook,
    normal?: Uint8ClampedArray | null,
    light?: { x: number; y: number; z: number; ambient: number[]; tint: number[] } | null,
    flip?: number, key?: string
): Uint8ClampedArray;
