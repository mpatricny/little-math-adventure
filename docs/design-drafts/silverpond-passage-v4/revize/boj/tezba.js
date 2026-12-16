// One untimed mining batch or a sequence of individually acknowledged turns.
// The caller owns the vein, animation, turn order, effort threshold and reward.
import Phaser from 'phaser';
import {MathBoard} from '../../../../../src/ui/MathBoard';
import {createMathBoardView} from '../../../../../src/ui/mathboard/MathBoardView';
import {MathEngine} from '../../../../../src/systems/MathEngine';
import {SceneBuilder} from '../../../../../src/systems/SceneBuilder';
import {playerIdentity,playerPortrait,visiblePlayerIdentity} from '../../../../../src/systems/PlayerIdentity';
import {outfitPortrait} from '../../../../../src/appearance/PlayerArt';
import {SaveSystem} from './pamet.js';
import {miningPace} from './tempo.js';

export class MiningBoard extends Phaser.Scene{
 constructor(){super('MiningBoard')}
 create({profiles,owner,count,team,exit,continuous,keepVisible,turnDone,speed,pace,savePace,expedition}){
  const players=team.map((_,i)=>SaveSystem.readSnapshot(i).player);
  const owners=players.map((p,i)=>visiblePlayerIdentity(playerIdentity(p,i)));
  const portraits=players.map(p=>outfitPortrait(this,playerPortrait(p.characterType),p.heroLook));
  const engine=new MathEngine(this.registry);
  const builder=new SceneBuilder(this);
  builder.buildScene('MiningBoard');
  const offset=builder.get('battleMathBoardOffsetHost');
  let number,turn=0;
  this.mathBoard=new MathBoard(this,(_damage,results)=>{
   if(!continuous){exit('finished');return}
   if(this.waiting||results.length!==1)return;
   this.waiting=true;
   if(!keepVisible)this.mathBoard.hide();
   turnDone(results[0]===true);
  },(scene,demo)=>{
   const view=createMathBoardView(scene,demo,()=>({
    mode:'practice',owners,portraits,activePlayer:number
   }));
   if(continuous){
    // The host shows pick strength. Keep the existing arrow to acknowledge
    // the answer and omit only the unrelated combat meter.
    view.root.getByName('combatStatus').setAlpha(0);
    view.sourceKind=()=>'next';
   }
   view.setDisplayOffset(offset.x,offset.y);
   return view;
  });
  this.mathBoard.setDamageDisplayEnabled(false);
  if(continuous&&speed){
   const personal=miningPace(profiles,pace);
   savePace(personal.refs());
   this.mathBoard.setPersonalBonusCallback(answer=>{
    const result=personal.answer(number,answer);
    // This first-answer receipt is available even if the player leaves
    // before pressing the board's arrow or during the impact animation.
    this.stroke={turn,owner:number,correct:answer.correct,quick:result.quick&&result.damage>0};
    return result;
   });
  }
  this.waiting=true;
  this.openTurn=requested=>{
   if(!this.waiting)return;
   const resume=keepVisible&&number!=null;
   this.waiting=false;
   turn++;this.stroke=null;
   number=requested===2&&team.length===2?2:1;
   const mastery=profiles.activate(number-1);
   engine.reloadStats();
   // Follow the active child's saved choice, including the comparison lesson.
   // The anonymous review course keeps its existing unrestricted draw.
   const fromKey=key=>engine.generateProblemFromKey(key,'practice');
   const selected=expedition===true
    ? mastery.drawPracticeBattleProblems(count,fromKey)??mastery.generateComparisonBattleProblems(count)
    : null;
   const problems=selected??mastery.drawFromPool(count).map(fromKey);
   if(!problems.length||problems.length!==count||problems.some(p=>!p))throw Error('Neúplná sada pro těžbu.');
   this.mathBoard.setNumberIntroductionProvider(p=>mastery.getNumberIntroduction(p,()=>{}));
   this.mathBoard.show(problems,{presentation:'sequential'});
   // On a persistent tool panel only its contents change. The normal opening
   // tween and input gate remain in charge of the new problem.
   if(resume)this.mathBoard.getContainer().setAlpha(1);
  };
  this.openTurn(owner);
 }
}
