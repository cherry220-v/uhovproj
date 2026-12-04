import { profile } from "../meta/profile";
import { ITEM_ORDER, ITEM_NAMES } from "../meta/items";
import { Energy } from "./Energy";
import {
    ENERGY_CAMERA_DRAIN_PER_SEC,
    ENERGY_IDLE_DRAIN_PER_SEC,
    ENERGY_MINIGAME_COST,
    ITEM_ENERGY_EFFECT,
    STARTING_BURN_COUNT,
} from "./rules";
import { IEventEmitter } from "./events";

export interface InventoryEntry {
    id: string;
    name: string;
    count: number;
}

export type UseItemResult =
    | { ok: true; id: string; energyRestored: number; energyNow: number }
    | { ok: false; id: string; reason: "not_owned" | "no_effect" | "already_full" | "depleted" };

export class Player {
    private eventBus!: IEventEmitter;
    public readonly energy: Energy;
    private inventoryData: Map<string, number> = new Map();

    private usedItems: Set<string> = new Set();
    private nightItems: Map<string, number> = new Map();

    private isUsingCameras: boolean = false;
    private isInAScene: boolean = false;

    constructor(eventBus: IEventEmitter) {
        this.energy = new Energy();
        this.eventBus = eventBus;
        const savedInventory = profile.getInventory();
        this.inventoryData = new Map(
            Object.entries(savedInventory)
        );

        this.eventBus.on("player:item-used", this.onItemUsed);
        this.eventBus.on("player:item-gotf", this.itemGotF);

        this.eventBus.on("player:move", this.onMove);
        this.eventBus.on("player:cameras", this.onCameras);
        this.eventBus.on("player:looking-end", this.onLookingEnd);

        this.eventBus.on("night:tick", this.onNightTick);

        this.eventBus.on("night:end", this.saveInventory)
    }

    private onCameras = (payload?: { energyCost?: number }): void => {
        this.isUsingCameras = true;
    };
    private onMove = (payload: {sceneId: string}): void => {
        if (payload.sceneId !== "NightScene")
            this.isInAScene = true;
    };
    private onLookingEnd = (): void => {
        this.isUsingCameras = false;
        this.isInAScene = false;
    };

    private onNightTick = (): void => {
        if (this.isUsingCameras)
            this.energy.drain(ENERGY_CAMERA_DRAIN_PER_SEC);
        if (this.isInAScene)
            this.energy.drain(ENERGY_MINIGAME_COST);
        else
            this.energy.drain(ENERGY_IDLE_DRAIN_PER_SEC);
    };

    private saveInventory = (payload: {gameOver: boolean}) => {
        profile.setInventory(
            Object.fromEntries(this.inventoryData)
        );

        this.clearNightItems();
    }

    private onItemUsed = (payload: { itemid: string; player: Player }): void => {
        switch (payload.itemid) {
            case "burn": {
                this.energy.restorePercent(70);
                break;
            }
            case "monster": {
                this.energy.restorePercent(100);
                break;
            }
        }
    }
    private itemGotF = (payload: {itemid: string, count?: number}) => {
        this.addItem(payload.itemid, payload.count);
    }

    get coins(): number {
        return profile.money;
    }

    set coins(value: number) {
        profile.money = value;
    }

    addCoins(amount: number): void {
        if (amount <= 0) return;
        profile.money = profile.money + amount;
    }

    canAfford(amount: number): boolean {
        return amount >= 0 && profile.money >= amount;
    }

    spend(amount: number): boolean {
        if (!this.canAfford(amount)) return false;
        profile.money = profile.money - amount;
        return true;
    }

    itemCount(id: string): number {
        return (this.inventoryData.get(id) ?? 0)
            + this.nightItemCount(id);
    }

    hasItem(id: string): boolean {
        return this.itemCount(id) > 0;
    }

