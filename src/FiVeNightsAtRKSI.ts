import { Pane } from 'tweakpane';
import type { FolderApi } from 'tweakpane';
import Phaser from 'phaser';
import type { Monster, MonsterState } from '../ai/Monster';
import type { Player } from '../engine/Player';
import { GameSystems } from '../engine/GameSystems';

interface SystemSettings {
    disableAttacks: boolean;
    disableDesk: boolean;
    disableEnergy: boolean;
    unlimitedItems: boolean;
}

let pane: Pane | null = null;
let monsterFolder: FolderApi | null = null;
let refreshEvent: Phaser.Time.TimerEvent | null = null;
let shutdownHandler: (() => void) | null = null;
let pointerUpHandler: (() => void) | null = null;
let itemUsedHandler: ((payload: { itemid: string; player: Player }) => void) | null = null;
let isInteracting = false;

const settings: SystemSettings = {
    disableAttacks: false,
    disableDesk: false,
    disableEnergy: false,
    unlimitedItems: false,
};

const previousRooms = new Map<string, string>();
const selectedLaughs = new Map<string, string>();

const STATE_OPTIONS: Record<string, MonsterState> = {
    Idle: 'idle',
    Moving: 'moving',
    Watching: 'watching',
    Special: 'special',
    'Try attacking': 'try-attacking',
    Attacking: 'attacking',
    Returning: 'returning',
};

function getSystems() {
    return GameSystems.getInstance();
}

function getMonsters(): Monster[] {
    return getSystems().monsterManager.getAll();
}

function getMonsterOptions(): Record<string, string> {
    const result: Record<string, string> = {};
    for (const monster of getMonsters()) {
        result[`${monster.name} (${monster.id})`] = monster.id;
    }
    return result;
}

function getRoomOptions(): Record<string, string> {
    const result: Record<string, string> = {};
    for (const room of getSystems().roomGraph.getRooms()) {
        result[`${room.name} (${room.id})`] = room.id;
    }
    return result;
}

function getCameraOptions(roomId: string): Record<string, string> {
    const result: Record<string, string> = {};
    const graph = getSystems().roomGraph;
    for (const cameraId of graph.getRoomCameras(roomId)) {
        result[cameraId] = cameraId;
    }
    return result;
}

function getSpotOptions(cameraId: string): Record<string, string> {
    const result: Record<string, string> = {};
    for (const spotId of Object.keys(getSystems().roomGraph.getSpots(cameraId))) {
        result[spotId] = spotId;
    }
    return result;
}

function getMonsterSounds(monster: Monster): string[] {
    const sounds = monster.sounds;
    if (!sounds) return [];

    return [...new Set([
        ...(sounds.move ?? []),
        ...(sounds.attack ?? []),
        ...(sounds.watching ?? []),
        ...(sounds.laugh ?? []),
    ])];
}

function setReturningOnArrival(): void {
    const monsters = getMonsters();
    const aliveIds = new Set(monsters.map(monster => monster.id));

    for (const monster of monsters) {
        const oldRoom = previousRooms.get(monster.id);
        const newRoom = monster.currentRoom;

        if (
            settings.disableAttacks &&
            oldRoom !== undefined &&
            oldRoom !== newRoom &&
            monster.targetRoom === newRoom
        ) {
            monster.state = 'returning';
        }

        previousRooms.set(monster.id, newRoom);
    }

    for (const id of previousRooms.keys()) {
        if (!aliveIds.has(id)) previousRooms.delete(id);
    }
}

function applyContinuousSettings(): void {
    const systems = getSystems();

    if (settings.disableDesk) {
        systems.deskManager.increase();
    }

    if (settings.disableEnergy) {
        systems.player.energy.restore(50);
    }

    setReturningOnArrival();
}

function disposePane(): void {
    refreshEvent?.remove();
    refreshEvent = null;

    if (pane && pointerUpHandler) {
        window.removeEventListener('pointerup', pointerUpHandler);
    }
    pointerUpHandler = null;

    if (itemUsedHandler) {
        getSystems().eventsBus.off('player:item-used', itemUsedHandler);
        itemUsedHandler = null;
    }

    pane?.dispose();
    pane = null;
    monsterFolder = null;
    shutdownHandler = null;
    previousRooms.clear();
    selectedLaughs.clear();
}

