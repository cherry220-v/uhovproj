import type { Monster } from "../../Monster";
import type { IBehavior, BehaviorMeta } from "../IBehavior";
import type { IEventEmitter } from "../../../engine/events";
import { GameSystems } from "../../../engine/GameSystems";

export interface SoundBehaviorConfig {
    chanse: number,
    sounds: Partial<Record<MonsterSoundAction, string>>;
}

export type MonsterSoundAction =
    | "activate"
    | "deactivate"
    | "move"
    | "watching"
    | "special"
    | "returning";

export class SoundBehavior implements IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "sound",
        name: "Sound Behavior",
        description: "Emits sound events when monster performs actions"
    };

    private config: SoundBehaviorConfig;
    private events: IEventEmitter;
    private previousState?: string;

    constructor(
        config: SoundBehaviorConfig,
        context: { events: IEventEmitter }
    ) {
        this.config = config;
        this.events = context.events;
    }

    get meta(): BehaviorMeta {
        return SoundBehavior.meta;
    }
    private previousActive?: boolean;

    public onAttach(monster: Monster): void {
        this.previousState = monster.state;
        this.previousActive = monster.isActive;

        if (monster.isActive) {
            this.playSound("activate");
        }
    }

    public onDetach(_monster: Monster): void {
        this.previousState = undefined;
        this.previousActive = undefined;
    }

    public update(monster: Monster): void {
        if (monster.isActive !== this.previousActive) {
            this.previousActive = monster.isActive;

            this.playSound(
                monster.isActive ? "activate" : "deactivate"
            );
        }
        const lowEnergy = GameSystems.getInstance().player.energy.current < 8;

        if (lowEnergy) {
            if (this.previousState !== "low_energy") {
                this.previousState = "low_energy";
                this.playSound("watching");
            }
            return;
        }

        if (this.previousState === "low_energy") {
            this.previousState = monster.state;
            return;
        }


        if (monster.state === this.previousState) return;
        if (Math.random()*100<this.config.chanse) {
            this.previousState = monster.state;

            const action = this.getAction(monster.state);
            if (action) this.playSound(action);
        }
    }
    private getAction(state: string): MonsterSoundAction | undefined {
        switch (state) {
            case "moving":
                return "move";
            case "watching":
                return "watching";
            case "special":
                return "special";
            case "returning":
                return "returning";
            default:
                return undefined;
        }
    }
    private playSound(action: MonsterSoundAction): void {
        const sound = this.config.sounds[action];
        if (!sound) return;

        this.events.emit("monster:laugh", { sound });
    }
    public applyConfig(config: Record<string, unknown>): void { }
}