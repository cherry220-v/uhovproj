import { ItemDodgeAttackBehavior } from "./behaviors/attack/ItemDodgeAttack";
import type { IBehavior } from "./behaviors/IBehavior";

export type MonsterState =
    | "idle"
    | "moving"
    | "watching"
    | "special"
    | "try-attacking"
    | "attacking"
    | "returning";

export class Monster {
    public readonly id: string;
    public readonly name: string;

    public intelligence: number = 0;

    public state: MonsterState = "idle";

    public startRoom: string;
    public currentRoom: string;

    public camera: string | null = null;
    public spot: string | null = null;

    public pose: string | null = "default";
    public targetRoom: string | null = null;
    public quickTarget: string | null = null;
    public deathTexts: string[] | null;

    public sounds: {
        move?: string[];
        attack?: string[];
        watching?: string[];
        laugh?: string[];
    } | null;

    private behaviors: IBehavior[] = [];

    public pendingAttack: boolean = false;
    public isActive: boolean = false;
    public isVisible: boolean = false;

    constructor(
        id: string,
        name: string,
        startRoom: string,
        deathTexts: string[],
        sounds: {
        move?: string[];
        attack?: string[];
        watching?: string[];
        laugh?: string[];
    }
    ) {
        this.id = id;
        this.name = name;
        this.startRoom = startRoom;
        this.currentRoom = startRoom;
        this.deathTexts = deathTexts;
        this.sounds = sounds;
    }

    public cancelAttack(item=false): void {
        if (!item && this.hasBehavior("item_dodge_attack")) return;
        this.state = "returning";
        this.targetRoom = null;
        this.quickTarget = null;
        this.pendingAttack = false;
    }

    public addBehavior(behavior: IBehavior): void {
        this.behaviors.push(behavior);
        behavior.onAttach?.(this);
    }

    public removeBehavior(type: string): void {
        const index = this.behaviors.findIndex(
            b => b.meta.type === type
        );

        if (index === -1) return;

        const behavior = this.behaviors[index];

        behavior.onDetach?.(this);
        this.behaviors.splice(index, 1);
    }

    public getBehavior<T extends IBehavior>(
        type: string
    ): T | undefined {
        return this.behaviors.find(
            b => b.meta.type === type
        ) as T | undefined;
    }

    public hasBehavior(type: string): boolean {
        return this.behaviors.some(
            b => b.meta.type === type
        );
    }

    public update(): void {
        if (!this.isActive) return;

        for (const behavior of this.behaviors) {
            behavior.update(this);
        }
    }

    public activate(): void {
        this.isActive = true;
    }

    public deactivate(): void {
        this.isActive = false;
    }
}