import type { IBehavior, BehaviorMeta } from "../IBehavior";
import type { Monster } from "../../Monster";
import { IEventEmitter } from "../../../engine/events";
import { RoomGraph } from "../../../engine/RoomConfig";

interface SpecialFloorAttackConfig {
    floor: number;
    duration: number;
    instantDeath: boolean;
    additionalPicture?: string;
}

export class SpecialFloorAttackBehavior implements IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "special_floor_attack",
        name: "Special Floor Attack",
        description: "Атака монстра при достижении определённого этажа"
    };

    public readonly meta = SpecialFloorAttackBehavior.meta;

    private readonly graph: RoomGraph;
    private readonly events: IEventEmitter;
    
    private floor = 4;
    private duration = 3000;
    private instantDeath = false;
    private additionalPicture?: string;

    private timer = 0;
    private started = false;
    private finished = false;

    constructor(
        config: SpecialFloorAttackConfig,
        context: { graph: RoomGraph; events: IEventEmitter }
    ) {
        this.graph = context.graph;
        this.events = context.events;

        this.floor = config.floor;
        this.additionalPicture = config.additionalPicture;
        this.instantDeath = config.instantDeath;
        this.duration = config.duration;
    }

    public applyConfig(config: Record<string, unknown>): void {
        if (typeof config.floor === "number") {
            this.floor = config.floor;
        }

        if (typeof config.duration === "number") {
            this.duration = config.duration * 1000;
        }

        if (typeof config.instantDeath === "boolean") {
            this.instantDeath = config.instantDeath;
        }

        if (typeof config.additionalPicture === "string") {
            this.additionalPicture = config.additionalPicture;
        }
    }

    public onAttach(monster: Monster): void {
        this.started = false;
        this.finished = false;
        this.timer = 0;
    }

    public onDetach(monster: Monster): void {}

    public update(monster: Monster, delta: number): void {
        if (this.finished) return;

        const currentFloor = this.getFloor(monster.currentRoom);

        if (!this.started) {
            if (currentFloor !== this.floor) return;

            this.started = true;

            if (this.instantDeath) {
                monster.state = "attacking";
                this.finished = true;
                return;
            }
        }

        this.timer += delta;

        if (this.timer >= this.duration) {
            monster.state = "attacking";
            this.finished = true;
        }
    }

    private getFloor(roomId: string): number | undefined {
        const match = roomId?.match(/^(\d+)f\./i);
        return match ? Number(match[1]) : undefined;
    }
}