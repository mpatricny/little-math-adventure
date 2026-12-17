let font: Promise<unknown> | undefined;

/** Start the font with the scene bundle. BootScene still owns the time limit. */
export function gameFont(): Promise<unknown> {
    return font ??= document.fonts.load('bold 24px Gelasio').catch(() => undefined);
}

const retryKey = 'cislokraj-boot-module-retry';

/**
 * An edge can briefly serve HTML and a hashed module from different releases.
 * Only recover a missing boot import, before Phaser or a game session starts.
 * A fresh document is needed because failed dynamic imports are cached.
 */
export function retryBootImport(error: unknown): boolean {
    if (!navigator.onLine || !(error instanceof TypeError)
        || !/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(error.message)) return false;
    try {
        if (sessionStorage.getItem(retryKey)) return false;
        sessionStorage.setItem(retryKey, '1');
    } catch { return false; }
    window.setTimeout(() => location.reload(), 2000);
    return true;
}

export function bootImportReady(): void {
    try { sessionStorage.removeItem(retryKey); } catch { /* Storage is optional. */ }
}
