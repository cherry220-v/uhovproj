import { IBehavior } from "../IBehavior";
import type { BehaviorMeta } from "../IBehavior";
import type { Monster } from "../../Monster";
import type { IEventEmitter } from "../../../engine/events";
import { GameSystems } from "../../../engine/GameSystems";

export class DoorAttackBehavior extends IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "door_attack",
        name: "Door Attack",
        description: "Атака, если игрок не успел подойти к двери"
    };

    public readonly meta = DoorAttackBehavior.meta;

    private eventsBus: IEventEmitter;

    private readonly attackTicks = 5;

    private elapsedAttackTicks = 0;
    private attackStarted = false;
    private currentSceneId: string | null = null;

    constructor(context: { events: IEventEmitter }) {
        super();

        this.eventsBus = GameSystems.getInstance().eventsBus;
        this.eventsBus.on("player:move", this.onPlayerMove);
    }

    private onPlayerMove = (data: { sceneId: string }): void => {
        this.currentSceneId = data.sceneId;
    };

    public update(monster: Monster): void {
        if (!monster.isActive) return;

        if (monster.currentRoom !== monster.targetRoom) {
            this.resetAttack();
            return;
        }

        if (monster.state === "returning") {
            this.resetAttack();
            return;
        }

        if (monster.state === "attacking") return;

        if (!this.attackStarted) {
            this.attackStarted = true;
            this.elapsedAttackTicks = 0;
            monster.pendingAttack = true;
            monster.state = "try-attacking";

            console.log("zinko try attack");

            this.eventsBus.emit("monster:attack-try", {
                monsterId: monster.id
            });
        }

        if (this.currentSceneId === "DoorScene") {
            monster.state = "attacking";
            return;
        }

        this.elapsedAttackTicks++;

        if (this.elapsedAttackTicks >= this.attackTicks) {
            monster.pendingAttack = false;
            monster.state = "returning";
            console.log("zinko returning");
            this.resetAttack();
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
        this.eventsBus.off("player:move", this.onPlayerMove);
    }

    public applyConfig(config: Record<string, unknown>): void {}
}