import { MinigameManager } from "../ai/behaviors/special/MinigameManager";
import { MonsterManager } from "../ai/MonsterManager";
import { NightManager } from "../systems/NightManager";
import { DeskManager } from "./DeskManager";
import { IEventEmitter } from "./events";
import { FloorManager } from "./FloorManager";
import { JumpscareManager } from "./JumpscareManager";
import { Player } from "./Player";

export class GameSystems {
    private static instance: GameSystems;

    public eventsBus!: IEventEmitter;
    public monsterManager!: MonsterManager;
    public nightManager!: NightManager;
    public floorManager!: FloorManager;
    public minigameManager!: MinigameManager;
    public deskManager!: DeskManager;
    public player!: Player;

    public readyPromise!: Promise<void>;
    public resolveReady!: () => void;

    public constructor() {
        this.readyPromise = new Promise(resolve => {
            this.resolveReady = resolve;
        });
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