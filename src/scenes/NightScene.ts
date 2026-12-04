import Phaser from 'phaser';
import { RoomView } from '../rendering/RoomView';
import { DEPTH } from '../rendering/depth';
import type { IEventEmitter } from '../engine/events';
import { SceneKeys } from './SceneKeys';
import { FloorMapUI, floorTextureKey } from '../ui/FloorMapUI';
import { profile, moneyWord } from '../meta/profile';
import { ITEM_NAMES, ITEM_ORDER } from '../meta/items';

import { floorMap, initializeRoomData } from './Cameras'
import { MonitorController } from '../ui/MonitorController';
import { MinigameManager } from '../ai/behaviors/special/MinigameManager';
import { MonsterManager } from '../ai/MonsterManager';
import { MonsterRegistry } from '../ai/MonsterRegistry';
import { MonsterConfig, MonsterFactory } from '../ai/MonsterFactory';
import { buildRoomGraph } from '../engine/RoomRegistry';
import { getLayerAssets } from '../rendering/CameraLayers';
import { SpecialMinigameRequest } from '../ai/behaviors/special/SpecialActionBehavior';
import { NightManager } from '../systems/NightManager';
import { NightConfig, NightRegistry } from '../systems/NightRegistry';
import { FloorManager } from '../engine/FloorManager';
import HorrifiFilterPlugin from 'phaser4-rex-plugins/plugins/horrififilter-plugin';
import { Monster } from '../ai/Monster';
import { Player } from '../engine/Player';
import "../ai/behaviors/RegisterBehaviors";
import { JumpscareManager } from '../engine/JumpscareManager';
import { GameSystems } from '../engine/GameSystems';
import { randomChoice } from '../engine/utils';

const ROOM_SIZE = { width: 1600, height: 702 };

const VIEW_TARGETS = {
    default: { fx: 0.45, fy: 0.5, zoom: 1 },
    computer: { fx: 0.46, fy: 0.62, zoom: 1.8 },
    board: { fx: 0.27, fy: 0.3, zoom: 1.3 },
    door: { fx: 0.74, fy: 0.38, zoom: 1.4 }
} as const;

const NIGHT_HOUR_MS = 60_000;
const NIGHT_END_MS = 6 * NIGHT_HOUR_MS;
const DEV_MODE = true;

const PAN_MS = 450;

function formatNightClock(elapsedMs: number): string {
    const totalMinutes = Math.floor(elapsedMs / 1000);
    const hour = Math.floor(totalMinutes / 60);
    const minute = Math.min(59, totalMinutes % 60);
    const hh = hour === 0 ? '12' : String(hour);
    return `${hh}:${String(minute).padStart(2, '0')}`;
}

export class NightScene extends Phaser.Scene {
    private bus!: IEventEmitter;
    private player!: Player;

    private floorManager!: FloorManager;
    private nightManager!: NightManager;
    private minigameManager!: MinigameManager;
    private monsterManager!: MonsterManager;
    private roomView!: RoomView;
    private hintText!: Phaser.GameObjects.Text;
    private timeText!: Phaser.GameObjects.Text;
    private lootText!: Phaser.GameObjects.Text;
    private floorMap!: FloorMapUI;
    private monitorController!: MonitorController;
    private uiCamera!: Phaser.Cameras.Scene2D.Camera;
    private monitorCamera!: Phaser.Cameras.Scene2D.Camera;
    private jumpscare!: JumpscareManager;

    private nightConfig?: NightConfig;
    private night = 1;
    private elapsedMs = 0;
    private nightOver = false;

    private roomDataReady!: Promise<void>;
    private monsters!: MonsterConfig[];

    private onMonsterAttack = (request: { monster: Monster, deathText: string }) => {
        if (this.nightManager.gameOver) return;
        this.roomView.disableHotkeys();
        this.jumpscare.play("monster_" + request.monster.id, Phaser.Utils.Array.GetRandom(request.monster.sounds!.attack ?? []));
        this.nightManager.gameOver = true;
        this.time.delayedCall(1600, () => {
            this.endGame(request);
        });
    };

    constructor() {
        super({ key: SceneKeys.NightScene });
        this.elapsedMs = 0;
        this.nightOver = false;
    }

