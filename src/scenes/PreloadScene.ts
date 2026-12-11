import Phaser from "phaser";
import { floorTextureKey } from "../ui/FloorMapUI";
import { GameSystems } from "../engine/GameSystems";
import { MonsterConfig } from "../ai/MonsterFactory";
import { SPOTS_TEST_ENABLED } from "../engine/rules";

export class PreloadScene extends Phaser.Scene {
    private video!: Phaser.GameObjects.Video;
    private loadingText!: Phaser.GameObjects.Text;
    private percentText!: Phaser.GameObjects.Text;
    private progressBar!: Phaser.GameObjects.Graphics;
    private progressBox!: Phaser.GameObjects.Graphics;

    private night!: number;
    private monsters!: MonsterConfig[];
    

    constructor() {
        super('PreloadScene');
    }

    init(data: { night?: number, monsters: MonsterConfig[] }) {this.night = data.night ?? 1; this.monsters = data.monsters}

    preload() {
        this.load.video('preload-video', 'assets/menu/load.mp4');

        this.loadProgressUi();
        this.queueAssets();

        this.load.on("progress", (progress: number) => {
            const { width, height } = this.scale.gameSize;

            this.percentText.setText(`${Math.floor(progress * 100)}%`);

            this.progressBar.clear();
            this.progressBar.fillStyle(0xffffff, 1);
            this.progressBar.fillRect(
                width / 2 - 150,
                height / 2 - 15,
                300 * progress,
                30
            );
        });
        this.load.once("complete", () => {
            this.tryFinishPreload();
        });
    }

    private tryFinishPreload(): void {
        this.loadingText.destroy();
        this.percentText.destroy();
        this.progressBar.destroy();
        this.progressBox.destroy();
    }

    private loadProgressUi() {
        let {width, height} = this.scale.gameSize;
        this.progressBar = this.add.graphics().setDepth(10001);
        this.progressBox = this.add.graphics().setDepth(10001);

        this.progressBox.fillStyle(0x222222, 0.8);
        this.progressBox.fillRect(
            width / 2 - 160,
            height / 2 - 25,
            320,
            50
        );

        this.loadingText = this.add.text(
            width / 2,
            height / 2 - 50,
            "Загрузка...",
            {
                fontSize: "20px",
                color: "#ffffff"
            }
        ).setOrigin(0.5).setDepth(10002);

        this.percentText = this.add.text(
            width / 2,
            height / 2,
            "0%",
            {
                fontSize: "18px",
                color: "#ffffff"
            }
        ).setOrigin(0.5).setDepth(10002);
    }

