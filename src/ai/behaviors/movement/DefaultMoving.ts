import { IBehavior } from "../IBehavior";
import type { BehaviorMeta } from "../IBehavior";
import type { Monster } from "../../Monster";
import type { RoomGraph, RoomConfig } from "../../../engine/RoomConfig";
import { IEventEmitter } from "../../../engine/events";
import { randomChoice } from "../../../engine/utils";

type LaughT = "floor" | "target";

export interface DefaultMovingConfig {
    default_target: string;
    agression: number;
    spProgression: number;
    laugh?: LaughT;
    chances: {
        s: number;
        sp: number;
        e: number;
    };
}

type MovingMode = "idle" | "moving" | "returning";

export class DefaultMovingBehavior extends IBehavior {
    private events: IEventEmitter;
    public static readonly meta: BehaviorMeta = {
        type: "default_moving",
        name: "Default Moving",
        description: "Стандартное перемещение монстра"
    };

    public readonly meta: BehaviorMeta = DefaultMovingBehavior.meta;

    /** Исходная конфигурация */
    private readonly dconfig: DefaultMovingConfig;

    /** Рабочая конфигурация */
    private config: DefaultMovingConfig;

    /** Текущие накопленные вероятности */
    private chances: {
        s: number;
        sp: number;
        e: number;
    };

    private readonly graph: RoomGraph;

    /** Текущая выбранная точка маршрута */
    private selectedWay: string | null = null;

    /** Сколько шагов осталось пройти до следующей комнаты */
    private remainingTicks: number = 0;

    /** Внутренний режим движения */
    private mode: MovingMode = "idle";

    /** Сколько игровых часов уже обработано */
    private processedHours: number = 0;

    /** Ожидание после посещения комнаты */
    private restTicks: number = 0;

    /** Блокировка обычного движения */
    private blocked: boolean = false;

    constructor(config: DefaultMovingConfig, context: { graph: RoomGraph; events: IEventEmitter }) {
        super();
        this.graph = context.graph;
        this.events = context.events;

        this.events.on("night:hour-next", () => this.processGameHours());

        this.dconfig = {
            ...config,
            chances: { ...config.chances }
        };

        this.config = {
            ...config,
            chances: { ...config.chances }
        };

        this.chances = { ...config.chances };
        this.config.laugh = this.config.laugh ?? "target";
    }

    public onAttach(monster: Monster): void {
        monster.targetRoom = this.config.default_target;
        monster.spot = this.pickSpot(monster.currentRoom);

        this.mode = "idle";
        this.restTicks = this.randomRest();
        this.selectedWay = null;
        this.remainingTicks = 0;
    }

    public update(monster: Monster): void {
        if (!monster.isActive) return;

        this.processTick(monster);
    }

    private processTick(monster: Monster): void {
        if (
            monster.state === "watching" ||
            monster.state === "special" ||
            monster.state === "attacking" ||
            monster.state === "try-attacking"
        ) {
            this.blocked = true;
            return;
        }

        if (this.blocked) {
            this.blocked = false;
            if (monster.hasBehavior("special_minigame"))
                this.resetAfterSpecial();
        }

        if (monster.state === "returning") {
            this.mode = "returning";
        }

        if (this.mode === "returning") {
            this.processReturning(monster);
            return;
        }

        if (this.mode === "moving") {
            this.processMovement(monster);
            return;
        }

        if (this.restTicks > 0) {
            this.restTicks--;
            return;
        }

        const movementChance = Math.min(
            100,
            Math.max(0, monster.intelligence * 10)
        );

        if (Math.random() * 100 >= movementChance) {
            return;
        }

        this.chooseDestination(monster);
    }

    private processGameHours(): void {
        this.processedHours++;

        this.chances.sp = Math.min(
            100,
            this.chances.sp + this.config.spProgression
        );
    }

    public resetAfterSpecial(): void {
        this.chances = { ...this.dconfig.chances };
    }