    init(data: { night?: number, monsters: MonsterConfig[] }): void {
        this.night = data?.night ?? profile.nightsPassed + 1;

        this.monsters = data.monsters;

        this.nightConfig = NightRegistry.get(`night_${this.night}`);
        this.initSystems();
        if (this.nightConfig) {
            const activeIds = Object.entries(this.nightConfig.floors ?? {})
                .filter(([_, isActive]) => isActive)
                .map(([id]) => Number(id));

            this.floorManager.setActiveFloors(activeIds);
            this.nightManager.setConfig(this.nightConfig!);
        }
        console.log("init end");
    }
    private initSystems(): void {
        const systems = GameSystems.getInstance();

        this.bus = systems.eventsBus;
        this.player = systems.player;
        this.floorManager = systems.floorManager;
        this.monsterManager = systems.monsterManager;
        this.nightManager = systems.nightManager;
        this.minigameManager = systems.minigameManager;
    }
    preload(): void {
        console.log("preload start");
        console.info("Night: "+this.nightConfig?.id, this.nightConfig!.floors);
        const width = this.scale.width;
        const height = this.scale.height;

        const progressBar = this.add.graphics();
        const progressBox = this.add.graphics();

        progressBox.fillStyle(0x222222, 0.8);
        progressBox.fillRect(width / 2 - 160, height / 2 - 25, 320, 50);

        const loadingText = this.add.text(
            width / 2,
            height / 2 - 50,
            "Загрузка...",
            {
                fontSize: "20px",
                color: "#ffffff"
            }
        ).setOrigin(0.5);

        const percentText = this.add.text(
            width / 2,
            height / 2,
            "0%",
            {
                fontSize: "18px",
                color: "#ffffff"
            }
        ).setOrigin(0.5);

        this.load.on("progress", (value: number) => {
            percentText.setText(`${Math.floor(value * 100)}%`);

            progressBar.clear();
            progressBar.fillStyle(0xffffff, 1);
            progressBar.fillRect(
                width / 2 - 150,
                height / 2 - 15,
                300 * value,
                30
            );
        });

        this.load.once("complete", () => {
            progressBar.destroy();
            progressBox.destroy();
            loadingText.destroy();
            percentText.destroy();
        });

        this.load.on('loaderror', (file: Phaser.Loader.File) => {
            console.error(
                `[LOAD ERROR] key=${file.key}, type=${file.type}, url=${file.src}`
            );
        });

        this.load.image('classroom-photo', 'assets/rooms/4/4f.420.b.jpg');
        this.load.image('classroom-computer', 'assets/rooms/4/layers/computer.png')
        this.load.image('classroom-desk', 'assets/rooms/4/layers/desk.png')
        this.load.image('classroom-door', 'assets/rooms/4/layers/door.png')
        this.load.image('burn-full', 'assets/rooms/4/layers/burn-full.png')
        this.load.image('burn-crumpled', 'assets/rooms/4/layers/burn-crumpled.png')
        this.load.image('hair-none', 'assets/rooms/4/layers/hair-none.png')
        this.load.image('hair', 'assets/rooms/4/layers/hair.png')
        this.load.image('chalk-none', 'assets/rooms/4/layers/chalk-none.png')
        this.load.image('chalk-full', 'assets/rooms/4/layers/chalk.png')
        this.load.image('monster-full', 'assets/rooms/4/layers/monster-full.png')
        this.load.image('monster-crumpled', 'assets/rooms/4/layers/monster-crumpled.png')

        this.load.audio('camera_ambient', 'assets/sounds/camera_ambient.mp3');
        this.load.audio('sfx_hover', 'assets/sounds/ui_hover.wav');
        this.load.audio('sfx_click', 'assets/sounds/ui_click.wav');

        const soundFiles = import.meta.glob('../../public/assets/sounds/*.{mp3,wav,ogg}');

        for (const path of Object.keys(soundFiles)) {
            const fileName = path.split('/').pop();
            const id = fileName!.replace(/\.(mp3|wav|ogg)$/i, '');

            const url = `/assets/sounds/${fileName}`;
            this.load.audio(id, url);
        }

        console.info("Loading floor map textures...")
        let fmf = 0;
        for (let floor = 1; floor <= 4; floor++) {
            this.load.image(floorTextureKey(floor), `assets/ui/floors/floor_${floor}.png`);
            fmf++;
        }
        console.info("Loaded "+fmf+" textures");

        const activeFloors = this.floorManager.getActiveFloors();

        console.log("Active floors:", activeFloors);

        console.info("Loading rooms textures...")
        let rt = 0;
        activeFloors.forEach(floor => {
            const cameras = floorMap[floor.id]?.cameras ?? [];

            for (const cameraId of cameras) {
                this.load.image(cameraId, `assets/rooms/${floor.id}/${cameraId}.jpg`);
                rt++;
            }
        });
        console.info("Loaded "+rt+" textures");

        console.info("Loading monsters textures...")
        let mt = 0;
        for (const config of this.monsters) {
            this.load.image(`monster_${config.id}`, `assets/monsters/${config.id}.png`);
            mt++;
        }
        console.info("Loaded "+mt+" textures");

        console.info("Loading rooms layers textures...")
        let rlt = 0;
        for (const asset of getLayerAssets()) {
            this.load.image(asset.key, `assets/rooms/${asset.floor}/layers/${asset.file}.png`);
            rlt++;
        }
        console.info("Loaded "+rlt+" textures");
    }

