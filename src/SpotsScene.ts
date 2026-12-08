import Phaser from "phaser";

<<<<<<< Updated upstream
const CAMERA_ID = "1f.1s.1";
const CAMERA_IMAGE = "assets/rooms/1/1f.1s.1.jpg";
=======
const CAMERA_ID = "1f.c.1";
const CAMERA_IMAGE = `assets/rooms/${CAMERA_ID[0]}/${CAMERA_ID}.jpg`;
>>>>>>> Stashed changes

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
    private spotGraphics!: Phaser.GameObjects.Graphics;

    private scaleFactor = 1;
    private offsetX = 0;
    private offsetY = 0;

    constructor() {
        super({ key: "TestCameraScene" });
    }

    preload(): void {
        this.load.image("test-camera", CAMERA_IMAGE);

        for (const asset of getLayerAssets()) {
            this.load.image(
                asset.key,
                `assets/rooms/${asset.floor}/layers/${asset.file}.png`
            );
        }
        this.load.on("loaderror", (file: Phaser.Loader.File) => {
            console.error("Не удалось загрузить:", file.key, file.src);
        });

        this.load.on("filecomplete", (key: string) => {
            console.log("Загружено:", key);
        });
    }

    create(): void {
        this.calculateTransform();

        const t = this.textures.get("test-camera").get()

        this.cameraImage = this.add.image(
            this.offsetX,
            this.offsetY,
            "test-camera"
        )
            .setScrollFactor(0)
            .setOrigin(0, 0)
            .setDisplaySize(
        t.width * this.scaleFactor,
        t.height * this.scaleFactor
            );

        this.addLayers();
        this.addSpots();

        this.scale.on("resize", this.handleResize, this);
    }

    private calculateTransform(): void {
        const width = this.scale.width;
        const height = this.scale.height;
        const t = this.textures.get("test-camera").get()

        this.scaleFactor = Math.max(
            width / t.width,
            height / t.height
        );

        this.offsetX = (width - t.width * this.scaleFactor) / 2;
        this.offsetY = (height - t.height * this.scaleFactor) / 2;
    }

    private addLayers(): void {
        const config = getLayersConfig(CAMERA_ID);

        if (!config) {
            console.error(`Нет конфига камеры: ${CAMERA_ID}`);
            return;
        }

        for (const [layerId, depth] of Object.entries(config.layers)) {
            if (!this.textures.exists(layerId)) {
                console.error(`Нет текстуры слоя: ${layerId}`);
                continue;
            }
        const t = this.textures.get("test-camera").get()

            const layer = this.add.image(
                this.offsetX,
                this.offsetY,
                layerId
            )
                .setOrigin(0)
                .setDisplaySize(
                    t.width * this.scaleFactor,
                    t.height * this.scaleFactor
                )
                .setDepth(depth);

            this.layerImages.push(layer);
            this.addLayerOutline(layer);
        }
    }

    private addLayerOutline(layer: Phaser.GameObjects.Image): void {
        const outline = this.add.graphics()
            .setDepth(layer.depth + 1);

        outline.lineStyle(2, 0x00ff00, 1);
        outline.strokeRect(
            layer.x,
            layer.y,
            layer.displayWidth,
            layer.displayHeight
        );
    }

private addSpots(): void {
    this.spotGraphics?.destroy();

    this.spotGraphics = this.add.graphics()
        .setScrollFactor(0)
        .setDepth(1000);

    const config = getLayersConfig(CAMERA_ID);

    if (!config) {
        console.error("Не найден конфиг камеры:", CAMERA_ID);
        return;
    }

    for (const [spotId, position] of Object.entries(config.spots ?? {})) {
        const [x, y] = position;

        const screenX = this.offsetX + x * this.scaleFactor;
        const screenY = this.offsetY + y * this.scaleFactor;

        this.spotGraphics.fillStyle(0xff0000, 1);
        this.spotGraphics.fillCircle(screenX, screenY, 10);

        this.spotGraphics.lineStyle(3, 0xffffff, 1);
        this.spotGraphics.strokeCircle(screenX, screenY, 10);

        const label = this.add.text(
            screenX + 15,
            screenY - 10,
            spotId,
            {
                fontSize: "18px",
                color: "#ffffff",
                backgroundColor: "#000000",
                padding: { x: 4, y: 2 },
            }
        )
            .setScrollFactor(0)
            .setDepth(1001);

    }

    console.log("Rendered spots:", Object.keys(config.spots));
}

    private handleResize(): void {
        this.calculateTransform();
        const t = this.textures.get("test-camera").get()

        const width = t.width * this.scaleFactor;
        const height = t.height * this.scaleFactor;

        this.cameraImage
            .setPosition(this.offsetX, this.offsetY)
            .setDisplaySize(width, height);

        for (const layer of this.layerImages) {
            layer
                .setPosition(this.offsetX, this.offsetY)
                .setDisplaySize(width, height);
        }

        this.addSpots();
    }
}