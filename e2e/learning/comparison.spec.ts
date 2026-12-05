import { test, expect, openSeededGame, waitForScene, activateCoopSession } from '../arena/helpers/arena-harness';
import type { Page } from 'playwright/test';
import { pressNext, submitAnswer } from './board';

const BOARD = 'BattleScene.mathBoard';
const EXAM = 'GuildScene.illustratedTrialBoard';

async function ready(page: Page) {
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.acceptingAnswer);
}

async function openBattle(page: Page, renderer = 'webgl', stage = 3, intro = false, sword = false, pace = false) {
    await openSeededGame(page);
    if (renderer === 'canvas') { await page.goto('/?renderer=canvas'); await waitForScene(page, 'MenuScene'); }
    await page.evaluate(async ({ stage, intro, sword, pace }) => {
        const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
        const { createInitialComparisonChapterState } = await import('/src/systems/ComparisonLearningSystem.ts');
        const g = GameStateManager.getInstance(), m = g.getMasteryData();
        m.subAtoms.A2.state = 'fluent';
        if (pace) {
            // Five earlier three-second answers: the child's own pace for "A1, find the result",
            // which a battle reads at its start and measures quick answers against.
            const { ProblemDatabase } = await import('/src/systems/ProblemDatabase.ts');
            const p = ProblemDatabase.getInstance().getProblemsForForm('A1', 'result_unknown')[0];
            m.problemRecords[p.key] = { problemKey: p.key, subAtomId: 'A1', form: 'result_unknown', attempts: Array.from({ length: 5 }, () => ({
                sequenceIndex: ++m.globalSolveSequence, timestamp: Date.now() + m.globalSolveSequence,
                correct: true, responseTimeMs: 3000, context: 'battle' as const })) };
        }
        m.comparisonChapter = createInitialComparisonChapterState('training');
        m.comparisonChapter.currentStageIndex = stage;
        m.comparisonChapter.stages[stage].introSeen = !intro;
        m.comparisonChapter.stages[stage].introVersionSeen = intro ? 0 : 2;
        if (sword) {
            const items = (window as any).__LITTLE_MATH_GAME__.cache.json.get('items');
            g.getPlayer().equippedWeapon = items.find((item:any) => item.type === 'weapon' && item.mathProblemType).id;
        }
        (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('BattleScene', { fromArena: true, arenaLevel: 1, wave: 0 });
    }, { stage, intro, sword, pace });
    await waitForScene(page, 'BattleScene');
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase === 'player_turn');
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.onAttackClicked());
}

async function screenshot(page: Page, name: string) { await page.screenshot({ path: `artifacts/comparison-game/${name}.png` }); }

