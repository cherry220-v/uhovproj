import Phaser from 'phaser';
import { IEventEmitter } from '../engine/events';
import { SpecialMinigameRequest } from '../ai/behaviors/special/SpecialActionBehavior';
import { DEPTH } from '../rendering/depth';

type GameState = 'waiting' | 'active' | 'won' | 'lost';

export class DormitoryScene extends Phaser.Scene {
    private eventsBus: IEventEmitter | undefined;
    
    private readonly TICK_MS = 1000;
    private readonly SPAWN_DELAY_MS = 3000;
    private readonly MOVE_CHANCE = 0.3;

    private readonly FLASHLIGHT_DURATION = 1000;
    private readonly FLASHLIGHT_COOLDOWN = 2000;

    // 0 — дальняя точка, 1-2 — коридор, 3 — перед дверью, 4 — кабинет
    private readonly MAX_POSITION = 4;
    private readonly CATCH_POSITION = 3;

    private state: GameState = 'waiting';

    private monsterPosition = 0;
    private spawnTimer = 0;
    private tickTimer = 0;

    private flashlightActive = false;
    private flashlightCooldown = false;
    private flashlightTimer = 0;
    private cooldownTimer = 0;

    private background!: Phaser.GameObjects.Image;
    private monster!: Phaser.GameObjects.Image;

    private darkness!: Phaser.GameObjects.Rectangle;
    private flashlightBeam!: Phaser.GameObjects.Ellipse;

    private statusText!: Phaser.GameObjects.Text;
    private flashlightText!: Phaser.GameObjects.Text;

    private spaceKey!: Phaser.Input.Keyboard.Key;
    private continueText!: Phaser.GameObjects.Text;

    private request!: SpecialMinigameRequest;

    private readonly monsterPositions = [
        { x: 400, y: 245, scale: 0.15 }, // 0 — дальний конец коридора
        { x: 475, y: 280, scale: 0.25 }, // 1 — дальняя часть прохода
        { x: 425, y: 335, scale: 0.40 }, // 2 — середина коридора
        { x: 365, y: 395, scale: 0.65 }, // 3 — перед кабинетом
        { x: 280, y: 450, scale: 1.00 }, // 4 — кабинет
    ];

    constructor() {
        super('DormitoryScene');
    }
    
    preload(): void {
        this.load.image('gosha', 'assets/monsters/gosha.png');
        this.load.image('dormitory-background', 'assets/interior/d-bg.png');
    }

    create(): void {
        this.state = 'waiting';

        this.monsterPosition = 0;
        this.spawnTimer = 0;
        this.tickTimer = 0;

        this.flashlightActive = false;
        this.flashlightCooldown = false;
        this.flashlightTimer = 0;
        this.cooldownTimer = 0;

        const width = this.scale.width;
        const height = this.scale.height;
        const centerX = width / 2;
        const centerY = height / 2;

        this.background = this.add.image(0, 0, 'dormitory-background')
            .setOrigin(0, 0);

        this.monster = this.add.image(
            this.monsterPositions[0].x,
            this.monsterPositions[0].y,
            'gosha'
        )
            .setVisible(false)
            .setDepth(10);

        this.darkness = this.add.rectangle(
            0,
            0,
            this.scale.width,
            this.scale.height,
            0x000000,
            1
        )
            .setOrigin(0, 0)
            .setDepth(20);

        this.flashlightBeam = this.add.ellipse(
            this.scale.width / 2,
            this.scale.height / 2,
            450,
            250,
            0xffffff,
            0.12
        )
            .setDepth(21)
            .setVisible(false);

        this.statusText = this.add.text(
            30,
            30,
            'Гоша ещё не появился...',
            {
                fontSize: '24px',
                color: '#ffffff',
                fontFamily: 'Arial',
            }
        )
            .setVisible(false)
            .setDepth(30);


        this.flashlightText = this.add.text(
            30,
            this.scale.height - 60,
            'Фонарик: готов',
            {
                fontSize: '22px',
                color: '#ffffff',
                fontFamily: 'Arial',
            }
        )
            .setDepth(30);

        this.spaceKey = this.input.keyboard!.addKey(
            Phaser.Input.Keyboard.KeyCodes.SPACE
        );

        this.continueText = this.add.text(
            centerX,
            height * 0.82,
            " [ ВЕРНУТЬСЯ В МЕНЮ ] ",
            {
                fontFamily: "Arial",
                fontSize: "24px",
                color: "#777777"
            }
        )
        .setDepth(DEPTH.UI+10)
        .setVisible(false);

        this.continueText.setOrigin(0.5);
        this.continueText.setAlpha(0);
        this.continueText.setInteractive({ useHandCursor: true });

        this.tweens.add({
            targets: this.continueText,
            alpha: 1,
            duration: 1000,
            delay: 1800
        });

        this.continueText.on("pointerover", () => {
            this.continueText.setColor("#ff4444");
        });

        this.continueText.on("pointerout", () => {
            this.continueText.setColor("#777777");
        });

        this.continueText.on("pointerdown", () => {
            this.scene.start("MainMenu");
        });

        this.updateMonsterPosition();
        this.updateHUD();
    }

