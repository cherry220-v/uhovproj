import Phaser from 'phaser';
import { DEPTH } from './depth';
import type { IEventEmitter } from '../engine/events';
import { Player } from '../engine/Player';

export interface RoomSize {
    width: number;
    height: number;
}

export interface RoomSpot {
    id: string;
    x: number;
    y: number;
    depth?: number;
}

export interface RoomSpotsData {
    id: string;
    spots: RoomSpot[];
}

export interface RoomViewOptions {
    scene: Phaser.Scene;
    bus: IEventEmitter;
    player: Player;
    roomId: string;
    backgroundKey: string;
    backgroundSize: RoomSize;
    spots: RoomSpotsData;
}

const PAN_MS = 450;

const ROOM_SIZE = { width: 1600, height: 702 };
type RoomLayers = "none" | "classroom-computer" | "classroom-desk" | "classroom-door";
const RoomLayersCoords: Record<string, {fx: number, fy: number, zoom: number, activeLayers: string[]}> = {
    "none": { fx: 0.45, fy: 0.5, zoom: 1, activeLayers: [] },
    "classroom-computer": { fx: 0.46, fy: 0.62, zoom: 1.8, activeLayers: ["classroom-computer", "burn", "monster", "chalk", "hair", "chatgpt", "coca_tea", "pass_skip", "koshkina"] },
    "classroom-desk": { fx: 0.27, fy: 0.3, zoom: 1.3, activeLayers: ["classroom-desk"] },
    "classroom-door": { fx: 0.74, fy: 0.38, zoom: 1.4, activeLayers: ["classroom-door"] },

} as const;

export class RoomView {
    public readonly roomId: string;
    private player: Player;

    private readonly scene: Phaser.Scene;
    private readonly bus: IEventEmitter;

    private readonly bgLayer: Phaser.GameObjects.Layer;
    private readonly monsterLayer: Phaser.GameObjects.Layer;
    private readonly fgLayer: Phaser.GameObjects.Layer;
    public readonly uiLayer: Phaser.GameObjects.Layer;
    private readonly backgroundKey?: string;

    public energyBar!: Phaser.GameObjects.Graphics;
    public energyText!: Phaser.GameObjects.Text;

    private readonly spots: Map<string, RoomSpot> = new Map();

    private readonly monsterView: Phaser.GameObjects.Rectangle;

    private readonly camView = { x: 0, y: 0, zoom: 1 };

    public activeLayer: RoomLayers = "none";
    private layersInteractive = true;

    private hotkeysEnabled: boolean = false;

    public roomLayers: Record<string, Phaser.GameObjects.Image> = {};
    public onLayerClick: Record<string, () => void> = {};
    private onRoomLayerTexture = (data: {
        layerId: string;
    }): void => {
        if (!this.player.hasItem("chalk"))
            this.setLayerTexture("chalk", "chalk-none");
    };
    private onDeskKey = () => this.lookAt("classroom-desk");
    private onDoorKey = () => this.lookAt("classroom-door");
    private onComputerKey = () => this.lookAt("classroom-computer");
    private onNightTick = (payload: {time: string}) => this.drawEnergy(this.player.energy.current, this.player.energy.max);
    private onLookingEnd = () => {
        this.activeLayer = "none";

        this.setLayersInteractive(false);
        this.moveView(RoomLayersCoords["none"]);

        this.enableHotkeys();
    };

