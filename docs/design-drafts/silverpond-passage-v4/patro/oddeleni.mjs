// ONLY the standalone author's book. Reuse the production exercise scheduler
// with an empty in-memory slot, never the family's saves or the Phaser runtime.
export const isolateBook = {
 name:'isolated-author-book',
 setup(build){
  build.onResolve({filter:/\/SaveSystem$/},args=>({path:args.path,namespace:'no-profile'}));
  build.onLoad({filter:/.*/,namespace:'no-profile'},()=>({
   contents:'export const SaveSystem=Object.freeze({getActiveSlot:()=>null});'
  }));
  build.onResolve({filter:/\/telemetry\/ProblemObservation$/},()=>({path:'offline',namespace:'no-tracking'}));
  build.onLoad({filter:/.*/,namespace:'no-tracking'},()=>({
   contents:'export const consumeObservation=()=>undefined, observationKey=p=>p.masteryKey;'
  }));
  // CrystalSystem is imported by the state manager. This book neither
  // awards crystals nor executes its two Phaser-dependent methods.
  build.onResolve({filter:/^phaser$/},args=>{
   if(!args.importer.endsWith('/CrystalSystem.ts'))throw Error('Neočekávaná vazba na Phaser v knize: '+args.importer);
   return {path:'phaser',namespace:'no-crystals'};
  });
  build.onLoad({filter:/.*/,namespace:'no-crystals'},()=>({contents:'export default Object.freeze({})'}));
 }
};
