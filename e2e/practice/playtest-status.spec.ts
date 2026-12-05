import { test, expect, openSeededGame, waitForScene } from '../arena/helpers/arena-harness';
import { mkdir } from 'node:fs/promises';
import { isolatedDevProfileAudit } from '../helpers/isolated-dev-profile';
const out='artifacts/playtest-implementation-review/runtime';
for(const renderer of ['webgl','canvas']){
 test(`complete combat sources and saved feedback — ${renderer}`,async({page})=>{
  await mkdir(out,{recursive:true});await openSeededGame(page,false,{}, {},{equippedWeapon:'sword_iron',seenGuides:['shop.intro.v1','shop.sword.v1','shop.shield.v1']});
  if(renderer==='canvas'){await page.goto('/?renderer=canvas');await waitForScene(page,'MenuScene');await page.setViewportSize({width:1024,height:768});}
  await page.evaluate(async()=>{const {GameStateManager}=await import('/src/systems/GameStateManager.ts');const {createInitialComparisonChapterState}=await import('/src/systems/ComparisonLearningSystem.ts');const state=GameStateManager.getInstance();state.loadSlot(0);state.getMasteryData().comparisonChapter=createInitialComparisonChapterState('complete');state.getMasteryData().subAtoms.A1.state='secure';state.save();
   (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('BattleScene',{fromArena:true,arenaLevel:1,wave:0});});
  await waitForScene(page,'BattleScene');
  await page.evaluate(()=>{const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene;(window as any).__board=s.mathBoard;});
  await page.waitForFunction(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.battleState.phase==='player_turn');
  const point=await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.keys.BattleScene.attackButton.getWorldTransformMatrix().transformPoint(0,0));
  const canvas=(await page.locator('canvas').boundingBox())!;
  await page.touchscreen.tap(canvas.x+point.x/1280*canvas.width,canvas.y+point.y/720*canvas.height);
  await page.waitForFunction(()=>(window as any).__board.acceptingAnswer);
  await page.locator('canvas').screenshot({path:`${out}/${renderer}-normal-battle.png`});
  await page.evaluate(()=>{
   const b=(window as any).__board,p=(source:string,i:number)=>({id:'status-'+i,source,damageMultiplier:source==='sword'?2:1,operand1:2,operator:'+',operand2:3,answer:5,choices:[2,1,5],showVisualHint:false,hintType:'none'});
   b.show([p('player',0),p('player',1),p('player',2),p('sword',3)]);b.onComplete=()=>{};
   b.setPersonalBonusCallback(()=>({damage:1,baselineMs:2000,quick:true}));
  });
  await page.waitForFunction(()=>(window as any).__board.acceptingAnswer);
  await page.evaluate(()=>{const b=(window as any).__board;b.activeTimeMs=1000;b.submitChoice(2);});
  await page.waitForFunction(()=>(window as any).__board.sequentialView.state.pendingNext);
  expect(await page.evaluate(()=>(window as any).__board.sequentialView.combatStatus.getData('statuses'))).toEqual(['quick','empty','empty','empty']);
  const checkpoint=await page.evaluate(()=>(window as any).__board.exportCheckpoint());
  await page.evaluate(cp=>{const b=(window as any).__board;b.restoreCheckpoint(cp);b.onComplete=()=>{};},checkpoint);
  expect(await page.evaluate(()=>(window as any).__board.sequentialView.combatStatus.getData('statuses'))).toEqual(['quick','empty','empty','empty']);
  await page.evaluate(()=>(window as any).__board.sequentialView.advance());
  await page.waitForFunction(()=>(window as any).__board.acceptingAnswer);
  await page.evaluate(()=>(window as any).__board.submitChoice(0));
  await page.waitForFunction(()=>(window as any).__board.sequentialView.state.pendingNext);
  await page.evaluate(()=>(window as any).__board.sequentialView.advance());
  await page.waitForFunction(()=>(window as any).__board.acceptingAnswer);
  await page.locator('canvas').screenshot({path:`${out}/${renderer}-sword-mixed.png`});
  expect(await page.evaluate(()=>(window as any).__board.sequentialView.combatStatus.getData('statuses'))).toEqual(['quick','miss','current','empty']);
  for(let i=0;i<2;i++){
   await page.evaluate(()=>(window as any).__board.submitChoice(2));await page.waitForFunction(()=>(window as any).__board.sequentialView.state.pendingNext);
   if(!i){await page.evaluate(()=>(window as any).__board.sequentialView.advance());await page.waitForFunction(()=>(window as any).__board.acceptingAnswer);}
  }
  expect(await page.evaluate(()=>(window as any).__board.sequentialView.combatStatus.getData('value'))).toBe(7);
  await page.locator('canvas').screenshot({path:`${out}/${renderer}-sword-total.png`});
  expect(isolatedDevProfileAudit(page).observed.every(r=>isolatedDevProfileAudit(page).intercepted.includes(r))).toBe(true);
 });
 test(`guild shows all actual exam tasks across six to seven — ${renderer}`,async({page})=>{
  await mkdir(out,{recursive:true});await openSeededGame(page);
  if(renderer==='canvas'){await page.goto('/?renderer=canvas');await waitForScene(page,'MenuScene');await page.setViewportSize({width:1024,height:768});}
  await page.evaluate(async()=>{const {GameStateManager}=await import('/src/systems/GameStateManager.ts');const {createInitialComparisonChapterState}=await import('/src/systems/ComparisonLearningSystem.ts');const state=GameStateManager.getInstance();state.loadSlot(0);state.getMasteryData().comparisonChapter=createInitialComparisonChapterState('complete');state.getMasteryData().subAtoms.A1.state='secure';state.save();
   (window as any).__LITTLE_MATH_GAME__.scene.keys.MenuScene.scene.start('GuildScene');});await waitForScene(page,'GuildScene');
  for(const total of [8,10,12,14]){
   await page.evaluate(total=>{const g=(window as any).__LITTLE_MATH_GAME__.scene.keys.GuildScene;
    g.currentMasteryExamType='sub_atom';g.currentMasteryExamTarget='A1';g.startTrial();
    g.trialProblems=Array.from({length:total},(_,i)=>({id:'exam-'+i,operand1:2,operator:'+',operand2:3,answer:5,choices:[2,1,5],showVisualHint:false,hintType:'none'}));
    g.initTrialState(total,15);(window as any).__board=g.illustratedTrialBoard;
   },total);
   for(let i=0;i<6;i++){
    await page.waitForFunction(()=>(window as any).__board.acceptingAnswer);await page.evaluate(i=>(window as any).__board.submitChoice(i===1?0:2),i);
    await page.waitForFunction(()=>(window as any).__board.sequentialView.state.pendingNext);
    await page.evaluate(()=>(window as any).__board.sequentialView.advance());
   }
   await page.waitForFunction(()=>(window as any).__board.acceptingAnswer);
   expect(await page.evaluate(()=>{const v=(window as any).__board.sequentialView;return {total:v.examProgress.getData('total'),index:v.examProgress.getData('index'),results:v.examProgress.getData('results'),tiles:v.examProgress.list.length,bottom:v.progress.visible};})).toEqual({total,index:6,results:[true,false,true,true,true,true],tiles:total,bottom:false});
   await page.locator('canvas').screenshot({path:`${out}/${renderer}-exam-${total}-question7.png`});
  }
 });
}

