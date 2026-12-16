import {test,expect,openSeededGame,waitForScene} from '../arena/helpers/arena-harness';
import {clickGamePoint,nextBattleControl} from '../helpers/battle-controls';

test('forest wolf drops material without appearing as a ritual or companion',async({page})=>{
    // Extra health isolates liberation from combat balance; all answers use real controls.
    await openSeededGame(page,false,{}, {},{hp:100,maxHp:100,seenGuides:['pythia.intro.v1']});
    await page.evaluate(()=>{
        const game=(window as any).__LITTLE_MATH_GAME__;
        game.scene.keys.MenuScene.scene.start('BattleScene',{encounterId:'forest-room-edge-wolf',returnScene:'PythiaWorkshopScene'});
    });
    await waitForScene(page,'BattleScene');
    const deadline=Date.now()+90000;
    while(Date.now()<deadline){
        const control=await nextBattleControl(page);
        if(control.kind==='done')break;
        if(control.kind!=='wait')await clickGamePoint(page,control);
        await page.waitForTimeout(400);
    }
    await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')!).player.unlockedPets)).toContain('forest_wolf');
    await page.evaluate(()=>{const game=(window as any).__LITTLE_MATH_GAME__;game.scene.getScenes(true).at(-1).scene.start('PythiaWorkshopScene');});
    await waitForScene(page,'PythiaWorkshopScene');
    await page.locator('.pythia-atelier #guide').click();
    await expect(page.getByRole('button',{name:'Lesní vlk'})).toHaveCount(0);
    await expect(page.locator('.pythia-atelier #home')).toHaveCount(0);
    const player = await page.evaluate(()=>JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')!).player);
    expect(player.ownedPets).toEqual([]);
    expect(player.crystals.crystals[0]).toMatchObject({tier:'shard',mathoria:true,value:1});
    await page.screenshot({path:'artifacts/catacombs/book-wolf.png'});
});
