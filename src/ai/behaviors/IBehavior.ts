import type { Monster } from "../Monster";
import { SpecialMinigameRequest } from "./special/SpecialActionBehavior";

export interface BehaviorMeta {
    type: string;
    name: string;
    description?: string;
}

export interface BehaviorConfig {
    type: string;
    config: Record<string, unknown>;
}

export abstract class IBehavior {
    public abstract readonly meta: BehaviorMeta;

    public onAttach(_monster: Monster): void {}
    public onDetach(_monster: Monster): void {}

    public applyConfig(_config: Record<string, unknown>): void {}

    public abstract update(
        monster: Monster
    ): void;
}

export interface ISpecialActionBehavior extends IBehavior {
    accept(): void;
    resolve(success: boolean): void;
    onLose(request: SpecialMinigameRequest): void;
}