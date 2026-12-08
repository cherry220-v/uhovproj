import Phaser from "phaser";
import { Monster } from "./ai/Monster";
import { GameSystems } from "./engine/GameSystems";
import { RoomGraph } from "./engine/RoomConfig";

const CAMERA_ID = "2f.1s.1";
const CAMERA_IMAGE = `assets/rooms/${CAMERA_ID[0]}/${CAMERA_ID}.jpg`;

const MONSTER_WIDTH_RATIO = 0.1
const MONSTER_HEIGHT_RATIO = 0.68

export interface CameraLayersConfig {
    layers: Record<string, number>;
    spots: Record<string, number[]>;
}

const rawConfigs = import.meta.glob<CameraLayersConfig>(
    "../data/layers/**/*.json",
    {
        eager: true,
        import: "default",
    }
);

const configs = new Map<string, CameraLayersConfig>();

for (const [path, config] of Object.entries(rawConfigs)) {
    const cameraId = path.split("/").pop()?.replace(/\.json$/, "");

    if (cameraId && config?.spots) {
        configs.set(cameraId, config);
    }
}

export function getLayersConfig(
    cameraId: string
): CameraLayersConfig | undefined {
    return configs.get(cameraId);
}

export function getSpotPosition(
    cameraId: string,
    spotName?: string | null
): { x: number; y: number } | undefined {
    const entries = Object.entries(configs.get(cameraId)?.spots ?? {});

    if (entries.length === 0) return undefined;

    const named = spotName
        ? entries.find(([id]) => id === spotName)
        : undefined;

    const [, position] = named ?? entries[0];

    return { x: position[0], y: position[1] };
}

export interface LayerAsset {
    key: string;
    floor: number;
    file: string;
}

export function getLayerAssets(): LayerAsset[] {
    const assets: LayerAsset[] = [];

    for (const [cameraId, config] of configs) {
        const floor = Number(cameraId.match(/^(\d+)f/)?.[1]);

        if (!floor) continue;

        for (const key of Object.keys(config.layers ?? {})) {
            assets.push({ key, floor, file: key });
        }
    }

    return assets;
}


export class TestCameraScene extends Phaser.Scene {
    private cameraImage!: Phaser.GameObjects.Image;
    private layerImages: Phaser.GameObjects.Image[] = [];
    private layerOutlines: Phaser.GameObjects.Graphics[] = [];
    private spotGraphics!: Phaser.GameObjects.Graphics;
    private spotLabels: Phaser.GameObjects.Text[] = [];

    private monsters: Monster[] = [];
    private monsterIndex = 0;

    private monsterPrevButton!: Phaser.GameObjects.Text;
    private monsterNextButton!: Phaser.GameObjects.Text;
    private monsterNameText!: Phaser.GameObjects.Text;

    private monsterSprite?: Phaser.GameObjects.Image;
    private selectedMonster?: Monster;
    private monsterEnabled = true;
    private monsterButtonBg!: Phaser.GameObjects.Rectangle;
    private monsterButtonText!: Phaser.GameObjects.Text;

    private spotIds: string[] = [];
    private spotIndex = 0;
    private changeSpotButton!: Phaser.GameObjects.Text;

    private scaleFactor = 1;
    private offsetX = 0;
    private offsetY = 0;

    private graph!: RoomGraph;

    constructor() {
        super({ key: "SpotsScene" });
    }

    async init() {
        this.graph = GameSystems.getInstance().roomGraph;
        this.monsters = GameSystems.getInstance().monsterManager.getAll();
    }

    preload(): void {
        // this.load.image("test-camera", CAMERA_IMAGE);

        for (const asset of this.graph.getLayerAssets()) {
            if (this.textures.exists(asset.key)) continue;
            this.load.image(
                asset.key,
                `assets/rooms/${asset.floor}/layers/${asset.file}.png`
            );
        }

        const monsters = GameSystems.getInstance().monsterManager.getAll();
        for (const monster of monsters) {
            const texture = `monster_${monster.id}`;
            if (!this.textures.exists(texture)) {
                this.load.image(texture, `assets/monsters/${monster.id}.png`);
            }
        }

        this.load.on("loaderror", (file: Phaser.Loader.File) => {
            console.error("Не удалось загрузить:", file.key, file.src);
        });
    }