    addItem(id: string, count = 1): void {
        if (count <= 0) return;

        this.inventoryData.set(
            id,
            (this.inventoryData.get(id) ?? 0) + count
        );
    }

    inventory(): InventoryEntry[] {
        const ids = new Set([
            ...ITEM_ORDER,
            ...this.inventoryData.keys(),
            ...this.nightItems.keys(),
        ]);

        return [...ids]
            .map((id) => ({
                id,
                name: ITEM_NAMES[id] ?? id,
                count: this.itemCount(id),
            }))
            .filter((entry) => entry.count > 0);
    }

    markItemUsed(id: string): void {
        this.usedItems.add(id);
    }

    hasUsedItem(id: string): boolean {
        return this.usedItems.has(id);
    }

    hasUsedAnyItem(): boolean {
        return this.usedItems.size > 0;
    }

    getUsedItems(): string[] {
        return [...this.usedItems];
    }

    getUsedItemTypesCount(): number {
        return this.usedItems.size;
    }

    resetUsedItems(): void {
        this.usedItems.clear();
    }

    get nightsPassed(): number {
        return profile.nightsPassed;
    }

    isNightUnlocked(night: number): boolean {
        return profile.isNightUnlocked(night);
    }

    completeNight(night: number): number {
        return profile.completeNight(night);
    }

    startNight(): void {
        this.energy.resetForNight();
        this.resetUsedItems();
        this.clearNightItems();

        this.inventoryData = new Map(
            Object.entries(profile.getInventory())
        );
    }

    grantStartingItems(): void {
        this.addItem("burn", STARTING_BURN_COUNT);
    }

    useItem(id: string): UseItemResult {
        if (!this.hasItem(id)) {
            return { ok: false, id, reason: "not_owned" };
        }

        const effect = ITEM_ENERGY_EFFECT[id] ?? 0;
        const hasEnergyEffect = effect > 0;

        if (hasEnergyEffect && this.energy.isDepleted) {
            return { ok: false, id, reason: "depleted" };
        }

        if (hasEnergyEffect && this.energy.isFull) {
            return { ok: false, id, reason: "already_full" };
        }

        if (!this.removeItem(id, 1)) {
            return { ok: false, id, reason: "not_owned" };
        }

        const energyBefore = this.energy.current;

        this.markItemUsed(id);

        this.eventBus.emit("player:item-used", {
            itemid: id,
            player: this
        });

        return {
            ok: true,
            id,
            energyRestored: this.energy.current - energyBefore,
            energyNow: this.energy.current
        };
    }

    grantNightItem(id: string, count = 1): void {
        if (count <= 0) return;

        this.nightItems.set(
            id,
            (this.nightItems.get(id) ?? 0) + count
        );
    }

    nightItemCount(id: string): number {
        return this.nightItems.get(id) ?? 0;
    }

    hasNightItem(id: string): boolean {
        return this.nightItemCount(id) > 0;
    }

    removeItem(id: string, count = 1): boolean {
        if (count <= 0 || this.itemCount(id) < count) {
            return false;
        }

        let remaining = count;

        const nightCount = this.nightItemCount(id);
        const fromNight = Math.min(nightCount, remaining);

        if (fromNight > 0) {
            this.removeNightItem(id, fromNight);
            remaining -= fromNight;
        }

        if (remaining > 0) {
            const current = this.inventoryData.get(id) ?? 0;
            const left = current - remaining;

            if (left > 0) {
                this.inventoryData.set(id, left);
            } else {
                this.inventoryData.delete(id);
            }
        }

        return true;
    }

    removeNightItem(id: string, count = 1): boolean {
        const current = this.nightItemCount(id);

        if (count <= 0 || current < count) {
            return false;
        }

        const remaining = current - count;

        if (remaining === 0) {
            this.nightItems.delete(id);
        } else {
            this.nightItems.set(id, remaining);
        }

        return true;
    }

    clearNightItems(): void {
        this.nightItems.clear();
    }
    
}