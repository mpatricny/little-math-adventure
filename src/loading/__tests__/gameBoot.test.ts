import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bootImportReady, retryBootImport } from '../gameBoot';

const missing = new TypeError('Failed to fetch dynamically imported module: /assets/pilotScenes-a.js');
const reload = vi.fn();

beforeEach(() => {
    vi.useFakeTimers();
    reload.mockClear();
    const store = new Map<string, string>();
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('window', { setTimeout });
    vi.stubGlobal('location', { reload });
    vi.stubGlobal('sessionStorage', {
        getItem: (key: string) => store.get(key),
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
    });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('allows just one fresh document until the scene module loads successfully', () => {
    expect(retryBootImport(missing)).toBe(true);
    vi.runAllTimers();
    expect(retryBootImport(missing)).toBe(false);
    vi.runAllTimers();
    expect(reload).toHaveBeenCalledOnce();
    bootImportReady();
    expect(retryBootImport(missing)).toBe(true);
});

it('never refreshes for program errors, offline play or inaccessible session storage', () => {
    expect(retryBootImport(new TypeError('Invalid scene'))).toBe(false);
    vi.stubGlobal('navigator', { onLine: false });
    expect(retryBootImport(missing)).toBe(false);
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('sessionStorage', { getItem() { throw new Error('Storage disabled'); } });
    expect(retryBootImport(missing)).toBe(false);
    vi.runAllTimers();
    expect(reload).not.toHaveBeenCalled();
});
