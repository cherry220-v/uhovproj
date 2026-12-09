import { Scene } from "phaser";
import { MinigameManager } from "../ai/behaviors/special/MinigameManager";
import { MonsterManager } from "../ai/MonsterManager";
import { NightManager } from "../systems/NightManager";
import { DeskManager } from "./DeskManager";
import { IEventEmitter } from "./events";
import { FloorManager } from "./FloorManager";
import { JumpscareManager } from "./JumpscareManager";
import { Player } from "./Player";
import { RoomGraph } from "./RoomConfig";

export class GameSystems {
    private static instance: GameSystems;
    public pauseReasons = new Set<"tutorial" | "inactive-tab">();

    public roomGraph!: RoomGraph;
    public eventsBus!: IEventEmitter;
    public monsterManager!: MonsterManager;
    public nightManager!: NightManager;
    public floorManager!: FloorManager;
    public minigameManager!: MinigameManager;
    public deskManager!: DeskManager;
    public player!: Player;

    public getScene = (key: string): Phaser.Scene | undefined => { return undefined; };

    public readyPromise!: Promise<void>;
    public resolveReady!: () => void;

    public get paused(): boolean {
        return this.pauseReasons.size > 0;
    }

    public constructor() {
        this.readyPromise = new Promise(resolve => {
            this.resolveReady = resolve;
        });
    }
    public pause(reason: "tutorial" | "inactive-tab"): void {
        this.pauseReasons.add(reason);
    }

    public resume(reason: "tutorial" | "inactive-tab"): void {
        this.pauseReasons.delete(reason);
    }
    public static getInstance(): GameSystems {
        if (!this.instance) {
            this.instance = new GameSystems();
        }

        return this.instance;
    }

    public static reset(): void {
        this.instance = new GameSystems();
    }

    public update(delta: number): void {
    }
}