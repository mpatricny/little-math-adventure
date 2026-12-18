import { test, expect, openSeededGame, waitForScene, activateCoopSession } from '../arena/helpers/arena-harness';
import { tap } from './hands-on-helpers';

const progress = { schemaVersion: 1, active: true, introSeen: true, roomId: 'sp_shallows', entryId: 'surface',
    visitedRooms: ['sp_shallows'], defeatedEncounters: [], openedChests: [], bellNotes: 0, puzzleAttempts: 0,
    restoredMechanisms: [], revealedPassages: [] };
const hero = { hp: 20, maxHp: 20, coins: { copper: 5, silver: 0, gold: 0, pouch: 0 },
    storyProgress: { hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true },
    underwaterProgress: progress };

/** What the swimmer's own drawing looks like right now: how much of it is inked, and a fingerprint of it. */
const drawing = (scene: string, path: string) => `(() => {
    const sprite = globalThis.__LITTLE_MATH_GAME__.scene.keys.${scene}.${path};
    const canvas = sprite.texture.getSourceImage();
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let inked = 0, print = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 32) { inked++; print = (print * 31 + data[i - 2] + i) >>> 0; }
    return { inked, print, area: canvas.width * canvas.height };
})()`;

/**
 * How tall the knight drawn in the first frame of her sprite sheet is, without the empty margin round her,
 * and how tall the swimmer who stands in for her is at the same scale.
 */
const knightFigure = `(async () => {
    const { MermaidSprite } = await import('/src/ui/MermaidSprite.ts');
    const frame = globalThis.__LITTLE_MATH_GAME__.textures.getFrame('knight-idle-sheet');
    const canvas = document.createElement('canvas');
    canvas.width = frame.cutWidth; canvas.height = frame.cutHeight;
    const pen = canvas.getContext('2d');
    pen.drawImage(frame.source.image, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, frame.cutWidth, frame.cutHeight);
    const data = pen.getImageData(0, 0, canvas.width, canvas.height).data;
    let top = canvas.height, bottom = 0;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
        if (data[(y * canvas.width + x) * 4 + 3] >= 32) { top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
    }
    return { height: bottom - top, swimmer: (bottom - top) * MermaidSprite.KNIGHT_SHARE,
        frameWidth: frame.realWidth, frameHeight: frame.realHeight };
})()`;
type KnightFigure = { height: number; swimmer: number; frameWidth: number; frameHeight: number };

test('both knights have independent swimming bodies and turn together', async ({ page }) => {
    test.setTimeout(90_000);
    await openSeededGame(page, true, {}, {}, hero, hero);
    await activateCoopSession(page, 'UnderwaterRoomScene');
    await waitForScene(page, 'UnderwaterRoomScene');
    await page.waitForFunction(() => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return s.party?.length === 2 && !s.transitioning && !s.revealing;
    });
    const party = () => page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.party.map((actor: any) => {
        const [aura, sprite] = actor.list, body = sprite.getData('battleBody');
        return { texture: sprite.texture.key as string, flipX: sprite.flipX as boolean, facing: sprite.rig?.frame.facing as number | undefined,
            tall: body ? (body.bottom - body.top) * sprite.scaleY as number : undefined,
            bubble: { width: aura.width as number, height: aura.height as number },
            centred: sprite.x === aura.x && Math.abs(sprite.y - aura.y) <= 6,
            fits: body ? (body.right - body.left) * sprite.scaleX <= aura.width && (body.bottom - body.top) * sprite.scaleY <= aura.height : undefined };
    }));
    const [girl, boy] = await party();
    expect(girl.texture).toMatch(/^mermaid-knight-\d+$/);
    expect(girl).toMatchObject({ flipX: false, centred: true, fits: true });
    expect(girl.facing).toBeCloseTo(1, 2);
    expect(boy.texture).toMatch(/^mermaid-knight-\d+$/);
    expect(boy.texture).not.toBe(girl.texture);
    expect(boy).toMatchObject({ flipX: false, centred: true, fits: true });
    // The supersampled bodies should still fit inside their own auras.
    const knight = await page.evaluate(knightFigure) as KnightFigure;
    expect(knight.height).toBeGreaterThan(knight.frameHeight * 0.5);
    expect(knight.swimmer).toBeLessThan(knight.height);
    expect(knight.swimmer).toBeGreaterThan(knight.height * 0.9);
    expect(girl.tall).toBeCloseTo(knight.swimmer * 1.175 * Math.min(girl.bubble.width * 0.86 / knight.frameWidth, girl.bubble.height * 0.86 / knight.frameHeight), 0);

    // She is drawn, and drawn afresh as she floats.
    const first = await page.evaluate(drawing('UnderwaterRoomScene', 'party[0].list[1]')) as { inked: number; print: number; area: number };
    expect(first.inked).toBeGreaterThan(first.area * 0.08);
    await page.waitForTimeout(500);
    const second = await page.evaluate(drawing('UnderwaterRoomScene', 'party[0].list[1]')) as { inked: number; print: number };
    expect(second.print).not.toBe(first.print);
    await page.screenshot({ path: 'artifacts/underwater/mermaid-room.png' });

    await tap(page, 699, 402);
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.party[0].x > 615);
    await tap(page, 398, 388);
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene.party.every((p:any) => p.list[1].rig.frame.facing < -0.9));
    const turned = await party();
    expect(turned.every((body: any) => !body.flipX && body.facing < -0.9)).toBe(true);
    await page.screenshot({ path: 'artifacts/underwater/mermaid-room-swim.png' });
});

