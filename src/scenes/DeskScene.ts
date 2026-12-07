import Phaser from "phaser";
import { IEventEmitter } from "../engine/events";
import { GameSystems } from "../engine/GameSystems";
import { Monster } from "../ai/Monster";
import { randomChoice } from "../engine/utils";
import { JumpscareManager } from "../engine/JumpscareManager";

const RESTORE_HOLD_MS = 1000;

export class DeskScene extends Phaser.Scene {
    private eventsBus!: IEventEmitter;
    private jumpscare!: JumpscareManager;

    private chargeImage!: Phaser.GameObjects.Image;
    private spaceKey!: Phaser.Input.Keyboard.Key;

    private holdElapsed = 0;

    private onMonsterLaugh = (payload: { sound: string }) => {
        console.log(payload.sound);
        this.sound.add(payload.sound).play();
    };

    private onMonsterMimic = (payload: {
        monsterId: string;
        soundId: string;
    }) => {
        console.log(payload.soundId);
        this.sound.add(payload.soundId).play();
    };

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
        super({ key: "DeskScene" });
    }

    init(): void {
        this.jumpscare = new JumpscareManager(this);
        this.eventsBus = GameSystems.getInstance().eventsBus;
    }

    preload(): void {
        this.load.image("desk-bg", "assets/desk/desk-bg.png");

        for (let i = 1; i <= 5; i++) {
            this.load.image(`desk-${i}`, `assets/desk/${i}.png`);
        }
    }

    create(): void {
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

        const { width, height } = this.scale;

        const background = this.add.image(
            width / 2,
            height / 2,
            "desk-bg"
        );

        background.setDisplaySize(width, height);
        background.setScrollFactor(0);

        const deskManager = GameSystems.getInstance().deskManager;

        this.chargeImage = this.add.image(
            width / 2,
            height / 2,
            `desk-${deskManager.getCharge()}`
        );

        this.chargeImage.setScrollFactor(0);

        const scale = Math.min(
            (width * 0.8) / this.chargeImage.width,
            (height * 0.8) / this.chargeImage.height
        );

        this.chargeImage.setScale(scale);

        this.input.keyboard?.on("keydown-E", this.closeScene, this);

        this.spaceKey = this.input.keyboard!.addKey(
            Phaser.Input.Keyboard.KeyCodes.SPACE
        );

        this.events.once(
            Phaser.Scenes.Events.SHUTDOWN,
            this.onShutdown,
            this
        );
    }

    update(_time: number, delta: number): void {
        if (!this.spaceKey.isDown) {
            this.holdElapsed = 0;
            return;
        }

        this.holdElapsed += delta;

        while (this.holdElapsed >= RESTORE_HOLD_MS) {
            this.holdElapsed -= RESTORE_HOLD_MS;
            this.increaseCharge();
        }
    }

    private increaseCharge(): void {
        const deskManager = GameSystems.getInstance().deskManager;
        const player = GameSystems.getInstance().player;

        if (deskManager.getCharge() >= 5 || !player.hasItem("chalk")) return;
        deskManager.increase();

        this.updateChargeImage();
    }

    private updateChargeImage(): void {
        const charge = GameSystems.getInstance().deskManager.getCharge();

        this.chargeImage.setTexture(`desk-${charge}`);
    }

    private endGame(request: {
        monster: Monster;
        deathText: string;
    }): void {
        this.sound.stopAll();

        this.scene.stop();
        this.scene.stop("GameLoopScene");

        this.scene.start("DeathScene", {
            monsterId: request.monster.id,
            monsterName: request.monster.name,
            deathText: request.deathText
        });
    }

    private onShutdown(): void {
        this.eventsBus.off(
            "monster:attack",
            this.onMonsterAttack,
            this
        );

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

        this.input.keyboard?.off(
            "keydown-E",
            this.closeScene,
            this
        );

        this.holdElapsed = 0;
    }

    private closeScene(): void {
        this.eventsBus.emit("monster:special-finish", {
            monsterId: "manakova",
            actionId: "chalk_desk",
            result: { success: true }
        });
        this.eventsBus.emit("player:looking-end", {});

        this.scene.stop();
        this.scene.resume("NightScene");

        this.eventsBus.emit("player:move", {
            sceneId: "NightScene"
        });
    }
}
