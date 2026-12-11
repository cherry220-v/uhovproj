export class JumpscareManager {
    private scene: Phaser.Scene;
    private active = false;

    // Кадр скримера — крупный план: лицо крупно, примерно по грудь.
    // Таблица: доля высоты текстуры [верх, низ] видимого окна
    // (0 = макушка края файла, 1 = низ). Снято по сетке по спрайтам:
    // макушка 5-12%, линия груди 20-30% у гуманоидов; у burda
    // светящиеся глаза на 30-35%, у blob пятно лица ~10%.
    private static readonly CROPS: Record<string, [number, number]> = {
        "monster_korban_v1": [0.04, 0.30],
        "monster_korban_v2": [0.05, 0.30],
        "monster_korban_v13": [0.05, 0.30],
        "gosha": [0.04, 0.30],
        "monster_kalambet": [0.02, 0.28],
        "monster_manakova": [0.05, 0.30],
        "monster_zinko_v1": [0.02, 0.22],
        "monster_blob": [0.00, 0.25],
        "monster_burda": [0.16, 0.40]
    };

    // Аваромный кадр, если текстуры нет в таблице
    // (mimic, tutorial_monster - заглушки 1x1).
    private static readonly DEFAULT_CROP: [number, number] = [0.05, 0.36];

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

        // Якорим строку [top] текстуры за верх экрана (origin Y = top)
        // и масштабируем так, чтобы окно [top..bottom] — лицо по грудь —
        // заполнило всю высоту кадра. Пропорции не искажаем; спрайт
        // шире экрана срезается камерой по бокам, лицо остаётся в центре.
        // Было: центр (400,300) + scale 1 -> korban_v2 (1024x1536)
        // целиком во весь рост, лицо на y=-345 за экраном.
        const [top, bottom] =
            JumpscareManager.CROPS[texture] ?? JumpscareManager.DEFAULT_CROP;

        const image = scene.add
            .image(width / 2, 0, texture)
            .setOrigin(0.5, top);

        const source = image.texture.getSourceImage() as {
            width: number;
            height: number;
        };
        const closeup = height / ((bottom - top) * source.height);

        image
            .setDepth(10000)
            .setScrollFactor(0)
            .setScale(closeup * 0.85)
            .setAlpha(0);

        if (sound) scene.sound.play(sound);

        scene.cameras.main.shake(1200, 0.025);

        scene.tweens.add({
            targets: image,
            alpha: 1,
            scale: closeup,
            duration: 300
        });
    }
}
