import { IEventEmitter } from "../../../engine/events";
import type { Monster } from "../../Monster";
import type { IBehavior, BehaviorMeta, BehaviorConfig } from "../IBehavior";
import { SpecialActionConfig } from "./SpecialActionBehavior";

export class TutorialBehavior implements IBehavior {
    public static readonly meta: BehaviorMeta = {
        type: "tutorial",
        name: "Tutorial",
        description: "0 интеллекта"
    };
    get meta() {
        return TutorialBehavior.meta;
    }
    constructor(        config: SpecialActionConfig,
            events: IEventEmitter) {}

    public onAttach(monster: Monster): void {
        monster.intelligence = 0;
    }

    public update(monster: Monster): void {
        monster.intelligence = 0;
    }

    public onDetach(monster: Monster): void {}
    public applyConfig(config: Record<string, unknown>): void {}
}