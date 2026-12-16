// Private exercise records exist only as long as this walk through the book.
import {GameStateManager} from '../../../../src/systems/GameStateManager';
import {MasterySystem} from '../../../../src/systems/MasterySystem';
import {PlacementInitializer} from '../../../../src/systems/PlacementInitializer';
import {ProblemDatabase} from '../../../../src/systems/ProblemDatabase';

function sampleData(band) {
 const game=GameStateManager.getInstance();
 const data=structuredClone(game.getMasteryData());
 PlacementInitializer.applyBandSelection(band,{
  getMasteryData:()=>data,getPlayer:()=>structuredClone(game.getPlayer()),save(){}
 });
 data.comparisonChapter.status='complete';
 return data;
}
function exercise(db,key){
 const p=db.getProblemByKey(key);
 if(!p||!['result_unknown','missing_part'].includes(p.form)||p.operand3!=null)return;
 return {key,a:p.operand1,op:p.operator==='-'?'−':'+',b:p.operand2,
   missing:p.form==='missing_part',result:p.answer,values:db.generateChoices(p,'practice')};
}
export function school(band='C'){
 const data=sampleData(band);
 const db=ProblemDatabase.getInstance();
 function run(fn){
  const m=MasterySystem.getInstance();
  m.setActiveData(data);
  try{return fn(m)}finally{m.setActiveData(null)}
 }
 return {
  prep(count){
   return run(m=>m.drawPreparationProblems(count).map(key=>exercise(db,key)).filter(Boolean));
  },
  next(){
   return run(m=>{
    for(let i=0;i<32;i++){
     const [key]=m.drawFromPool(1);
     const q=exercise(db,key);
     if(q)return q;
    }
    throw Error('V ukázkovém profilu chybí čísla pro souboj');
   });
  },
  record(q,correct,elapsed,context){
   run(m=>m.recordSolve(q.key,correct,Math.max(1,Math.round(elapsed*1000)),context,false));
   return data.globalSolveSequence;
  }
 };
}
