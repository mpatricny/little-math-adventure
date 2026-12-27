import type { Artwork } from '../scenery';
import type { RitualSite } from '../../../systems/puzzles/RitualNetwork';

interface Area {
    x: number;
    y: number;
    width: number;
    height: number;
    depth: number;
    data: Record<string, unknown>;
}
export interface LakeHabitatLayout {
    residents: ReadonlyMap<string, Area>;
    terrain: ReadonlyMap<string, Area>;
    pearl: Area;
}
export function lakeHabitat(
    ctx: CanvasRenderingContext2D,
    art: Artwork,
    site: RitualSite,
    layout: LakeHabitatLayout,
    backgroundWidth: number,
): (
    time: number,
    progress: number,
    release: number,
    elapsed: number,
    layer: 'back' | 'front',
    duo: boolean,
) => void;
