import type { MasteryData, PlayerState } from '../../types';
import type { NumberWebProfile } from '../puzzles/NumberWebCapabilities';

export type Sockets = (number | null)[];
export interface Geode {
    rows: number[][];
    links: [number, number, number][];
    preset: Sockets;
    slots: number[];
    size: number;
    heart: number;
    cost: number;
    level: number;
}
export interface Course {
    key: string;
    profile: NumberWebProfile;
    combos: Map<number, [number, number][]>;
    known(a: number, b: number): boolean;
    joins(a: number, b: number): boolean;
}
export type Decks = Record<string, { left: number[]; last: number | null }>;
export function curriculum(mastery: MasteryData, progress?: PlayerState['puzzleProgress']): Course;
export function sum(values: number[]): number;
export function poolFor(course: Course, cost: number): Geode[];
export function draw(course: Course, cost: number, decks: Decks, rng?: () => number): Geode;
export function derive(q: Geode, course: Course): { id: number; value: number }[];
export function fits(q: Geode, bank: number[], ids: Sockets): boolean;
export function move(ids: Sockets, stone: number, slot: number | null): Sockets;
export function empty(q: Geode): Sockets;
