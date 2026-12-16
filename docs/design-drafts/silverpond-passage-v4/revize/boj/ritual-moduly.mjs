// The canvas atelier needs no second Phaser game. CrystalSystem imports
// Phaser only to roll a crystal drop, which this visit must never do.
export const noDrops={name:'training-no-drops',setup(b){
 b.onResolve({filter:/^phaser$/},({importer})=>{
  if(!importer.endsWith('/systems/CrystalSystem.ts'))throw Error('Neočekávaný vstup Phaseru '+importer);
  return {path:'forbidden-drop',namespace:'without-loot'};
 });
 b.onLoad({filter:/.*/,namespace:'without-loot'},()=>({contents:
  'export default new Proxy({}, {get(){throw Error("Zkušební rituál nevytváří krystaly.")}})'}));
}};
