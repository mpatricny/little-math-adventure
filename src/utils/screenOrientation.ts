// Browser-only helpers shared by the main game and the lightweight expedition host.
export async function requestLandscapeLock(): Promise<boolean> {
    const orientation = window.screen?.orientation as ScreenOrientation & {
        lock?: (orientation: 'landscape') => Promise<void>;
    };
    if (!orientation?.lock) return false;

    try {
        await orientation.lock('landscape');
        return true;
    } catch {
        return false;
    }
}

export function createPortraitOverlay(compact = false): HTMLElement {
    const overlay = document.createElement('div');
    overlay.id = 'portrait-overlay';
    overlay.style.cssText = `
        display: none; position: fixed; inset: 0;
        background: #1a1a2e; z-index: 99999;
        justify-content: center; align-items: center; flex-direction: column;
        color: white; font-family: Arial, sans-serif;
    `;
    const title = compact ? 'Otoč zařízení' : 'Otoc zarizeni';
    const detail = compact ? '' : '<div style="font-size: 16px; color: #aaa;">Hra funguje pouze na sirku</div>';
    overlay.innerHTML = `
        <div style="font-size: 48px; margin-bottom: 20px;">&#x1f504;</div>
        <div style="font-size: 24px; font-weight: bold; margin-bottom: 10px;">${title}</div>
        ${detail}
    `;
    document.body.appendChild(overlay);
    return overlay;
}