test('she fights under water: stops a blade short, strikes, reports the stroke like a sprite, guards and comes home', async ({ page }) => {
    test.setTimeout(90_000);
    await openSeededGame(page, false, {}, {}, hero);
    await page.evaluate(() => { (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterRoomScene'); });
    await waitForScene(page, 'UnderwaterRoomScene');
    await page.waitForFunction(() => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene;
        return s.party?.length === 1 && !s.transitioning && !s.revealing;
    });
    const guardian = await page.evaluate(() => {
        const s = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterRoomScene, host = s.builder.get(s.room.encounter.host);
        return { x: host.x as number, y: host.y as number };
    });
    await tap(page, guardian.x, guardian.y);
    await waitForScene(page, 'BattleScene');
    await page.waitForFunction(() => {
        const b = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        return b.enemies?.length > 0 && Boolean(b.hero) && Boolean(b.heroHpBar);
    });
    await page.waitForTimeout(900);
    const start = await page.evaluate(() => {
        const b = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene, body = b.hero.getData('battleBody');
        b.__strokes = [];
        b.hero.on('animationcomplete', (animation: any) => b.__strokes.push(animation.key));
        return { texture: b.hero.texture.key as string, x: b.heroContainer.x as number, y: b.heroContainer.y as number,
            tall: (body.bottom - body.top) * b.hero.scaleY as number,
            scale: (b.cache.json.get('characters')?.find((character: any) => character.id === 'girl_knight')?.scale ?? 1) as number,
            top: b.heroContainer.y + body.top * b.hero.scaleY, plateTop: b.heroHpBar.getTopY() as number,
            idle: b.playerSpriteConfig.idleAnim as string, attack: b.playerSpriteConfig.attackAnim as string, defend: b.playerSpriteConfig.defendAnim as string,
            anim: b.hero.anims.currentAnim.key as string, hp: b.battleState.enemies[0].hp as number, enemyX: b.enemyContainers[0].x as number };
    });
    expect(start.texture).toMatch(/^mermaid-knight-\d+$/);
    expect(start.anim).toBe(start.idle);
    // She is sized by the walking knight who would stand in this battle.
    expect(start.tall).toBeCloseTo((await page.evaluate(knightFigure) as KnightFigure).swimmer * start.scale, 0);
    // The health plate sits over her whole figure, raised sword included.
    expect(start.plateTop).toBeLessThan(start.top);
    expect(start.top - start.plateTop).toBeLessThan(90);
    await page.screenshot({ path: 'artifacts/underwater/mermaid-battle.png' });

    // The attack routine the turn flow runs once the sums are answered.
    await page.evaluate(() => { const b = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene; b.battleState.damageDealt = 5; b.playHeroAttack(); });
    await page.waitForFunction(hp => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.enemies[0].hp < hp, start.hp);
    const contact = await page.evaluate(() => {
        const b = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        return { x: b.heroContainer.x as number, playing: b.hero.anims.isPlaying as boolean, anim: b.hero.anims.currentAnim.key as string, strokes: [...b.__strokes] as string[] };
    });
    await page.screenshot({ path: 'artifacts/underwater/mermaid-battle-strike.png' });
    // She stops where the blade reaches, further back than a walking knight, and is still mid-stroke.
    expect(start.enemyX - contact.x).toBeGreaterThan(60);
    expect(contact).toMatchObject({ playing: true, anim: start.attack, strokes: [] });
    await page.waitForFunction(at => {
        const b = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        return b.heroContainer.x === at.x && b.heroContainer.y === at.y && b.hero.anims.currentAnim.key === at.idle;
    }, start);
    expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.__strokes)).toEqual([start.attack]);

    // A blocked blow: the shield comes up, and she lets it down again by herself.
    await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.playHeroDefense());
    expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.hero.anims.currentAnim.key)).toBe(start.defend);
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.__strokes.length === 2);
    expect(await page.evaluate(() => {
        const b = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        return { strokes: b.__strokes, anim: b.hero.anims.currentAnim.key };
    })).toEqual({ strokes: [start.attack, start.defend], anim: start.idle });
    const fought = await page.evaluate(drawing('BattleScene', 'hero')) as { inked: number; area: number };
    expect(fought.inked).toBeGreaterThan(fought.area * 0.08);
});

