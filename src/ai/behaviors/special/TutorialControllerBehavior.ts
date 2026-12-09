import { IEventEmitter } from "../../../engine/events";
import { GameSystems } from "../../../engine/GameSystems";
import { TutorialLock, TutorialManager } from "../../../engine/TutorialManager";
import { randomChoice } from "../../../engine/utils";
import type { Monster } from "../../Monster";
import type { IBehavior, BehaviorMeta, BehaviorConfig } from "../IBehavior";

export interface TutorialMinuteAction {
    monster: string;
    move?: string;
    laugh?: string;
    "try-attack"?: boolean;
    attack?: boolean;
    lock?: TutorialLock;
}

export interface TutorialControllerConfig extends BehaviorConfig {
    [minute: `${number}`]: TutorialMinuteAction;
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
    private waitingForLock = false;
    private config: TutorialControllerConfig;
    private readonly eventsBus: IEventEmitter;
    private currentSceneId: string = "NightScene";

    constructor(
        config: TutorialControllerConfig,
        context: { events: IEventEmitter }
    ) {
        this.config = config;
        this.eventsBus = GameSystems.getInstance().eventsBus;
        this.eventsBus.on("player:move", this.onPlayerMove);
    }

    private onPlayerMove = (data: { sceneId: string }): void => {
        this.currentSceneId = data.sceneId;
    };

    public onAttach(monster: Monster): void {
        monster.intelligence = 0;
        this.lastExecutedMinute = -1;
        this.waitingForLock = false;
    }

    public update(monster: Monster): void {
        if (this.waitingForLock) return;

        const minute = Number(GameSystems.getInstance().nightManager.timeStr().split(":").at(-1));
        if (minute === this.lastExecutedMinute) return;

        const action = this.config[`${minute}`];
        if (!action) {
            this.lastExecutedMinute = minute;
            return;
        }

        this.lastExecutedMinute = minute;

        if (action.monster) {
            monster = GameSystems.getInstance().monsterManager.getById(action.monster)!;
        }

        if (action.move) {
            GameSystems.getInstance().eventsBus.emit("monster:move", {
                monsterId: monster.id,
                roomId: action.move,
                spotId: GameSystems.getInstance().roomGraph.getRandomSpot(action.move) ?? "center"
            });
        }

        if (action.laugh) {
            this.eventsBus.emit("monster:laugh", {
                sound: action.laugh
            });
        }

        if (action["try-attack"]) {
            monster.pendingAttack = true;
            monster.state = "try-attacking";
            this.eventsBus.emit("monster:attack-try", {
                monsterId: monster.id
            });
        }

        if (action.attack) {
            this.eventsBus.emit("monster:attack", {
                monster: monster,
                deathText: randomChoice(monster.deathTexts!) ?? "YOU DIED"
            });
        }

        if (action.lock) {
            this.waitForAction(action.lock);
        }
    }

    private async waitForAction(lock: TutorialLock): Promise<void> {
        const nightScene = GameSystems.getInstance().getScene(this.currentSceneId);
        if (!nightScene) return;

        this.waitingForLock = true;
        try {
            await TutorialManager.waitForLock(
                nightScene,
                lock.hint ?? "",
                lock
            );
        } finally {
            this.waitingForLock = false;
        }
    }

    public applyConfig(config: Record<string, unknown>): void {
        this.config = config as TutorialControllerConfig;
        this.lastExecutedMinute = -1;
    }

    public onDetach(monster: Monster): void {
        this.waitingForLock = false;
    }
}