    private chooseDestination(monster: Monster): void {
        const room = this.graph.getRoom(monster.currentRoom);

        if (!room) return;

        const destination = this.selectDestination(room);

        if (!destination) {
            this.mode = "idle";
            return;
        }

        const path = this.findPath(
            monster.currentRoom,
            destination
        );

        if (!path || path.length < 2) {
            this.mode = "idle";
            return;
        }

        monster.quickTarget = path[1];

        const targetRoom = monster.targetRoom;

        if (targetRoom) {
            const shouldLaugh = this.config.laugh === "target"
                ? monster.quickTarget === targetRoom
                : this.getFloor(monster.quickTarget) === this.getFloor(targetRoom);
            if (shouldLaugh) {
                this.events.emit("monster:laugh", {
                    sound: randomChoice(monster.sounds!.laugh ?? []) ?? ""
                });
            }
        }

        this.beginMovement(monster, path[1]);
    }
    private getFloor(roomId: string): number | null {
        const match = roomId.match(/^(\d+)f\./i);
        return match ? Number(match[1]) : null;
    }
private selectDestination(room: RoomConfig): string | null {
    const ways = Object.keys(room.ways ?? {});
    if (ways.length === 0) return null;

    // Специальные комнаты среди обычных переходов
    const specialRooms = ways.filter((id) =>
        this.graph.getRoom(id)?.isSpecial === true
    );

    const stairs = ways.filter(id => id.endsWith(".s"));

    const ordinary = ways.filter(
        id => !id.endsWith(".s") &&
              !specialRooms.includes(id)
    );

    const stairChance = Math.min(
        100,
        Math.max(0, this.chances.s + this.config.agression * 5)
    );

    if (this.chances.sp > 50) {
        const special = this.rollSpecial(specialRooms);
        if (special) return special;

        const stair = this.rollStairs(stairs, stairChance);
        if (stair) return stair;
    } else {
        const stair = this.rollStairs(stairs, stairChance);
        if (stair) return stair;

        const special = this.rollSpecial(specialRooms);
        if (special) return special;
    }

    if (ordinary.length > 0) {
        return this.randomItem(ordinary);
    }

    if (stairs.length > 0) {
        return this.randomItem(stairs);
    }

    return this.randomItem(ways);
}

    private rollSpecial(specialWays: string[]): string | null {
        if (specialWays.length === 0) return null;

        if (Math.random() * 100 >= this.chances.sp) {
            return null;
        }

        return this.randomItem(specialWays);
    }

    private rollStairs(
        stairs: string[],
        chance: number
    ): string | null {
        if (stairs.length === 0) return null;

        if (Math.random() * 100 >= chance) {
            return null;
        }

        return this.randomItem(stairs);
    }

    private findPath(
        start: string,
        destination: string
    ): string[] | null {
        if (start === destination) return [start];

        const queue: string[] = [start];
        const visited = new Set<string>([start]);
        const parent = new Map<string, string>();

        while (queue.length > 0) {
            const current = queue.shift()!;

            const room = this.graph.getRoom(current);
            if (!room) continue;

            const neighbors = Object.keys(room.ways ?? {});

            for (const next of neighbors) {
                if (visited.has(next)) continue;

                visited.add(next);
                parent.set(next, current);

                if (next === destination) {
                    return this.buildPath(parent, start, destination);
                }

                queue.push(next);
            }
        }

        return null;
    }

    private buildPath(
        parent: Map<string, string>,
        start: string,
        destination: string
    ): string[] {
        const path: string[] = [];
        let current = destination;

        path.push(current);

        while (current !== start) {
            const previous = parent.get(current);

            if (!previous) {
                return [];
            }

            current = previous;
            path.push(current);
        }

        path.reverse();
        return path;
    }

    private beginMovement(
        monster: Monster,
        destination: string
    ): void {
        const room = this.graph.getRoom(monster.currentRoom);

        if (!room) return;

        const normalDistance = room.ways?.[destination];
        const specialDistance = room.specialWays?.[destination];

        let distance: number | undefined;

        if (typeof normalDistance === "number") {
            distance = normalDistance;
        } else if (typeof specialDistance === "number") {
            distance = specialDistance;
        }

        if (distance === undefined || distance <= 0) {
            this.mode = "idle";
            monster.quickTarget = null;
            return;
        }

        this.selectedWay = destination;
        this.remainingTicks = distance;
        this.mode = "moving";
        monster.state = "moving";
    }