export function initFiVeNightsAtRKSI(scene: Phaser.Scene): Pane {
    disposePane();

    const systems = getSystems();
    const currentMonsters = getMonsters();
    for (const monster of currentMonsters) {
        previousRooms.set(monster.id, monster.currentRoom);
    }

    const selected = {
        monsterId: currentMonsters[0]?.id ?? '',
    };

    pane = new Pane({ title: 'FiVeNightsAtRKSI' });
    const currentPane = pane;

    currentPane.element.addEventListener('pointerdown', event => {
        event.stopPropagation();
        isInteracting = true;
    });

    pointerUpHandler = () => { isInteracting = false; };
    window.addEventListener('pointerup', pointerUpHandler);

    const systemsFolder = currentPane.addFolder({ title: 'Systems' });
    systemsFolder.addBinding(settings, 'disableAttacks', {
        label: 'Disable attacks',
    });
    systemsFolder.addBinding(settings, 'disableDesk', {
        label: 'Disable desk',
    });
    systemsFolder.addBinding(settings, 'disableEnergy', {
        label: 'Disable energy',
    });
    systemsFolder.addBinding(settings, 'unlimitedItems', {
        label: 'Unlimited items',
    });

    itemUsedHandler = payload => {
        if (settings.unlimitedItems) {
            payload.player.addItem(payload.itemid, 1);
        }
    };
    systems.eventsBus.on('player:item-used', itemUsedHandler);

    systemsFolder.addButton({ title: 'Complete night' }).on('click', () => {
        systems.eventsBus.emit('night:end', { gameOver: false });
    });

    const monstersFolder = currentPane.addFolder({ title: 'Monsters' });
    if (currentMonsters.length > 0) {
        monstersFolder.addBinding(selected, 'monsterId', {
            label: 'Monster',
            options: getMonsterOptions(),
        }).on('change', () => rebuildMonsterFolder(scene, monstersFolder, selected));
    }

    const nightFolder = currentPane.addFolder({ title: 'Night' });
    nightFolder.addButton({ title: 'Next hour' }).on('click', () => {
        systems.nightManager.nextHour();
    });

    rebuildMonsterFolder(scene, monstersFolder, selected);

    refreshEvent = scene.time.addEvent({
        delay: 500,
        loop: true,
        callback: () => {
            applyContinuousSettings();
            if (!currentPane.hidden && !isInteracting) {
                currentPane.refresh();
            }
        },
    });

    const togglePane = () => {
        if (!pane) return;
        pane.hidden = !pane.hidden;
    };
    scene.input.keyboard?.on('keydown-BACKQUOTE', togglePane);

    shutdownHandler = () => {
        scene.input.keyboard?.off('keydown-BACKQUOTE', togglePane);
        disposePane();
    };
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, shutdownHandler);
    scene.events.once(Phaser.Scenes.Events.DESTROY, shutdownHandler);

    return currentPane;
}

function rebuildMonsterFolder(
    scene: Phaser.Scene,
    parent: FolderApi,
    selected: { monsterId: string },
): void {
    monsterFolder?.dispose();
    monsterFolder = null;

    const monster = getSystems().monsterManager.getById(selected.monsterId);
    if (!monster) {
        monsterFolder = parent.addFolder({ title: 'Monster (not selected)' });
        return;
    }

    const graph = getSystems().roomGraph;
    const folder = parent.addFolder({ title: `${monster.name} (${monster.id})` });
    monsterFolder = folder;

    folder.addBinding(monster, 'isActive', { label: 'Is active' });
    folder.addBinding(monster, 'state', {
        label: 'State',
        options: STATE_OPTIONS,
    });
    folder.addBinding(monster, 'intelligence', {
        label: 'Intelligence',
        min: 0,
        max: 10,
        step: 1,
    });

    folder.addBinding(monster, 'currentRoom', {
        label: 'Current room',
        options: getRoomOptions(),
    }).on('change', () => rebuildMonsterFolder(scene, parent, selected));

    const targetProxy = {
        get targetRoom(): string { return monster.targetRoom ?? ''; },
        set targetRoom(value: string) { monster.targetRoom = value || null; },
    };
    folder.addBinding(targetProxy, 'targetRoom', {
        label: 'Target room',
        options: { '— none —': '', ...getRoomOptions() },
    });

    const cameraProxy = {
        get camera(): string {
            return monster.camera ?? getSystems().roomGraph.getRoomCameras(monster.currentRoom)[0] ?? '';
        },
        set camera(value: string) {
            monster.camera = value || null;
            const availableSpots = Object.keys(graph.getSpots(value));
            if (!availableSpots.includes(monster.spot ?? '')) {
                monster.spot = availableSpots[0] ?? null;
            }
        },
    };
    const cameraOptions = getCameraOptions(monster.currentRoom);
    if (Object.keys(cameraOptions).length > 0) {
        folder.addBinding(cameraProxy, 'camera', {
            label: 'Camera',
            options: cameraOptions,
        }).on('change', () => rebuildMonsterFolder(scene, parent, selected));
    }

    const spotProxy = {
        get spot(): string { return monster.spot ?? ''; },
        set spot(value: string) { monster.spot = value || null; },
    };
    const spotOptions = getSpotOptions(cameraProxy.camera);
    if (Object.keys(spotOptions).length > 0) {
        folder.addBinding(spotProxy, 'spot', {
            label: 'Spot',
            options: spotOptions,
        });
    }

    folder.addButton({ title: 'Monster attack' }).on('click', () => {
        const deathText = monster.deathTexts?.[0] ?? 'Вы не пережили эту ночь.';
        getSystems().eventsBus.emit('monster:attack', { monster, deathText });
    });

    folder.addButton({ title: 'Monster disable attack' }).on('click', () => {
        monster.state = 'returning';
        monster.targetRoom = null;
        monster.quickTarget = null;
        monster.pendingAttack = false;
    });

    const soundOptions = getMonsterSounds(monster);
    if (soundOptions.length > 0) {
        const soundProxy = {
            get sound(): string {
                return selectedLaughs.get(monster.id) ?? soundOptions[0];
            },
            set sound(value: string) {
                selectedLaughs.set(monster.id, value);
            },
        };

        folder.addBinding(soundProxy, 'sound', {
            label: 'Laugh sound',
            options: Object.fromEntries(soundOptions.map(sound => [sound, sound])),
        });

        folder.addButton({ title: 'Laugh' }).on('click', () => {
            const sound = selectedLaughs.get(monster.id) ?? soundOptions[0];
            if (sound) getSystems().eventsBus.emit('monster:laugh', { sound });
        });
    }
}