for (const renderer of ['canvas', 'webgl']) {
    test(`four illustrated stages and control states — ${renderer}`, async ({ page }) => {
        // An introduction and four stages, each with a wrong answer played out on its pictures.
        test.setTimeout(240_000);
        await page.setViewportSize({ width: renderer === 'canvas' ? 1024 : 1280, height: 800 });
        await openBattle(page, renderer, 0, true);
        // An introduction cannot publish active answers or earn a scored attempt.
        await page.waitForTimeout(450);
        expect(await page.evaluate(() => {
            const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
            return [b.getActiveProblemSnapshot(), b.results.length, b.getDamageDealt()];
        })).toEqual([null, 0, 0]);
        await screenshot(page, `${renderer}-intro-empty`);
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.sequentialView.comparison?.relation.list.some((c:any) => c.name === 'filledComparisonRelation'));
        await screenshot(page, `${renderer}-intro-mouth`);
        // The introduction plays three examples (less, greater, equal) before the first real question opens.
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.acceptingAnswer, undefined, { timeout: 60_000 });
        expect(await page.evaluate(async () => {
            const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
            return GameStateManager.getInstance().getMasteryData().comparisonChapter.stages[0].introVersionSeen;
        })).toBe(2);
        for (let stage = 0; stage < 4; stage++) {
            await page.evaluate(async stage => {
                const { createInitialComparisonChapterState, generateComparisonTrainingProblems } = await import('/src/systems/ComparisonLearningSystem.ts');
                const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
                const state = createInitialComparisonChapterState('training'); state.currentStageIndex = stage;
                b.mathBoard.show(generateComparisonTrainingProblems(state, 3));
                b.mathBoard.onComplete = () => undefined; // Presentation checks; the next test runs the real attack.
            }, stage);
            await ready(page);
            const geometry = await page.evaluate(() => {
                const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard, v = b.sequentialView;
                const rect = (o:any) => { const r=o.getBounds(); return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}; };
                // A control's touch target is its sized root, centred on its world position.
                const target = (o:any) => { const m=o.getWorldTransformMatrix(); return {x:m.tx-o.width/2,y:m.ty-o.height/2,w:o.width,h:o.height,right:m.tx+o.width/2,bottom:m.ty+o.height/2}; };
                const texts:any[]=[]; const visit=(o:any)=>{ if(o.type==='Text')texts.push(o); if(o.list)o.list.forEach(visit); }; visit(v.question);
                const sheet = rect(v.parchment);
                return { left: rect(v.comparison.left), right: rect(v.comparison.right), buttons: v.buttons.map((button:any)=>target(button.root)), slot: v.comparison.relation.list.map((c:any)=>c.name),
                    leftItems:v.comparison.left.list.filter((c:any)=>c.type==='Image').length,
                    resolutions:texts.every(t=>t.style.resolution===t.frame.source.resolution),
                    overflow:texts.filter(t=>t.visible).some(t=>{const r=t.getBounds();return r.x<sheet.x||r.right>sheet.right||r.y<sheet.y||r.bottom>sheet.bottom;}) };
            });
            expect(geometry.resolutions).toBe(true); expect(geometry.overflow).toBe(false);
            expect(geometry.slot).toEqual(['emptyComparisonSlot']);
            // The two pictures and the answer buttons keep clear of one another.
            const apart = (a:any, b:any) => a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y;
            expect(geometry.buttons.every((button:any) => apart(geometry.left, button) && apart(geometry.right, button))).toBe(true);
            expect(apart(geometry.left, geometry.right)).toBe(true);
            expect(geometry.buttons.every((r:any)=>r.w>=44&&r.h>=44)).toBe(true);
            if (stage === 0) expect(Math.max(geometry.left.w, geometry.right.w) / Math.min(geometry.left.w, geometry.right.w)).toBeGreaterThanOrEqual(1.9);
            if (stage === 2) expect(geometry.leftItems).toBe(1);
            await screenshot(page, `${renderer}-stage-${stage + 1}`);
            const screen = await page.locator('canvas').boundingBox();
            const target = geometry.buttons[0];
            const x=screen!.x+(target.x+target.w/2)*screen!.width/1280,y=screen!.y+(target.y+target.h/2)*screen!.height/720;
            const lift = () => page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.sequentialView.buttons[0].surface.y);
            await page.mouse.move(x,y);
            await expect.poll(lift).toBe(-3);
            await screenshot(page, `${renderer}-hover-${stage}`);
            await page.mouse.move(0,0);
            await expect.poll(lift).toBe(0);
            // A wrong first answer is one result; duplicate input during correction is ignored.
            await page.evaluate(() => {
                const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard, p=b.problems[0], right=p.choices.indexOf(p.answer);
                b.submitChoice((right+1)%3); b.submitChoice(right);
            });
            await screenshot(page, `${renderer}-wrong-${stage}`);
            expect(await page.evaluate(() => {
                const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
                return [b.results,b.damageDealt,b.getActiveProblemSnapshot()];
            })).toEqual([[false],0,null]);
            // The correction is played out on the pictures; then the board offers its arrow.
            await pressNext(page, BOARD);
            await ready(page);
            expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.currentProblemIndex)).toBe(1);
            // Inspect actual pointer activation, locked feedback, equality and the completed batch.
            for (let question = 1; question < 3; question++) {
                await ready(page);
                const index = await page.evaluate(() => {
                    const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
                    return b.problems[b.currentProblemIndex].choices.indexOf(b.problems[b.currentProblemIndex].answer);
                });
                const answer = geometry.buttons[index];
                await page.mouse.move(screen!.x + (answer.x + answer.w / 2) * screen!.width / 1280,
                    screen!.y + (answer.y + answer.h / 2) * screen!.height / 720);
                await page.mouse.down();
                if (question === 1) await screenshot(page, `${renderer}-pressed-disabled-${stage}`);
                await page.mouse.up();
                // The chosen relation is drawn into the slot between the two pictures.
                await page.waitForFunction(() => {
                    const relation = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.sequentialView.comparison?.relation;
                    return relation?.list.length > 0 && !relation.list.some((c:any) => c.name === 'emptyComparisonSlot');
                });
                await screenshot(page, `${renderer}-${question === 1 ? 'equal' : 'correct'}-${stage}`);
                const gate = await page.evaluate(() => {
                    const board = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
                    return { index: board.currentProblemIndex, snapshot: board.getActiveProblemSnapshot(), results: board.results.length };
                });
                // Input stays locked on the answered question until the arrow is pressed.
                expect(gate).toEqual({ index: question, snapshot: null, results: question + 1 });
                await pressNext(page, BOARD);
                await page.waitForFunction(question => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.currentProblemIndex === question + 1, question);
            }
            expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.results)).toEqual([false, true, true]);
            await screenshot(page, `${renderer}-batch-complete-${stage}`);
        }
    });
}