    private processMovement(monster: Monster): void {
        if (!this.selectedWay || this.remainingTicks <= 0) {
            this.finishMovementStep(monster);
            return;
        }

        const movementChance = Math.min(
            100,
            Math.max(0, monster.intelligence * 10)
        );

        if (Math.random() * 100 >= movementChance) {
            return;
        }

        this.remainingTicks--;

        if (this.remainingTicks > 0) {
            return;
        }

        this.finishMovementStep(monster);
    }

    private finishMovementStep(monster: Monster): void {
        if (!this.selectedWay) {
            this.mode = "idle";
            return;
        }

        const oldFloor = Number(monster.currentRoom.split("f.")[0]);

        monster.currentRoom = this.selectedWay;
        monster.spot = this.pickSpot(monster.currentRoom);

        const newFloor = Number(monster.currentRoom.split("f.")[0]);

        if (oldFloor !== newFloor) {
            this.events.emit("monster:move-floor", {
                monster,
                floor: newFloor
            });
        }

        this.selectedWay = null;
        this.remainingTicks = 0;
        this.mode = "idle";

        const room = this.graph.getRoom(monster.currentRoom);

        if (room?.isSpecial && monster.hasBehavior("special_minigame")) {
            monster.state = "special";
            monster.quickTarget = null;
            return;
        }

        this.restTicks = this.randomRest();
        monster.state = "idle";
    }

    public failAttack(monster: Monster): void {
        this.selectedWay = null;
        this.remainingTicks = 0;
        this.restTicks = 0;

        monster.quickTarget = null;

        this.mode = "returning";
        monster.state = "returning";

        this.blocked = false;
    }

    private processReturning(monster: Monster): void {
        if (monster.currentRoom === monster.startRoom) {
            this.finishReturning(monster);
            return;
        }

        if (!this.selectedWay) {
            const path = this.findPath(
                monster.currentRoom,
                monster.startRoom
            );

            if (!path || path.length < 2) {
                this.finishReturning(monster);
                return;
            }

            this.beginReturnStep(monster, path[1]);
            return;
        }

        const movementChance = Math.min(
            100,
            Math.max(0, monster.intelligence * 10)
        );

        if (Math.random() * 100 >= movementChance) {
            return;
        }

        this.remainingTicks--;

        if (this.remainingTicks > 0) {
            return;
        }

        monster.currentRoom = this.selectedWay;
        monster.spot = this.pickSpot(monster.currentRoom);

        this.selectedWay = null;
        this.remainingTicks = 0;

        if (monster.currentRoom === monster.startRoom) {
            this.finishReturning(monster);
        }
    }

    private beginReturnStep(
        monster: Monster,
        destination: string
    ): void {
        const room = this.graph.getRoom(monster.currentRoom);

        if (!room) {
            this.finishReturning(monster);
            return;
        }

        const distance = room.ways?.[destination];

        if (typeof distance !== "number" || distance <= 0) {
            this.finishReturning(monster);
            return;
        }

        this.selectedWay = destination;
        this.remainingTicks = distance;
        monster.quickTarget = destination;
    }

    private finishReturning(monster: Monster): void {
        monster.currentRoom = monster.startRoom;
        monster.camera = this.pickCamera(monster.currentRoom);
        monster.spot = this.pickSpot(monster.camera);

        monster.quickTarget = null;

        monster.targetRoom = this.config.default_target;

        this.selectedWay = null;
        this.remainingTicks = 0;
        this.restTicks = this.randomRest();

        this.mode = "idle";
        monster.state = "idle";
    }

    private pickCamera(roomId: string): string | null {
        return randomChoice(this.graph.getRoomCameras(roomId));
    }

    private pickSpot(cameraId: string): string | null {
        return this.graph.getRandomSpot(cameraId);
    }

    private randomRest(): number {
        return 3 + Math.floor(Math.random() * 4);
    }

    private randomItem<T>(items: T[]): T {
        return items[Math.floor(Math.random() * items.length)];
    }

    public applyConfig(config: Record<string, unknown>): void {
        if (typeof config.agression === "number") {
            this.config.agression = config.agression;
        }

        if (typeof config.spProgression === "number") {
            this.config.spProgression = config.spProgression;
        }

        if (
            typeof config.chances === "object" &&
            config.chances !== null
        ) {
            const chances = config.chances as Partial<
                DefaultMovingConfig["chances"]
            >;

            this.config.chances = {
                ...this.config.chances,
                ...chances
            };
        }
    }
}