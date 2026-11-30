import Phaser from "phaser";

export class JumpscareManager {
    private scene: Phaser.Scene;
    private active = false;

    constructor(scene: Phaser.Scene) {
        this.scene = scene;
    }

    public play(texture: string, sound?: string): void {
        if (this.active) return;
        this.active = true;

        const { width, height } = this.scene.scale;

        const image = this.scene.add.image(
            width / 2,
            height / 2,
            texture
        );

        image.setDepth(10000);
        image.setScrollFactor(0);
        image.setDisplaySize(width, height);
        image.setAlpha(0);
        image.setScale(0.7);

        if (sound) {
            this.scene.sound.play(sound);
        }

        this.scene.cameras.main.shake(1200, 0.025);

        this.scene.tweens.add({
            targets: image,
            alpha: 1,
            scale: 1.15,
            duration: 100,
            ease: "Cubic.easeOut",
            onComplete: () => {
                this.scene.time.delayedCall(1200, () => {
                    image.destroy();
                    this.active = false;
                });
            }
        });
    }
}