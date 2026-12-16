export interface WardrobeHost {
    x: number;
    y: number;
    depth: number;
    width: number;
    height: number;
}

export type WardrobeLayout = Record<string, WardrobeHost>;

/** Keep the same three rows of choices as on the editor's canvas.
 * Phaser scales the entire DOM layer, including the iframe. A button's CSS
 * width inside the iframe therefore doesn't tell us its physical hit area. */
export function fitWardrobe(layout: WardrobeLayout, scale: number): WardrobeLayout {
    if (!Number.isFinite(scale) || scale <= 0) return layout;
    const min = Math.ceil(44 / scale);
    const zoom = Math.max(1, Math.min(1.56, min / layout.hair0.width));
    if (zoom === 1 && layout.book.width >= min) return layout;
    const result: WardrobeLayout = {};
    const pivot = layout.frame.x;
    const baseline = layout.frame.y + layout.frame.height / 2;
    const rowRise = (baseline - layout.actor.y) * (zoom - 1);
    // Keep room for the name and the tallest hair above the enlarged panel.
    const shrink = Math.min(rowRise * .8, layout.actor.height * .64);
    for (const [id, source] of Object.entries(layout)) {
        const p = result[id] = { ...source };
        if (id === 'go' || id === 'frame' || id === 'badge' || /^(color|hair|height|characterType)\d+$/.test(id)) {
            p.y = baseline + (source.y - baseline) * zoom;
            p.x = pivot + (source.x - pivot) * zoom;
            if (id !== 'go') {
                p.width = Math.round(source.width * zoom);
                p.height = Math.round(source.height * zoom);
            }
        } else if (id === 'book') {
            p.width = p.height = Math.max(source.width, min);
            p.x = Math.max(p.x, p.width / 2 + 5);
            p.y = Math.max(p.y, p.height / 2 + 5);
        } else if (id === 'name') {
            p.y -= rowRise - shrink;
        } else if (id === 'actor' || id === 'fox') {
            p.y -= rowRise;
            p.height = p.width = source.height * (1 - shrink / layout.actor.height);
        } else if (id === 'plate') {
            p.y -= rowRise;
        }
    }
    return result;
}
