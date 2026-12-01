import Phaser from 'phaser';
import { IEventEmitter } from '../engine/events';
import { DEPTH } from '../rendering/depth';
import { GlitchManager } from '../effects/GlitchManager';

type Choice = 0 | 1 | 2;

function randomChoice<T>(items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  const index = Math.floor(Math.random() * items.length);
  return items[index];
}

export class RPSScene extends Phaser.Scene {
    private eventsBus!: IEventEmitter;
    private glitchManager!: GlitchManager;
    private readonly MAX_SCORE = 3;
    private readonly SHAKE_DELAY = 150;

    private playerScore = 0;
    private opponentScore = 0;

    private busy = false;
    private finished = false;

    private resultText!: Phaser.GameObjects.Text;
    private scoreText!: Phaser.GameObjects.Text;
    private titleText!: Phaser.GameObjects.Text;
    private continueText!: Phaser.GameObjects.Text;

    private art!: Phaser.GameObjects.Image;
    private playerHand!: Phaser.GameObjects.Image;
    private opponentHand!: Phaser.GameObjects.Image;

    private buttons: Phaser.GameObjects.Container[] = [];

    private readonly choices = ['Камень', 'Бумага', 'Ножницы'];

    private readonly playerTextures = [
        'rps-a-3', // Камень
        'rps-a-2', // Бумага
        'rps-a-1', // Ножницы
    ];

    private readonly opponentTextures = [
        'rps-r-3', // Камень
        'rps-r-2', // Бумага
        'rps-r-1', // Ножницы
    ];

    private readonly shakeFrames = [
        'rps-h-1',
        'rps-h-2',
        'rps-h-3',
        'rps-h-4',
        'rps-h-5',
        'rps-h-6',
    ];

    constructor() {
        super({ key: 'RPSScene' });
    }

    preload(): void {
        const path = 'assets/rps/';

        this.load.audio('rps_ambient', 'assets/sounds/rps_ambient.mp3');

        this.load.image('rps-base', path + 'Plaing_su_e_fa.webp');
        this.load.image('rps-rock', path + 'rock.png');
        this.load.image('rps-scissors', path + 'scissors.png');
        this.load.image('rps-paper', path + 'paper.png');

        this.load.image("blood-splash-1", "assets/interior/blood1.webp");
        this.load.image("blood-splash-2", "assets/interior/blood2.webp");
        this.load.image("blood-splash-3", "assets/interior/blood3.webp");
        this.load.audio("blood-splash-sfx", "assets/sounds/blood.mp3");

        this.load.image('rps-a-1', path + 'Suefa_A_01.webp');
        this.load.image('rps-a-2', path + 'Suefa_A_02.webp');
        this.load.image('rps-a-3', path + 'Suefa_A_03.webp');

        this.load.image('rps-r-1', path + 'Suefa_R_01.webp');
        this.load.image('rps-r-2', path + 'Suefa_R_02.webp');
        this.load.image('rps-r-3', path + 'Suefa_R_03.webp');

        this.load.image('rps-h-1', path + 'Suefa_H_01.webp');
        this.load.image('rps-h-2', path + 'Suefa_H_02.webp');
        this.load.image('rps-h-3', path + 'Suefa_H_03.webp');
        this.load.image('rps-h-4', path + 'Suefa_H_04.webp');
        this.load.image('rps-h-5', path + 'Suefa_H_05.webp');
        this.load.image('rps-h-6', path + 'Suefa_H_06.webp');
    }

    init(data: {eventsBus: IEventEmitter}) {
        this.eventsBus = data.eventsBus;
    }