    constructor(options: RoomViewOptions) {
        this.scene = options.scene;
        this.bus = options.bus;
        this.roomId = options.roomId;
        this.backgroundKey = options.backgroundKey;
        this.player = options.player;
        const width = this.scene.scale.width;
        const height = this.scene.scale.height;

        this.bus.on("player:looking-end", this.onLookingEnd,
            this
        );
        this.bus.on(
            "roomview:set-layer-texture",
            this.onRoomLayerTexture
        );
        this.bus.on("night:tick", this.onNightTick);

        for (const spot of options.spots.spots) {
            this.spots.set(spot.id, spot);
        }

        this.bgLayer = this.scene.add.layer().setDepth(DEPTH.ROOM_BG);
        this.monsterLayer = this.scene.add.layer().setDepth(DEPTH.MONSTER);
        this.fgLayer = this.scene.add.layer().setDepth(DEPTH.FOREGROUND);
        this.uiLayer = this.scene.add.layer().setDepth(DEPTH.FOREGROUND+1000);

        this.energyBar = this.scene.add.graphics()
            .setScrollFactor(0)
            .setDepth(DEPTH.UI+90);

        this.energyText = this.scene.add.text(
            154,
            height - 48,
            "",
            {
                fontSize: "16px",
                color: "#ffffff",
                fontFamily: "Arial"
            }
        )
            .setOrigin(1, 1)
            .setScrollFactor(0)
            .setDepth(DEPTH.UI+9);
        
        this.uiLayer.add([
            this.energyBar,
            this.energyText
        ]);

        this.buildBackground();
        this.buildFurniture();

        this.monsterView = this.scene.add
            .rectangle(0, 0, 70, 140, 0xc03a3a)
            .setOrigin(0.5, 1)
            .setVisible(false);
        this.monsterLayer.add(this.monsterView);

        const cam = this.scene.cameras.main;
        cam.setBounds(0, 0, ROOM_SIZE.width, ROOM_SIZE.height);

        const def = RoomLayersCoords["none"];
        this.camView.x = def.fx * ROOM_SIZE.width;
        this.camView.y = def.fy * ROOM_SIZE.height;
        this.camView.zoom = def.zoom;
        cam.setZoom(this.camView.zoom);
        cam.centerOn(this.camView.x, this.camView.y);
        this.enableHotkeys();
    }

    private drawEnergy(current: number, max: number): void {
        const width = 180;
        const height = 14;
        const x = 34;
        const y = this.scene.scale.height - height - 24;

        const ratio = Phaser.Math.Clamp(current / max, 0, 1);

        this.energyBar.clear();

        this.energyBar.fillStyle(0x222222, 0.85);
        this.energyBar.fillRoundedRect(x, y, width, height, 4);

        this.energyBar.fillStyle(
            ratio > 0.3 ? 0x69c36e : 0xc03939,
            1
        );
        this.energyBar.fillRoundedRect(x, y, width * ratio, height, 4);

        this.energyText.setText(`Энергия: ${Math.ceil(current)} / ${max}`);
    }

    public addLayer(
        name: string,
        textureId: string,
        pos: { x: number; y: number; width?: number, height?: number, angle?: number },
        onClick: () => void
    ): void {
        this.onLayerClick[name] = onClick;

        const layer = this.scene.add.image(pos.x, pos.y, textureId)
            .setOrigin(0, 0)
            .setDepth(DEPTH.ROOM_BG + 2);
        layer.setTint(0x999999);
        if (pos.width && pos.height)
            layer.setDisplaySize(pos.width, pos.height);
        if (pos.angle)
            layer.setAngle(pos.angle);

        layer.on("pointerdown", () => {
            if (!this.layersInteractive) return;

            this.disableHotkeys();
            this.setLayersInteractive(false);

            this.onLayerClick[name]?.();
        });

        this.roomLayers[name] = layer;
        this.bgLayer.add(layer);

        this.setLayerInteractive(name, false);
    }

    public setLayerTexture(name: string, texture: string): void {
        this.roomLayers[name]?.setTexture(texture);
    }

    public setLayerInteractive(layer: string, enabled: boolean): void {
        const img = this.roomLayers[layer];
        if (!img) return;

        if (enabled) {
            img.setInteractive({ useHandCursor: true });
        } else {
            img.disableInteractive();
        }
    }

    public setLayersInteractive(enabled: boolean): void {
        this.layersInteractive = enabled;

        for (const [name, layer] of Object.entries(this.roomLayers)) {
            if (enabled) {
                layer.setInteractive({ useHandCursor: true });
            } else {
                layer.disableInteractive();
            }
        }

        if (!enabled) {
            this.scene.input.setDefaultCursor("default");
            this.scene.game.canvas.style.cursor = "default";
        }
    }

