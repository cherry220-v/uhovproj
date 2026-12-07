import { MonsterManager } from "../ai/MonsterManager";
import { IEventEmitter } from "../engine/events";
import { GameSystems } from "../engine/GameSystems";
import Phaser from "phaser";
import { NightManager } from "../systems/NightManager";
import { Player } from "../engine/Player";
import { FloorManager } from "../engine/FloorManager";
import { MinigameManager } from "../ai/behaviors/special/MinigameManager";
import { MonsterFactory } from "../ai/MonsterFactory";
import { MonsterRegistry } from "../ai/MonsterRegistry";
import { DeskManager } from "../engine/DeskManager";
import { RoomGraph } from "../engine/RoomConfig";

export class GameLoopScene extends Phaser.Scene {
    private eventsBus!: IEventEmitter;
    private systems!: GameSystems;

    private deskManagerTick = (payload: {time: string}) => {this.systems.deskManager.onGameTick();};

    constructor() {
        super({ key: "GameLoopScene" });
    }

    async create(): Promise<void> {
        this.eventsBus = new Phaser.Events.EventEmitter();
        this.systems = GameSystems.getInstance();
        this.systems.eventsBus = this.eventsBus;
        this.systems.roomGraph = await RoomGraph.create();

        const monsterFactory = new MonsterFactory({
            events: this.eventsBus,
            graph: this.systems.roomGraph
        });
        this.systems.monsterManager = new MonsterManager({
            events: this.eventsBus
        });
        for (const config of await MonsterRegistry.getAll()) {
            this.systems.monsterManager.add(monsterFactory.create(config));
        }
        this.systems.floorManager = new FloorManager([
            { id: 1, name: "Первый этаж" },
            { id: 2, name: "Второй этаж" },
            { id: 3, name: "Третий этаж" },
            { id: 4, name: "Четвёртый этаж" }
        ]
        );
        this.systems.minigameManager = new MinigameManager({
            game: this.game,
            events: this.eventsBus,
            monsters: this.systems.monsterManager
        });
        this.systems.nightManager = new NightManager(
            {id:"", duration:0, floors:{}, hours:{}},
            {events: this.eventsBus, monsters: this.systems.monsterManager, scene: this, setFloorActive: (floor, active) => {
                this.systems.floorManager.setFloorActive(floor, active);
            }}
        );
        this.systems.player = new Player(this.eventsBus);
        this.systems.deskManager = new DeskManager();
        this.eventsBus.on("night:tick", this.deskManagerTick);
        
        this.systems.resolveReady();

        this.game.events.on(
            Phaser.Core.Events.HIDDEN,
            this.onGameHidden,
            this
        );

        this.game.events.on(
            Phaser.Core.Events.VISIBLE,
            this.onGameVisible,
            this
        );

    }

    private onGameHidden(): void {
        console.log("[Game] Hidden");

        this.systems.pause();
    }

    private onGameVisible(): void {
        console.log("[Game] Visible");

        this.systems.resume();
    }

    public destroy() {
        this.systems.floorManager.destroy();
        this.eventsBus.off("night:tick", this.deskManagerTick);
    }

    update(_time: number, delta: number): void {
        this.systems.update(delta);
    }
}