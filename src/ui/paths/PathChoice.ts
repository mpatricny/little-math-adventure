import type { PlayerIdentity } from '../../systems/PlayerIdentity';
import type { LearningMode, MasteryTargetId } from '../../types';
import { getExamPresentation } from '../ExamPresentation';
import { PathSurface } from './PathSurface';

export const example = (id?: MasteryTargetId) => id === 'comparison_symbols' ? '<  =  >' : id ? getExamPresentation(id).compact.split(/\s{2,}/)[0] : '';

/** Single tap commits a personal choice. The confirmation shows a real example. */
export function pathChoice(surface: PathSurface, identity: PlayerIdentity, practice: MasteryTargetId,
    progress: MasteryTargetId | undefined, save: (mode: LearningMode) => boolean, done: () => void,
    introduction = true, afterJingle?: () => Promise<void>) {
    surface.clear();
    const host = surface.host('ChoiceTitle');
    surface.text(host, 'Dvě cesty', 39, '#ffe49e', true);
    surface.owner(surface.host('ChoiceOwner'), identity);
    let busy = false;
    function select(mode: LearningMode) {
        if (busy || !surface.root.active || !save(mode)) return;
        busy = true;
        surface.silence();
        const chosen = mode === 'practice' ? a : b;
        const value = example(mode === 'practice' ? practice : progress);
        if (value) {
            chosen.word.setText(value).setData('practiceWord', false);
            chosen.word.setFontSize(value.includes('<') ? 42 : value.length > 10 ? 25 : 32);
        }
        chosen.confirm();
        const other = mode === 'practice' ? b : a;
        other.action.disableInteractive().setAlpha(.58);
        surface.scene.time.delayedCall(690, () => { if (surface.root.active) done(); });
    }
    const a = surface.button('Practice', 'Trénovat', () => select('practice'), true);
    const b = surface.button('Progress', 'Dál', () => select('progress'), true);
    surface.announce([introduction ? 'vo.paths.choice.intro' : 'vo.paths.choice.ask'], surface.paint('06-zyx'), afterJingle);
    return select;
}