    public destroy(): void {
        this.bus.off("night:tick", this.onNightTick);
        this.bus.off("player:looking-end", this.onLookingEnd, this);
        this.bus.off(
            "roomview:set-layer-texture",
            this.onRoomLayerTexture
        );
        this.bgLayer.destroy();
        this.monsterLayer.destroy();
        this.fgLayer.destroy();

        this.energyBar.destroy();
        this.energyText.destroy();
    }

    private buildBackground(): void {
        if (this.backgroundKey) {
            const { width, height } = this.scene.scale;

            const bg = this.scene.add.image(0, 0, this.backgroundKey)
                .setOrigin(0, 0)
                .setScrollFactor(1)
                .setDepth(1);
            bg.setTint(0x999999);
            this.bgLayer.add(bg);
        } else {
            const bg = this.scene.add.rectangle(
                0, 0, 800, 600, 0x141414
            ).setOrigin(0, 0);

            this.bgLayer.add(bg);
        }
    }

    private moveView(target: { fx: number; fy: number; zoom: number }): void {
        this.scene.tweens.killTweensOf(this.camView);

        this.scene.tweens.add({
            targets: this.camView,
            x: target.fx * ROOM_SIZE.width,
            y: target.fy * ROOM_SIZE.height,
            zoom: target.zoom,
            duration: PAN_MS,
            ease: 'Sine.easeInOut',
            onUpdate: () => {
                this.scene.cameras.main.setZoom(this.camView.zoom);
                this.scene.cameras.main.centerOn(this.camView.x, this.camView.y);
            }
        });
    }

    public enableHotkeys(): void {
        if (this.hotkeysEnabled) return;

        this.scene.input.keyboard?.on('keydown-Q', this.onDeskKey);
        this.scene.input.keyboard?.on('keydown-W', this.onDoorKey);
        this.scene.input.keyboard?.on('keydown-C', this.onComputerKey);
        // this.scene.input.keyboard?.on('keydown-ESC', () => {
        //     this.scene.scene.start("MainMenu");
        // });

        this.hotkeysEnabled = true;
    }

    public disableHotkeys(): void {
        this.scene.input.keyboard?.off('keydown-Q', () => {
            this.lookAt("classroom-desk");
        });
        this.scene.input.keyboard?.off('keydown-W', () => {
            this.lookAt("classroom-door");
        });
        this.scene.input.keyboard?.off('keydown-C', () => {
            this.lookAt("classroom-computer");
        });
        this.hotkeysEnabled = false;
    }

    private lookAt(target: RoomLayers): void {
        if (!this.hotkeysEnabled) return;

        this.disableHotkeys();
        this.setLayersInteractive(false);

        this.activeLayer = this.activeLayer === target ? "none" : target;

        this.scene.tweens.killTweensOf(this.camView);

        this.scene.tweens.add({
            targets: this.camView,
            x: RoomLayersCoords[this.activeLayer].fx * ROOM_SIZE.width,
            y: RoomLayersCoords[this.activeLayer].fy * ROOM_SIZE.height,
            zoom: RoomLayersCoords[this.activeLayer].zoom,
            duration: PAN_MS,
            ease: "Sine.easeInOut",

            onUpdate: () => {
                const cam = this.scene.cameras.main;
                cam.setZoom(this.camView.zoom);
                cam.centerOn(this.camView.x, this.camView.y);
            },

            onComplete: () => {
                if (this.activeLayer !== "none") {
                    RoomLayersCoords[this.activeLayer].activeLayers.forEach(l => {
                        this.setLayerInteractive(l, true);                        
                    });
                    this.layersInteractive = true;
                    this.enableHotkeys();
                } else {
                    this.enableHotkeys();
                }
            }
        });
    }

    private buildFurniture(): void {
    }

    public get layers(): Phaser.GameObjects.Layer[] {
        return [this.bgLayer, this.monsterLayer, this.fgLayer];
    }

}
