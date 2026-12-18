import type { Frame, Page } from 'playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';

// A real tap in a 640 CSS pixel canvas. In particular, touchend must not also
// cause a synthetic mouse transfer. Use the same tests for the embedded city.
test.use({ hasTouch: true, viewport: { width: 640, height: 360 } });
const ordinary = ['ShopScene', 'SilverpondShopMockScene'];
const mountain = 'Kamenohrad';

async function openMountain(page: Page, bundle: string, webgl: boolean) {
    const source = resolve('docs/design-drafts/silverpond-passage-v4');
    mkdirSync(bundle, { recursive:true });
    execFileSync(process.execPath, [resolve(source, 'revize/boj/balicek-mesto.mjs')], {
        env: { ...process.env, KAMENOHRAD_STUDIE: bundle },
    });
    // The sample uses the real production class, equipment adapter and room art.
    // Intercept the entire origin so neither an account nor a review service is involved.
    await page.route('**/*', async route => {
        const name = new URL(route.request().url()).pathname.slice(1);
        if (name === 'api/revize') return route.fulfill({ json: { entries: [], comments: [], items: [] } });
        const built = resolve(bundle, basename(name));
        const path = name.startsWith('revize/boj/') && existsSync(built) ? built : resolve(source, name);
        if (!path.startsWith(source + '/') && !path.startsWith(bundle + '/')) return route.abort();
        if (!existsSync(path)) return route.fulfill({ status: 404 });
        await route.fulfill({ path });
    });
    await page.goto('/revize/varianty/obchod/index.html?kontrola&interier=dilny&dva' + (webgl ? '&gl' : ''));
    await page.addStyleTag({ content: '#stage{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:10000;max-width:none!important;aspect-ratio:auto!important}' });
    await page.waitForSelector('#notice[hidden]', { state: 'attached' });
    const room = page.frames().find(frame => frame.url().includes('mesto.html'))!;
    await room.waitForFunction(() => (window as any).__kontrola?.scene?.keys.ShopScene?.coinTable);
    return room;
}

