import { Monster } from "./Monster";
import type { IEventEmitter } from "../engine/events";
import Phaser from "phaser";
import { Player } from "../engine/Player";

export interface MonsterManagerOptions {
    events: IEventEmitter;
}

export class MonsterManager {
    private monsters: Map<string, Monster> = new Map();
    private disabledMonsters = new Set<string>();
    private events: IEventEmitter;

    constructor(options: MonsterManagerOptions) {
        this.events = options.events;

        this.events.on("night:tick", (payload: {time: string}) => this.update(payload.time))

        this.events.on("player:item-used", this.onItemUsed);
        this.events.on("monster:attack-blocked", this.onAttackBlocked);
    }

    private onAttackBlocked = (data: { monsterId: string }) => {
        const monster = this.monsters.get(data.monsterId);
        if (!monster) return;
        monster.cancelAttack();
    };

    private onItemUsed = (payload: { itemid: string; player: Player }): void => {
        switch (payload.itemid) {
            case "hair": {
                this.disableMonsterById("burda");
                break;
            }

            case "pass_skip": {
                this.disableMonsterById("korban_v2");
                break;
            }

            case "chatgpt_pro": {
                this.getById("kalambet")?.removeBehavior("special_qte");
                break;
            }

            case "coca_tea": {
                this.getById("kalambet")?.deactivate();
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

    public isDisabled(monster: Monster): boolean {
        return this.disabledMonsters.has(monster.id);
    }

    public update(time?: string): void {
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