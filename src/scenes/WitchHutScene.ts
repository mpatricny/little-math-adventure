import Phaser from 'phaser';

/** Older scene links go to the same ritual book as the village. */
export class WitchHutScene extends Phaser.Scene {
    constructor() {
        super({ key: 'WitchHutScene' });
    }
    create(): void {
        this.scene.start('PythiaWorkshopScene');
    }
}
