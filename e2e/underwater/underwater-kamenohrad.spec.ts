import { test, expect, openSeededGame, activateCoopSession, waitForScene } from '../arena/helpers/arena-harness';
import { tap } from './hands-on-helpers';
import type { Page } from 'playwright/test';

const ship = 'ZyxRocketInterludeScene';
const voyagers = {
    storyProgress: { hasCompletedIntro: true, hasUnlockedSilverpond: true, hasWaterBreathingScale: true, hasInstalledForestCrystal: true },
    underwaterProgress: { schemaVersion: 1, active: false, introSeen: true, roomId: 'sp_lake_heart', entryId: 'gate',
        visitedRooms: ['sp_lake_heart'], defeatedEncounters: ['silverpond-depth-guardian'], openedChests: [],
        bellNotes: 3, puzzleAttempts: 3, depthCrystalClaimed: true, depthCrystalInstalled: true, depthCrystalShipActive: true },
    equippedWeapon:'sword_silverpond_depth', equippedShield:'shield_silverpond_depth',
};
async function embark(page: Page) {
    await waitForScene(page, ship);
    await page.waitForTimeout(650);
    const host = await page.evaluate(() => {
        const h = (globalThis as any).__LITTLE_MATH_GAME__.scene.keys.ZyxRocketInterludeScene.sceneBuilder.get('depthShipNextCityHost');
        return { x: h.x, y: h.y };
    });
    await tap(page, host.x, host.y);
    const shell = page.frameLocator('#kamenohrad');
    await expect(shell.locator('iframe')).toHaveCSS('opacity', '1', { timeout: 38_000 });
    const room = shell.frameLocator('iframe');
    await expect(room.locator('canvas').first()).toBeVisible();
    await expect(shell.locator('output')).toBeHidden();
    return { shell, room };
}
for (const duo of [true,false]) test('mountain checkpoint returns to the ship and keeps each first answer '+(duo?'tablet':'desktop'), async ({page})=>{
    test.setTimeout(110_000);
    await page.setViewportSize(duo?{width:1024,height:768}:{width:1280,height:720});
    page.on('pageerror',e=>console.log('Frame error', e.message, e.stack?.slice(0,200)));
    page.on('response',r=>{if(r.status()>=400&&r.url().includes('/kamenohrad/'))console.log('Resource',r.status(),r.url())});
    await openSeededGame(page,duo,{}, {},{...voyagers,mana:17},{...voyagers,mana:38},duo?'/?renderer=canvas':'/');
    await page.evaluate(()=>localStorage.setItem('kamenohrad.zvuk','0'));
    if(duo)await activateCoopSession(page,ship);
    else{
        await page.evaluate(()=>(globalThis as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('SaveSlotScene'));
        await waitForScene(page,'SaveSlotScene');
        await page.evaluate(()=>(globalThis as any).__LITTLE_MATH_GAME__.scene.keys.SaveSlotScene.onLoadClicked());
    }
    const {shell,room}=await embark(page);
    const shot=async(name:string)=>page.screenshot({path:'artifacts/underwater/mountain-'+(duo?'tablet-':'solo-')+name+'.png'});
    await page.waitForTimeout(1000);
    await shot('departure');
    const before=await room.locator('body').evaluate((_el,duo)=>{
        const {expedition,progress,study}=(parent as any).kamenohradStudio.connect(window);
        progress.setItem('test-return','found');
        for(const i of duo?[0,1]:[0])expedition.wind(i,{correct:i===0,responseTimeMs:3900,a:2,op:'+',b:2});
        study.focus({kind:'web',room:'T01',index:0,owner:0,profile:{band:'E',tier:3},slots:3});
        study.answer(true);
        return expedition.profiles.map((p:any)=>[p.displayName,p.mathStats.totalAttempts,p.kit.mana]);
    },duo);
    expect(before.map((r:any)=>[r[0],r[2]])).toEqual(duo?[['Ada',17],['Borek',38]]:[['Ada',17]]);
    await shell.locator('#tripPause').tap();
    await shot('pause');
    await shell.locator('#tripShip').tap();
    await expect(page.locator('#kamenohrad')).toHaveCount(0);
    const again=await embark(page);
    const resumed=await again.room.locator('body').evaluate(()=>{
        const {expedition,progress}=(parent as any).kamenohradStudio.connect(window);
        return {marker:progress.getItem('test-return'),players:expedition.profiles.map((p:any)=>[p.displayName,p.mathStats.totalAttempts,p.kit.mana])};
    });
    expect(resumed.marker).toBe('found');
    expect(resumed.players).toEqual(before.map(([who,n,mana]:[string,number,number])=>[who,n+1,mana]));
    await again.shell.locator('#tripPause').tap();
    await again.shell.locator('#tripShip').tap();
    await expect(page.locator('#kamenohrad')).toHaveCount(0);
    const slots=await page.evaluate(()=>[0,1].map(i=>JSON.parse(localStorage.getItem('littleMathAdventure_slot_'+i)??'null')).filter(Boolean));
    expect(slots[0].player.kamenohradVyprava.exercises).toHaveLength(1);
    expect(slots[0].mathStats.correctAnswers).toBe(1);
    if(duo){
        expect(slots[1].player.kamenohradVyprava.exercises).toBeUndefined();
        expect(slots[1].mathStats.correctAnswers).toBe(0);
    }
});
