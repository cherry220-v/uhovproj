
// import { Pane, FolderApi } from 'tweakpane';
// import { CFG } from './config';
// import { GameSystems } from '../engine/GameSystems';
// import { RoomGraph } from '../engine/RoomConfig';

// let currentPane: Pane | null = null;
// let monsterFolder: FolderApi | null = null;

// function getRoomGraph(): RoomGraph {
//     return GameSystems.getInstance().roomGraph;
// }

// function getCameraOptions(): Record<string, string> {
//     const options: Record<string, string> = {};
//     const graph = getRoomGraph();

//     for (const config of graph.getCameras()!) {
//         const room = graph.getRoom(graph.getCameraIdRoom(config.id)!)!;
//         options[`${room.name} (${config.id})`] = config.id;
//     }

//     return options;
// }

// function getSpotOptions(cameraId: string): Record<string, string> {
//     const spots = getRoomGraph().getSpots(cameraId);
//     const options: Record<string, string> = {};

//     for (const spotId of Object.keys(spots)) {
//         options[spotId] = spotId;
//     }

//     return options;
// }

// export function initDebugPane(scene: Phaser.Scene): Pane {
//     if (currentPane) {
//         currentPane.dispose();
//         currentPane = null;
//         monsterFolder = null;
//     }

//     CFG.disableDesk = false;

//     const pane = new Pane({ title: 'DEBUG // NIGHT SCENE' });
//     currentPane = pane;
//     pane.hidden = CFG.hidden;

//     let isInteracting = false;

//     pane.element.addEventListener('pointerdown', (e) => {
//         e.stopPropagation();
//         isInteracting = true;
//     });

//     window.addEventListener('pointerup', () => {
//         isInteracting = false;
//     });

//     scene.input.keyboard?.on('keydown-BACKQUOTE', () => {
//         CFG.hidden = !CFG.hidden;
//         pane.hidden = CFG.hidden;
//     });

//     scene.time.addEvent({
//         delay: 500,
//         loop: true,
//         callback: () => {
//             if (
//                 !pane.hidden &&
//                 !isInteracting &&
//                 !pane.element.contains(document.activeElement)
//             ) {
//                 pane.refresh();
//             }
//         },
//     });

//     pane
//         .addBinding(CFG, 'disableDesk', { label: 'disableDesk' })
//         .on('change', () => {
//             CFG.disableDesk = true;
//         });

//     if (CFG.monsters.length > 0) {
//         if (!CFG.monsters.some(m => m.id === CFG.selectedMonsterId)) {
//             CFG.selectedMonsterId = CFG.monsters[0].id;
//         }

//         const options: Record<string, string> = {};

//         for (const monster of CFG.monsters) {
//             options[`${monster.name} (${monster.id})`] = monster.id;
//         }

//         pane
//             .addBinding(CFG, 'selectedMonsterId', {
//                 label: 'Монстр',
//                 options,
//             })
//             .on('change', () => {
//                 refreshMonstersUI(scene);
//             });
//     }

//     refreshMonstersUI(scene);

//     return pane;
// }

// export function refreshMonstersUI(scene?: Phaser.Scene): void {
//     if (!currentPane) return;

//     if (monsterFolder) {
//         monsterFolder.dispose();
//         monsterFolder = null;
//     }

//     if (CFG.monsters.length === 0) {
//         monsterFolder = currentPane.addFolder({
//             title: 'Монстры (не загружены)',
//         });
//         return;
//     }

//     const activeMonster =
//         CFG.monsters.find(m => m.id === CFG.selectedMonsterId) ??
//         CFG.monsters[0];

//     const graph = getRoomGraph();

//     monsterFolder = currentPane.addFolder({
//         title: `Настройки: ${activeMonster.name}`,
//     });

//     if (CFG.disableDesk) {
//         GameSystems.getInstance().deskManager.increase();
//     }

//     monsterFolder.addBinding(activeMonster, 'isActive', {
//         label: 'Активен',
//     });

//     monsterFolder.addBinding(activeMonster, 'isVisible', {
//         label: 'Видим',
//     });

//     monsterFolder.addBinding(activeMonster, 'intelligence', {
//         label: 'Интеллект (AI)',
//         min: 0,
//         max: 10,
//         step: 1,
//     });

//     monsterFolder.addBinding(activeMonster, 'state', {
//         label: 'Состояние',
//         options: {
//             Idle: 'idle',
//             Moving: 'moving',
//             Watching: 'watching',
//             Special: 'special',
//             'Try-Attacking': 'try-attacking',
//             Attacking: 'attacking',
//             Returning: 'returning',
//         },
//     });

//     // Камера выбирается отдельно, currentRoom при этом хранит ID комнаты.
//     const currentRoomCameras = graph.getRoomCameras(
//         activeMonster.currentRoom
//     );

//     const cameraProxy = {
//         get camera(): string {
//             return currentRoomCameras[0] ?? '';
//         },

//         set camera(cameraId: string) {
//             activeMonster.currentRoom =
//                 graph.getCameraIdRoom(cameraId);
//         },
//     };

//     const cameraBinding = monsterFolder.addBinding(cameraProxy, 'camera', {
//         label: 'Камера',
//         options: getCameraOptions(),
//     });

//     cameraBinding.on('change', ({ value }) => {
//         const spots = graph.getSpots(value);

//         activeMonster.spot = Object.keys(spots)[0] ?? null;

//         refreshMonstersUI(scene);
//     });

//     const spotProxy = {
//         get spot(): string {
//             return activeMonster.spot ?? '';
//         },

//         set spot(value: string) {
//             activeMonster.spot = value || null;
//         },
//     };

//     monsterFolder.addBinding(spotProxy, 'spot', {
//         label: 'Точка',
//         options: getSpotOptions(cameraProxy.camera),
//     });

//     monsterFolder.addButton({
//         title: 'Сбросить атаку',
//     }).on('click', () => {
//         activeMonster.cancelAttack(true);
//         currentPane?.refresh();
//     });

//     monsterFolder.addButton({
//         title: 'Заставить атаковать',
//     }).on('click', () => {
//         activeMonster.state = 'attacking';
//         currentPane?.refresh();
//     });
// }
export function initDebugPane() {};