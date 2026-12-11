import Phaser, { Game } from 'phaser';
import { MenuButton } from '../ui/MenuButton';
import { SceneKeys } from './SceneKeys';
import { GlitchManager } from '../effects/GlitchManager';

import { profile } from '../meta/profile';
import { MonsterRegistry } from '../ai/MonsterRegistry';
import { GameSystems } from '../engine/GameSystems';

const MUSIC_FADE_IN_MS = 3000;
const MUSIC_FADE_OUT_MS = 1000;
export const SCREEN_FADE_OUT_MS = 1200;

export class MainMenu extends Phaser.Scene {
    private glitchManager: GlitchManager = new GlitchManager(this);
    private music?: Phaser.Sound.WebAudioSound;
    private isFadingOut = false;
    private isStarting = false;
    private selectedNight = 1;

    private statsText!: Phaser.GameObjects.Text;
    private nightText!: Phaser.GameObjects.Text;
    private playButton!: MenuButton;
    private prevButton!: MenuButton;
    private nextButton!: MenuButton;
    private resetText!: Phaser.GameObjects.Text;
    private resetArmed = false;

    private night5 = false;
    private dtitleDext = "FIVE NIGHTS AT RKSI";
    private titleText = "FIVE NIGHTS AT RKSI"
    private themeSound = ""
    private hoverSound = "";
    private clickSound = "";

    constructor() {
        super({ key: SceneKeys.MainMenu });
    }

    preload(): void {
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

        this.load.audio('theme', ['assets/sounds/theme.ogg']);
        this.load.audio('5night_theme', ['assets/sounds/5night_theme.ogg']);
        this.load.audio('sfx_hover', 'assets/sounds/ui_hover.wav');
        this.load.audio('sfx_click', 'assets/sounds/ui_click.wav');
        this.load.audio('blood_click', 'assets/sounds/blood.mp3');
        this.load.image('menu-bg', 'assets/menu/menu-bg.png');
        this.load.image('blood-vignette', 'assets/menu/vignette.png');
        this.load.video("preload-video", "assets/menu/load.mp4");
    }

