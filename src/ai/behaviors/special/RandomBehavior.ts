
import type { Monster } from "../../Monster";
import type {
    IBehavior,
    BehaviorMeta,
    BehaviorConfig
} from "../IBehavior";
import { BehaviorManager } from "../BehaviorManager";
import type { IEventEmitter } from "../../../engine/events";

export interface RandomBehaviorConfig {
    choices: Record<string, BehaviorConfig>;
}

export class RandomBehavior implements IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "random_behavior",
        name: "Random Behavior",
        description: "Рандомный выбор бихейвера в один проход"
    };

    private config: RandomBehaviorConfig;
    private events: IEventEmitter;

    private selectedBehavior?: IBehavior;
    private selectedType?: string;

    private wasReturning = false;
    private initialized = false;

    constructor(
        config: RandomBehaviorConfig,
        context: { events: IEventEmitter }
    ) {
        this.config = config;
        this.events = context.events;
    }

    get meta(): BehaviorMeta {
        return RandomBehavior.meta;
    }

    public onAttach(monster: Monster): void {
        this.initialized = false;
        this.wasReturning = monster.state === "returning";

        if (!this.wasReturning) {
            this.selectRandomBehavior(monster);
        }
    }

    public onDetach(monster: Monster): void {
        this.removeSelectedBehavior(monster);
    }

    public update(monster: Monster): void {
        const isReturning = monster.state === "returning";

        if (isReturning && !this.wasReturning) {
            this.removeSelectedBehavior(monster);
        }

        if (!isReturning && this.wasReturning) {
            this.selectRandomBehavior(monster);
        }

        this.wasReturning = isReturning;
    }

    private selectRandomBehavior(monster: Monster): void {
        if (this.selectedBehavior) return;

        const choices = Object.entries(this.config.choices ?? {});

        if (choices.length === 0) {
            console.warn(
                `[RandomBehavior] ${monster.id}: no behavior choices`
            );
            return;
        }

        const [type, config] = choices[
            Math.floor(Math.random() * choices.length)
        ];

        if (type === "random_behavior") {
            console.warn(
                "[RandomBehavior] Cannot select itself"
            );
            return;
        }

        const behavior = BehaviorManager.create(
            { type, config },
            { events: this.events }
        );

        if (!behavior) {
            console.warn(
                `[RandomBehavior] Cannot create behavior: ${type}`
            );
            return;
        }

        this.selectedBehavior = behavior;
        this.selectedType = type;
        const a = monster.isActive
        monster.addBehavior(behavior);
        monster.isActive = a;

        console.log(
            `[RandomBehavior] ${monster.id} selected ${type}`
        );
    }

    private removeSelectedBehavior(monster: Monster): void {
        if (!this.selectedType) return;

        monster.removeBehavior(this.selectedType);

        console.log(
            `[RandomBehavior] ${monster.id} removed ${this.selectedType}`
        );

        this.selectedBehavior = undefined;
        this.selectedType = undefined;
    }
    public applyConfig(config: Record<string, unknown>): void {}
}