    create(): void {
        const { width, height } = this.scale;
        const centerX = width / 2;
        const centerY = height / 2;
        this.sound.add('rps_ambient').play({loop: true});

        this.glitchManager = new GlitchManager(this);

        this.cameras.main.setBackgroundColor('#111111');

        this.titleText = this.add.text(
            width / 2,
            35,
            'ВыИграй иЛи УМрИ',
            {
                fontSize: '28px',
                color: '#ffffff',
                fontFamily: 'Arial',
                fontStyle: 'bold',
            }
        ).setOrigin(0.5);
        this.glitchManager.addRandomTextCorruption(this.titleText, 'ВыИграй иЛи УМрИ');
        this.glitchManager.addCensorshipGlitch();

        this.scoreText = this.add.text(
            width / 2,
            85,
            '',
            {
                fontSize: '24px',
                color: '#ffffff',
                fontFamily: 'Arial',
            }
        ).setOrigin(0.5);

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
        .setDepth(DEPTH.UI+102)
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
            this.sound.stopAll();
            this.scene.stop();
            this.scene.start("MainMenu");
        });

        this.art = this.add.image(width / 2, height / 2, 'rps-base')
            .setDisplaySize(width, height * 0.65);

        this.opponentHand = this.add.image(width / 2, height / 2, 'rps-r-3')
            .setDisplaySize(width, height * 0.65)
            .setVisible(false);

        this.playerHand = this.add.image(width / 2, height / 2, 'rps-a-3')
            .setDisplaySize(width, height * 0.65)
            .setVisible(false);

        this.resultText = this.add.text(
            width / 2,
            height * 0.69,
            'Выберите ход',
            {
                fontSize: '24px',
                color: '#ffffff',
                fontFamily: 'Arial',
                align: 'center',
            }
        )
        .setDepth(DEPTH.UI+2)
        .setOrigin(0.5);

        this.createButtons();

        this.updateScore();
    }

    private createButtons(): void {
        const { width, height } = this.scale;
        const btnIds: string[] = ["rps-rock", "rps-paper", "rps-scissors"];

        const buttonWidth = 130;
        const buttonHeight = 130;
        const gap = 20;

        const totalWidth = buttonWidth * 3 + gap * 2;
        const startX = (width - totalWidth) / 2 + buttonWidth / 2;
        
        for (let i = 0; i < 3; i++) {
            const x = startX + i * (buttonWidth + gap);
            const y = height - 90;

            const button = this.add.container(x, y);

            const bg = this.add.image(
                0,
                0,
                btnIds[i]
            )
            .setDisplaySize(buttonWidth, buttonHeight);

            button.add([bg]);

            bg.setInteractive({ useHandCursor: true });

            bg.on('pointerover', () => {
                if (!this.busy && !this.finished) {
                }
            });

            bg.on('pointerout', () => {
            });

            bg.on('pointerdown', () => {
                if (this.busy || this.finished) return;

                this.startRound(i as Choice);
            });

            this.buttons.push(button);
        }
    }

    private playBloodSplash(): void {
        const blood = this.add.image(
            this.scale.width / 2,
            this.scale.height / 2,
            "blood-splash-"+randomChoice(["1", "2", "3"])
        );

        blood
            .setDepth(9999)
            .setAlpha(0)
            .setScale(0.5)
            .setRotation(Phaser.Math.FloatBetween(-0.3, 0.3))
            .setTint(0xff0000);

        this.sound.play("blood-splash-sfx", {
            volume: 0.8
        });

        this.tweens.add({
            targets: blood,
            alpha: 1,
            scale: 1.2,
            duration: 100,
            ease: "Back.easeOut",
            onComplete: () => {
                this.tweens.add({
                    targets: blood,
                    alpha: 0,
                    scale: 1.4,
                    duration: 450,
                    ease: "Sine.easeIn",
                    onComplete: () => blood.destroy()
                });
            }
        });
    }

    private startRound(playerChoice: Choice): void {
        this.busy = true;
        this.setButtonsEnabled(true);

        this.playerHand.setVisible(false);
        this.opponentHand.setVisible(false);

        this.playerHand.setTexture('rps-base');
        this.opponentHand.setTexture('rps-base');

        this.art.setTexture('rps-base');

        const opponentChoice = Phaser.Math.Between(0, 2) as Choice;

        this.playShakeAnimation(() => {
            this.showResult(playerChoice, opponentChoice);
        });
    }

    private playShakeAnimation(callback: () => void): void {
        let frame = 0;
        this.art.setVisible(true);
        
        const playNextFrame = (): void => {
            if (frame >= this.shakeFrames.length) {
                callback();
                return;
            }

            this.art.setTexture(this.shakeFrames[frame]);
            frame++;

            this.time.delayedCall(this.SHAKE_DELAY, playNextFrame);
        };

        playNextFrame();
    }

    private showResult(
        playerChoice: Choice,
        opponentChoice: Choice
    ): void {
        this.art.setTexture('rps-base');
        this.art.setVisible(false);

        this.playerHand.setTexture(this.playerTextures[playerChoice]);
        this.opponentHand.setTexture(this.opponentTextures[opponentChoice]);

        this.playerHand.setVisible(true);
        this.opponentHand.setVisible(true);

        const result = this.getWinner(playerChoice, opponentChoice);

        if (result === 1) {
            this.playerScore++;
            this.resultText.setText(
                `Вы победили!\nВы: ${this.choices[playerChoice]} | Противник: ${this.choices[opponentChoice]}`
            );
        } else if (result === -1) {
            this.opponentScore++;
            this.playBloodSplash();
            this.resultText.setText(
                `Вы проиграли!\nВы: ${this.choices[playerChoice]} | Противник: ${this.choices[opponentChoice]}`
            );
        } else {
            this.resultText.setText(
                `Ничья!\nВы: ${this.choices[playerChoice]} | Противник: ${this.choices[opponentChoice]}`
            );
        }

        this.updateScore();

        if (
            this.playerScore >= this.MAX_SCORE ||
            this.opponentScore >= this.MAX_SCORE
        ) {
            this.finishGame();
            return;
        }

        this.busy = false;
        this.setButtonsEnabled(true);
    }

    private getWinner(
        player: Choice,
        opponent: Choice
    ): number {
        if (player === opponent) return 0;

        if (
            (player === 0 && opponent === 2) ||
            (player === 1 && opponent === 0) ||
            (player === 2 && opponent === 1)
        ) {
            return 1;
        }

        return -1;
    }

    private updateScore(): void {
        this.scoreText.setText(
            `Вы ${this.playerScore} : ${this.opponentScore} Противник`
        );
    }

    private finishGame(): void {
        this.finished = true;
        this.busy = false;

        this.setButtonsEnabled(false);
        this.buttons.forEach(btn => {btn.setVisible(false);})
        this.continueText.setVisible(true);

        if (this.playerScore >= this.MAX_SCORE) {
            if (Math.random() > 0.5)
                this.eventsBus?.emit("player:item-gotf", {itemid: "pass_skip"});
            this.resultText.setText('Вы выиграли');
        } else {
            this.resultText.setText('Вы проиграли');
        }
    }

    private addRestartButton(): void {
        const { width, height } = this.scale;

        const button = this.add.container(width / 2, height - 30);

        const bg = this.add.rectangle(
            0,
            0,
            240,
            50,
            0x444444
        );

        bg.setStrokeStyle(2, 0xffffff);

        const text = this.add.text(
            0,
            0,
            'Заново',
            {
                fontSize: '22px',
                color: '#ffffff',
                fontFamily: 'Arial',
            }
        ).setOrigin(0.5);

        button.add([bg, text]);

        bg.setInteractive({ useHandCursor: true });

        bg.on('pointerdown', () => {
            this.finished = false;
            this.playerScore = 0;
            this.opponentScore = 0;
            this.setButtonsEnabled(true);
            this.scene.restart();
        });
    }

    private setButtonsEnabled(enabled: boolean): void {
        for (const button of this.buttons) {
            button.each((child: Phaser.GameObjects.GameObject) => {
                if (child instanceof Phaser.GameObjects.Rectangle) {
                    if (enabled) {
                        child.setInteractive({ useHandCursor: true });
                    } else {
                        child.disableInteractive();
                    }
                }
            });
        }
    }
}