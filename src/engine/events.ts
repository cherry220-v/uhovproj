import { SpecialMinigameRequest, SpecialMinigameResult } from "../ai/behaviors/special/SpecialActionBehavior";
import { Monster } from "../ai/Monster";
import { Player } from "./Player";

export interface MonsterMovedEvent {
    monsterId: string;
    roomId: string;
    spotId: string;
}

export interface MonsterTickEvent {
    monsterId: string;
    roomId: string;
}

export interface GameEvents {
    "night:start": { nightId: number; duration: number; };
    "night:end": { gameOver: boolean; };
    "night:tick": { time: string; };
    "night:hour-next": {};

    "player:move": { sceneId: string };
    "player:cameras": {};
    "player:door": {};
    "player:item-used": { itemid: string, player: Player };
    "player:item-gotf": { itemid: string, count?: number };

    "player:looking-end": {};

    "monster:special-start": SpecialMinigameRequest;
    "monster:special-finish": {
        monsterId: string;
        actionId: string;
        result: SpecialMinigameResult;
    };
    "monster:mimic-sound": { monsterId: string, soundId: string, floor: number };
    "monster:floor-attack-start": {
        monster: Monster;
        floor: number;
        additionalPicture?: string;
    };

    "monster:floor-attack": {
        monster: Monster;
        floor: number;
        additionalPicture?: string;
    };
    "monster:attack-try": { monsterId: string };
    "monster:attack-finished": {
        monster: Monster;
    };
    "monster:attack-blocked": {
        monsterId: string;
    };
    "monster:tick": MonsterTickEvent;
    "monster:move": MonsterMovedEvent;
    "monster:laugh": { sound: string };
    "monster:attack": { monster: Monster, deathText: string };
    "monster:move-floor": { monster: Monster, floor: number };
    "monitor:minigame-pending": SpecialMinigameRequest;
    "monitor:minigame-pending-end": SpecialMinigameRequest;
    "minigame:accept": SpecialMinigameRequest;
    "roomview:set-layer-texture": { layerId: string };

    "tutorial:keypress": {
        key: string;
        code: string;
        shift: boolean;
        ctrl: boolean;
        alt: boolean;
    };
}

export interface IEventEmitter<Events = GameEvents> {
    emit<K extends keyof Events>(event: K, payload: Events[K]): boolean;

    on<K extends keyof Events>(
        event: K,
        callback: (payload: Events[K]) => void,
        context?: unknown
    ): this;

    off<K extends keyof Events>(
        event: K,
        callback: (payload: Events[K]) => void,
        context?: unknown
    ): this;

    once<K extends keyof Events>(
        event: K,
        callback: (payload: Events[K]) => void,
        context?: unknown
    ): this;
}