    create(): void {
        this.cameras.main.fadeIn(1000, 0, 0, 0);

        this.sound.stopByKey('theme');

        this.jumpscare = new JumpscareManager(this);

        this.bus.on(
            "minigame:accept",
            this.runMinigame,
            this
        );

        this.bus.on(
            "monster:attack",
            this.onMonsterAttack,
            this
        );

        this.bus.on(
            "night:tick",
            this.tickUpdate,
            this
        );

        this.bus.on(
            "monster:laugh",
            (payload: {sound: string}) => {console.log(payload.sound);this.sound.add(payload.sound).play();},
            this
        );

        this.bus.on(
            "monster:mimic-sound",
            (payload: {monsterId: string, soundId: string}) => {console.log(payload.soundId);this.sound.add(payload.soundId).play();},
            this
        );

        this.bus.on(
            "monster:move-floor",
            (payload: {monster: Monster, floor: number}) => {this.sound.add(randomChoice(payload.monster.sounds!.move ?? []) ?? "").play();},
            this
        );

        const onNightEnd = (payload: { gameOver: boolean }) => {
            if (!payload.gameOver)
                this.winNight();
        }

        this.bus.on("night:end", onNightEnd);

        this.player.startNight();

        this.player.grantNightItem("burn", 2);
        this.player.grantNightItem("hair", 1);
        this.player.grantNightItem("chalk", 1);

        this.player.grantStartingItems();

        this.roomView = new RoomView({
            scene: this,
            bus: this.bus,
            player: this.player,
            roomId: "classroomSpots.id",
            spots: { id: "1", spots: [] },
            backgroundKey: 'classroom-photo',
            backgroundSize: ROOM_SIZE
        });
        this.roomView.addLayer(
            "classroom-computer",
            "classroom-computer",
            { x: 605, y: 299 },
            () => this.computerClicked()
        );
        this.roomView.addLayer(
            "classroom-desk",
            "classroom-desk",
            { x: 205, y: 25 },
            () => this.deskClicked()
        );
        this.roomView.addLayer(
            "classroom-door",
            "classroom-door",
            { x: 1105, y: 53 },
            () => this.doorClicked()
        );
        const burntexture = this.textures.get("burn-full").get()
        this.roomView.addLayer(
            "burn",
            "burn-full",
            { x: 760, y: 465, width: burntexture.width * 0.13, height: burntexture.height * 0.13 },
            () => {
                if (!this.player.hasItem("burn")) {
                    this.roomView.setLayerTexture("burn", "burn-crumpled");
                    this.bus.emit("player:looking-end", {});
                    return;
                }
                this.player.useItem("burn");
                this.bus.emit("player:looking-end", {});
                if (!this.player.hasItem("burn"))
                    this.roomView.setLayerTexture("burn", "burn-crumpled");
            }
        )
        if (!this.player.hasItem("burn"))
            this.roomView.setLayerTexture("burn", "burn-crumpled");
        const chalktexture = this.textures.get("burn-full").get()
        this.roomView.addLayer(
            "chalk",
            "chalk-full",
            { x: 508, y: 425, width: chalktexture.width * 0.33, height: chalktexture.height * 0.07 },
            () => {
                if (!this.player.hasItem("chalk")) {
                    this.roomView.setLayerTexture("chalk", "chalk-none");
                    this.bus.emit("player:looking-end", {});
                    return;
                }
                this.bus.emit("player:looking-end", {});
                if (!this.player.hasItem("chalk"))
                    this.roomView.setLayerTexture("chalk", "chalk-none");
            }
        )
        if (!this.player.hasItem("chalk"))
            this.roomView.setLayerTexture("chalk", "chalk-none");

        const monstertexture = this.textures.get("monster-full").get()
        this.roomView.addLayer(
            "monster",
            "monster-full",
            { x: 774, y: 474, width: monstertexture.width * 0.06, height: monstertexture.height * 0.06 },
            () => {
                if (!this.player.hasItem("monster")) {
                    this.roomView.setLayerTexture("monster", "monster-crumpled");
                    this.bus.emit("player:looking-end", {});
                    return;
                }
                this.player.useItem("monster");
                this.bus.emit("player:looking-end", {});
                console.log("monster clicked");
                if (!this.player.hasItem("monster"))
                    this.roomView.setLayerTexture("monster", "monster-crumpled");
            }
        )
        if (!this.player.hasItem("monster"))
            this.roomView.setLayerTexture("monster", "monster-crumpled");

        const hairtexture = this.textures.get("hair").get()
        this.roomView.addLayer(
            "hair",
            "hair",
            { x: 555, y: 421, width: hairtexture.width * 0.15, height: hairtexture.height * 0.15 },
            () => {
                if (!this.player.hasItem("hair")) {
                    this.roomView.setLayerTexture("hair", "hair-none");
                    this.bus.emit("player:looking-end", {});
                    return;
                }
                this.player.useItem("hair");
                this.bus.emit("player:looking-end", {});
                console.log("hair clicked", this.player.inventory());
                if (!this.player.hasItem("hair"))
                    this.roomView.setLayerTexture("hair", "hair-none");
            }
        )
        if (!this.player.hasItem("hair"))
            this.roomView.setLayerTexture("hair", "hair-none");

        this.monitorCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
        const horrifiPlugin = new HorrifiFilterPlugin(this.plugins);
        let horrify = horrifiPlugin.add(this.monitorCamera, {
            enable: true,

            bloomEnable: false,
            bloomRadius: 10,
            bloomIntensity: 0.5,
            bloomThreshold: 0.5,

            chromaticEnable: true,
            chabIntensity: 0.3,

            vignetteEnable: false,
            vignetteStrength: 0.5,
            vignetteIntensity: 0.5,

            noiseEnable: true,
            noiseStrength: 0.2,
            noiseSeed: 0.5,

            vhsEnable: true,
            vhsStrength: 0.3,

            scanlinesEnable: true,
            scanStrength: 0.3,

            crtEnable: false,
            crtWidth: 2,
            crtHeight: 2
        });

        this.monitorController = new MonitorController({
            scene: this,
            camera: this.monitorCamera,
            floorManager: this.floorManager,
            events: this.bus,
            monsters: this.monsterManager,
            x: 0,
            y: 0
        });
        this.monitorController.updateMonitorVHS(horrify);
        this.add.existing(this.monitorController);


        const worldObjects = this.children.list.filter(
            obj => obj !== this.monitorController
        );

        this.monitorCamera.ignore(worldObjects);
        this.monitorCamera.ignore(this.monitorController.floorMap);

        this.buildUi();

        this.uiCamera = this.cameras.add();
        this.add.existing(this.monitorController.floorMap);

        this.uiCamera.ignore([
            ...this.roomView.layers,
            this.monitorController,
        ]);

        this.uiCamera.fadeIn(1000, 0, 0, 0);

        this.cameras.main.ignore([
            this.hintText,
            this.timeText,
            this.lootText,
            this.monitorController,
        ]);

        this.uiCamera.addToRenderList(this.monitorController.floorMap);
        this.nightManager.startNight();
    }

