import { Monster } from "./Monster";
import type { BehaviorConfig } from "./behaviors/IBehavior";
import type { IEventEmitter } from "../engine/events";
import type { RoomGraph } from "../engine/RoomConfig";
import { BehaviorManager } from "./behaviors/BehaviorManager";

export interface MonsterConfig {
    id: string;
    name: string;
    startRoom: string;
    behaviors: BehaviorConfig[];
    deathTexts: string[];

    sounds: {
        move: string[];
        attack: string[];
        watching: string[];
    };
}

export interface MonsterFactoryOptions {
    events: IEventEmitter;
    graph: RoomGraph;
}

export class MonsterFactory {
    private events: IEventEmitter;
    private graph: RoomGraph;

    constructor({ events, graph }: MonsterFactoryOptions) {
        this.events = events;
        this.graph = graph;
    }

    public create(config: MonsterConfig): Monster {
        const monster = new Monster(
            config.id,
            config.name,
            config.startRoom,
            config.deathTexts,
            config.sounds
        );

        const behaviors = BehaviorManager.createMany(config.behaviors ?? [], {
            events: this.events,
            graph: this.graph,
        });

        for (const behavior of behaviors) {
            monster.addBehavior(behavior);
        }

        return monster;
    }

    public createMany(configs: MonsterConfig[]): Monster[] {
        return configs.map(config => this.create(config));
    }
}