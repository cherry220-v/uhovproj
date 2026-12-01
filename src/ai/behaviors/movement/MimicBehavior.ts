import type { IEventEmitter } from "../../../engine/events";
import type { Monster } from "../../Monster";
import type { IBehavior, BehaviorMeta } from "../IBehavior";

export interface SpecialMimicConfig {
    monsterIds: string[];
}

export class SpecialMimicBehavior implements IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "special_mimic",
        name: "Иммитатор",
        description: "Иммитирует звуки других монстров",
    };

    private config: SpecialMimicConfig;
    private events: IEventEmitter;
    private cooldown = 0;

    private readonly BASE_INTERVAL = 15_000;
    private readonly MIN_INTERVAL = 2_000;

    constructor(config: SpecialMimicConfig, events: IEventEmitter) {
        this.config = config;
        this.events = events;
    }

    get meta() {
        return SpecialMimicBehavior.meta;
    }

    public onAttach(_monster: Monster): void {}

    public onDetach(_monster: Monster): void {
        this.cooldown = 0;
    }

    public applyConfig(config: Record<string, unknown>): void {
        if (Array.isArray(config.monsterIds)) {
            this.config.monsterIds = config.monsterIds.filter(
                (id): id is string => typeof id === "string"
            );
        }
    }

    public update(monster: Monster, delta: number): void {
        if (!monster.isActive || monster.state !== "idle") return;
        if (this.config.monsterIds.length === 0) return;

        this.cooldown -= delta;
        if (this.cooldown > 0) return;

        const soundId = Phaser.Utils.Array.GetRandom(
            this.config.monsterIds
        )+"_walk";
        
        this.events.emit("monster:mimic-sound", {
            monsterId: monster.id,
            soundId,
            floor: 4,
        });

        const interval = Math.max(
            this.MIN_INTERVAL,
            this.BASE_INTERVAL / (1 + Math.max(0, monster.intelligence))
        );

        this.cooldown = interval * Phaser.Math.FloatBetween(0.7, 1.3);
    }
}