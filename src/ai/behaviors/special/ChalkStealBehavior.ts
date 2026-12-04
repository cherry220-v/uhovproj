import type { Monster } from "../../Monster";
import type { IBehavior, BehaviorMeta } from "../IBehavior";
import type { IEventEmitter } from "../../../engine/events";
import { GameSystems } from "../../../engine/GameSystems";

export interface ChalkStealConfig {
    layerId: string;
    stolenTexture: string;
}

export class ChalkStealBehavior implements IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "chalk_steal_attack",
        name: "Chalk Steal Attack",
        description: "Steals player's chalk when monster reaches its target"
    };

    private config: ChalkStealConfig;
    private events: IEventEmitter;

    private triggered = false;

    constructor(
        config: ChalkStealConfig,
        context: { events: IEventEmitter }
    ) {
        this.config = config;

        this.events = GameSystems.getInstance().eventsBus;
    }

    get meta(): BehaviorMeta {
        return ChalkStealBehavior.meta;
    }

    public onAttach(_monster: Monster): void {
        this.triggered = false;
    }

    public onDetach(_monster: Monster): void {}

    public update(monster: Monster): void {
        if (this.triggered) return;

        if (monster.currentRoom !== monster.targetRoom) return;

        const player = GameSystems.getInstance().player;

        if (!player.hasItem("chalk")) return;

        if (!player.removeItem("chalk")) return;

        this.triggered = true;

        this.events.emit("roomview:set-layer-texture", {
            layerId: this.config.layerId
        });

        monster.state = "returning";

        console.log(`[ChalkStealBehavior] ${monster.id} stole chalk`);
    }

    public applyConfig(config: Record<string, unknown>): void {
        this.config = {
            ...this.config,
            ...config
        };
    }
}