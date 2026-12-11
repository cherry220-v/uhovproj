import Phaser from 'phaser';
import { RoomView } from '../rendering/RoomView';
import { DEPTH } from '../rendering/depth';
import type { IEventEmitter } from '../engine/events';
import { SceneKeys } from './SceneKeys';
import { FloorMapUI } from '../ui/FloorMapUI';
import { profile } from '../meta/profile';

import { MonitorController } from '../ui/MonitorController';
import { MinigameManager } from '../ai/behaviors/special/MinigameManager';
import { MonsterManager } from '../ai/MonsterManager';
import { MonsterConfig } from '../ai/MonsterFactory';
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
import { moneyWord, randomChoice } from '../engine/utils';
import { initDebugPane } from '../tweaks/main';
import { CFG } from '../tweaks/config';

const ROOM_SIZE = { width: 1600, height: 702 };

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
    private onNightEnd = (payload: { gameOver: boolean }) => {
        if (!payload.gameOver)
            this.winNight();
    }
    private onMonsterLaugh = (payload: { sound: string }) => { console.log(payload.sound); this.sound.add(payload.sound).play(); }
    private onMonsterMimic = (payload: { monsterId: string, soundId: string }) => { console.log(payload.soundId); this.sound.add(payload.soundId).play(); }
    private onMoveFloor = (payload: { monster: Monster, floor: number }) => { this.sound.add(randomChoice(payload.monster.sounds!.move ?? []) ?? "").play(); }
    private onMonsterAttack = (request: { monster: Monster, deathText: string }) => {
        if (this.nightManager.gameOver) return;
        this.roomView.disableHotkeys();
        this.nightManager.gameOver = true;
        const sound = Phaser.Utils.Array.GetRandom(request.monster.sounds!.attack ?? [])
        if (sound) {
            const attackSound = this.sound.add(sound);

            attackSound.once(
                Phaser.Sound.Events.COMPLETE,
                () => this.endGame(request)
            );

            attackSound.play();
        } else {
            this.time.delayedCall(2000, () => {
                this.endGame(request);
            });
        }
        this.jumpscare.play("monster_" + request.monster.id, sound);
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

    create(): void {
        this.cameras.main.fadeIn(1000, 0, 0, 0);

        this.sound.stopByKey('theme');

        this.jumpscare = new JumpscareManager(this);
        this.events.on(
            Phaser.Scenes.Events.RESUME,
            this.sub,
            this
        );

        this.events.on(
            Phaser.Scenes.Events.PAUSE,
            this.unSub,
            this
        );
        this.sub();
        CFG.monsters = this.monsterManager.getAll();
        initDebugPane(this);
        this.player.startNight();

        this.player.grantNightItem("burn", 2);
        this.player.grantNightItem("hair", 1);
        this.player.grantNightItem("chalk", 1);
        this.player.grantNightItem("chatgpt_pro", 1);
        this.player.grantNightItem("coca_tea", 1);
        this.player.grantNightItem("pass_skip", 1);
        this.player.grantNightItem("koshkina_skip", 1);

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

        const phoneTexture = this.textures.get("chatgpt-phone").get()
        this.roomView.addLayer(
            "chatgpt",
            "chatgpt-phone",
            {
                x: 597,
                y: 428,
                width: phoneTexture.width * 0.22,
                height: phoneTexture.height * 0.22,
                angle: 14
            },
            () => {
                if (!this.player.hasItem("chatgpt_pro")) {
                    this.roomView.setLayerTexture("chatgpt", "chatgpt-phone-none");
                    this.bus.emit("player:looking-end", {});
                    return;
                }
                this.player.useItem("chatgpt_pro");
                this.bus.emit("player:looking-end", {});
                console.log("chatgpt-phone clicked", this.player.inventory());
                if (!this.player.hasItem("chatgpt_pro"))
                    this.roomView.setLayerTexture("chatgpt", "chatgpt-phone-none");
            }
        )
        if (!this.player.hasItem("chatgpt_pro"))
            this.roomView.setLayerTexture("chatgpt", "chatgpt-phone-none");

        // Чайный столик (предмет coca_tea): клик = использовать.
        // Механика уже есть: ItemDodgeAttack отключает Каламбета при его атаке.
        // Размеры явные (100x133), стоит на столешнице, левее прежней кружки.
        this.roomView.addLayer(
            "coca_tea",
            "coca_tea-full",
            { x: 830, y: 430, width: 100, height: 133 },
            () => {
                if (!this.player.hasItem("coca_tea")) {
                    this.roomView.setLayerTexture("coca_tea", "coca_tea-none");
                    this.bus.emit("player:looking-end", {});
                    return;
                }
                this.player.useItem("coca_tea");
                this.bus.emit("player:looking-end", {});
                console.log("coca_tea clicked", this.player.inventory());
                if (!this.player.hasItem("coca_tea"))
                    this.roomView.setLayerTexture("coca_tea", "coca_tea-used");
            }
        )
        if (!this.player.hasItem("coca_tea"))
            this.roomView.setLayerTexture("coca_tea", "coca_tea-none");

        // Справка (бланк 073/у из текстуры пользователя): клик = использовать (pass_skip).
        // Механика уже есть: NightManager скипает 1 час (до 3:00),
        // MonsterManager отключает korban_v2.
        // Спрайт 104x79 (тело листа 85x59 + тень 10px): лежит на ближнем столе,
        // справа от чайного столика, не задевая край стола и соседние предметы.
        this.roomView.addLayer(
            "pass_skip",
            "pass_skip-full",
            { x: 846, y: 559, width: 104, height: 79 },
            () => {
                if (!this.player.hasItem("pass_skip")) {
                    this.roomView.setLayerTexture("pass_skip", "pass_skip-none");
                    this.bus.emit("player:looking-end", {});
                    return;
                }
                this.player.useItem("pass_skip");
                this.bus.emit("player:looking-end", {});
                console.log("pass_skip clicked", this.player.inventory());
                if (!this.player.hasItem("pass_skip"))
                    this.roomView.setLayerTexture("pass_skip", "pass_skip-used");
            }
        )
        if (!this.player.hasItem("pass_skip"))
            this.roomView.setLayerTexture("pass_skip", "pass_skip-none");

        // Записка с приглашением от Кошкиной: клик = использовать (koshkina_skip).
        // Механика уже есть: NightManager скипает 3 часа (до 3:00).
        // Лежит на ближнем столе в свободном кармане (64x46), без наклона.
        this.roomView.addLayer(
            "koshkina",
            "koshkina-full",
            { x: 770, y: 545, width: 64, height: 46 },
            () => {
                if (!this.player.hasItem("koshkina_skip")) {
                    this.roomView.setLayerTexture("koshkina", "koshkina-none");
                    this.bus.emit("player:looking-end", {});
                    return;
                }
                this.player.useItem("koshkina_skip");
                this.bus.emit("player:looking-end", {});
                console.log("koshkina_skip clicked", this.player.inventory());
                if (!this.player.hasItem("koshkina_skip"))
                    this.roomView.setLayerTexture("koshkina", "koshkina-used");
            }
        )
        if (!this.player.hasItem("koshkina_skip"))
            this.roomView.setLayerTexture("koshkina", "koshkina-none");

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
        this.monitorCamera.ignore([
            this.roomView.energyBar,
            this.roomView.energyText
        ]);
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
        this.monitorCamera.ignore([
            ...worldObjects,
            this.monitorController.floorMap,
            this.roomView.uiLayer
        ]);

        this.uiCamera.ignore([
            ...this.roomView.layers,
            this.monitorController,
        ]);

        this.cameras.main.ignore([
            this.hintText,
            this.timeText,
            this.lootText,
            this.monitorController,
            this.roomView.uiLayer
        ]);
        this.uiCamera.addToRenderList(this.monitorController.floorMap);
        this.nightManager.startNight();
    }

    private useChatGptPro(): void {
        if (this.nightOver) return;

        const result = this.player.useItem("chatgpt_pro");
        if (!result.ok) {
            console.log("chatgpt_pro: нельзя использовать", result.reason);
            this.roomView.setLayerTexture("chatgpt", "chatgpt-phone-off");
            return;
        }

        console.log("chatgpt_pro: Каламбет отключён на 1 час");
        this.roomView.setLayerTexture("chatgpt", "chatgpt-phone-off");
        this.refreshLootText();
    }

    private refreshLootText(): void {
        const lines: string[] = [`Монеты: ${this.player.coins}`];
        const items = this.player.inventory();
        lines.push(items.length > 0 ? items.join(' · ') : 'Инвентарь пуст');
        this.lootText.setText(lines.join('\n'));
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

        const lines: string[] = [`Монеты: ${this.player.coins}`];
        this.lootText.setText(lines.join('\n'));
    }

    private computerClicked(): void {
        this.monitorController.toggleMonitor();
        this.bus.emit("player:cameras", {});
    }

    private deskClicked(): void {
        if (this.monitorController.pendingRequest) {
            this.bus.emit("minigame:accept", this.monitorController.pendingRequest);
            return;
        }

        this.bus.emit("player:move", { sceneId: "DeskScene" });
        this.scene.pause();
        this.scene.launch("DeskScene", { eventBus: this.bus });
    }

    private doorClicked(): void {
        this.bus.emit("player:move", { sceneId: "DoorScene" });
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

    private sub() {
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
            this.onMonsterLaugh,
            this
        );

        this.bus.on(
            "monster:mimic-sound",
            this.onMonsterMimic,
            this
        );

        this.bus.on(
            "monster:move-floor",
            this.onMoveFloor,
            this
        );

        this.bus.on("night:end", this.onNightEnd);
    }

    private unSub() {
        this.bus.off(
            "minigame:accept",
            this.runMinigame,
            this
        );

        this.bus.off(
            "monster:attack",
            this.onMonsterAttack,
            this
        );

        this.bus.off(
            "night:tick",
            this.tickUpdate,
            this
        );
        this.bus.off(
            "monster:laugh",
            this.onMonsterLaugh,
            this
        );

        this.bus.off(
            "monster:mimic-sound",
            this.onMonsterMimic,
            this
        );

        this.bus.off(
            "monster:move-floor",
            this.onMoveFloor,
            this
        );

        this.bus.off("night:end", this.onNightEnd);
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
        this.bus.emit("player:move", { sceneId: request.sceneId });
        this.scene.launch(request.sceneId, { ...request, eventBus: this.bus });
    }
}