for(const coop of [false,true])test(`falling cold entry, personal preview and refill — ${coop?'coop':'solo'}`,async({page})=>{
 await openSeededGame(page,coop);
 await page.evaluate(async()=>{const {GameStateManager}=await import('/src/systems/GameStateManager.ts');const g=GameStateManager.getInstance();g.loadSlot(0);g.getPlayer().level=6;delete g.getMathStats().masteryData;g.save();});
 if(coop){
  const {activateCoopSession}=await import('../arena/helpers/arena-harness');await activateCoopSession(page);
  await page.evaluate(async()=>{const {CoopSessionManager}=await import('/src/systems/CoopSessionManager.ts');const {awardFoxRune}=await import('/src/systems/FoxAbilitySystem.ts');const {SaveSystem}=await import('/src/systems/SaveSystem.ts');
   const c=CoopSessionManager.getInstance(),m=c.getPlayerBMasteryData();m.subAtoms.A2.state='training';const save=SaveSystem.load(c.getPlayerBSlotIndex());awardFoxRune(save.player,'A1',1,{evidenceId:'personal-b',earnedAt:1});SaveSystem.save(c.getPlayerBSlotIndex(),save.player,save.mathStats);
  });
 }else await page.evaluate(async()=>{const {GameStateManager}=await import('/src/systems/GameStateManager.ts');delete GameStateManager.getInstance().getMathStats().masteryData;});
 await page.evaluate(()=>(window as any).__LITTLE_MATH_GAME__.scene.getScenes(true).at(-1).scene.start('ManaCollectionScene'));await waitForScene(page,'ManaCollectionScene');
 const actual=await page.evaluate(()=>{const s=(window as any).__LITTLE_MATH_GAME__.scene.keys.ManaCollectionScene;s.startGame();
  return [s.laneA,s.laneB].filter(Boolean).map(l=>{l.stopRowTimer();const before={current:l.currentProblem.masteryKey,preview:l.nextPoolProblem.masteryKey,pool:l.manaPool.map(p=>p.masteryKey)};l.manaPool=[];l.nextPoolProblem=null;l.nextProblem();l.stopRowTimer();return {...before,refill:l.manaPool.map(p=>p.masteryKey),next:l.currentProblem.masteryKey,nextPreview:l.nextPoolProblem.masteryKey};});
 });
 expect(actual).toHaveLength(coop?2:1);
 actual.forEach((lane,index)=>{const module=index===1?'A2:':'A1:';expect([lane.current,lane.preview,lane.next,lane.nextPreview,...lane.pool,...lane.refill].every(key=>key.startsWith(module)&&key.endsWith(':result_unknown'))).toBe(true);});
});
