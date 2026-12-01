import { RoomConfig, RoomGraph } from "./RoomConfig";
import { roomModules } from "../scenes/Cameras";

export async function buildRoomGraph(): Promise<RoomGraph> {
    const configs = await Promise.all(
        Object.values(roomModules).map(loader => loader())
    );

    return new RoomGraph(
        configs.filter(
            (room): room is RoomConfig => !!room?.id && !!room?.ways
        )
    );
}