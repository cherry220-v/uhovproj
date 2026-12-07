import type { IBehavior, BehaviorMeta } from "../IBehavior";
import type { Monster } from "../../Monster";
import type { RoomGraph } from "../../../engine/RoomConfig";
import type { IEventEmitter } from "../../../engine/events";
import { randomChoice } from "../../../engine/utils";

interface FloorMovingConfig {
    floor: number;
}

export class FloorMovingBehavior implements IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "floor_moving",
        name: "Floor Moving",
        description: "Перемещение монстра между этажами"
    };

    public readonly meta = FloorMovingBehavior.meta;
    private readonly graph: RoomGraph;

    private readonly eventsBus: IEventEmitter;

    private maxFloor = 4;
    private monster?: Monster;

    constructor(
        config: FloorMovingConfig,
        context: { graph: RoomGraph; events: IEventEmitter }
    ) {
        this.maxFloor = config.floor;
        this.eventsBus = context.events;
        this.graph = context.graph;
    }

    public applyConfig(config: Record<string, unknown>): void {
        if (typeof config.floor === "number") {
            this.maxFloor = config.floor;
        }
    }

    public update(monster: Monster): void {}

    public updateHour(): void {
        const monster = this.monster;

        if (!monster || !monster.isActive) return;

        const chance = Math.min(100, 50 + 5 * monster.intelligence);

        if (Math.random() * 100 >= chance) return;

        const currentFloor = Number(monster.currentRoom.match(/^(\d+)f\./i)?.[1]);

        if (!currentFloor || currentFloor >= this.maxFloor) {
            this.eventsBus.emit("monster:laugh", {sound: randomChoice(monster.sounds!.laugh ?? []) ?? "laugh1"});
            return;
        }
        monster.currentRoom = `${currentFloor + 1}${monster.currentRoom.slice(1)}`;
        monster.camera = randomChoice(this.graph.getRoomCameras(monster.currentRoom));
        monster.spot = this.graph.getRandomSpot(monster.camera);
        this.eventsBus.emit("monster:move-floor", {monster: monster, floor: currentFloor + 1});
        if (Math.random() > 0.6)
            this.eventsBus.emit("monster:laugh", {sound: randomChoice(monster.sounds!.laugh ?? []) ?? "laugh1"});
        console.log("Hour updated", "monster room: "+monster.currentRoom);

        monster.state = "moving";
    }

    public onAttach(monster: Monster): void {
        this.monster = monster;

        this.eventsBus.on("night:hour-next", this.updateHour, this);
    }

    public onDetach(monster: Monster): void {
        this.eventsBus.off("night:hour-next", this.updateHour, this);
        this.monster = undefined;
    }
}