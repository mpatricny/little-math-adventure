import { test, expect, openSeededGame } from '../arena/helpers/arena-harness';
import type { Page } from 'playwright/test';
import sharp from 'sharp';

// Only frontend fixtures. API/dev-save isolation is installed before boot; no database migration is needed.
test.use({launchOptions:{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']}});
const preview='/docs/design-drafts/mathoria-arena-atmosphere-v1/';
async function battle(page: Page, level: number) {
    await openSeededGame(page,false,{}, {},{storyProgress:{hasCompletedIntro:true}});
    await page.evaluate(level=>{
        const game=(window as any).__LITTLE_MATH_GAME__;
        game.scene.keys.BattleScene.events.once('create',()=>{(window as any).__ARENA_SHADER_CREATED__=!!game.scene.keys.BattleScene.arenaAtmosphere?.backdrop?.shader});
        game.scene.keys.MenuScene.scene.start('BattleScene',{fromArena:true,arenaLevel:level,wave:0,encounterId:`arena-${level}-wave-1`,mockMode:true});
    },level);
    await page.waitForFunction(()=>{const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;return s.scene.isActive()&&s.battleState?.phase==='player_turn'});
}
const state=(page:Page)=>page.evaluate(()=>{
    const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene,a=s.arenaAtmosphere;
    return {shaderCreated:(window as any).__ARENA_SHADER_CREATED__,elapsed:a.elapsed,lightElapsed:a.backdrop.elapsed,intensity:a.intensity,
        layers:s.children.list.filter((o:any)=>o.name.startsWith('arenaAtmosphere:')).length,
        interactive:a.motions.some((m:any)=>m.image.input),angles:a.motions.map((m:any)=>m.image.rotation)};
});
for(const [level,layers] of [[1,7],[2,9],[3,33]])test(`arena ${level} integrates, pauses, focuses and restarts without duplicating layers`,async({page})=>{
    await battle(page,level);expect(await state(page)).toMatchObject({shaderCreated:true,layers,interactive:false});
    await page.evaluate(()=>{(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.pauseMenu.show()});
    const paused=await state(page);await page.waitForTimeout(300);expect(await state(page)).toEqual(paused);
    await page.evaluate(()=>{(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.pauseMenu.hide()});
    await page.waitForTimeout(300);expect((await state(page)).elapsed).toBeGreaterThan(paused.elapsed);
    await page.evaluate(()=>{(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.onAttackClicked()});
    await expect.poll(async()=>(await state(page)).intensity).toBeLessThan(.32);
    await page.evaluate(level=>{const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;(window as any).__OLD_ARENA__=s.arenaAtmosphere;s.scene.restart({fromArena:true,arenaLevel:level,wave:0,encounterId:`arena-${level}-wave-1`,mockMode:true})},level);
    await page.waitForFunction(()=>{const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;return s.arenaAtmosphere&&s.arenaAtmosphere!==(window as any).__OLD_ARENA__&&s.battleState.phase==='player_turn'});
    expect(await state(page)).toMatchObject({layers,interactive:false});
});

test('Canvas reuses the floor mask during pulses and restores it after hover and impact', async ({ page }) => {
    await page.goto(preview + '?arena=3&renderer=canvas');
    await page.waitForFunction(() => (window as any).__ARENA_PREVIEW__?.scene.atmosphere?.fallbackTexture);
    const result = await page.evaluate(() => {
        const { scene } = (window as any).__ARENA_PREVIEW__;
        scene.scene.pause();
        const a = scene.atmosphere, texture = a.fallbackTexture;
        const refresh = texture.refresh.bind(texture);
        let uploads = 0;
        texture.refresh = () => { uploads++; return refresh(); };
        a.hover.strength = 0;
        a.elapsed = 0;
        a.renderFeedback();
        uploads = 0;
        const initial = a.feedback.alpha;
        for (let frame = 1; frame <= 90; frame++) {
            a.elapsed = frame / 60;
            a.renderFeedback();
        }
        const idle = { initial, final: a.feedback.alpha, uploads };
        a.hover.strength = .36;
        a.renderFeedback();
        const hover = [a.feedback.alpha, uploads];
        a.hover.strength = 0;
        a.playImpact({ id: 'flash', x: 640, y: 540, damage: 2, blocked: 0 });
        a.impactAge = .06;
        a.renderFeedback();
        const impact = [a.feedback.alpha, uploads];
        a.impact = undefined;
        a.renderFeedback();
        const settled = uploads;
        a.renderFeedback();
        return { idle, hover, impact, settled, alpha: a.feedback.alpha, uploads };
    });
    expect(result.idle.uploads).toBe(0);
    expect(result.idle.final).toBeGreaterThan(result.idle.initial);
    expect(result.hover).toEqual([1, 1]);
    expect(result.impact[0]).toBe(1);
    expect(result.impact[1]).toBeGreaterThan(result.hover[1]);
    expect(result.settled).toBeGreaterThan(result.impact[1]);
    expect(result.uploads).toBe(result.settled);
    expect(result.alpha).toBe(result.idle.final);
});

test('floor hover is passive, clears outside the canvas and is suppressed during math',async({page})=>{
    await page.setViewportSize({width:1280,height:840});await page.goto(preview+'?arena=3');
    await page.waitForFunction(()=>(window as any).__ARENA_PREVIEW__?.scene.ready);
    const box=(await page.locator('#stage canvas').boundingBox())!;
    const hover=()=>page.evaluate(()=>(window as any).__ARENA_PREVIEW__.scene.atmosphere.hover.strength);
    await page.mouse.move(box.x+640*box.width/1280,box.y+570*box.height/720);
    await expect.poll(hover).toBeGreaterThan(.3);
    await page.mouse.move(5,5);await expect.poll(hover).toBeLessThan(.01);
    await page.locator('#focus').check();await page.mouse.move(box.x+650*box.width/1280,box.y+570*box.height/720);
    await page.waitForTimeout(200);expect(await hover()).toBeLessThan(.01);
});

test('floor flashes change only the inlay, reject duplicate events, and stop under reduced motion',async({page})=>{
    await page.setViewportSize({width:1280,height:840});await page.goto(preview+'?arena=3');
    await page.waitForFunction(()=>(window as any).__ARENA_PREVIEW__?.scene.atmosphere?.backdrop?.shader);
    const frame=async(damage:number,blocked:number,id:string)=>{
        await page.evaluate(({damage,blocked,id})=>{
            const {game,scene}=(window as any).__ARENA_PREVIEW__,a=scene.atmosphere;scene.scene.pause();a.setPaused(false);
            a.elapsed=1;a.update(0,0);a.backdrop.elapsed=1;a.backdrop.windowStart=game.loop.time/1000;a.backdrop.update(0,0);
            a.playImpact({id,x:640,y:540,damage,blocked});a.impactAge=.06;a.renderFeedback();a.setPaused(true);
        },{damage,blocked,id});
        return sharp(await page.locator('#stage canvas').screenshot()).removeAlpha().raw().toBuffer();
    };
    const idle=await frame(0,0,'zero'),hit=await frame(2,0,'hit'),block=await frame(0,2,'block');
    const difference=(a:Buffer,b:Buffer,x:number,y:number,w:number,h:number)=>{
        let sum=0;for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)for(let c=0;c<3;c++)sum+=Math.abs(a[(j*1280+i)*3+c]-b[(j*1280+i)*3+c]);return sum/(w*h*3);
    };
    expect(difference(idle,hit,580,528,130,100)).toBeGreaterThan(2);
    expect(difference(hit,block,580,528,130,100)).toBeGreaterThan(2);
    expect(difference(idle,hit,465,499,70,20),'engraved numerals').toBe(0);
    expect(difference(idle,hit,900,240,200,60),'wall').toBe(0);
    expect(difference(idle,hit,480,539,60,25),'lower numerals').toBe(0);
    expect(difference(idle,hit,105,415,30,35),'left crystal stand').toBe(0);
    expect(difference(idle,hit,1165,415,30,35),'right crystal stand').toBe(0);
    const age=await page.evaluate(()=>{const a=(window as any).__ARENA_PREVIEW__.scene.atmosphere;a.setPaused(false);a.impactAge=.25;a.playImpact({id:'block',x:600,y:520,damage:0,blocked:2});return a.impactAge});expect(age).toBe(.25);
    await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await page.waitForFunction(()=>(window as any).__ARENA_PREVIEW__?.scene.ready);
    expect(await page.evaluate(()=>{const a=(window as any).__ARENA_PREVIEW__.scene.atmosphere;a.playImpact({id:'reduced',x:640,y:520,damage:3,blocked:0});return {shader:!!a.backdrop?.shader,impact:!!a.impact,angles:a.motions.map((m:any)=>m.image.rotation)}})).toEqual({shader:false,impact:false,angles:Array(33).fill(0)});
});

for(const level of [1,2,3])test(`arena ${level} delivers co-op feedback at actual contact, including paused approaches and failed saves`,async({page})=>{
    const {activateCoopSession}=await import('../arena/helpers/arena-harness');
    await openSeededGame(page,true,{}, {},{storyProgress:{hasCompletedIntro:true},equippedShield:'shield_iron',
        activePet:'pet_catacomb_A',ownedPets:['pet_catacomb_A'],unlockedPets:['catacomb_creature_A'],catacombFoxBonus:4,
        catacombFoxJourney:{version:1,awards:{},lessons:{
            shield:{evidenceId:'test-shield',earnedAt:1,targetId:'A1'},
            heal:{evidenceId:'test-heal',earnedAt:2,targetId:'A2'},
            strike:{evidenceId:'test-strike',earnedAt:3,targetId:'A3'},
        }}});
    await activateCoopSession(page);
    await page.evaluate(level=>{const g=(window as any).__LITTLE_MATH_GAME__;g.scene.getScenes(true).at(-1).scene.start('BattleScene',{fromArena:true,arenaLevel:level,wave:0,encounterId:`arena-${level}-wave-1`})},level);
    await page.waitForFunction(()=>{const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;return s.scene.isActive()&&s.battleState.phase==='player_turn'});
    await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene,a=s.arenaAtmosphere;
        if(!s.isCoopMode||!s.heroBContainer||!s.foxSession)throw Error('Real co-op/session fixture did not start');
        (window as any).__FLOOR_EVENTS__=[];
        const play=a.playImpact.bind(a);
        a.playImpact=(event:any)=>{const before=a.seenImpacts.size;play(event);if(a.seenImpacts.size!==before)(window as any).__FLOOR_EVENTS__.push({...event,time:s.time.now,heroX:s.heroContainer.x,heroY:s.heroContainer.y,heroBX:s.heroBContainer.x,heroBY:s.heroBContainer.y,enemyX:s.enemyContainers[s.currentAttackingEnemyIndex??0].x,enemyY:s.enemyContainers[s.currentAttackingEnemyIndex??0].y})};
        s.battleState.enemies.forEach((e:any)=>{e.hp=e.maxHp=1000});s.checkpointFoxCombat();
    });
    const events=()=>page.evaluate(()=>(window as any).__FLOOR_EVENTS__ as Array<{id:string;damage:number;blocked:number;x:number;y:number;time:number;heroX:number;heroY:number;heroBX:number;heroBY:number;enemyX:number;enemyY:number}>);
    for(const owner of ['A','B']){
        const approach=await page.evaluate(owner=>{
            const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            const actor=owner==='A'?s.heroContainer:s.heroBContainer;
            const start={x:actor.x,y:actor.y};
            s.tweens.timeScale=.2;
            s.coopSession[owner==='A'?'activatePlayerA':'activatePlayerB']();s.battleState.damageDealt=5;
            s.battleState.phase=owner==='A'?'player_attack':'player_b_attack';s[owner==='A'?'playHeroAttack':'playHeroBAttack']();
            return {...start,duration:s.animationDefs[(owner==='A'?s.playerSpriteConfig:s.heroBSpriteConfig).attackAnim]?.movement?.duration??400};
        },owner);
        await page.waitForTimeout(approach.duration+120);
        expect((await events()).filter(e=>e.id.startsWith('player:'))).toHaveLength(owner==='A'?0:1);
        await page.evaluate(()=>{(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.tweens.timeScale=1});
        await expect.poll(async()=>(await events()).filter(e=>e.id.startsWith('player:')).length).toBe(owner==='A'?1:2);
        const hit=(await events()).at(-1)!;expect(hit.damage).toBeGreaterThan(0);
        expect(hit.x-(owner==='A'?hit.heroX:hit.heroBX)).toBeCloseTo(50,4);
        expect(hit.y-(owner==='A'?hit.heroY:hit.heroBY)).toBeCloseTo(55,4);
        await page.waitForFunction(({owner,x,y})=>{
            const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            const actor=owner==='A'?s.heroContainer:s.heroBContainer;
            return Math.abs(actor.x-x)<.01&&Math.abs(actor.y-y)<.01
                && !s.tweens.getTweensOf(actor).some((t:any)=>t.isPlaying());
        },{owner,...approach});
    }
    await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        // Spell and melee pets share this production damage callback.
        s.applyPetDamageToEnemy(0,s.battleState.enemies[0].defense+2);
        s.applyPetDamageToEnemy(0,0);
    });
    expect((await events()).filter(e=>e.id.startsWith('pet:'))).toHaveLength(1);
    const before=(await events()).length;
    await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        s.currentAttackingEnemyIndex=0;s.currentEnemyAttackTarget='B';s.battleState.phase='enemy_attack';s.playEnemyAttack();
    });
    await page.waitForFunction(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.isBlockPhase);
    expect((await events()).length).toBe(before);
    await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        s.blockCorrectCount=s.pendingDamage;s.endBlockPhase();
        s.enemyAttackTweens.forEach((t:any)=>t.pause());
    });
    await page.waitForTimeout(650); // The former wall-clock impact timer would already have fired.
    expect((await events()).length).toBe(before);
    await page.evaluate(()=>{(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.enemyAttackTweens.forEach((t:any)=>t.resume())});
    await expect.poll(async()=>(await events()).length).toBe(before+1);
    expect((await events()).at(-1)).toMatchObject({damage:0});expect((await events()).at(-1)!.blocked).toBeGreaterThan(0);
    const contact=(await events()).at(-1)!;
    expect(contact.enemyX-contact.x).toBeCloseTo(50,4);expect(contact.y-contact.enemyY).toBeCloseTo(55,4);
    await page.waitForTimeout(600);
    const failed=await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        const original=s.foxSession.applyIncomingDamage.bind(s.foxSession),show=s.showFoxSaveRetry;
        s.pendingArenaImpact=undefined;s.showFoxSaveRetry=()=>{};s.foxSession.applyIncomingDamage=()=>({ok:false});
        const result=s.applyDamageToPlayer(2,1),pending=!!s.pendingArenaImpact;
        s.foxSession.applyIncomingDamage=original;s.showFoxSaveRetry=show;
        return {result,pending};
    });expect(failed).toEqual({result:false,pending:false});
    const retry=await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        const ok=s.applyDamageToPlayer(2,1);s.deliverArenaDefenseImpact();s.deliverArenaDefenseImpact();return ok;
    });expect(retry).toBe(true);
    expect((await events()).length).toBe(before+2);
    expect((await events()).at(-1)).toMatchObject({damage:2,blocked:1});

});

