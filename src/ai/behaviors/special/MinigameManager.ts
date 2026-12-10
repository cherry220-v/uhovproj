import type { IEventEmitter } from "../../../engine/events";
import type { MonsterManager } from "../../MonsterManager";
import { ISpecialActionBehavior } from "../IBehavior";
import { SpecialMinigameRequest, SpecialMinigameResult } from "./SpecialActionBehavior";

interface MinigameManagerOptions {
    game: Phaser.Game;
    events: IEventEmitter;
    monsters: MonsterManager;
}

export class MinigameManager {
    private events: IEventEmitter;
    private monsters: MonsterManager;
    private game: Phaser.Game;

    private activeRequest: SpecialMinigameRequest | null = null;
    private ignoreTimer?: Phaser.Time.TimerEvent;
    private pendingRequest: SpecialMinigameRequest | null = null;
    
    constructor(options: MinigameManagerOptions) {
        this.game = options.game;
        this.events = options.events;
        this.monsters = options.monsters;

        this.events.on(
            "monster:special-start",
            this.startSpecial,
            this
        );

        this.events.on(
            "monster:special-finish",
            this.finishSpecial,
            this
        );

        this.events.on(
            "minigame:accept",
            this.onAcceptMinigame,
            this
        );
    }

    private onAcceptMinigame(request: SpecialMinigameRequest): void {
        if (this.activeRequest) return;

        if (
            !this.pendingRequest ||
            this.pendingRequest.monsterId !== request.monsterId ||
            this.pendingRequest.actionId !== request.actionId
        ) return;

        const monster = this.monsters.getById(request.monsterId);
        if (!monster) return;

        const behavior = monster.getBehavior<ISpecialActionBehavior>(
            "special_minigame"
        );

        if (!behavior) return;

        behavior.accept();

        this.activeRequest = request;
        this.pendingRequest = null;

        this.events.emit("monitor:minigame-pending-end", request);
    }

    private startSpecial(request: SpecialMinigameRequest): void {
        if (this.pendingRequest) return;

        this.pendingRequest = request;

        this.events.emit("monitor:minigame-pending", request);

        this.game.sound.play("qte_alarm");
    }

    private finishSpecial(event: {
        monsterId: string;
        actionId: string;
        result: SpecialMinigameResult;
    }): void {
        if (!this.activeRequest) {
            // QTE ещё не принят игроком (таймаут или предмет сбил запрос):
            // чистим ожидание, иначе очередь мини-игр зависнет навсегда
            if (
                this.pendingRequest &&
                this.pendingRequest.monsterId === event.monsterId &&
                this.pendingRequest.actionId === event.actionId
            ) {
                const request = this.pendingRequest;
                this.pendingRequest = null;
                this.events.emit("monitor:minigame-pending-end", request);
            }
            return;
        }

        if (
            event.monsterId !== this.activeRequest.monsterId ||
            event.actionId !== this.activeRequest.actionId
        ) return;

        const request = this.activeRequest;

        this.activeRequest = null;

        this.ignoreTimer?.remove();
        this.ignoreTimer = undefined;

        const monster = this.monsters.getById(event.monsterId);
        if (!monster) return;

        const behavior = monster.getBehavior<ISpecialActionBehavior>(
            "special_minigame"
        );

        if (!behavior) return;

        behavior.resolve(event.result.success === true);
        if (!event.result.success) behavior.onLose(request);

        if (event.result.ignored) {
            behavior.onLose(request);
            this.applyIgnorePenalty(request);
        }
    }

    private applyIgnorePenalty(
        request: SpecialMinigameRequest
    ): void {
        
        console.log("Ты проигнорировал специальное событие. Мы порвём тебе туз")
    }

    public destroy(): void {
        this.ignoreTimer?.remove();

        this.events.off(
            "monster:special-start",
            this.startSpecial,
            this
        );

        this.events.off(
            "monster:special-finish",
            this.finishSpecial,
            this
        );

        this.events.off(
            "minigame:accept",
            this.onAcceptMinigame,
            this
        );
    }
}