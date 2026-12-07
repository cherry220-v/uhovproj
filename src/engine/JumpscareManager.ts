export class JumpscareManager {
    private scene: Phaser.Scene;
    private active = false;

    constructor(scene: Phaser.Scene) {
        this.scene = scene;
    }

    public play(texture: string, sound?: string): void {
        if (this.active) return;

        console.log(this.scene, texture, sound);

        const scene = this.scene;

        if (!scene.sys.isActive() || !scene.cameras.main) {
            console.warn("Scene is not ready for jumpscare:", scene.scene.key);
            return;
        }

        this.active = true;

        const { width, height } = scene.scale;

        const image = scene.add.image(width / 2, height / 2, texture);

        image
            .setDepth(10000)
            .setScrollFactor(0)
            .setDisplaySize(width, height)
            .setAlpha(0)
            .setScale(0.7);

        if (sound) scene.sound.play(sound);

        scene.cameras.main.shake(1200, 0.025);

        scene.tweens.add({
            targets: image,
            alpha: 1,
            scale: 1,
            duration: 300
        });
    }
}