test('fox projectile contact, active protection and preparation use the confirmed outcome',async({page})=>{
    const {activateCoopSession}=await import('../arena/helpers/arena-harness');
    await openSeededGame(page,true,{}, {},{storyProgress:{hasCompletedIntro:true},equippedShield:'shield_iron',
        activePet:'pet_catacomb_A',ownedPets:['pet_catacomb_A'],unlockedPets:['catacomb_creature_A'],catacombFoxBonus:4,
        catacombFoxJourney:{version:1,awards:{},lessons:{
            shield:{evidenceId:'test-shield',earnedAt:1,targetId:'A1'},
            heal:{evidenceId:'test-heal',earnedAt:2,targetId:'A2'},
            strike:{evidenceId:'test-strike',earnedAt:3,targetId:'A3'},
        }}});
    await activateCoopSession(page);
    await page.evaluate(()=>{const g=(window as any).__LITTLE_MATH_GAME__;g.scene.getScenes(true).at(-1).scene.start('BattleScene',{fromArena:true,arenaLevel:3,wave:0,encounterId:'arena-3-wave-1'})});
    await page.waitForFunction(()=>{const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;return s.scene.isActive()&&s.battleState.phase==='player_turn'});
    await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene,a=s.arenaAtmosphere;
        if(!s.isCoopMode||!s.heroBContainer||!s.foxSession)throw Error('Real co-op/session fixture did not start');
        (window as any).__FLOOR_EVENTS__=[];
        const play=a.playImpact.bind(a);
        a.playImpact=(event:any)=>{const before=a.seenImpacts.size;play(event);if(a.seenImpacts.size!==before)(window as any).__FLOOR_EVENTS__.push({...event,time:s.time.now,heroX:s.heroContainer.x,heroBX:s.heroBContainer.x})};
        s.battleState.enemies.forEach((e:any)=>{e.hp=e.maxHp=1000});s.checkpointFoxCombat();
    });
    const events=()=>page.evaluate(()=>(window as any).__FLOOR_EVENTS__ as Array<{id:string;damage:number;blocked:number;x:number;y:number;time:number;heroX:number;heroBX:number}>);
    const beforeFox=0;
    await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        s.battleState.phase='player_turn';s.coopSession.activatePlayerA();s.mathBoard.hide();s.mathBoardContext=null;
        s.useFoxAbility('A','strike',0);
    });
    expect((await events()).length).toBe(beforeFox); // Logical HP commit precedes the projectile.
    await expect.poll(async()=>(await events()).length).toBe(beforeFox+1);
    expect((await events()).at(-1)!.id).toMatch(/^fox:/);
    await page.waitForFunction(()=>!(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.foxBusy);
    expect(await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        const state=s.foxSession.readOwner('B').shield;s.useFoxAbility('B','shield');return state.disabledReason;
    })).toBe(null);
    await page.waitForFunction(()=>!(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.foxBusy);
    expect((await events()).length).toBe(beforeFox+1); // Activating a shield alone is not a block.
    expect(await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;s.currentEnemyAttackTarget='B';
        const ok=s.applyDamageToPlayer(1);const result={...s.pendingArenaImpact};s.deliverArenaDefenseImpact();return {ok,damage:result.damage,blocked:result.blocked};
    })).toEqual({ok:true,damage:0,blocked:1});
    expect(await page.evaluate(()=>{
        const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;s.coopSession.activatePlayerB();
        s.gameState.getPlayer().preparation={kind:'shield',charges:1};
        const ok=s.applyDamageToPlayer(2);const result={...s.pendingArenaImpact};s.deliverArenaDefenseImpact();return {ok,damage:result.damage,blocked:result.blocked};
    })).toEqual({ok:true,damage:1,blocked:1});
});