    update(_time: number, delta: number): void {
        if (this.nightOver) return;
        this.player.energy.update(delta);
        if (this.monitorController) this.monitorController.refresh();

        if (this.player.energy.isDepleted) this.roomView.disableHotkeys();
    }

    public tickUpdate(payload: { time: string }): void {
        this.timeText.setText(payload.time);
    }

    private buildUi(): void {
        const controls = ['Q — доска', 'W — дверь', 'C — компьютер'];

        this.hintText = this.add
            .text(400, 12, controls.join(' · '), {
                color: '#8a8a8a',
                fontSize: '15px'
            })
            .setOrigin(0.5, 0)
            .setScrollFactor(0)
            .setDepth(DEPTH.UI);

        this.timeText = this.add
            .text(788, 34, '00:00', { color: '#e8c56a', fontSize: '18px' })
            .setOrigin(1, 0)
            .setScrollFactor(0)
            .setDepth(DEPTH.UI);

        this.lootText = this.add
            .text(788, 588, '', { color: '#bdbdbd', fontSize: '13px', align: 'right' })
            .setOrigin(1, 1)
            .setScrollFactor(0)
            .setDepth(DEPTH.UI);

        const lines: string[] = [`Монеты: ${profile.money}`];
        const items = ITEM_ORDER.filter(id => profile.itemCount(id) > 0).map(
            id => `${ITEM_NAMES[id] ?? id} ×${profile.itemCount(id)}`
        );
        lines.push(items.length > 0 ? items.join(' · ') : 'Инвентарь пуст');
        this.lootText.setText(lines.join('\n'));
    }

