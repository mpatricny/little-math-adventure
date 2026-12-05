import {test,expect,openSeededGame,waitForScene} from '../arena/helpers/arena-harness';
import {clickGamePoint,nextBattleControl} from '../helpers/battle-controls';

test('first forest wolf victory makes the single wolf available in the workshop',async({page})=>{
    // Extra health isolates liberation from combat balance; all answers use real controls.
    await openSeededGame(page,false,{}, {},{hp:100,maxHp:100});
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
    const wolves=await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.PythiaWorkshopScene;
        return s.getSortedUnlockedPets(s.cache.json.get('pets'),s.gameState.getPlayer()).filter((p:any)=>p.animPrefix==='wolf').map((p:any)=>p.id);
    });
    expect(wolves).toEqual(['pet_wolf']);
    await page.screenshot({path:'artifacts/catacombs/workshop-wolf.png'});
});