    create(): void {
        this.selectedMonster = GameSystems.getInstance().monsterManager.getAll()[0];
        this.calculateTransform();

        const texture = this.textures.get(CAMERA_ID).get();
        this.cameraImage = this.add.image(this.offsetX, this.offsetY, CAMERA_ID)
            .setScrollFactor(0)
            .setOrigin(0)
            .setDisplaySize(
                texture.width * this.scaleFactor,
                texture.height * this.scaleFactor
            );
        const spots = this.graph.getCamera(CAMERA_ID)?.spots ?? {};

        this.spotIds = Object.keys(spots);
        this.spotIndex = 0;

        this.createChangeSpotButton();
        this.addLayers();
        this.addSpots();
        this.createMonsterSelector();
        this.createMonsterButton();
        this.createMonsterPreview();
        this.syncMonsterPreview();

        this.scale.on("resize", this.handleResize, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
    }

    private createChangeSpotButton(): void {
        this.changeSpotButton = this.add.text(420, 20, "Change Spot", {
            fontSize: "16px",
            color: "#ffffff",
            backgroundColor: "#333333",
            padding: { x: 8, y: 6 }
        })
            .setScrollFactor(0)
            .setDepth(2001)
            .setInteractive({ useHandCursor: true });

        this.changeSpotButton.on("pointerdown", () => {
            this.changeSpot();
        });
    }
    private changeSpot(): void {
        if (this.spotIds.length === 0) return;

        this.spotIndex = (this.spotIndex + 1) % this.spotIds.length;

        this.syncMonsterPreview();
        this.updateSpotLabel();
    }

    private updateSpotLabel(): void {
        const spotId = this.spotIds[this.spotIndex];
        this.changeSpotButton?.setText(`Change Spot: ${spotId}`);
    }
    private calculateTransform(): void {
        const width = this.scale.width;
        const height = this.scale.height;
        const texture = this.textures.get(CAMERA_ID).get();

        this.scaleFactor = Math.max(width / texture.width, height / texture.height);
        this.offsetX = (width - texture.width * this.scaleFactor) / 2;
        this.offsetY = (height - texture.height * this.scaleFactor) / 2;
    }

    private addLayers(): void {
        const config = this.graph.getCamera(CAMERA_ID);
        if (!config) {
            console.error(`Нет конфига камеры: ${CAMERA_ID}`);
            return;
        }

        const texture = this.textures.get(CAMERA_ID).get();
        const width = texture.width * this.scaleFactor;
        const height = texture.height * this.scaleFactor;

        for (const [layerId, depth] of Object.entries(config.layers ?? {})) {
            if (!this.textures.exists(layerId)) {
                console.error(`Нет текстуры слоя: ${layerId}`);
                continue;
            }

            const layer = this.add.image(this.offsetX, this.offsetY, layerId)
                .setOrigin(0)
                .setScrollFactor(0)
                .setDisplaySize(width, height)
                .setDepth(depth);
            this.layerImages.push(layer);

            const outline = this.add.graphics().setScrollFactor(0).setDepth(depth + 1);
            outline.lineStyle(2, 0x00ff00, 1);
            outline.strokeRect(this.offsetX, this.offsetY, width, height);
            this.layerOutlines.push(outline);
        }
    }

    private addSpots(): void {
        this.spotGraphics?.destroy();
        for (const label of this.spotLabels) label.destroy();
        this.spotLabels = [];

        this.spotGraphics = this.add.graphics()
            .setScrollFactor(0)
            .setDepth(1000);

        const config = this.graph.getCamera(CAMERA_ID);
        if (!config) {
            console.error("Не найден конфиг камеры:", CAMERA_ID);
            return;
        }

        for (const [spotId, spot] of Object.entries(config.spots ?? {})) {
            const screenX = this.offsetX + spot.x * this.scaleFactor;
            const screenY = this.offsetY + spot.y * this.scaleFactor;

            this.spotGraphics.fillStyle(0xff0000, 1);
            this.spotGraphics.fillCircle(screenX, screenY, 8);
            this.spotGraphics.lineStyle(2, 0xffffff, 1);
            this.spotGraphics.strokeCircle(screenX, screenY, 8);

            const label = this.add.text(screenX + 13, screenY - 10, spotId, {
                fontSize: "16px",
                color: "#ffffff",
                backgroundColor: "#000000",
                padding: { x: 4, y: 2 },
            }).setScrollFactor(0).setDepth(1001);
            this.spotLabels.push(label);
        }
    }
    private createMonsterSelector(): void {
        this.monsterPrevButton = this.add.text(215, 20, "‹", {
            fontSize: "24px",
            color: "#ffffff",
            backgroundColor: "#333333",
            padding: { x: 8, y: 2 }
        })
            .setScrollFactor(0)
            .setDepth(2001)
            .setInteractive({ useHandCursor: true });

        this.monsterNextButton = this.add.text(365, 20, "›", {
            fontSize: "24px",
            color: "#ffffff",
            backgroundColor: "#333333",
            padding: { x: 8, y: 2 }
        })
            .setScrollFactor(0)
            .setDepth(2001)
            .setInteractive({ useHandCursor: true });

        this.monsterNameText = this.add.text(255, 24, "", {
            fontSize: "14px",
            color: "#ffffff"
        })
            .setScrollFactor(0)
            .setDepth(2001);

        this.monsterPrevButton.on("pointerdown", () => {
            this.selectMonster(-1);
        });

        this.monsterNextButton.on("pointerdown", () => {
            this.selectMonster(1);
        });

        this.updateMonsterSelector();
    }

    private selectMonster(direction: number): void {
        if (this.monsters.length === 0) return;

        this.monsterIndex =
            (this.monsterIndex + direction + this.monsters.length)
            % this.monsters.length;

        this.selectedMonster = this.monsters[this.monsterIndex];

        this.updateMonsterSelector();

        const texture = `monster_${this.selectedMonster.id}`;

        if (this.monsterSprite && this.textures.exists(texture)) {
            this.monsterSprite.setTexture(texture);
        }

        this.syncMonsterPreview();
    }

    private updateMonsterSelector(): void {
        if (!this.selectedMonster) {
            this.monsterNameText?.setText("No monsters");
            return;
        }

        this.monsterNameText?.setText(
            this.selectedMonster.name || this.selectedMonster.id
        );
    }
    private createMonsterButton(): void {
        this.monsterButtonBg = this.add.rectangle(12, 12, 190, 38, 0x171717, 0.92)
            .setOrigin(0)
            .setScrollFactor(0)
            .setDepth(2000)
            .setStrokeStyle(2, 0xffffff)
            .setInteractive({ useHandCursor: true });

        this.monsterButtonText = this.add.text(22, 21, "Monster: OFF", {
            fontSize: "16px",
            color: "#ffffff",
        }).setScrollFactor(0).setDepth(2001);

        this.monsterButtonBg.on("pointerdown", () => {
            this.monsterEnabled = !this.monsterEnabled;
            this.syncMonsterPreview();
        });
    }

    private createMonsterPreview(): void {
        if (!this.selectedMonster) {
            console.warn("Нет монстров для тестового отображения");
            this.monsterButtonBg.disableInteractive();
            this.monsterButtonText.setText("Monster: unavailable");
            return;
        }

        const texture = `monster_${this.selectedMonster.id}`;
        if (!this.textures.exists(texture)) {
            console.error(`Нет текстуры монстра: ${texture}`);
            return;
        }

        this.monsterSprite = this.add.image(0, 0, texture)
            .setOrigin(0.5, 1)
            .setScrollFactor(0)
            .setDepth(1500)
            .setVisible(this.monsterEnabled);
    }

    private syncMonsterPreview(): void {
        this.monsterButtonText?.setText(`Monster: ${this.monsterEnabled ? "ON" : "OFF"}`);
        this.monsterButtonBg?.setFillStyle(this.monsterEnabled ? 0x245c2a : 0x171717, 0.95);

        if (!this.monsterSprite || !this.selectedMonster) return;

        const spot = Object.values(this.graph.getCamera(CAMERA_ID)?.spots ?? {})[this.spotIndex];
        if (!spot) {
            this.monsterSprite.setVisible(false);
            console.warn(`У камеры ${CAMERA_ID} нет spots`);
            return;
        }

        const texture = this.textures.get(CAMERA_ID).get();
        const width = Math.round(
            texture.width * MONSTER_WIDTH_RATIO * this.scaleFactor * (spot.width ?? 1)
        );
        const height = Math.round(
            texture.height * MONSTER_HEIGHT_RATIO * this.scaleFactor * (spot.height ?? 1)
        );

        this.monsterSprite
            .setDisplaySize(width, height)
            .setPosition(
                this.offsetX + spot.x * this.scaleFactor,
                this.offsetY + spot.y * this.scaleFactor
            )
            .setVisible(this.monsterEnabled);
    }

    private handleResize(): void {
        this.calculateTransform();
        const texture = this.textures.get(CAMERA_ID).get();
        const width = texture.width * this.scaleFactor;
        const height = texture.height * this.scaleFactor;

        this.cameraImage
            .setPosition(this.offsetX, this.offsetY)
            .setDisplaySize(width, height);

        for (const layer of this.layerImages) {
            layer.setPosition(this.offsetX, this.offsetY).setDisplaySize(width, height);
        }

        for (const outline of this.layerOutlines) {
            outline.clear();
            outline.lineStyle(2, 0x00ff00, 1);
            outline.strokeRect(this.offsetX, this.offsetY, width, height);
        }

        this.addSpots();
        this.syncMonsterPreview();
    }

    private onShutdown(): void {
        this.scale.off("resize", this.handleResize, this);
        this.monsterButtonBg?.off("pointerdown");
    }
}
