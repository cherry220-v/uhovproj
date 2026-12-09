import { Scene } from "phaser";
import { GameSystems } from "../engine/GameSystems";

export class BootScene extends Scene {
    constructor() {
        super("BootScene");
    }

    async create(): Promise<void> {
        this.scene.launch("GameLoopScene");

        const systems = GameSystems.getInstance();
        await systems.readyPromise;

        this.scene.start("PreloadScene", {
            night: 5,
            monsters: systems.monsterManager.getAll()
        });
    }
}