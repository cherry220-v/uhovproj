import type { NightConfig, NightHourConfig } from "./NightRegistry";
import type { MonsterManager } from "../ai/MonsterManager";
import { Monster } from "../ai/Monster";
import { IEventEmitter } from "../engine/events";
import { Player } from "../engine/Player";
import { GameSystems } from "../engine/GameSystems";

export interface NightManagerOptions {
    monsters: MonsterManager;
    events: IEventEmitter;
    scene: Phaser.Scene;

    setFloorActive: (floor: number, active: boolean) => void;
}

export class NightManager {
    private events: IEventEmitter;
    private config: NightConfig;
    private monsters: MonsterManager;
    private scene!: Phaser.Scene;
    private timer!: Phaser.Time.TimerEvent;

    private setFloorActive: NightManagerOptions["setFloorActive"];

    private currentHour = 0;
    private minute = 0;
    private running = false;
    public gameOver = false;

    constructor(
        config: NightConfig,
        options: NightManagerOptions
    ) {
        this.config = config;
        this.monsters = options.monsters;
        this.events = options.events;
        this.scene = options.scene;

        this.setFloorActive = options.setFloorActive;
        this.events.on("player:item-used", this.onItemUsed);
    }

    public isPaused(): boolean {
        return GameSystems.getInstance().paused;
    }
    private onItemUsed = (payload: { itemid: string; player: Player }): void => {
        switch (payload.itemid) {
            case "pass_skip": {
                if (this.currentHour >= 3) break;
                this.nextHour(false);
                break;
            }

            case "koshkina_skip": {
                if (this.currentHour >= 3) break;
                this.minute = 0;
                this.currentHour +=2;
                this.nextHour(false);
                break;
            }
        }
    }

    public setConfig(config: NightConfig) {this.config = config;}

    public startNight(): void {
        if (this.running) return;

        this.running = true;
        this.currentHour = -1;
        this.minute = 0;

        this.activateFloors();

        this.events.emit("night:start", {
            nightId: Number(this.config.id.replace(/^night_/, '')),
            duration: this.config.duration,
        });

        this.timer = this.scene.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => this.tick(),
        });
        this.nextHour(false);
    }

    public nextHour(emit=true): void {
        if (!this.running) return;

        this.currentHour++;

        if (this.currentHour >= this.config.duration) {
            this.finishNight();
            return;
        }

        const hourConfig = this.config.hours[String(this.currentHour)];

        if (!hourConfig) {
            console.warn(`Missing config for hour ${this.currentHour}`);
            return;
        }

        this.applyHour(hourConfig);
        if(emit) this.events.emit("night:hour-next", {});
    }

    public tick(): void {
        if (!this.running || GameSystems.getInstance().paused) return;

        this.minute++;

        if (this.minute >= 60) {
            this.minute = 0;
            this.nextHour();
        }

        this.events.emit("night:tick", {
            time: `${this.currentHour}:${String(this.minute).padStart(2, "0")}`,
        });

    }

    public timeStr(): string {
        return String(this.currentHour+":"+this.minute);
    }

    private activateFloors(): void {
        for (const [floor, active] of Object.entries(this.config.floors)) {
            this.setFloorActive(Number(floor), active);
        }
    }

    private applyHour(config: NightHourConfig): void {
        const activeIds = new Set(config.activeMonsters);

        for (const monster of this.monsters.getAll()) {
            const active = activeIds.has(monster.id);

            monster.isActive = active;

            if (!active) continue;

            const settings = config.monsters[monster.id];

            if (!settings) continue;

            if (settings.intelligence !== undefined) {
                monster.intelligence = settings.intelligence;
            }

            this.applyBehaviors(monster, settings.behaviors);
        }
    }

    private applyBehaviors(
        monster: Monster,
        behaviors?: Record<string, Record<string, unknown>>
    ): void {
        if (!behaviors) return;

        for (const [type, config] of Object.entries(behaviors)) {
            const behavior = monster.getBehavior(type);

            if (!behavior) {
                console.warn(
                    `Monster ${monster.id} has no behavior: ${type}`
                );
                continue;
            }

            behavior.applyConfig(config);
        }
    }

    private finishNight(): void {
        this.running = false;
        this.timer?.remove();

        for (const monster of this.monsters.getAll()) {
            monster.isActive = false;
        }
        this.events.emit("night:end", {gameOver: this.gameOver});
    }

    public getCurrentHour(): number {
        return this.currentHour;
    }

    public isRunning(): boolean {
        return this.running;
    }

    public getConfig(): NightConfig {
        return this.config;
    }
}