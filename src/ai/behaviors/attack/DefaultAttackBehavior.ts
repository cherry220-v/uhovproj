import { IBehavior } from "../IBehavior";
import type { BehaviorMeta } from "../IBehavior";
import type { Monster } from "../../Monster";
import type { IEventEmitter } from "../../../engine/events";
import { GameSystems } from "../../../engine/GameSystems";

export class DefaultAttackBehavior extends IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "default_attack",
        name: "Default Attack",
        description: "Атака при достижении цели"
    };

    public readonly meta = DefaultAttackBehavior.meta;

    private eventsBus: IEventEmitter;

    private readonly attackTicks = 8;

    private elapsedAttackTicks = 0;
    private attackStarted = false;

    constructor(context: { events: IEventEmitter }) {
        super();
        this.eventsBus = GameSystems.getInstance().eventsBus;
    }

    public update(monster: Monster): void {
        if (!monster.isActive) return;

        if (monster.state === "returning") {
            this.resetAttack();
            return;
        }

        if (monster.currentRoom !== monster.targetRoom) {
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
        if (this.elapsedAttackTicks >= this.attackTicks) {
            console.log("ATTACK!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            monster.state = "attacking";
            return;
        }
    }

    private resetAttack(): void {
        this.attackStarted = false;
        this.elapsedAttackTicks = 0;
    }

    public onAttach(monster: Monster): void {
        this.resetAttack();
    }

    public onDetach(monster: Monster): void {
        this.resetAttack();
    }

    public applyConfig(config: Record<string, unknown>): void {}
}