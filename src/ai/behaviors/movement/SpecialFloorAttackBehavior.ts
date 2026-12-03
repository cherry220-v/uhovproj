import type { IBehavior, BehaviorMeta } from "../IBehavior";
import type { Monster } from "../../Monster";
import { IEventEmitter } from "../../../engine/events";
import { RoomGraph } from "../../../engine/RoomConfig";
import { GameSystems } from "../../../engine/GameSystems";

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
    private readonly eventsBus: IEventEmitter;
    
    private floor = 4;
    private instantDeath = false;
    private additionalPicture?: string;

    private readonly attackTicks = 8;

    private elapsedAttackTicks = 0;
    private attackStarted = false;

    constructor(
        config: SpecialFloorAttackConfig,
        context: { graph: RoomGraph; events: IEventEmitter }
    ) {
        this.graph = context.graph;
        this.eventsBus = GameSystems.getInstance().eventsBus;

        this.floor = config.floor;
        this.instantDeath = config.instantDeath;
        this.additionalPicture = config.additionalPicture;
    }

    public applyConfig(config: Record<string, unknown>): void {
        if (typeof config.floor === "number") {
            this.floor = config.floor;
        }

        if (typeof config.instantDeath === "boolean") {
            this.instantDeath = config.instantDeath;
        }

        if (typeof config.additionalPicture === "string") {
            this.additionalPicture = config.additionalPicture;
        }
    }

    public onAttach(monster: Monster): void {
        this.resetAttack();
    }

    public onDetach(monster: Monster): void {
        this.resetAttack();
    }

    public update(monster: Monster): void {
        if (!monster.isActive) return;

        if (monster.state === "returning") {
            this.resetAttack();
            return;
        }

        const currentFloor = this.getFloor(monster.currentRoom);
        if (currentFloor !== this.floor) {
            this.resetAttack();
            return;
        }

        if (monster.state === "attacking") return;

        if (!this.attackStarted) {
            this.attackStarted = true;
            this.elapsedAttackTicks = 0;
            monster.pendingAttack = true;
            monster.state = "try-attacking";
            this.eventsBus.emit("monster:attack-try", {
                monsterId: monster.id
            });
            console.log("TRYING TO ATTACK!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
        }
        console.log("update tick");
        this.elapsedAttackTicks ++;
        if (this.elapsedAttackTicks >= this.attackTicks || this.instantDeath) {
            console.log("ATTACK!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            monster.state = "attacking";
            return;
        }
    }

    private resetAttack(): void {
        this.attackStarted = false;
        this.elapsedAttackTicks = 0;
    }

    private getFloor(roomId: string): number | undefined {
        const match = roomId?.match(/^(\d+)f\./i);
        return match ? Number(match[1]) : undefined;
    }
}