test('actual attack, sword batch and persisted hint progression', async ({page}) => {
    await openBattle(page, 'webgl', 3, false, true); await ready(page);
    const input = await page.evaluate(() => {
        const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        const old = b.mathBoard.onComplete;
        b.mathBoard.onComplete = (...args:any[]) => { (window as any).__comparisonCompletions = [...((window as any).__comparisonCompletions||[]),args]; old(...args); };
        return b.battleState.currentProblems.map((p:any)=>({source:p.source,multiplier:p.damageMultiplier||1}));
    });
    expect(input.some((p:any)=>p.source==='sword')).toBe(true);
    expect(await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.sequentialView.hints.every((h:any)=>h.visible))).toBe(true);
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.sequentialView.hints.every((h:any)=>h.visible));
    await screenshot(page,'hints');
    for(let i=0;i<input.length;i++) {
        await ready(page);
        await page.evaluate(i => {
            const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
            const p=b.problems[b.currentProblemIndex], correct=p.choices.indexOf(p.answer);
            b.activeTimeMs=30000; b.submitChoice(i===1?(correct+1)%3:correct);
        }, i);
        await pressNext(page, BOARD);
        if(i<input.length-1) await page.waitForFunction(i=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.currentProblemIndex===i+1,i);
    }
    await page.waitForFunction(() => (window as any).__comparisonCompletions?.length===1);
    const result=await page.evaluate(async()=>{
        const {GameStateManager}=await import('/src/systems/GameStateManager.ts');
        return {calls:(window as any).__comparisonCompletions,state:GameStateManager.getInstance().getMasteryData().comparisonChapter};
    });
    expect(result.calls[0][1]).toEqual(input.map((_p:any,i:number)=>i!==1));
    expect(result.calls[0][0]).toBe(input.reduce((sum:number,p:any,i:number)=>sum+(i===1?0:p.multiplier),0));
    expect(result.calls[0][3][0]).toBe(false); expect(result.calls[0][3][1]).toBe(false);
    expect(result.state.attempts.length).toBe(input.length-1);
    expect(result.state.attempts[1].correct).toBe(false);
    await screenshot(page,'attack');
    await page.evaluate(()=>sessionStorage.setItem('lma-e2e-preserve-saves','true'));
    await page.reload(); await waitForScene(page,'MenuScene');
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('littleMathAdventure_slot_0')!).mathStats.masteryData.comparisonChapter.stages[3].symbolAnswers)).toBe(result.state.stages[3].symbolAnswers);
});

