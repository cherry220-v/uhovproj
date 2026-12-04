import Phaser, { Game } from "phaser";
import type { IEventEmitter } from "../../../engine/events";
import type { Monster } from "../../Monster";
import type { IBehavior, BehaviorMeta } from "../IBehavior";
import { GameSystems } from "../../../engine/GameSystems";
import { randomChoice } from "../../../engine/utils";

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

    private readonly BASE_INTERVAL = 15;
    private readonly MIN_INTERVAL = 5;

    constructor(config: SpecialMimicConfig, events: IEventEmitter) {
        this.config = config;
        this.events = GameSystems.getInstance().eventsBus;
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

    public update(monster: Monster): void {
        if (!monster.isActive || monster.state !== "idle") return;
        if (this.config.monsterIds.length === 0) return;

        if (this.cooldown > 0) {
            this.cooldown--;
            return;
        }

        const m = randomChoice(this.config.monsterIds) ?? "korban_v1";
        const monsterManager = GameSystems.getInstance().monsterManager;
        const sounds = monsterManager.getById(m)?.sounds;
        const sType = randomChoice([1, 2, 3]);
        let soundL: string[] = [];
        switch(sType) {
            case 1: { soundL = sounds!.move!; break;}
            case 2: { soundL = sounds!.watching!; break;}
            case 3: { soundL = sounds!.laugh!; break;}
        }

        this.events.emit("monster:mimic-sound", {
            monsterId: monster.id,
            soundId:randomChoice(soundL)??"footsteps1",
            floor: 4,
        });

        const interval = Math.max(
            this.MIN_INTERVAL,
            this.BASE_INTERVAL / (1 + Math.max(0, monster.intelligence))
        );

        this.cooldown = Math.ceil(
            interval * Phaser.Math.FloatBetween(0.7, 1.3)
        );
    }
}