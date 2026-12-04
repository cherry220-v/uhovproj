import { IBehavior } from "../IBehavior";
import type { BehaviorMeta } from "../IBehavior";
import type { Monster } from "../../Monster";
import type { IEventEmitter } from "../../../engine/events";
import type { Player } from "../../../engine/Player";
import { GameSystems } from "../../../engine/GameSystems";

export class ItemDodgeAttackBehavior extends IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "item_dodge_attack",
        name: "Item Dodge Attack",
        description: "Атака у кабинета, которую можно избежать использованием предмета"
    };

    public readonly meta = ItemDodgeAttackBehavior.meta;
    private eventsBus: IEventEmitter;

    private readonly attackTicks = 8;

    private elapsedAttackTicks = 0;
    private attackStarted = false;
    private monster!: Monster;

    constructor(private readonly events: IEventEmitter) {
        super();
        this.eventsBus = GameSystems.getInstance().eventsBus;
    }
    
    private onItemUsed = (payload: { itemid: string; player: Player }): void => {
        const monster = this.monster;
        if (!monster || !monster.isActive) return;

        let dodged = false;

        switch (payload.itemid) {
            case "hair":
                if (monster.id === "burda") {
                    GameSystems.getInstance().monsterManager.disableMonster(monster);
                    dodged = true;
                }
                break;

            case "pass_skip":
                if (monster.id === "korban_v2") {
                    GameSystems.getInstance().monsterManager.disableMonster(monster);
                    dodged = true;
                }
                break;

            case "chatgpt_pro":
                if (monster.id === "kalambet") {
                    monster.removeBehavior("special_minigame");
                    dodged = true;
                }
                break;

            case "coca_tea":
                if (monster.id === "kalambet") {
                    monster.deactivate();
                    dodged = true;
                }
                break;
        }

        if (!dodged || !this.attackStarted) return;

        monster.pendingAttack = false;
        monster.state = "returning";
        this.resetAttack();

        console.log(`[ItemDodgeAttack] ${monster.id} attack dodged`);
    };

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
        this.elapsedAttackTicks++;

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
        this.monster = monster;
        this.resetAttack();

        this.eventsBus.on("player:item-used", this.onItemUsed);
    }

    public onDetach(monster: Monster): void {
        this.eventsBus.off("player:item-used", this.onItemUsed);
        this.resetAttack();
    }

    public applyConfig(config: Record<string, unknown>): void {}
}