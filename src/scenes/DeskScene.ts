import Phaser, { Scene } from "phaser";
import type { IEventEmitter } from "../engine/events";
import { MenuButton } from "../ui/MenuButton";
import { GameSystems } from "../engine/GameSystems";

export class DeskScene extends Scene {
    private eventsBus!: IEventEmitter;
    private closeButton!: MenuButton;

    constructor() {
        super({ key: "DeskScene" });
    }

    public init(data: { eventBus?: IEventEmitter }): void {
        this.eventsBus = GameSystems.getInstance().eventsBus;
    }

    public create(): void {
        this.closeButton = new MenuButton({
            scene: this,
            x: 300,
            y: 400,
            label: "Close",
            onClick: () => this.closeScene(),
        });
    }

    private closeScene(): void {
        this.eventsBus.emit("player:looking-end", {});
        this.eventsBus.emit("player:move", {sceneId: "NightScene"});
        this.scene.stop();
    }
}