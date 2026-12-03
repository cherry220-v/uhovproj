import type { FloorManager } from '../engine/FloorManager';

interface RoomModuleData {
    id?: string;
    name?: string;
    cameras?: Record<string, { active: boolean }>;
    ways?: Record<string, number>;
    specialWays?: Record<string, number>;
    spots?: { id: string }[];
    isSpecial?: boolean;
}

export const roomModules = import.meta.glob<RoomModuleData>(
    '../../data/rooms/**/?f*.json',
    {
        import: 'default',
    }
);

const floorModules = import.meta.glob<{ cameras: string[] }>(
    '../../data/rooms/*/camera_view.json',
    {
        import: 'default',
    }
);

export interface CameraData {
    id: string;
    name: string;

    ways: Record<string, number>;
    specialWays?: Record<string, number>;

    cameras: Record<string, {
        active: boolean;
    }>;

    spots: {
        id: string;
    }[];

    isSpecial: boolean;
}

interface CameraInfo {
    name: string;
    active: boolean;
}
export const cameraDataMap: Record<string, CameraInfo> = {};
const roomNameMap: Record<string, string> = {};

export let floorMap: Record<number, { cameras: string[] } | undefined> = {};

let initialized = false;
let initialization: Promise<void> | undefined;

export function initializeRoomData(): Promise<void> {
    if (initialized) return Promise.resolve();

    if (initialization) return initialization;

    initialization = (async () => {
        const roomData = await Promise.all(
            Object.values(roomModules).map(loader => loader())
        );

        for (const data of roomData) {
            if (data?.id) {
                roomNameMap[data.id] = data.name ?? data.id;
            }

            if (!data?.cameras) continue;

            for (const [cameraId, cameraConfig] of Object.entries(data.cameras)) {
                cameraDataMap[cameraId] = {
                    name: data.name ?? cameraId,
                    active: cameraConfig?.active ?? true,
                };
            }
        }

        const floorData = await Promise.all(
            Object.entries(floorModules).map(async ([path, loader]) => ({
                floor: Number(path.match(/\/(\d+)\/camera_view\.json$/)?.[1]),
                config: await loader(),
            }))
        );

        const map: Record<number, { cameras: string[] }> = {};

        for (const { floor, config } of floorData) {
            if (!floor) continue;

            map[floor] = {
                cameras: config.cameras.flatMap(roomId => {
                    const prefix = `${roomId}.`;

                    return Object.keys(cameraDataMap)
                        .filter(cameraId => cameraId.startsWith(prefix));
                }),
            };
        }

        floorMap = map;
        initialized = true;
    })();
    return initialization;
}

export function getRoomIdFromCamera(cameraId: string): string {
    return cameraId.split('.').slice(0, 2).join('.');
}

function normalizeCameraId(cameraId: string): string {
    if (cameraDataMap[cameraId]) return cameraId;

    const withSpot = `${cameraId}.1`;

    if (cameraDataMap[withSpot]) return withSpot;

    return cameraId;
}

export function getCameraName(camera: string): string {
    return cameraDataMap[camera]?.name
        ?? roomNameMap[getRoomIdFromCamera(camera)]
        ?? camera;
}

export function getNextCamera(
    floor: number,
    activeCamera: string,
    floorManager: FloorManager,
    prev = false
): string {
    const cameras = floorMap[floor]?.cameras ?? [];

    const defaultCamera = `${floor}f.1s.1`;

    if (cameras.length === 0) return defaultCamera;

    const activeFloor = floorManager.getFloorFromCamera(activeCamera);

    if (activeFloor !== floor) {
        return prev
            ? cameras.at(-1) ?? defaultCamera
            : cameras[0] ?? defaultCamera;
    }

    const currentIndex = cameras.indexOf(activeCamera);

    if (currentIndex === -1) {
        return cameras[0] ?? defaultCamera;
    }

    const step = prev ? -1 : 1;

    const nextIndex =
        (currentIndex + step + cameras.length) % cameras.length;

    return cameras[nextIndex] ?? defaultCamera;
}
