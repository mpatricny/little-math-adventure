import type Phaser from 'phaser';
import type { PuzzleInstance } from '../types/puzzles';
import type { ForgeProgress } from '../systems/forge/GeodeSystem';
import { createRecordId } from '../utils/recordId';
import { analytics } from './AnalyticsClient';

// Keep one opaque ID on the saved board through retries, help and reopening.
// The generator may create a board long before it is actually presented.
type Board = {analyticsId?:string};
export function showPuzzle(board:Board, family:string, owner?:string) {
    const client=analytics();
    if(!client)return;
    board.analyticsId ??= createRecordId();
    client.openPuzzle(board.analyticsId,family,owner);
}
export function hidePuzzle(board:Board|undefined) {
    if(board?.analyticsId)analytics()?.closePuzzle(board.analyticsId);
}
export function submitPuzzle(board:Board,correct:boolean,assisted:boolean,first:boolean) {
    if(board.analyticsId)analytics()?.submitPuzzle(board.analyticsId,correct,assisted,first);
}
export function showScenePuzzle(scene:Phaser.Scene,board:PuzzleInstance) {
    if(board.completed)return;
    showPuzzle(board,board.family);
    scene.events.once('shutdown',()=>hidePuzzle(board));
}

// One board is one geode. Moving pieces, splitting and merging are intermediate steps.
export function forgeTracking(signal:AbortSignal,owner?:string){
    let active:ForgeProgress['work'];
    signal.addEventListener('abort',()=>{hidePuzzle(active);active=undefined;},{once:true});
    return {
        observe(board:ForgeProgress['work'],demo:boolean){
            if(signal.aborted)return;
            if(demo && board)board.analyticsAssisted=true;
            const next=demo?undefined:board;
            if(next===active)return;
            hidePuzzle(active);
            active=next;
            if(active)showPuzzle(active,'geode',owner);
        },
        submitted(correct:boolean){
            if(!active)return;
            submitPuzzle(active,correct,!!active.analyticsAssisted,!active.analyticsSubmitted);
            active.analyticsSubmitted=true;
            if(correct)active=undefined;
        },
    };
}
