import type { Monster } from "../../Monster";
import type { IBehavior, BehaviorMeta, BehaviorConfig } from "../IBehavior";

export interface TutorialMinuteAction {
    move?: string;
    laugh?: string;
    "try-attack"?: boolean;
    attack?: boolean;
}

export interface TutorialControllerConfig extends BehaviorConfig {
    [minute: string]: TutorialMinuteAction | unknown;
}

export interface TutorialControllerContext {
    currentMinute: number;
    emit: (event: string, payload: unknown) => void;
}

export class TutorialControllerBehavior implements IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "tutorial_controller",
        name: "Tutorial Controller",
        description: "Controls monster according to tutorial timeline"
    };
    get meta() {
        return TutorialControllerBehavior.meta;
    }
    private lastExecutedMinute = -1;

    constructor(
        private readonly config: TutorialControllerConfig,
        private readonly context: TutorialControllerContext
    ) {}

    public onAttach(monster: Monster): void {
        monster.intelligence = 0;
        this.lastExecutedMinute = -1;
    }

    public update(monster: Monster): void {
        const minute = this.context.currentMinute;

        if (minute === this.lastExecutedMinute) return;

        this.lastExecutedMinute = minute;

        const action = this.config[String(minute)] as
            | TutorialMinuteAction
            | undefined;

        if (!action) return;

        if (action.move) {
            this.context.emit("tutorial:move", {
                monsterId: monster.id,
                targetRoom: action.move
            });
        }

        if (action.laugh) {
            this.context.emit("tutorial:laugh", {
                monsterId: monster.id,
                sound: action.laugh
            });
        }

        if (action["try-attack"]) {
            this.context.emit("tutorial:try-attack", {
                monsterId: monster.id
            });
        }

        if (action.attack) {
            this.context.emit("tutorial:attack", {
                monsterId: monster.id
            });
        }
    }

    public applyConfig(config: Record<string, unknown>): void {}
    public onDetach(monster: Monster): void {}
}