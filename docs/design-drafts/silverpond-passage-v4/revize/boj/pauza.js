import {PauseMenu as GameMenu} from '../../../../../src/ui/PauseMenu.ts';

// The book owns full screen and narration; no TV pairing inside an opaque frame.
// Keep the original pause/resume behavior and let the existing exit return to R01.
export class PauseMenu extends GameMenu {
 constructor(scene,resume,options){
  super(scene,resume,{...options,showTvPairing:false,showFullscreen:false,quitLabel:'Zpět',
   onQuitToMenu:()=>globalThis.__training.leave()});
 }
}
