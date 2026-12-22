import { expect, type Page } from 'playwright/test';

/** Unlock the real Web Audio context with a gesture in an isolated profile. */
export async function enableNarration(page: Page, voice = 1) {
    await page.keyboard.press('Shift');
    await page.evaluate(async volume => {
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        const audio = gameAudio();
        audio.setVolume('voice', volume);
        audio.setVolume('music', .2);
        audio.setVolume('effects', .3);
        await audio.unlock();
    }, voice);
    await expect.poll(async () => (await sound(page)).unlocked).toBe(true);
}

export async function sound(page: Page) {
    return page.evaluate(async () => {
        const { gameAudio } = await import('/src/audio/AudioDirector.ts');
        const audio = gameAudio(), snap = audio.snapshot();
        const voices = snap.events.filter(e => e.type === 'voice').map(e => e.id);
        return {
            unlocked: snap.unlocked, count: snap.voiceCount, busy: audio.voiceBusy, voices,
            lines: voices.filter(id => id.startsWith('vo.paths.')).map(id => id.slice(9)),
            events: snap.events.filter(e => e.type === 'voice' || e.type === 'sfx' || e.type === 'unavailable'),
        };
    });
}

export async function hear(page: Page, id: string) {
    await expect.poll(async () => (await sound(page)).voices, { timeout: 12500 }).toContain(id);
}