test('active-time reminders, cancellation, and support isolation in co-op', async ({page})=>{
    await openSeededGame(page,true);
    await page.evaluate(async()=>{
        const {GameStateManager}=await import('/src/systems/GameStateManager.ts');
        const {createInitialComparisonChapterState}=await import('/src/systems/ComparisonLearningSystem.ts');
        const g=GameStateManager.getInstance();
        for(let i=0;i<2;i++) {g.loadSlot(i);const m=g.getMasteryData();m.subAtoms.A2.state='fluent';m.comparisonChapter=createInitialComparisonChapterState('training');m.comparisonChapter.currentStageIndex=3;
            Object.assign(m.comparisonChapter.stages[3],{introSeen:true,introVersionSeen:2,symbolAnswers:i?0:5});g.save();}g.loadSlot(0);
    });
    await activateCoopSession(page);
    await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.TownScene.scene.start('BattleScene',{fromArena:true,arenaLevel:1,wave:0}));
    await waitForScene(page,'BattleScene');
    await page.waitForFunction(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase==='player_turn');
    await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.onAttackClicked()); await ready(page);
    expect(await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.support.symbolAnswers)).toBe(5);
    const paused=await page.evaluate(()=>{
        const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
        Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));
        const before=b.activeTimeMs;b.updateActiveTime(0,40000);return {before,after:b.activeTimeMs,hints:b.sequentialView.hints.some((h:any)=>h.visible)};
    });
    expect(paused.after).toBe(paused.before);expect(paused.hints).toBe(false);
    await page.evaluate(()=>{
        delete (document as any).hidden;document.dispatchEvent(new Event('visibilitychange'));
        const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
        b.mathBoard.hide();b.setPhase('player_b_turn');b.onAttackClicked();
    });await ready(page);
    expect(await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.support.symbolAnswers)).toBe(0);
    await screenshot(page,'coop');
    await page.evaluate(()=>{
        const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
        b.updateActiveTime(0,9990-b.activeTimeMs); // later answers wait ten active seconds
    });
    await page.waitForFunction(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.sequentialView.hints.every((h:any)=>h.visible));
    await page.evaluate(()=>{const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;b.hide();b.updateActiveTime(0,40000);});
    expect(await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.getActiveProblemSnapshot())).toBeNull();
    await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.scene.start('TownScene'));
    await waitForScene(page,'TownScene');
});