    private queueAssets() {
        this.load.image("classroom-photo", "assets/rooms/4/4f.420.b.jpg");
        this.load.image("classroom-computer", "assets/rooms/4/layers/computer.png");
        this.load.image("classroom-desk", "assets/rooms/4/layers/desk.png");
        this.load.image("classroom-door", "assets/rooms/4/layers/door.png");
        this.load.image("burn-full", "assets/rooms/4/layers/burn-full.png");
        this.load.image("burn-crumpled", "assets/rooms/4/layers/burn-crumpled.png");
        this.load.image("hair-none", "assets/rooms/4/layers/hair-none.png");
        this.load.image("hair", "assets/rooms/4/layers/hair.png");
        this.load.image("chalk-none", "assets/rooms/4/layers/chalk-none.png");
        this.load.image("chalk-full", "assets/rooms/4/layers/chalk.png");
        this.load.image("monster-full", "assets/rooms/4/layers/monster-full.png");
        this.load.image("monster-crumpled", "assets/rooms/4/layers/monster-crumpled.png");
        this.load.image("chatgpt-phone", "assets/rooms/4/layers/chatgpt-phone.png");
        this.load.image("chatgpt-phone-off", "assets/rooms/4/layers/chatgpt-phone-off.png");
        this.load.image("chatgpt-phone-none", "assets/rooms/4/layers/chatgpt-phone-none.png");
        this.load.image("coca_tea-full", "assets/rooms/4/layers/coca_tea-full.png");
        this.load.image("coca_tea-used", "assets/rooms/4/layers/coca_tea-used.png");
        this.load.image("coca_tea-none", "assets/rooms/4/layers/coca_tea-none.png");
        this.load.image("pass_skip-full", "assets/rooms/4/layers/pass_skip-full.png");
        this.load.image("pass_skip-used", "assets/rooms/4/layers/pass_skip-used.png");
        this.load.image("pass_skip-none", "assets/rooms/4/layers/pass_skip-none.png");
        this.load.image("koshkina-full", "assets/rooms/4/layers/koshkina-full.png");
        this.load.image("koshkina-used", "assets/rooms/4/layers/koshkina-used.png");
        this.load.image("koshkina-none", "assets/rooms/4/layers/koshkina-none.png");

        this.load.audio("camera_ambient", "assets/sounds/camera_ambient.mp3");
        this.load.audio("sfx_hover", "assets/sounds/ui_hover.wav");
        this.load.audio("sfx_click", "assets/sounds/ui_click.wav");

        const soundFiles = import.meta.glob(
            "../../public/assets/sounds/*.{mp3,wav,ogg,m4a}"
        );

        for (const path of Object.keys(soundFiles)) {
            const fileName = path.split("/").pop()!;
            const id = fileName.replace(/\.(mp3|wav|ogg)$/i, "");

            this.load.audio(id, `/assets/sounds/${fileName}`);
        }

        console.info("Loading floor map textures...");

        let fmf = 0;

        for (let floor = 1; floor <= 4; floor++) {
            this.load.image(
                floorTextureKey(floor),
                `assets/ui/floors/floor_${floor}.png`
            );

            fmf++;
        }

        console.info("Loaded " + fmf + " textures");

        const floorManager = GameSystems.getInstance().floorManager;
        const activeFloors = floorManager.getActiveFloors();

        console.log("Active floors:", activeFloors);

        console.info("Loading rooms textures...");

        let rt = 0;
        
        floorManager.getAll().forEach(floor => {
            const cameras = GameSystems.getInstance().roomGraph.getFloorCameras(floor.id);

            for (const camera of cameras) {
                this.load.image(
                    camera.id,
                    `assets/rooms/${floor.id}/${camera.id}.jpg`
                );

                rt++;
            }
        });

        console.info("Loaded " + rt + " textures");

        console.info("Loading monsters textures...");

        let mt = 0;

        for (const config of GameSystems.getInstance().monsterManager.getAll()) {
            this.load.image(
                `monster_${config.id}`,
                `assets/monsters/${config.id}.png`
            );

            mt++;
        }

        console.info("Loaded " + mt + " textures");

        console.info("Loading rooms layers textures...");

        let rlt = 0;

        const graph = GameSystems.getInstance().roomGraph;

        for (const asset of graph.getLayerAssets()) {
            if (this.textures.exists(asset.key)) continue;

            this.load.image(
                asset.key,
                `assets/rooms/${asset.floor}/layers/${asset.file}.png`
            );
            rlt++;
        }

        console.info("Loaded " + rlt + " textures");
    }

create(): void {
    const { width, height } = this.scale.gameSize;

    this.video = this.add.video(640, 360, "preload-video");
    this.video
        .setOrigin(0.5)
        .setPosition(width / 2, height / 2);

    const scale = Math.min(
        width / this.video.width,
        height / this.video.height
    );

    this.video.setScale(scale);
    // this.video.play(false);
    // this.video.once("complete", () => {
    //     this.scene.start("NightScene", {night: this.night, monsters: this.monsters});
    // });
        this.scene.start((SPOTS_TEST_ENABLED) ? "SpotsScene" : "NightScene", {night: this.night, monsters: this.monsters});
}
}