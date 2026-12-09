import { Monster } from "./Monster";
import type { IEventEmitter } from "../engine/events";
import Phaser from "phaser";
import { Player } from "../engine/Player";
import { ISpecialActionBehavior } from "./behaviors/IBehavior";

export interface MonsterManagerOptions {
    events: IEventEmitter;
}

// Один night:tick = 1 секунда = 1 игровая минута,
// значит 1 игровой час = 60 тиков
const TICKS_PER_GAME_HOUR = 60;

export class MonsterManager {
    private monsters: Map<string, Monster> = new Map();
    private disabledMonsters = new Set<string>();
    private disabledTimers = new Map<string, number>();
    private events: IEventEmitter;

    constructor(options: MonsterManagerOptions) {
        this.events = options.events;

        this.events.on("night:tick", (payload: {time: string}) => this.update(payload.time))

        this.events.on("player:item-used", this.onItemUsed);
        this.events.on("monster:attack-blocked", this.onAttackBlocked);
        this.events.on("night:end", this.onNightEnd);
    }

    private onNightEnd = (_payload: { gameOver: boolean }): void => {
        this.clearTimedDisables();
    };

    private onAttackBlocked = (data: { monsterId: string }) => {
        const monster = this.monsters.get(data.monsterId);
        if (!monster) return;
        monster.cancelAttack();
    };

    private onItemUsed = (payload: { itemid: string; player: Player }): void => {
        switch (payload.itemid) {

            case "pass_skip": {
                this.disableMonsterById("korban_v2");
                break;
            }

            case "chatgpt_pro": {
                // Отключаем Каламбета на 1 игровой час (60 тиков)
                this.disableMonsterForTicks("kalambet", TICKS_PER_GAME_HOUR);
                break;
            }
        }
    }

    public add(monster: Monster): void {
        if (this.monsters.has(monster.id)) {
            console.warn(`Monster ${monster.id} already exists`);
            return;
        }

        this.monsters.set(monster.id, monster);
    }

    public getById(id: string): Monster | undefined {
        return this.monsters.get(id);
    }

    public getAll(): Monster[] {
        return Array.from(this.monsters.values());
    }

    public has(id: string): boolean {
        return this.monsters.has(id);
    }

    public remove(id: string): boolean {
        const monster = this.monsters.get(id);

        if (!monster) return false;

        this.monsters.delete(id);
        return true;
    }

    public get size(): number {
        return this.monsters.size;
    }

    public disableMonster(monster: Monster): void {
        this.disabledMonsters.add(monster.id);
    }

    public disableMonsterById(id: string): void {
        this.disabledMonsters.add(id);
    }

    /** Отключает монстра на N игровых минут-тиков, затем включает обратно */
    public disableMonsterForTicks(id: string, ticks: number): void {
        const monster = this.monsters.get(id);
        if (!monster) return;

        this.disabledMonsters.add(id);
        this.disabledTimers.set(id, ticks);

        // Если Каламбет уже напал (state "attacking") — отзываем атаку,
        // иначе после включения обратно он мгновенно убьёт игрока
        if (monster.state === "attacking" || monster.pendingAttack) {
            monster.cancelAttack(true);
        }

        // Гасим висящий QTE-запрос Каламбета: resolve() эмитит
        // monster:special-finish, MinigameManager почистит ожидание,
        // а MonitorController скроет кнопку принятия на мониторе
        const behavior = monster.getBehavior<ISpecialActionBehavior>("special_minigame");
        behavior?.resolve(false);
    }

    public enableMonster(id: string): void {
        this.disabledMonsters.delete(id);
        this.disabledTimers.delete(id);
    }

    public clearTimedDisables(): void {
        for (const id of this.disabledTimers.keys()) {
            this.disabledMonsters.delete(id);
        }
        this.disabledTimers.clear();
    }

    private updateTimedDisables(): void {
        if (this.disabledTimers.size === 0) return;

        for (const [id, ticksLeft] of this.disabledTimers) {
            const left = ticksLeft - 1;

            if (left <= 0) {
                this.disabledTimers.delete(id);
                this.disabledMonsters.delete(id);
                console.log(`[MonsterManager] ${id} снова активен`);
            } else {
                this.disabledTimers.set(id, left);
            }
        }
    }

    public isDisabled(monster: Monster): boolean {
        return this.disabledMonsters.has(monster.id);
    }

    public update(time?: string): void {
        this.updateTimedDisables();

        for (const monster of this.monsters.values()) {
            if (this.isDisabled(monster)) continue;
            monster.update();
            switch (monster.state) {
            case "idle":
            case "moving":
            case "watching":
            case "special":
            case "returning":
                break;

            case "attacking":
                this.onAttack(monster);
                break;
        }
        }
    }

    private onAttack(monster: Monster): void {
        const deathText = monster.deathTexts!.length > 0
        ? Phaser.Utils.Array.GetRandom(monster.deathTexts!)
        : "Вы не пережили эту ночь.";
        this.events.emit("monster:attack", {
            monster: monster,
            deathText: deathText
        });
    }

    public tick(): void {
        for (const monster of this.monsters.values()) {
            this.events.emit("monster:tick", {
                monsterId: monster.id,
                roomId: monster.currentRoom,
            });
        }
    }

    public clear(): void {
        this.monsters.clear();
    }

    public destroy(): void {
        this.clear();
    }
}