for (const renderer of ['canvas','webgl']) {
    test(`exam keeps the shared pictures and large signs without reminders — ${renderer}`, async ({page}) => {
        await openSeededGame(page);
        if(renderer==='canvas'){await page.goto('/?renderer=canvas');await waitForScene(page,'MenuScene');}
        await page.evaluate(async()=>{
            const {GameStateManager}=await import('/src/systems/GameStateManager.ts');
            const {createInitialComparisonChapterState}=await import('/src/systems/ComparisonLearningSystem.ts');
            const m=GameStateManager.getInstance().getMasteryData();m.subAtoms.A2.state='fluent';m.comparisonChapter=createInitialComparisonChapterState('exam_ready');
            (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('GuildScene');
        });await waitForScene(page,'GuildScene');
        await page.evaluate(()=>{
            const g=(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene;
            if(g.currentMasteryExamType!=='comparison_chapter'||g.currentMasteryExamTarget!=='comparison_symbols')throw new Error('Comparison exam was not naturally selected');g.startTrial();
        });
        expect(await page.evaluate(()=>['comparison-apple','comparison-crocodile','comparison-equal','comparison-greater'].every(key=>(window as any).__LITTLE_MATH_GAME__.textures.exists(key)))).toBe(true);
        for(let i=0;i<8;i++){
            await page.waitForFunction(i=>{const g=(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene;return g.trialState.currentProblemIndex===i&&g.trialState.phase==='problem'&&g.illustratedTrialBoard.acceptingAnswer},i);
            const state=await page.evaluate(()=>{
                const g=(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene,view=g.illustratedTrialBoard.sequentialView;
                // Pictures and plain numbers have a view of their own; written expressions share the arithmetic slot.
                return {slot:(view.comparison?.relation??view.relation).list.map((c:any)=>c.name),meta:g.currentTrialProblem.comparisonMeta,mode:view.state.mode,
                    reminders:view.hints.some((h:any)=>h.visible),replay:view.demo.root.visible,
                    // Exam answers are the plain drawn signs on large buttons, never the crocodile pictures.
                    signs:view.buttons.map((b:any)=>({drawn:b.symbol.type==='Graphics'&&b.symbol.name==='filledComparisonRelation',
                        frameWidth:b.root.width,frameHeight:b.root.height,sameSurface:b.symbol.parentContainer===b.surface}))};
            });
            expect(state.slot).toEqual(['emptyComparisonSlot']);expect(state.meta.showCrocodile).toBe(false);expect(state.meta.exam).toBe(true);
            expect(state).toMatchObject({mode:'exam',reminders:false,replay:false});
            expect(state.signs).toHaveLength(3);
            expect(state.signs.every((s:any)=>s.drawn&&s.sameSurface&&s.frameWidth>=150&&s.frameHeight>=88)).toBe(true);
            await screenshot(page,`${renderer}-exam-${state.meta.representation}`);
            await submitAnswer(page,EXAM,i===0?'wrong':'right');
            if(i===0){
                // The correction is played on the same pictures; the exam waits on its arrow.
                await page.waitForFunction(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.illustratedTrialBoard.sequentialView.state.pendingNext);
                await screenshot(page,`${renderer}-exam-feedback`);
            }
            await pressNext(page,EXAM);
        }
        await page.waitForFunction(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.trialState.phase==='results');
        const results=await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene.trialState.results);
        expect(results.map((r:any)=>r.wasCorrect)).toEqual([false,true,true,true,true,true,true,true]);
        expect(await page.evaluate(()=>{
            const g=(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene;
            return {entries:g.resultEntryTexts.some((entry:any)=>entry.visible),exam:g.resultsZyxText.visible&&g.resultsZyxText.text,cards:g.comparisonResultGrid.list.length/3};
        // Eight picture cards instead of written entries; the only words name the exam.
        })).toEqual({entries:false,exam:'Porovnávání',cards:8});
        await screenshot(page,`${renderer}-exam-results`);
    });
}

test('mobile controller preserves pictures, all three reminders and picture choices after retry',async({page})=>{
    await openBattle(page);await ready(page);
    const snapshot=await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.getActiveProblemSnapshot());
    expect(snapshot.comparison).not.toHaveProperty('relation');
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(async snapshot=>{
        const {RemoteInputService}=await import('/src/remote/RemoteInputService.ts');
        const {mountRemoteControllerApp}=await import('/src/remote/controllerApp.ts');
        const service=RemoteInputService.getInstance() as any;
        service.connectController=async()=>({role:'controller',room:'TEST',clientId:'qa'});
        service.sendCommand=(command:any)=>{(window as any).__remoteChoice=command};
        service.currentState={screen:'math',title:'Vyber znaménko',...snapshot};
        history.replaceState(null,'','/?room=TEST');mountRemoteControllerApp();
    },snapshot);
    await expect(page.locator('.remote-comparison-slot')).toBeVisible();
    await expect(page.locator('.remote-comparison-reminder')).toHaveCount(3);
    await screenshot(page,'remote-number');
    await page.evaluate(()=>{
        const state=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.getActiveProblemSnapshot();
        return import('/src/remote/RemoteInputService.ts').then(({RemoteInputService})=>{
            const service=RemoteInputService.getInstance() as any;
            service.stateListeners.forEach((listener:any)=>listener({screen:'math',title:'Vyber znaménko',...state,comparison:{...state.comparison,showReminders:true}}));
        });
    });
    await screenshot(page,'remote-hints');
    expect(await page.locator('.remote-comparison-reminder').evaluateAll(images=>images.every(i=>getComputedStyle(i).visibility==='visible'))).toBe(true);
    const choice=page.locator('.remote-comparison-answers button').first();await choice.click();
    await expect(choice.locator('img')).toHaveCount(1);await page.waitForTimeout(1900);await expect(choice.locator('img')).toHaveCount(1);
    expect(await page.evaluate(()=>(window as any).__remoteChoice)).toEqual({type:'answerChoice',index:0});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    await page.evaluate(()=>import('/src/remote/RemoteInputService.ts').then(({RemoteInputService})=>{
        const service=RemoteInputService.getInstance() as any;
        service.stateListeners.forEach((listener:any)=>listener({screen:'math',title:'Vyber tlamu',problem:'',choices:[{index:0,label:'<'},{index:1,label:'='},{index:2,label:'>'}],comparison:{representation:'count',left:5,right:3,numberedObjects:true,crocodileChoices:true,showReminders:false}}));
    }));
    await expect(page.locator('.remote-comparison-pieces img')).toHaveCount(8);await screenshot(page,'remote-objects');
});

test('an arithmetic batch reports each first answer once, an interrupted single callback cannot leak',async({page})=>{
    await openBattle(page);await ready(page);
    await page.evaluate(()=>{
        const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
        const problems=[0,1,2].map(i=>({id:'parity_'+i,operand1:i+1,operand2:1,operator:'+',answer:i+2,choices:[i+2,i+3,i+4],showVisualHint:false,hintType:'none',damageMultiplier:i+1}));
        b.show(problems);b.onComplete=(...args:any[])=>{(window as any).__parityResult=args};
    });
    for(let i=0;i<3;i++){
        await ready(page);
        // The second problem is answered wrongly; the press that follows every answer is ignored.
        await page.evaluate(i=>{const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;b.submitChoice(i===1?1:0);b.submitChoice(0)},i);
        await pressNext(page,BOARD);
        if(i<2)await page.waitForFunction(i=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.currentProblemIndex===i+1,i);
    }
    await page.waitForFunction(()=>(window as any).__parityResult!==undefined);
    // Damage of the two right answers (1 + 3), one result per problem, nothing assisted.
    expect(await page.evaluate(()=>{const out=(window as any).__parityResult;return [out[0],out[1],out[3]]})).toEqual([4,[true,false,true],[false,false,false]]);
    await page.evaluate(()=>{
        const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard,p=b.problems[0];
        b.originalOnComplete=(...args:any[])=>{(window as any).__afterSingle=args};
        b.showSingle(p,()=>{(window as any).__staleSingle=true});b.show([p]);
    });await ready(page);await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.submitChoice(0));
    await pressNext(page,BOARD);
    await page.waitForFunction(()=>(window as any).__afterSingle!==undefined);
    expect(await page.evaluate(()=>(window as any).__staleSingle)).toBeUndefined();
});

for (const renderer of ['canvas', 'webgl']) {
    test(`speed feedback and one-question shield use the shared board — ${renderer}`, async ({page}) => {
        await page.setViewportSize({width: renderer === 'canvas' ? 1024 : 1280, height: 800});
        await openBattle(page, renderer, 3, false, false, true); await ready(page);
        await page.evaluate(() => {
            const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            const problems=[0,1].map(i=>b.mathEngine.generateProblemFromKey(`A1:${i+1}+1:result_unknown`));
            if(problems.some((p:any)=>!p)) throw new Error('Missing ordinary speed-bonus problem');
            b.mathBoard.show(problems,{presentation:'sequential'});
            b.mathBoard.onComplete=(damage:number)=>{(window as any).__speedDamage=damage};
        });
        // What the strip above the question shows: one socket per answer, and the total once the batch is complete.
        const strip=()=>page.evaluate(()=>{
            const v=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.sequentialView;
            return {sockets:v.combatStatus.getData('statuses') as string[],total:v.combatStatus.getData('value') as number|null,
                shown:v.combatStatus.visible as boolean,mode:v.state.mode as string};
        });
        // The first answer beats the child's own three-second pace and earns one extra point of damage; the second does not.
        for(const [i,time] of [100,50000].entries()) {
            await submitAnswer(page,BOARD,'right',time);
            expect(await strip()).toEqual(i===0
                ?{sockets:['quick','empty'],total:null,shown:true,mode:'attack'}
                :{sockets:['quick','ok'],total:3,shown:true,mode:'attack'});
            await pressNext(page,BOARD);
            await screenshot(page,`${renderer}-speed-bonus-${i}`);
            if(i===0)await page.waitForFunction(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.currentProblemIndex===1);
        }
        await page.waitForFunction(()=>(window as any).__speedDamage!==undefined);
        expect(await page.evaluate(()=>(window as any).__speedDamage)).toBe(3);

        await page.evaluate(async()=>{
            const {GameStateManager}=await import('/src/systems/GameStateManager.ts');
            GameStateManager.getInstance().getPlayer().equippedShield='shield_reinforced';
        });
        for(const state of [{name:'quick',time:100,correct:true,block:6},{name:'slow',time:50000,correct:true,block:3},{name:'wrong',time:100,correct:false,block:0}]) {
            await page.evaluate(()=>{
                const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
                b.battleState.playerHp=20;b.startBlockPhase(9);
            });await ready(page);
            expect(await page.evaluate(()=>{
                const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
                return {count:b.battleState.currentProblems.length,oldBanner:b.blockUI.visible,defense:b.mathBoard.defense,chapter:Boolean(b.battleState.currentProblems[0].comparisonMeta)};
            })).toEqual({count:1,oldBanner:false,defense:{power:3,incomingDamage:9},chapter:true});
            expect(await strip()).toMatchObject({sockets:['current'],total:null,shown:true,mode:'defense'});
            expect(await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.blockResultText)).toBeNull();
            await screenshot(page,`${renderer}-shield-${state.name}-question`);
            await submitAnswer(page,BOARD,state.correct?'right':'wrong',state.time);
            // A second press of the answered question changes nothing.
            await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.submitChoice(0));
            expect(await page.evaluate(()=>{
                const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene,v=b.mathBoard.sequentialView;
                return {blocked:v.state.blocked,quick:v.state.quickBlock,attack:b.mathBoard.damageDealt,results:b.mathBoard.results};
            })).toEqual({blocked:state.block,quick:state.name==='quick',attack:0,results:[state.correct]});
            // The strip shows how much of the blow the shield took.
            expect(await strip()).toMatchObject({sockets:[state.correct?(state.name==='quick'?'quick':'ok'):'miss'],total:state.block,mode:'defense'});
            await pressNext(page,BOARD);
            await screenshot(page,`${renderer}-shield-${state.name}-answer`);
            await page.waitForFunction(()=>!(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.isBlockPhase);
            expect(await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.playerHp)).toBe(20-(9-state.block));
        }
        await page.evaluate(()=>{
            const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;
            b.mathBoard.show(b.battleState.currentProblems,{presentation:'sequential'});
        });await ready(page);
        // An ordinary batch after the shield is an attack again, with nothing left over from the defence.
        expect(await page.evaluate(()=>{
            const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
            return [b.defense,b.sequentialView.state.mode,b.sequentialView.state.blocked,b.sequentialView.state.quickBlock];
        })).toEqual([null,'attack',0,false]);
    });
}
