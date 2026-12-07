import Phaser, { Game, Scene } from "phaser";
import type { IEventEmitter } from "../engine/events";
import { Monster } from "../ai/Monster";
import { GameSystems } from "../engine/GameSystems";
import { JumpscareManager } from "../engine/JumpscareManager";
import { DEPTH } from "../rendering/depth";
import { randomChoice } from "../engine/utils";

export class DoorScene extends Scene {
    private eventsBus!: IEventEmitter;
    private jumpscare!: JumpscareManager;

    private bg!: Phaser.GameObjects.Image;
    private wall!: Phaser.GameObjects.Image;
    private monsterImage!: Phaser.GameObjects.Image;
    private door!: Phaser.GameObjects.Image;

    private isAnimating = false;
    private isDoorClosed = false;
    private isAttackActive = false;
    private attackedMonsterId?: string;

    private onMonsterLaugh = (payload: {sound: string}) => {console.log(payload.sound);this.sound.add(payload.sound).play();}
    private onMonsterMimic = (payload: {monsterId: string, soundId: string}) => {console.log(payload.soundId);this.sound.add(payload.soundId).play();}

    private onMonsterAttack = (request: { monster: Monster, deathText: string }) => {
        const sound = Phaser.Utils.Array.GetRandom(request.monster.sounds!.attack ?? [])
        GameSystems.getInstance().nightManager.gameOver = true;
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
        super({ key: "DoorScene" });
    }

    public init(data: {
        eventBus?: IEventEmitter;
    }): void {
        this.eventsBus = GameSystems.getInstance().eventsBus;
        this.jumpscare = new JumpscareManager(this);
    }

    public preload(): void {
                this.load.on('loaderror', (file: Phaser.Loader.File) => {
                    console.error(
                        `[LOAD ERROR] key=${file.key}, type=${file.type}, url=${file.src}`
                    );
                });
        this.load.image("door-open", "assets/rooms/4/door-open.jpg");
        this.load.image("door-open-d", "assets/rooms/4/door-open-d.png");
        this.load.image("door-open-b", "assets/rooms/4/door-open-b.png");
        this.load.image("door-close", "assets/rooms/4/door-close.jpg");
        this.load.audio("door_close", "assets/sounds/door_close.mp3");
        this.load.image("monster-placeholder", "assets/monsters/stub.png");
    }

    public create(): void {
        const source = this.textures.get("door-open-b").getSourceImage() as HTMLImageElement;
        this.isAnimating = false;
        this.isDoorClosed = false;
        const scale = this.scale.width / source.width;

        const x = 0;
        const y = (this.scale.height - source.height * scale) / 2;

        const setupLayer = (
            image: Phaser.GameObjects.Image,
            texture: string,
            depth: number
        ) => {
            image
                .setTexture(texture)
                .setOrigin(0)
                .setDisplaySize(this.scale.width, this.scale.height)
                .setScrollFactor(0)
                .setDepth(depth);
        };

        this.bg = this.add.image(0, 0, "door-open");
        this.wall = this.add.image(0, 0, "door-open-b");
        this.monsterImage = this.add.image(0, 0, "monster-placeholder");

        this.monsterImage
            .setOrigin(0.5, 1)
            .setDepth(DEPTH.MONSTER)
            .setVisible(false);


        this.door = this.add.image(0, 0, "door-open-d");

        setupLayer(this.bg, "door-open", DEPTH.ROOM_BG);
        setupLayer(this.wall, "door-open-b", DEPTH.ROOM_BG + 2);
        setupLayer(this.door, "door-open-d", DEPTH.FOREGROUND + 2);
        this.eventsBus.on(
            "monster:attack",
            this.onMonsterAttack,
            this
        );

        this.eventsBus.on(
            "monster:laugh",
            this.onMonsterLaugh,
            this
        );

        this.eventsBus.on(
            "monster:mimic-sound",
            this.onMonsterMimic,
            this
        );

        this.eventsBus.on("monster:attack-try", this.onAttackTry, this);

        const monsters = GameSystems.getInstance().monsterManager.getAll();

        const pendingMonster = monsters.find(m => m.pendingAttack);

        if (pendingMonster) {
            this.onAttackTry({ monsterId: pendingMonster.id });
        }
        this.input.keyboard?.on("keydown-D", this.animateDoor, this);
        this.input.keyboard?.on("keydown-E", this.closeScene, this);
    }

private positionMonster(): void {
    this.monsterImage
        .setPosition(
            this.scale.width * 0.40,
            this.scale.height * 0.8
        )
        .setDisplaySize(
            this.scale.width * 0.16,
            this.scale.height * 0.72
        );
}

    private onAttackTry(payload: { monsterId: string }): void {
        this.monsterImage
            .setTexture("monster_"+payload.monsterId)
            .setVisible(true);
        this.positionMonster();
        this.isAttackActive = true;
        this.attackedMonsterId = payload.monsterId;
    }

    private animateDoor(): void {
        if (this.isAnimating || this.isDoorClosed) return;

        this.isAnimating = true;
        this.isDoorClosed = true;

        this.bg.setTexture("door-close");
        this.bg.setDepth(DEPTH.FOREGROUND+100);
        this.sound.add("door_close").play();

        if (this.isAttackActive && this.attackedMonsterId) {
            this.eventsBus.emit("monster:attack-blocked", {
                monsterId: this.attackedMonsterId
            });

            this.isAttackActive = false;
            this.attackedMonsterId = undefined;
            this.monsterImage
                .setVisible(false)
                .setTexture("monster-placeholder");
        }

        this.time.delayedCall(2000, () => {
            this.bg.setTexture("door-open")
                .setDisplaySize(this.scale.width, this.scale.height);
            this.bg.setDepth(DEPTH.ROOM_BG+2);
            this.isDoorClosed = false;
            this.isAnimating = false;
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

    private closeScene(): void {
        this.input.keyboard?.off("keydown-D", this.animateDoor, this);
        this.input.keyboard?.off("keydown-E", this.closeScene, this);

        this.eventsBus.off("monster:attack-try", this.onAttackTry, this);
        this.eventsBus.off("monster:attack", this.onMonsterAttack, this);
        this.eventsBus.off(
            "monster:laugh",
            this.onMonsterLaugh,
            this
        );

        this.eventsBus.off(
            "monster:mimic-sound",
            this.onMonsterMimic,
            this
        );

        this.isAnimating = false;
        this.isDoorClosed = false;
        this.isAttackActive = false;
        this.attackedMonsterId = undefined;

        this.eventsBus.emit("player:looking-end", {});

        this.scene.resume("NightScene");
        this.eventsBus.emit("player:move", {sceneId: "NightScene"});
        this.scene.stop();
    }
}