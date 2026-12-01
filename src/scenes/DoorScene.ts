import Phaser, { Scene } from "phaser";
import type { IEventEmitter } from "../engine/events";
import { MenuButton } from "../ui/MenuButton";

export class DoorScene extends Scene {
    private eventsBus?: IEventEmitter;

    private door!: Phaser.GameObjects.Image;
    private closeButton!: MenuButton;

    private isAnimating = false;

    constructor() {
        super({ key: "DoorScene" });
    }

    public init(data: { eventBus?: IEventEmitter }): void {
        this.eventsBus = data?.eventBus;
    }

    preload(): void {
        this.load.image("door-open", "assets/rooms/4/door-open.jpg");
        this.load.image("door-close", "assets/rooms/4/door-close.jpg");

        this.load.audio("door_close", "assets/sounds/door_close.mp3");
    }

    public create(): void {
        this.door = this.add.image(
            0,
            0,
            "door-open"
        )
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDisplaySize(this.scale.width, this.scale.height);

        this.door.setDisplaySize(this.scale.width, this.scale.height);

        this.input.keyboard?.on("keydown-D", this.animateDoor, this);
        this.input.keyboard?.on("keydown-E", this.closeScene, this);
    }

    private animateDoor(): void {
        if (this.isAnimating) return;

        this.isAnimating = true;

        this.door.setTexture("door-close");
        this.sound.add("door_close").play();

        this.time.delayedCall(2000, () => {
            this.door.setTexture("door-open");

            this.isAnimating = false;
        });
    }

    private closeScene(): void {
        this.input.keyboard?.off("keydown-D", this.animateDoor, this);
        this.input.keyboard?.off("keydown-E", this.closeScene, this);
        this.eventsBus?.emit("player:looking-end", {});
        this.scene.stop();
        this.scene.resume("NightScene");
    }
}