test('she dives through the descent and turns to wherever she is steered', async ({ page }) => {
    test.setTimeout(60_000);
    await openSeededGame(page, false, {}, {}, { ...hero, underwaterProgress: { ...progress, roomId: 'sp_depth_gate', entryId: 'bell',
        visitedRooms: ['sp_bell_hub'], defeatedEncounters: ['silverpond-depth-watch', 'silverpond-grotto-keeper'], bellNotes: 3, puzzleAttempts: 3,
        restoredMechanisms: ['shrine-memory', 'chamber-routes'],
        revealedPassages: ['sp_bell_hub:garden', 'sp_bell_hub:canal', 'sp_depth_gate:heart'] } });
    await page.evaluate(() => { (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('UnderwaterDescentScene'); });
    await waitForScene(page, 'UnderwaterDescentScene');
    await page.waitForFunction(() => {
        const d = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterDescentScene;
        return d.actors?.length === 1 && !d.audioBriefing;
    });
    const facing = () => page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterDescentScene.actors[0].list[1].rig.frame.facing as number);
    expect(await page.evaluate(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterDescentScene.actors[0].list[1].texture.key)).toMatch(/^mermaid-knight-\d+$/);
    const diver = await page.evaluate(() => {
        const [aura, sprite] = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterDescentScene.actors[0].list, body = sprite.getData('battleBody');
        return { tall: (body.bottom - body.top) * sprite.scaleY as number, width: aura.width as number, height: aura.height as number };
    });
    const knight = await page.evaluate(knightFigure) as KnightFigure;
    expect(diver.tall).toBeCloseTo(knight.swimmer * Math.min(diver.width / knight.frameWidth, diver.height / knight.frameHeight), 0);
    await page.keyboard.down('ArrowLeft');
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterDescentScene.actors[0].list[1].rig.frame.facing < -0.9);
    await page.keyboard.up('ArrowLeft');
    await page.screenshot({ path: 'artifacts/underwater/mermaid-descent.png' });
    await page.keyboard.down('ArrowRight');
    await page.waitForFunction(() => (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.UnderwaterDescentScene.actors[0].list[1].rig.frame.facing > 0.9);
    await page.keyboard.up('ArrowRight');
    expect(await facing()).toBeGreaterThan(0.9);
});