for (const city of [mountain, ...ordinary]) test(city + ' mobile payment', async ({ page }, info) => {
    const webgl = info.project.name.includes('webgl');
    if (!webgl) await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: any[]) {
            return /webgl/.test(kind) ? null : (get as any).call(this, kind, ...args);
        } as typeof get;
    });
    let target: Frame;
    if (city === mountain) {
        target = await openMountain(page, info.outputPath('city'), webgl);
    } else {
        await openSeededGame(page, false, {}, {}, {
            coins: { copper: 1000, silver: 0, gold: 0, pouch: 0 },
            seenGuides: ['shop.intro.v1','shop.sword.v1','shop.shield.v1'],
        });
        await page.evaluate(key => {
            const game = (window as any).__LITTLE_MATH_GAME__;
            game.sound.mute = true;
            game.scene.keys.MenuScene.scene.start(key);
        }, city);
        await waitForScene(page, city);
        target = page.mainFrame();
    }
    const key = city === mountain ? 'ShopScene' : city;
    const canvas = target.locator(city === mountain ? 'canvas' : '#game-container canvas');
    const capture = (name: string) => canvas.screenshot({path: 'artifacts/shop-touch/' + city + '-' + info.project.name + '-' + name + '.png'});
    const state = () => target.evaluate(key => {
        const w = window as any, game = w.__kontrola ?? w.__LITTLE_MATH_GAME__;
        const s = game.scene.keys[key];
        const player = s.gameState.getPlayer();
        const pos = (o: any) => ({x: o.x, y: o.y, w: o.width, h: o.height});
        const piles = (list: any[]) => list.map(p => ({ ...pos(p), value:p.coinType.value, count:p.quantity,
            res:p.label.frame.source.resolution, enabled:p.input.enabled }));
        const [id, slot] = s.itemContainers.entries().next().value;
        const change = s.children.getByName('coopSwitch')?.list.find((o:any) => o.input?.enabled);
        const hit = change?.getBounds();
        return {
            owner:s.gameState.getActiveSlotIndex(),
            change:hit && {x:hit.centerX, y:hit.centerY, w:hit.width, h:hit.height},
            standardBack:s.sceneBuilder.get('Back button').visible,
            customBack:!!s.children.getByName('shopBackButton'),
            resources:pos(s.sceneBuilder.get('money mana')),
            wallet:piles(s.playerCoins), tray:piles(s.paymentCoins), paid:s.getPaymentTotal(), busy:s.coinTable.busy,
            purse:player.coins, sword:player.equippedWeapon, selected:s.selectedItem?.id, price:s.selectedItem?.price,
            id, slot:pos(slot), buy:pos(s.children.getByName('medievalBuyButton')),
            demo:s.sceneBuilder.get('shopCoinDemo').length, light:s.children.getByName('shopReflection')?.active,
            actualGL:!!game.renderer.gl, wrong:s.sceneBuilder.get('shopFeedback').length,
            guide:s.children.list.find((c:any)=>c.getData?.('guideId'))?.getData('guideId'),
            replay:pos(s.sceneBuilder.get(key==='ShopScene' && w.__kontrola ? 'deskClerk':'guideReplayHost')),
        };
    }, key);
    const box = (await canvas.boundingBox())!;
    const point = (p: {x:number;y:number}) => ({ x:box.x+p.x*box.width/1280, y:box.y+p.y*box.height/720 });
    const tap = async (position:{x:number;y:number}) => {
        const p = point(position);
        await page.touchscreen.tap(p.x, p.y);
        await target.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
    };
    const before = await state();
    expect(before.actualGL).toBe(webgl);
    expect(before.standardBack).toBe(true);
    expect(before.customBack).toBe(false);
    expect(before.resources.y).toBeLessThan(80);
    if (city !== mountain) expect(before.light).toBe(true);
    expect(before.wallet.map(c=>c.count)).toEqual([5,1,9,9]);
    for (const p of [...before.wallet, before.buy]) {
        expect(Math.min(p.w * box.width/1280, p.h * box.height/720)).toBeGreaterThanOrEqual(44);
    }
    await capture('initial');
    if (city === mountain) {
        expect(before.change!.h * box.height / 720).toBeGreaterThanOrEqual(44);
        expect(before.resources.x).toBeLessThan(1000);
        // The embedded shop starts with two characters. Neither a purchase nor a transfer
        // to the other player should happen when the first leaves a pouch on the tray.
        await tap(before.wallet[3]);
        expect((await state()).paid).toBe(100);
        await tap(before.change!);
        await expect.poll(async () => (await state()).owner).toBe(1);
        const partner = await state();
        expect(partner.paid).toBe(0);
        await tap(partner.change!);
        await expect.poll(async () => (await state()).owner).toBe(before.owner);
        const returned = await state();
        expect(returned.paid).toBe(0);
        expect(returned.purse).toEqual(before.purse);
        expect(returned.wallet).toEqual(before.wallet);
    }
    await tap(before.slot);
    const chosen = await state();
    expect(chosen.selected).toBe(before.id);
    expect(chosen.paid).toBe(0);
    expect(chosen.demo).toBeGreaterThan(0);
    // Verify that the tap actually lit a patch of the relief, including the native mountain lamp.
    await expect.poll(() => target.evaluate(key => {
        const w = window as any, game = w.__kontrola ?? w.__LITTLE_MATH_GAME__;
        const scene = game.scene.keys[key];
        const lamp = scene.children.getByName(w.__kontrola ? 'changing-light' : 'shopReflection');
        const ctx = lamp.texture.context;
        return ctx.getImageData(ctx.canvas.width / 2, ctx.canvas.height / 2, 1, 1).data[3];
    }, key)).toBeGreaterThan(0);
    // Hit the outer part of each target. Moving the last silver must not shift the gold.
    for (const pile of before.wallet) {
        expect(pile.enabled).toBe(true);
        expect(pile.res).toBe(2);
        await tap({ x:pile.x + pile.w * .38, y:pile.y });
    }
    let pending = await state();
    expect(pending.demo).toBe(0);
    expect(pending.paid).toBe(116);
    expect(pending.purse).toEqual(before.purse);
    expect(pending.tray.map(c=>c.count)).toEqual([1,1,1,1]);
    await capture('tray');
    for (const p of pending.tray) {
        expect(p.w * box.width/1280).toBeGreaterThanOrEqual(44);
        await tap(p);
    }
    expect((await state()).wallet).toEqual(before.wallet);
    // Playwright's touchscreen only exposes tap. Use Chromium touch events for a real drag.
    const touch = await page.context().newCDPSession(page);
    const drag = async (start: {x:number;y:number}, end: {x:number;y:number}) => {
        const a = point(start), b = point(end);
        await touch.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [a]});
        for (let i = 1; i <= 5; i++) {
            await touch.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{
                x: a.x + (b.x - a.x) * i / 5, y: a.y + (b.y - a.y) * i / 5,
            }]});
        }
        await touch.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    };
    const goldPile = before.wallet[2], dish = pending.tray[2];
    await drag(goldPile, dish);
    expect((await state()).paid).toBe(goldPile.value);
    await drag(dish, goldPile);
    expect((await state()).wallet).toEqual(before.wallet);
    expect((await state()).paid).toBe(0);
    await touch.detach();
    await tap(before.wallet[0]);
    await tap(before.buy);
    pending = await state();
    expect(pending.paid).toBe(0);
    expect(pending.wallet).toEqual(before.wallet);
    expect(pending.wrong).toBeGreaterThan(0);
    await capture('wrong');
    // A drag outside both regions cancels without spending anything.
    const from = point(before.wallet[0]), away = point({x:720,y:250});
    await page.mouse.move(from.x,from.y);
    await page.mouse.down();
    await page.mouse.move(away.x,away.y,{steps:4});
    await page.mouse.up();
    expect((await state()).busy).toBe(false);
    expect((await state()).paid).toBe(0);
    let remaining = chosen.price!;
    for (const p of [...before.wallet].reverse()) {
        for (let i=0; i<p.count && remaining>=p.value; i++) {
            await tap(p);
            remaining-=p.value;
        }
    }
    expect(remaining).toBe(0);
    expect((await state()).paid).toBe(chosen.price);
    await capture('correct');
    await tap(before.buy);
    const bought = await state();
    expect(bought.sword).toBe(before.id);
    expect(bought.paid).toBe(0);
    const {copper,silver,gold,pouch}=bought.purse;
    expect(copper+5*silver+10*gold+100*pouch).toBe(1000-chosen.price);
    await capture('bought');
    await tap(before.slot);
    await tap(before.buy);
    expect((await state()).purse).toEqual(bought.purse);
    expect((await state()).selected).toBeUndefined();
    const replay = before.replay;
    await tap(city===mountain ? {x:replay.x,y:replay.y-126} : replay);
    await expect.poll(async () => (await state()).guide).toMatch(/^shop\./);
    expect((await state()).purse).toEqual(bought.purse);
    await capture('guide');
});
