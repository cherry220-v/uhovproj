import { IEventEmitter } from "../../../engine/events";
import { GameSystems } from "../../../engine/GameSystems";
import type { Monster } from "../../Monster";
import type { ISpecialActionBehavior, BehaviorMeta } from "../IBehavior";

export interface SpecialActionConfig {
    actionId: string;
    sceneId?: string;
    roomId?: string;
    duration?: number;
    cooldown?: number;
}

const DEFAULT_SCENE_ID = "QTEScene";
const DEFAULT_COOLDOWN = 45;

export interface SpecialMinigameRequest {
    monsterId: string;
    actionId: string;
    sceneId: string;
    roomId: string;
    duration?: number;
}

export interface SpecialMinigameResult {
    success?: boolean;
    ignored?: boolean;
}

export class SpecialActionBehavior implements ISpecialActionBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "special_minigame",
        name: "Special minigames",
        description: "Handles monster special actions and minigames"
    };

    private config: SpecialActionConfig;
    private events: IEventEmitter;

    private active = false;
    private accepted = false;
    private elapsed = 0;
    private resolved = false;
    private cooldown = 0;

    private monster?: Monster;

    constructor(
        config: SpecialActionConfig,
        events: IEventEmitter
    ) {
        this.config = config;
        this.events = GameSystems.getInstance().eventsBus;
    }

    get meta() {
        return SpecialActionBehavior.meta;
    }

    public onAttach(monster: Monster): void {
        this.monster = monster;
    }

    public onDetach(_monster: Monster): void {
        this.reset();
        this.monster = undefined;
    }

    public applyConfig(config: Record<string, unknown>): void {
        this.config = {
            ...this.config,
            ...config
        };
    }

    public update(monster: Monster): void {
        if (!monster.isActive || this.resolved) return;

        if (this.cooldown > 0) {
            this.cooldown--;
        }

        if (
            !this.active &&
            this.cooldown <= 0 &&
            monster.state === "special"
        ) {
            this.start(monster);
        }

        if (!this.accepted) {
            if (!this.config.duration || this.config.duration <= 0) return;

            this.elapsed++;

            if (this.elapsed >= this.config.duration) {
                this.resolve(false, true);
            }
        }
    }
    public accept(): void {
        if (!this.active || this.resolved) return;

        this.elapsed = 0;
    }
    private start(monster: Monster): void {
        if (this.active || this.resolved) return;

        this.active = true;
        this.elapsed = 0;

        const request: SpecialMinigameRequest = {
            monsterId: monster.id,
            sceneId: this.config.sceneId ?? DEFAULT_SCENE_ID,
            actionId: this.config.actionId,
            roomId: this.config.roomId ?? monster.currentRoom,
            duration: this.config.duration,
        };

        this.events.emit("monster:special-start", request);
    }

    public resolve(success: boolean, ignored = false): void {
        if (!this.active || this.resolved) return;

        this.resolved = true;
        this.active = false;
        this.cooldown = this.config.cooldown ?? DEFAULT_COOLDOWN;

        if (!this.monster) {
            this.reset();
            return;
        }

        this.monster.state = "idle";

        this.events.emit("monster:special-finish", {
            monsterId: this.monster.id,
            actionId: this.config.actionId,
            result: { success, ignored },
        });

        this.reset();
    }

    private reset(): void {
        this.active = false;
        this.accepted = false;
        this.elapsed = 0;
        this.resolved = false;
    }

    public onLose(request: SpecialMinigameRequest): void {
        switch (request.actionId) {
            case "hacker_qte":
                const floorManager = GameSystems.getInstance().floorManager;
                floorManager.deactivateAll();
                
                break;

            case "chalk_desk": {
                const monster = GameSystems.getInstance().monsterManager.getById(request.monsterId);
                if (!monster) return;

                monster.state = "attacking";
                break;
            }
        }
    }
}