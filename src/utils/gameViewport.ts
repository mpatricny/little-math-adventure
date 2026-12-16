import Phaser from 'phaser';

/** Keep canvas, native inputs and pointer coordinates in one viewport. */
export function setupGameViewport(game: Phaser.Game, container = document.getElementById('game-container')): void {
    if (!container) return;

    const viewport = window.visualViewport;
    let frame = 0;
    let editingSize: { width: number; height: number } | null = null;

    const refreshScale = () => {
        if (!game.isBooted || !game.scale.canvas) return;
        game.scale.getParentBounds();
        game.scale.refresh();
    };

    const update = () => {
        frame = 0;
        const width = viewport?.width ?? window.innerWidth;
        const height = viewport?.height ?? window.innerHeight;
        const left = viewport?.offsetLeft ?? 0;
        const top = viewport?.offsetTop ?? 0;
        if (width <= 0 || height <= 0) return;

        const input = document.activeElement;
        const editing = input instanceof HTMLInputElement && container.contains(input);
        // On-screen keyboards can resize only visualViewport, leaving innerHeight
        // unchanged. Retain the pre-keyboard scale so the name stays readable;
        // pan BOTH layers just enough to keep the focused field above the keys.
        const gameHeight = editing && editingSize && Math.abs(editingSize.width - width) < 1
            ? Math.max(height, editingSize.height) : height;
        container.style.setProperty('--game-viewport-width', `${width}px`);
        container.style.setProperty('--game-viewport-height', `${gameHeight}px`);
        container.style.setProperty('--game-viewport-left', `${left}px`);
        container.style.setProperty('--game-viewport-top', `${top}px`);
        refreshScale();

        if (editing && gameHeight > height) {
            const bounds = input.getBoundingClientRect();
            const overflow = Math.max(0, bounds.bottom - (top + height - 12));
            if (overflow > 0) {
                container.style.setProperty('--game-viewport-top', `${top - overflow}px`);
                refreshScale();
            }
        }
    };

    const schedule = () => {
        if (!frame) frame = window.requestAnimationFrame(update);
    };
    // In a nested battle the frame can settle a layout pass after the
    // orientation event. Even if Phaser already cached the new parent bounds,
    // refresh the display and input transform together on the next frame.
    const hostObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    hostObserver?.observe(container);
    const onFocus = (event: FocusEvent) => {
        if (event.target instanceof HTMLInputElement && container.contains(event.target)) {
            editingSize = {
                width: viewport?.width ?? window.innerWidth,
                height: viewport?.height ?? window.innerHeight,
            };
            schedule();
        }
    };
    const onBlur = () => {
        editingSize = null;
        schedule();
    };
    const onVisible = () => { if (!document.hidden) schedule(); };
    const onReady = () => {
        game.renderer?.on(Phaser.Renderer.Events.RESTORE_WEBGL, schedule);
        update();
    };

    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('pageshow', schedule);
    window.screen?.orientation?.addEventListener?.('change', schedule);
    document.addEventListener('visibilitychange', onVisible);
    document.addEventListener('fullscreenchange', schedule);
    viewport?.addEventListener('resize', schedule);
    viewport?.addEventListener('scroll', schedule);
    container.addEventListener('focusin', onFocus);
    container.addEventListener('focusout', onBlur);
    game.events.once(Phaser.Core.Events.READY, onReady);
    game.events.once(Phaser.Core.Events.DESTROY, () => {
        hostObserver?.disconnect();
        window.cancelAnimationFrame(frame);
        window.removeEventListener('resize', schedule);
        window.removeEventListener('orientationchange', schedule);
        window.removeEventListener('pageshow', schedule);
        window.screen?.orientation?.removeEventListener?.('change', schedule);
        document.removeEventListener('visibilitychange', onVisible);
        document.removeEventListener('fullscreenchange', schedule);
        viewport?.removeEventListener('resize', schedule);
        viewport?.removeEventListener('scroll', schedule);
        container.removeEventListener('focusin', onFocus);
        container.removeEventListener('focusout', onBlur);
        game.events.off(Phaser.Core.Events.READY, onReady);
        game.renderer?.off(Phaser.Renderer.Events.RESTORE_WEBGL, schedule);
    });
    update();
}