    update(_: number, delta: number): void {
        if (this.state === 'won' || this.state === 'lost') return;

        this.updateFlashlight(delta);

        if (Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
            this.activateFlashlight();
        }

        if (this.state === 'waiting') {
            this.spawnTimer += delta;

            if (this.spawnTimer >= this.SPAWN_DELAY_MS) {
                this.state = 'active';
                this.monster.setVisible(true);

                this.statusText.setText('Гоша появился!');
            }

            return;
        }

        if (this.state === 'active') {
            this.tickTimer += delta;

            if (this.tickTimer >= this.TICK_MS) {
                this.tickTimer -= this.TICK_MS;
                this.monsterTick();
            }
        }
    }

    private monsterTick(): void {
        if (this.state !== 'active') return;
        if (this.flashlightActive) return;

        if (Math.random() >= this.MOVE_CHANCE) {
            return;
        }

        this.monsterPosition++;

        this.updateMonsterPosition();
        this.updateHUD();

        if (this.monsterPosition >= this.MAX_POSITION) {
            this.lose();
        }
    }

    private updateMonsterPosition(): void {
        const pos = this.monsterPositions[this.monsterPosition];

        if (!pos) return;

        this.monster.setPosition(pos.x, pos.y);
        this.monster.setScale(pos.scale);
    }

    private activateFlashlight(): void {
        if (this.state === 'won' || this.state === 'lost') return;
        if (this.flashlightActive) return;
        if (this.flashlightCooldown) return;

        if (
            this.state === 'active' &&
            this.monsterPosition === this.CATCH_POSITION
        ) {
            this.win();
            return;
        }

        this.flashlightActive = true;
        this.flashlightCooldown = true;

        this.flashlightTimer = 0;
        this.cooldownTimer = 0;

        this.darkness.setAlpha(0.15);
        this.flashlightBeam.setVisible(true);

        this.updateHUD();
    }

    private updateFlashlight(delta: number): void {
        if (this.flashlightActive) {
            this.flashlightTimer += delta;

            if (this.flashlightTimer >= this.FLASHLIGHT_DURATION) {
                this.flashlightActive = false;

                this.darkness.setAlpha(1);
                this.flashlightBeam.setVisible(false);
            }
        }

        if (this.flashlightCooldown) {
            this.cooldownTimer += delta;

            if (this.cooldownTimer >= this.FLASHLIGHT_DURATION + this.FLASHLIGHT_COOLDOWN) {
                this.flashlightCooldown = false;
            }
        }

        this.updateFlashlightText();
    }

    private updateHUD(): void {
        if (this.state === 'waiting') {
            this.statusText.setText('Гоша приближается...');
            return;
        }

        if (this.state === 'active') {
            this.statusText.setText(
                `Гоша: ${this.monsterPosition} / ${this.CATCH_POSITION}`
            );
        }
    }

    private updateFlashlightText(): void {
        if (this.flashlightActive) {
            this.flashlightText.setText('Фонарик: светит');
            return;
        }

        if (this.flashlightCooldown) {
            const remaining = Math.max(
                0,
                (this.FLASHLIGHT_DURATION + this.FLASHLIGHT_COOLDOWN - this.cooldownTimer) / 1000
            );

            this.flashlightText.setText(
                `Фонарик: перезарядка ${remaining.toFixed(1)} сек`
            );

            return;
        }

        this.flashlightText.setText('Фонарик: готов [SPACE]');
    }

    private win(): void {
        this.state = 'won';

        this.flashlightActive = true;
        this.darkness.setAlpha(0.15);
        this.flashlightBeam.setVisible(true);

        this.statusText.setText('ГОША ПОЙМАН!');
        this.flashlightText.setText('ПОБЕДА');

        this.monster.setVisible(false);

        this.eventsBus?.emit("monster:special-finish", {
            monsterId: this.request.monsterId,
            actionId: this.request.actionId,
            result: { success: false }
        });
        this.eventsBus?.emit("player:looking-end", {});

        this.continueText.setVisible(true);
    }

    private lose(): void {
        this.state = 'lost';

        this.statusText.setText('ГОША В КАБИНЕТЕ!');
        this.flashlightText.setText('ПОРАЖЕНИЕ');
        this.darkness.setVisible(false);

        this.monster.setVisible(true);

        this.eventsBus?.emit("monster:special-finish", {
            monsterId: this.request.monsterId,
            actionId: this.request.actionId,
            result: { success: false }
        });
        this.eventsBus?.emit("player:looking-end", {});

        this.continueText.setVisible(true);
    }
}