import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';
import type { Page } from 'playwright/test';
import { answerPoint, boardReady, pressNext, submitAnswer } from './board';
import { seedModuleEvidence, solve, waitForQuestion } from '../catacombs/helpers/observatory';

const BOARD = 'BattleScene.mathBoard';

const shot = (page: Page, name: string) => page.screenshot({ path: `artifacts/comparison-style/${name}.png` });
const ready = (page: Page) => page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.acceptingAnswer);

async function start(page: Page, renderer: string) {
    await page.setViewportSize({ width: renderer === 'canvas' ? 1024 : 1280, height: 800 });
    await openSeededGame(page);
    if (renderer === 'canvas') { await page.goto('/?renderer=canvas'); await waitForScene(page, 'MenuScene'); }
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('BattleScene', { fromArena: true, arenaLevel: 1, wave: 0 }));
    await waitForScene(page, 'BattleScene');
    await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase === 'player_turn');
    await page.evaluate(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.onAttackClicked());
    await ready(page);
}

async function mixed(page: Page, advanced = false) {
    await page.evaluate(async advanced => {
        const game = (window as any).__LITTLE_MATH_GAME__, scene = game.scene.keys.BattleScene, board = scene.mathBoard;
        const base = { id: 'style', operand1: 2, operand2: 1, operator: '+', answer: 3, choices: [2,3,4], showVisualHint: false, hintType: 'none' };
        const comparison = advanced
            ? { ...base, operand1: 12, operand2: 8, operand3: 19, operator3: '-', operand4: 7, answer: 2, choices: [0,1,2], problemType: 'comparison_eq_vs_eq' }
            : { ...base, operand3: 4, answer: 0, choices: [0,1,2], problemType: 'comparison' };
        const three = { ...base, operand1: 17, operator: '-', operand2: 8, operand3: 4, operator2: '+', operand4: 13, answer: 1, choices: [0,1,2], problemType: 'comparison' };
        (window as any).__styleProblems = [comparison, base, advanced ? three : base, { ...base, operand2: 4, problemType: 'missing_operand', answer: 2, choices: [1,2,3] }];
        (window as any).__styleResults = [];
        board.originalOnComplete = (...args: any[]) => (window as any).__styleResults.push(args);
        board.setOnWrongAnswer((_problem: any, done: () => void) => done());
        board.show((window as any).__styleProblems);
    }, advanced);
    await ready(page);
}

/** The question the battle board shows right now: its written parts, its empty slot and its answer buttons. */
const question = (page: Page) => page.evaluate(() => {
    const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard, v = b.sequentialView;
    const texts = v.question.list.filter((o: any) => o.type === 'Text');
    const css = document.querySelector('canvas')!.getBoundingClientRect().width / 1280;
    // The slot is drawn 94 wide round the middle of its container.
    const middle = v.relation?.getWorldTransformMatrix().tx, slot = middle === undefined ? null : { left: middle - 47, right: middle + 47 };
    return { index: b.currentProblemIndex as number, texts: texts.map((t: any) => t.text as string),
        sharp: texts.every((t: any) => t.style.resolution === 2 && t.frame.source.resolution === 2),
        slot: (v.relation?.list[0]?.name ?? null) as string | null,
        // Neither expression runs into the slot that waits between them.
        clear: !slot || texts.every((t: any) => { const r = t.getBounds(); return r.right <= slot.left || r.left >= slot.right; }),
        signs: v.buttons.map((button: any) => ({ drawn: button.symbol.type === 'Graphics' && button.symbol.name === 'filledComparisonRelation',
            onSurface: button.symbol.parentContainer === button.surface, touchWidth: button.root.width * css, touchHeight: button.root.height * css })) };
});

