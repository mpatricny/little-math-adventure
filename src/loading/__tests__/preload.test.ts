import { afterEach, describe, expect, it, vi } from 'vitest';
import { DownloadQueue } from '../DownloadQueue';
import { upcomingScenes, orderedDownloads, canPrepareTextures } from '../preload-policy';

afterEach(() => vi.useRealTimers());
describe('scene forecast', () => {
    const available = ['MenuScene', 'TownScene', 'ArenaScene', 'BattleScene', 'VictoryScene', 'CharacterSelectNewScene', 'BandSelectScene', 'ForestRoomScene'];
    it('prepares the first battle from menu/town, not only on arena entry', () => {
        expect(upcomingScenes('MenuScene', available)).toEqual(['CharacterSelectNewScene', 'BandSelectScene', 'TownScene', 'ArenaScene', 'BattleScene', 'VictoryScene', 'ForestRoomScene']);
        expect(upcomingScenes('TownScene', available).slice(0, 3)).toEqual(['ArenaScene', 'BattleScene', 'VictoryScene']);
        expect(upcomingScenes('ArenaScene', available)[0]).toBe('BattleScene');
    });
    it('does not fetch excluded chapters or decode speculative images during solving', () => {
        expect(upcomingScenes('TownScene', available)).not.toContain('UnderwaterRoomScene');
        expect(canPrepareTextures('BattleScene')).toBe(false);
        expect(canPrepareTextures('CatacombTrialScene')).toBe(false);
        expect(canPrepareTextures('FoxLessonScene')).toBe(false);
        expect(canPrepareTextures('TownScene')).toBe(true);
    });
    it('prepares the direct exits after reloading in camp, even for a hero from Silverpond', () => {
        const order = upcomingScenes('ForestCampScene', [...available, 'ShopScene', 'SilverpondTownMockScene'],
            'SilverpondTownMockScene');
        expect(order.slice(0, 3)).toEqual(['TownScene', 'ForestRoomScene', 'ShopScene']);
        expect(order.filter(key => key === 'TownScene')).toHaveLength(1);
    });
    it('current/near scenes win and shared URLs are deduplicated', () => {
        expect(orderedDownloads('town', ['arena'], {town:['a','b'],arena:['b','c']}, ['d','a'])).toEqual(['a','b','c','d']);
    });
    it('prepares every Silverpond door before combat or underwater assets, including from the saved menu', () => {
        const buildings = ['SilverpondShopMockScene', 'SilverpondPythiaWorkshopMockScene',
            'SilverpondCrystalForgeMockScene', 'SilverpondGuildMockScene', 'SilverpondArenaMockScene'];
        const registered = ['MenuScene', 'TownScene', 'SilverpondTownMockScene', ...buildings, 'BattleScene', 'UnderwaterRoomScene'];
        expect(upcomingScenes('SilverpondTownMockScene', registered).slice(0, 5)).toEqual(buildings);
        expect(upcomingScenes('MenuScene', registered, 'SilverpondTownMockScene').slice(0, 6))
            .toEqual(['SilverpondTownMockScene', ...buildings]);
    });
    it('prepares Mathoria interiors before the battle download batch', () => {
        const order = upcomingScenes('MenuScene', ['TownScene', 'ShopScene', 'GuildScene', 'PythiaWorkshopScene',
            'CrystalForgeScene', 'ArenaScene', 'BattleScene']);
        expect(order.slice(0, 6)).toEqual(['TownScene', 'ShopScene', 'PythiaWorkshopScene', 'CrystalForgeScene', 'GuildScene', 'ArenaScene']);
    });
    it('keeps Silverpond buildings nearest during and after a Silverpond battle', () => {
        const available = ['BattleScene', 'VictoryScene', 'TownScene', 'ArenaScene',
            'SilverpondTownMockScene', 'SilverpondShopMockScene', 'SilverpondArenaMockScene'];
        for (const scene of ['BattleScene', 'VictoryScene']) {
            const order = upcomingScenes(scene, available, 'SilverpondTownMockScene');
            expect(order.indexOf('SilverpondShopMockScene')).toBeLessThan(order.indexOf('ArenaScene'));
        }
    });
    it('prepares the comic and crash site during selection, before town and arena', () => {
        const intro = [...available, 'ComicScene', 'CrashSiteScene'];
        for (const scene of ['MenuNewScene', 'CharacterSelectNewScene', 'BandSelectScene']) {
            const forecast = upcomingScenes(scene, intro);
            expect(forecast.indexOf('ComicScene')).toBeLessThan(forecast.indexOf('CrashSiteScene'));
            expect(forecast.indexOf('CrashSiteScene')).toBeLessThan(forecast.indexOf('TownScene'));
            expect(forecast.indexOf('CrashSiteScene')).toBeLessThan(forecast.indexOf('ArenaScene'));
            expect(forecast).not.toContain(scene);
        }
    });
    it('the comic prioritizes Zyx and the rocket, then the crash-site battle', () => {
        const intro = [...available, 'ComicScene', 'CrashSiteScene'];
        expect(upcomingScenes('ComicScene', intro).slice(0, 3)).toEqual(['CrashSiteScene', 'BattleScene', 'TownScene']);
        expect(upcomingScenes('CrashSiteScene', intro).slice(0, 3)).toEqual(['BattleScene', 'VictoryScene', 'TownScene']);
        expect(orderedDownloads('ComicScene', upcomingScenes('ComicScene', intro), {
            ComicScene: ['comic'], CrashSiteScene: ['zyx', 'rocket'], TownScene: ['town'], BattleScene: ['battle'],
        }, ['town', 'comic', 'rocket'])).toEqual(['comic', 'zyx', 'rocket', 'battle', 'town']);
    });
});

describe('bounded fallback download queue', () => {
    it('does nothing until interaction, bounds parallelism and promotes the next destination', async () => {
        vi.useFakeTimers();
        const pending = new Map<string, (response: Response) => void>();
        const fetcher = vi.fn((url: string) => new Promise<Response>(resolve => pending.set(url, resolve)));
        const completed = vi.fn();
        const q = new DownloadQueue(fetcher as unknown as typeof fetch, completed);
        q.prioritize(['a','b','c','d']); expect(fetcher).not.toHaveBeenCalled();
        q.start(); expect(fetcher.mock.calls.map(c=>c[0])).toEqual(['a','b']);
        q.prioritize(['d']);
        pending.get('a')!(new Response('image'));
        await vi.advanceTimersByTimeAsync(1);
        expect(fetcher.mock.calls.map(c=>c[0])).toEqual(['a','b','d']);
        expect(completed).toHaveBeenCalledWith('a'); q.stop();
    });
    it('retries failures after backoff and never records HTML fallbacks as assets', async () => {
        vi.useFakeTimers();
        const fetcher = vi.fn().mockResolvedValueOnce(new Response('<html/>',{headers:{'content-type':'text/html'}})).mockResolvedValue(new Response('image'));
        const q = new DownloadQueue(fetcher, vi.fn()); q.prioritize(['asset']); q.start();
        await vi.advanceTimersByTimeAsync(10);
        expect(q.completed.size).toBe(0); expect(fetcher).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(30_000);
        expect(q.completed.has('asset')).toBe(true); expect(fetcher).toHaveBeenCalledTimes(2); q.stop();
    });
});
