
import type { IBehavior, BehaviorMeta } from "../IBehavior";
import type { Monster } from "../../Monster";
import type { RoomGraph } from "../../../engine/RoomConfig";
import type { IEventEmitter } from "../../../engine/events";

interface DefaultAttackConfig {}

export class DefaultAttackBehavior implements IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "default_attack",
        name: "Default Attack",
        description: "Атака при достижении targetRoom"
    };

    public readonly meta = DefaultAttackBehavior.meta;

    private readonly eventsBus: IEventEmitter;

    constructor(
        _config: DefaultAttackConfig,
        context: { graph: RoomGraph; events: IEventEmitter }
    ) {
        this.eventsBus = context.events;
    }

    public onAttach(monster: Monster): void {
        this.eventsBus.on(
            "monster:attack-finished",
            this.onAttackFinished
        );
    }

    public onDetach(monster: Monster): void {
        this.eventsBus.off(
            "monster:attack-finished",
            this.onAttackFinished
        );
    }

    public update(monster: Monster, delta: number): void {
        if (!monster.isActive) return;

        if (
            monster.currentRoom === monster.targetRoom &&
            monster.state !== "attacking" &&
            monster.state !== "returning"
        ) {
            monster.state = "attacking";
        }
    }

    private onAttackFinished = (payload: { monster: Monster }): void => {
        const monster = payload.monster;

        if (monster.state !== "attacking") return;

        monster.state = "returning";
    };

    public applyConfig(config: Record<string, unknown>): void {}
}