    create(): void {
        this.night5 = profile.nightsPassed >= 4;
        this.titleText =  (this.night5) ? '∞ NIGHT AT RKSI' : this.dtitleDext;
        this.themeSound = (this.night5) ? '5night_theme' : 'theme';
        this.hoverSound = (this.night5) ? 'sfx_hover' : 'sfx_hover';
        this.clickSound = (this.night5) ? 'blood_click' : 'sfx_click';
        this.music = this.sound.get(this.themeSound);
        if (!this.music)
            this.music = this.sound.add(this.themeSound, {
                loop: true,
                volume: 0.05
            }) as Phaser.Sound.WebAudioSound;

        const startMusicWithFade = (): void => {
            if (!this.music?.isPlaying)
            {
            this.music?.play();
            this.tweens.add({
                targets: this.music,
                volume: 0.5,
                duration: 3000,
                ease: 'Linear'
            });
            }
        };

        if (!this.sound.locked) {
            startMusicWithFade();
        } else {
            this.sound.once(Phaser.Sound.Events.UNLOCKED, startMusicWithFade);
        }

        let bg = this.add.image(this.scale.width / 2, this.scale.height / 2, 'menu-bg');
        bg.displayWidth = this.scale.width;
        bg.displayHeight = this.scale.height;

        const camera = this.cameras.main;
        const vignette = camera.filters.internal.addVignette(0.5, 0.5, 1.1, 0.5);
        camera.filters.internal.addBlur(0, 0.4, 0.4, 1, 0xffffff, 1);
        const { width, height } = this.scale;
        const vignetteImage = this.add.image(width / 2, height / 2, 'blood-vignette');
        const cmFilter = this.cameras.main.filters.internal.addColorMatrix();

        cmFilter.colorMatrix.grayscale(1);
        vignetteImage.setDisplaySize(width, height);
        vignetteImage.setScrollFactor(0);
        vignetteImage.setDepth(1000);
        vignetteImage.setAlpha(this.night5 ? 1 : 0.1+0.1*profile.nightsPassed);
        const title = this.add.text(
            400,
            140,
            this.titleText,
            {
                color: '#e8e8e8',
                fontSize: '40px',
                fontStyle: 'bold'
            }
        ).setOrigin(0.5);

        this.glitchManager.addTitleGlitch(title);

        this.glitchManager.addRandomTextCorruption(
            title,
            this.titleText,
            3000
        );

        this.tweens.add({
            targets: title,
            alpha: { from: 1, to: 0.89 },
            duration: 1800,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1
        });

        let subtitle = this.add.text(400, 190, 'колледж, который не отпустит', {
            color: '#ffffff',
            fontSize: '16px'
        }).setOrigin(0.5);

        this.tweens.add({
            targets: subtitle,
            alpha: { from: 0.45, to: 0.9 },
            duration: 10660,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1
        });

        this.glitchManager.addScreenGlitches();
        this.glitchManager.addCensorshipGlitch();

        this.selectedNight = profile.nightsPassed + 1;

        this.statsText = this.add.text(400, 232, '', {
            color: '#c9c05a',
            fontSize: '16px'
        }).setOrigin(0.5);

        this.prevButton = new MenuButton({
            scene: this,
            x: 235,
            y: 300,
            label: '◀',
            fontSize: '24px',
            width: 64,
            height: 48,
            hoverSound: this.hoverSound,
            clickSound: this.clickSound,
            disableAfterClick: false,
            onClick: () => this.shiftNight(-1)
        });

        this.nightText = this.add.text(400, 300, '', {
            color: '#e8e8e8',
            fontSize: '28px'
        }).setOrigin(0.5);

        this.nextButton = new MenuButton({
            scene: this,
            x: 565,
            y: 300,
            label: '▶',
            fontSize: '24px',
            width: 64,
            height: 48,
            hoverSound: this.hoverSound,
            clickSound: this.clickSound,
            disableAfterClick: false,
            onClick: () => {
                if (profile.isNightUnlocked(this.selectedNight + 1)) {
                    this.selectedNight++;
                    this.updateMenuUi();
                }
            }
        });

        this.playButton = new MenuButton({
            scene: this,
            x: 400,
            y: 300,
            label: 'Начать ночь',
            fontSize: '32px',
            textColor: '#ffffff',
            backgroundColor: 0x333333,
            width: 280,
            height: 64,
            hoverSound: this.hoverSound,
            clickSound: this.clickSound,
            fadeOutMs: SCREEN_FADE_OUT_MS,
            onFadeStart: () => this.fadeOutMusic(),
            onClick: () => {
                const start = async (night: number) => {
                    GameSystems.reset();
                    this.scene.stop("NightScene");
                    this.scene.stop("GameLoopScene");
                    this.scene.launch("GameLoopScene");
                    const systems = GameSystems.getInstance();
                    await systems.readyPromise;
                    const monsters = await MonsterRegistry.getAll();
                    this.scene.start("PreloadScene", {
                        night,
                        monsters
                    })
                }
                start(this.selectedNight);
            }
        });
        
        this.updateMenuUi();

        new MenuButton({
            scene: this,
            x: 400,
            y: 390,
            label: 'Магазин',
            fontSize: '32px',
            textColor: '#ffffff',
            backgroundColor: 0x333333,
            width: 280,
            height: 64,
            hoverSound: this.hoverSound,
            clickSound: this.clickSound,
            fadeOutMs: SCREEN_FADE_OUT_MS,
            onClick: () => this.scene.start(SceneKeys.ShopScene)
        });

        new MenuButton({
            scene: this,
            x: 100,
            y: 480,
            label: 'Сбросить прогресс',
            fontSize: '10px',
            textColor: '#ffffff',
            backgroundColor: 0x333333,
            width: 120,
            height: 44,
            hoverSound: this.hoverSound,
            clickSound: this.clickSound,
            fadeOutMs: SCREEN_FADE_OUT_MS,
            onClick: () => this.resetProgress()
        });
    }

    update(delta: number) {
        if (Math.random() > 0.9997 && this.night5)
            this.sound.add("manakova_poshalko").play();
    }

    private shiftNight(delta: number): void {
        const nextNight = this.selectedNight + delta;

        if (!profile.isNightUnlocked(nextNight)) return;

        this.selectedNight = nextNight;
        this.updateMenuUi();
    }
    private resetProgress(): void {
        profile.reset();

        this.scene.restart();
    }
    private updateMenuUi(): void {
        const maxNight = profile.nightsPassed + 1;

        this.statsText.setText(
            `Монеты: ${profile.money} · Пройдено ночей: ${profile.nightsPassed}`
        );
        this.nightText.setText(`Ночь ${this.selectedNight}`);
        this.playButton.setText(`Начать ночь ${this.selectedNight}`);

        this.prevButton.setAlpha(this.selectedNight > 1 ? 1 : 0.35);
        this.nextButton.setAlpha(this.selectedNight < maxNight ? 1 : 0.35);
        this.prevButton.setActive(this.selectedNight > 1 ? true : false);
        this.prevButton.setActive(this.selectedNight > maxNight ? true : false);
    }

    private fadeOutMusic(): void {
        this.isFadingOut = true;
        if (!this.music) return;

        this.tweens.killTweensOf(this.music);
        this.tweens.add({
            targets: this.music,
            volume: 0,
            duration: MUSIC_FADE_OUT_MS,
            ease: 'Linear',
            onComplete: () => {
                this.music?.stop();
                this.music?.destroy();
                this.music = undefined;
            }
        });
    }
}