for(const level of [1,2])for(const renderer of ['webgl','canvas'])test(`arena ${level} ${renderer} hit/block feedback stays inside orange lamps`,async({page})=>{
    await page.setViewportSize({width:1280,height:840});
    await page.goto(preview+`?arena=${level}${renderer==='canvas'?'&renderer=canvas':''}`);
    await page.waitForFunction(()=>(window as any).__ARENA_PREVIEW__?.scene.ready);
    await expect(page.locator('#hit')).toBeVisible();await expect(page.locator('#block')).toBeVisible();
    expect(await page.evaluate(()=>!!(window as any).__ARENA_PREVIEW__.scene.atmosphere.backdrop?.shader)).toBe(renderer==='webgl');
    const frame=async(damage:number,blocked:number,id:string)=>{
        await page.evaluate(({damage,blocked,id})=>{
            const {game,scene}=(window as any).__ARENA_PREVIEW__,a=scene.atmosphere;scene.scene.pause();a.setPaused(false);
            a.elapsed=1;a.update(0,0);a.backdrop.elapsed=1;a.backdrop.windowStart=game.loop.time/1000;a.backdrop.update(0,0);
            a.playImpact({id,x:640,y:540,damage,blocked});a.impactAge=.06;a.renderFeedback();a.setPaused(true);
        },{damage,blocked,id});
        return sharp(await page.locator('#stage canvas').screenshot()).removeAlpha().raw().toBuffer();
    };
    const idle=await frame(0,0,'zero'),hit=await frame(2,0,'hit'),block=await frame(0,2,'block');
    const mask=await sharp(`public/assets/images/arenas/atmosphere-v1/arena-${level}/emission-mask.png`).removeAlpha().raw().toBuffer();
    let changedLamp=0,outsideDifference=0,hitToWhite=0;
    for(let i=0;i<mask.length;i+=3){
        const diff=Math.abs(idle[i]-hit[i])+Math.abs(idle[i+1]-hit[i+1])+Math.abs(idle[i+2]-hit[i+2]);
        if(mask[i]>128){changedLamp+=diff>15?1:0;hitToWhite+=block[i+1]+block[i+2]-hit[i+1]-hit[i+2];}
        else if(mask[i]===0)outsideDifference+=diff;
    }
    expect(changedLamp).toBeGreaterThan(800);
    expect(hitToWhite).toBeGreaterThan(10000);
    expect(outsideDifference,'stone, floor, coloured gems and UI stay unchanged').toBe(0);
    await page.evaluate(()=>{const a=(window as any).__ARENA_PREVIEW__.scene.atmosphere;a.impact=undefined;a.renderFeedback()});
    const settled=sharp(await page.locator('#stage canvas').screenshot()).removeAlpha().raw();
    expect(await settled.toBuffer(),'the flash must return exactly to the ambient frame').toEqual(idle);
});