    private computerClicked(): void {
        this.monitorController.toggleMonitor();
        this.bus.emit("player:cameras", {});
    }

    private deskClicked(): void {
        const deskMinigameEmit: SpecialMinigameRequest = {
            monsterId: "manakova",
            actionId: "special_desk",
            roomId: "4f.420",
            sceneId: "DeskScene",
            duration: 10
        };
        this.bus.emit("minigame:accept", deskMinigameEmit);
    }

    private doorClicked(): void {
        this.bus.emit("player:move", {sceneId: "DoorScene"});
        this.scene.pause();
        this.scene.launch("DoorScene", { eventBus: this.bus });
    }

    private winNight(): void {
        this.nightOver = true;
        this.timeText.setText(`${this.nightConfig!.duration}:00`);

        this.monitorController.floorMap.destroy();
        this.monitorController.destroy();
        this.roomView.destroy();

        const reward = profile.completeNight(this.night);

        this.add
            .rectangle(400, 300, 800, 600, 0x000000, 0.8)
            .setScrollFactor(0)
            .setDepth(DEPTH.UI + 10);

        const title = this.add
            .text(400, 240, `Ночь ${this.night} пройдена`, {
                color: '#ffffff',
                fontSize: '36px',
                fontStyle: 'bold'
            })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(DEPTH.UI + 11);

        const rewardText = this.add
            .text(400, 305, `Награда: +${reward} ${moneyWord(reward)}`, {
                color: '#9adf9a',
                fontSize: '22px'
            })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(DEPTH.UI + 11);

        const hint = this.add
            .text(400, 375, 'Нажмите любую клавишу чтобы продолжить', {
                color: '#8a8a8a',
                fontSize: '15px'
            })
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(DEPTH.UI + 11);

        this.cameras.main.ignore([title, rewardText, hint]);

        this.input.keyboard?.removeAllListeners();
        let minigame: string;
        if (Math.random() < 0.6) {
            minigame = "RPSScene";
        } else {
            minigame = "DormitoryScene";
        }

        this.input.keyboard?.once(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, () => {
            this.sound.stopAll();
            this.scene.stop();
            this.scene.stop("GameLoopScene");
            this.scene.start(minigame, { eventsBus: this.bus });
        });
    }

    private endGame(request: { monster: Monster, deathText: string }): void {
        this.sound.stopAll();
        this.scene.stop();
        this.scene.stop("GameLoopScene");
        this.scene.start("DeathScene", {
            monsterId: request.monster.id,
            monsterName: request.monster.name,
            deathText: request.deathText
        });
    }

    private runMinigame(request: SpecialMinigameRequest): void {
        this.roomView.disableHotkeys();
        this.scene.pause();
        this.bus.emit("player:move", {sceneId: request.sceneId});
        this.scene.launch(request.sceneId, { ...request, eventBus: this.bus });
    }
}