for (const renderer of ['canvas', 'webgl']) {
    test(`mixed batch, full advanced expressions, controls and shield — ${renderer}`, async ({ page }) => {
        await start(page, renderer);
        await mixed(page);
        // Whatever is mixed into a batch, the battle board shows it one problem at a time.
        expect(await page.evaluate(() => {
            const b = (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
            return { sequential: b.sequential, rows: b.problemRows.length, problems: b.problems.length };
        })).toEqual({ sequential: true, rows: 0, problems: 4 });
        expect(await question(page)).toMatchObject({ index: 0, texts: ['2 + 1', '4'], slot: 'emptyComparisonSlot' });
        await shot(page, `${renderer}-mixed-first`);
        await mixed(page, true);
        const first = await question(page);
        expect(first).toMatchObject({ index: 0, texts: ['12 + 8', '19 − 7'], sharp: true, slot: 'emptyComparisonSlot', clear: true });
        expect(first.signs).toHaveLength(3);
        expect(first.signs.every(s => s.drawn && s.onSurface && s.touchWidth >= 44 && s.touchHeight >= 44)).toBe(true);
        await shot(page, `${renderer}-advanced-first`);
        // The right sign of the first comparison, through hover, pointer-out and a real press.
        const sign = await answerPoint(page, BOARD, 'right');
        const box = (await page.locator('canvas').boundingBox())!;
        const point = { x: box.x + sign.x * box.width / 1280, y: box.y + sign.y * box.height / 720 };
        const lift = () => page.evaluate(index => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.sequentialView.buttons[index].surface.y, sign.index);
        await page.mouse.move(point.x,point.y); await expect.poll(lift).toBe(-3); await shot(page, `${renderer}-hover`);
        await page.mouse.move(1,1); await expect.poll(lift).toBe(0); await shot(page, `${renderer}-pointer-out`);
        await page.mouse.move(point.x,point.y); await page.mouse.down(); await shot(page, `${renderer}-pressed-correct`); await page.mouse.up();
        await pressNext(page, BOARD);
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.currentProblemIndex===1);
        for (let i=1;i<4;i++) {
            await ready(page);
            if (i===2) expect(await question(page)).toMatchObject({ index: 2, texts: ['17 − 8 + 4', '13'], sharp: true, slot: 'emptyComparisonSlot', clear: true });
            // The three-term comparison is an equality; it is answered with "less".
            await submitAnswer(page, BOARD, i===2 ? 0 : 'right');
            if (i===2) await shot(page, `${renderer}-wrong-equality`);
            await pressNext(page, BOARD);
        }
        await page.waitForFunction(()=>(window as any).__styleResults.length===1);
        expect(await page.evaluate(()=>(window as any).__styleResults[0][1])).toEqual([true,true,false,true]);
        await shot(page, `${renderer}-complete`);
        await page.evaluate(()=>{
            const b=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard;
            b.show([(window as any).__styleProblems[0]], { defense: { power:3,incomingDamage:6 } });
        }); await ready(page);
        // The same comparison asked as a shield question keeps its empty slot.
        expect(await question(page)).toMatchObject({ texts: ['12 + 8', '19 − 7'], slot: 'emptyComparisonSlot' });
        expect(await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.sequentialView.state.mode)).toBe('defense');
        await shot(page, `${renderer}-shield`);
    });

    test(`advanced Guild and catacomb questions use empty relations — ${renderer}`, async ({page})=>{
        await start(page,renderer); await mixed(page,true);
        await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.scene.start('GuildScene'));
        await waitForScene(page,'GuildScene');
        await page.evaluate(async()=>{
            const {GameStateManager}=await import('/src/systems/GameStateManager.ts');
            const {createInitialComparisonChapterState}=await import('/src/systems/ComparisonLearningSystem.ts');
            const m=GameStateManager.getInstance().getMasteryData();
            m.bands.E.state='training';m.subAtoms.E4.state='training';m.comparisonChapter=createInitialComparisonChapterState('complete');
            const g=(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene;
            g.currentMasteryExamType='sub_atom';g.currentMasteryExamTarget='E4';g.startTrial();
            g.trialProblems=(window as any).__styleProblems;g.trialState.currentProblemIndex=0;g.showCurrentProblem();
        });
        await boardReady(page,'GuildScene.illustratedTrialBoard');
        // The guild asks its exams on the illustrated board; the old text line stays out of sight.
        expect(await page.evaluate(()=>{
            const g=(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene,v=g.illustratedTrialBoard.sequentialView;
            return [...v.question.list.filter((o:any)=>o.type==='Text').map((t:any)=>t.text),v.relation.list[0].name,v.state.mode,g.problemText.visible];
        })).toEqual(['12 + 8','19 − 7','emptyComparisonSlot','exam',false]);
        expect(await page.evaluate(()=>{const g=(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene;return g.trialOverlay.visible&&!g.resultsOverlay.visible;})).toBe(true);
        await shot(page,`${renderer}-guild`);
        await page.evaluate(async () => {
            const { GameStateManager } = await import('/src/systems/GameStateManager.ts');
            GameStateManager.getInstance().getMasteryData().subAtoms.E4.state = 'secure';
        });
        await seedModuleEvidence(page, 'E4');
        await page.evaluate(()=>{
            const g=(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene;g.trialTimer?.remove();
            g.scene.start('CatacombTrialScene',{examType:'fluency_challenge',subAtomId:'E4'});
        });
        await page.waitForFunction(() => (window as any).__LITTLE_MATH_GAME__.scene.isActive('CatacombTrialScene'), undefined, { timeout: 45_000 });
        await waitForQuestion(page);
        // Put the advanced comparison in the first seat of the constellation and ask it on the trial's own dock.
        await page.evaluate(()=>{
            const round=(window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.round;
            round.questions[0]=(window as any).__styleProblems[0];
            round.board.show([round.questions[0]],{presentation:'sequential'});
        });
        await waitForQuestion(page);
        const dock=()=>page.evaluate(()=>{
            const v=(window as any).__LITTLE_MATH_GAME__.scene.keys.CatacombTrialScene.round.board.sequentialView.comparison;
            return [v.left.text,v.right.text,v.relation.list[0].name];
        });
        expect(await dock()).toEqual(['12+8','19-7','emptyComparisonSlot']);
        await shot(page,`${renderer}-catacomb`);
        // Answered with the trial's real control, the slot takes the drawn sign.
        await solve(page);
        expect(await dock()).toEqual(['12+8','19-7','filledComparisonRelation']);
        await shot(page,`${renderer}-catacomb-revealed`);
    });
}

test('mobile ordinary comparison keeps both expressions, empty slot and image choices',async({page})=>{
    await start(page,'webgl');await mixed(page,true);
    const snapshot=await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.mathBoard.getActiveProblemSnapshot());
    expect(snapshot.comparison).toEqual({representation:'arithmetic',leftExpression:'12 + 8',rightExpression:'19 - 7',crocodileChoices:false,showReminders:false});
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(async snapshot=>{
        const {RemoteInputService}=await import('/src/remote/RemoteInputService.ts');
        const {mountRemoteControllerApp}=await import('/src/remote/controllerApp.ts');
        const service=RemoteInputService.getInstance() as any;
        service.connectController=async()=>({role:'controller',room:'TEST',clientId:'qa'});
        service.sendCommand=(command:any)=>{(window as any).__styleRemoteCommand=command};
        service.currentState={screen:'math',title:'Vyber znaménko',...snapshot};
        history.replaceState(null,'','/?room=TEST');mountRemoteControllerApp();
    },snapshot);
    await expect(page.locator('.remote-comparison-slot')).toBeVisible();
    await expect(page.locator('.remote-comparison-side')).toHaveText(['12+8','19-7']);
    await expect(page.locator('.remote-comparison-answers button img')).toHaveCount(3);
    await shot(page,'mobile-advanced');
    await page.locator('.remote-comparison-answers button').last().click();
    expect(await page.evaluate(()=>(window as any).__styleRemoteCommand)).toEqual({type:'answerChoice',index:2});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
