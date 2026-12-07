import { FloorManager } from "./FloorManager";
import { SPos } from "./utils";

interface FloorConfig {
    cameras: string[];
}

export interface RoomConfig {
    id: string;
    name: string;

    ways: Record<string, number>;
    specialWays?: Record<string, number>;

    cameras?: Record<string, { active: boolean }>;
    isSpecial?: boolean;
}

export interface CameraConfig {
    id: string;
    layers: Record<string, number>;
    spots: Record<string, SPos>;
}

export interface LayerAsset {
    key: string;
    floor: number;
    file: string;
}

type JsonLoader<T> = () => Promise<T>;

const floorModules = import.meta.glob<FloorConfig>(
    "../../data/rooms/*/camera_view.json",
    { import: "default" }
);

const roomModules = import.meta.glob<RoomConfig>(
    "../../data/rooms/**/?f*.json",
    { import: "default" }
);

const cameraModules = import.meta.glob<CameraConfig>(
    "../../data/layers/**/*.json",
    { import: "default" }
);

export class RoomGraph {
    private floors = new Map<number, FloorConfig>();
    private rooms = new Map<string, RoomConfig>();
    private cameras = new Map<string, CameraConfig>();

    private initialized = false;
    private initialization?: Promise<void>;

    private constructor(configs?: RoomConfig[]) {
        if (configs) {
            this.rooms = new Map(
                configs.map(room => [room.id, room])
            );
            this.initialized = true;
        }
    }

    public static async create(): Promise<RoomGraph> {
        const graph = new RoomGraph();
        await graph.initialize();
        return graph;
    }

    private initialize(): Promise<void> {
        if (this.initialized) return Promise.resolve();
        if (this.initialization) return this.initialization;

        this.initialization = (async () => {
            const floorEntries = await Promise.all(
                Object.entries(floorModules).map(async ([path, loader]) => {
                    const floor = Number(
                        path.match(/\/(\d+)\/camera_view\.json$/)?.[1]
                    );

                    if (!floor) return null;

                    return [floor, await loader()] as const;
                })
            );

            for (const entry of floorEntries) {
                if (!entry) continue;

                const [floor, config] = entry;
                this.floors.set(floor, config);
            }

            const roomEntries = await Promise.all(
                Object.values(roomModules).map(loader => loader())
            );

            const cameraEntries = await Promise.all(
                Object.entries(cameraModules).map(async ([path, loader]) => {
                    const config = await loader();

                    const cameraId = path
                        .split("/")
                        .pop()
                        ?.replace(/\.json$/, "");

                    return cameraId
                        ? [cameraId, config] as const
                        : null;
                })
            );

            for (const room of roomEntries) {
                if (room?.id) {
                    this.rooms.set(room.id, room);
                }
            }

            for (const entry of cameraEntries) {
                if (!entry) continue;

                const [cameraId, config] = entry;
                this.cameras.set(cameraId, config);
            }

            this.initialized = true;
        })();

        return this.initialization;
    }

    public getRoom(id: string): RoomConfig | undefined {
        this.assertInitialized();
        return this.rooms.get(id);
    }

    public getRooms(): RoomConfig[] {
        this.assertInitialized();
        return [...this.rooms.values()];
    }

    public getCameras(): CameraConfig[] | null {
        this.assertInitialized();
        return [...this.cameras.values()];
    }

    public getFloorCameras(floor: number): { id: string; config: CameraConfig }[] {
        this.assertInitialized();

        const roomIds = this.floors.get(floor)?.cameras ?? [];

        return roomIds.flatMap(roomId => {
            return [...this.cameras.entries()]
                .filter(([cameraId]) => cameraId.startsWith(`${roomId}.`))
                .map(([id, config]) => ({ id, config }));
        });
    }

    public getCameraActive(cameraId: string): boolean {
        this.assertInitialized();
        return this.rooms.get(this.getCameraIdRoom(cameraId)!)?.cameras?.[cameraId]?.active ?? false;
    }

    public setCameraActive(cameraId: string, active: boolean): void {
        this.assertInitialized();

        const roomId = this.getCameraIdRoom(cameraId);
        if (!roomId) return;

        const camera = this.rooms.get(roomId)?.cameras?.[cameraId];
        if (!camera) return;

        camera.active = active;
    }

    public getCameraIdRoom(cameraId: string): string | undefined {
        if (cameraId === undefined) return;
        return cameraId.split('.').slice(0, 2).join('.');
    }

    public getRoomCameras(roomId: string): string[] {
        const room = this.getRoom(roomId);

        return Object.keys(room?.cameras ?? {});
    }

    public getCamera(cameraId: string): CameraConfig | undefined {
        this.assertInitialized();
        return this.cameras.get(cameraId);
    }

    public getSpots(cameraId: string): Record<string, SPos> {
        return this.getCamera(cameraId)?.spots ?? {};
    }

    public getSpot(cameraId: string, spotId: string): SPos | undefined {
        this.assertInitialized();
        return this.cameras.get(cameraId)?.spots[spotId];
    }

    public getRandomSpot(cameraId: string): string | null {
        const spots = Object.keys(this.getSpots(cameraId));

        if (spots.length === 0) return null;

        return spots[Math.floor(Math.random() * spots.length)];
    }

    public getNextCamera(
        floor: number,
        activeCamera: string,
        floorManager: FloorManager,
        prev = false
    ): string {
        this.assertInitialized();

        const cameras = this.getFloorCameras(floor).map(camera => camera.id);

        if (cameras.length === 0) return `${floor}f.1s.1`;

        if (floor !== floorManager.getFloorFromCamera(activeCamera)) {
            return prev ? cameras.at(-1)! : cameras[0];
        }

        const i = cameras.indexOf(activeCamera);

        if (i === -1) return prev ? cameras.at(-1)! : cameras[0];

        const step = prev ? -1 : 1;
        return cameras[(i + step + cameras.length) % cameras.length];
    }
    
    public getLayerAssets(): LayerAsset[] {
        this.assertInitialized();
        const assets: LayerAsset[] = [];

        for (const [cameraId, camera] of this.cameras.entries()) {
            const floor = Number(cameraId.match(/^(\d+)f/)?.[1]);
            if (!floor) continue;

            for (const key of Object.keys(camera.layers ?? {})) {
                assets.push({
                    key,
                    floor,
                    file: key
                });
            }
        }

        return assets;
    }

    private assertInitialized(): void {
        if (!this.initialized) {
            throw new Error("RoomGraph is not initialized");
        }
    }
}