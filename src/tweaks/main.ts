import { Pane, FolderApi } from 'tweakpane';
import { CFG } from './config';
import { DeskManager } from '../engine/DeskManager'; // <-- поправь путь под свой проект
import { GameSystems } from '../engine/GameSystems';

let currentPane: Pane | null = null;
let monsterFolder: FolderApi | null = null;

export function initDebugPane(scene: Phaser.Scene): Pane {
  if (currentPane) {
    currentPane.dispose();
    currentPane = null;
    monsterFolder = null;
  }

  CFG.disableDesk = false;

  const pane = new Pane({ title: 'DEBUG // NIGHT SCENE' });
  currentPane = pane;
  pane.hidden = CFG.hidden;

  // Отслеживаем, взаимодействует ли пользователь прямо сейчас с панелью
  let isInteracting = false;

  pane.element.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    isInteracting = true;
  });

  window.addEventListener('pointerup', () => {
    isInteracting = false;
  });

  scene.input.keyboard?.on('keydown-BACKQUOTE', () => {
    CFG.hidden = !CFG.hidden;
    pane.hidden = CFG.hidden;
  });

  // Автообновление раз в 500 мс (для isActive, intelligence, currentRoom, state и т.д.)
  scene.time.addEvent({
    delay: 500,
    loop: true,
    callback: () => {
      if (
        !pane.hidden &&
        !isInteracting &&
        !pane.element.contains(document.activeElement)
      ) {
        pane.refresh();
      }
    },
  });

  pane
    .addBinding(CFG, 'disableDesk', { label: 'disableDesk' })
    .on('change', () => {
        CFG.disableDesk = true;
    });

  if (CFG.monsters.length > 0) {
    if (!CFG.monsters.some((m) => m.id === CFG.selectedMonsterId)) {
      CFG.selectedMonsterId = CFG.monsters[0].id;
    }

    const options: Record<string, string> = {};
    for (const m of CFG.monsters) {
      options[`${m.name} (${m.id})`] = m.id;
    }

    pane
      .addBinding(CFG, 'selectedMonsterId', {
        label: 'Монстр',
        options: options,
      })
      .on('change', () => {
        refreshMonstersUI(scene);
      });
  }

  refreshMonstersUI(scene);

  return pane;
}

export function refreshMonstersUI(scene?: Phaser.Scene): void {
  if (!currentPane) return;

  if (monsterFolder) {
    monsterFolder.dispose();
    monsterFolder = null;
  }

  if (CFG.monsters.length === 0) {
    monsterFolder = currentPane.addFolder({ title: 'Монстры (не загружены)' });
    return;
  }

  const activeMonster =
    CFG.monsters.find((m) => m.id === CFG.selectedMonsterId) ?? CFG.monsters[0];

  monsterFolder = currentPane.addFolder({
    title: `Настройки: ${activeMonster.name}`,
  });

  const nullableProxy = {
    get spot() {
      return activeMonster.spot ?? '';
    },
    set spot(val: string) {
      activeMonster.spot = val.trim() === '' ? null : val;
    },
  };
  if (CFG.disableDesk) GameSystems.getInstance().deskManager.increase();

  monsterFolder.addBinding(activeMonster, 'isActive', { label: 'Активен' });
  monsterFolder.addBinding(activeMonster, 'isVisible', { label: 'Видим' });

  monsterFolder.addBinding(activeMonster, 'intelligence', {
    label: 'Интеллект (AI)',
    min: 0,
    max: 10,
    step: 1,
  });

  monsterFolder.addBinding(activeMonster, 'state', {
    label: 'Состояние',
    options: {
      Idle: 'idle',
      Moving: 'moving',
      Watching: 'watching',
      Special: 'special',
      'Try-Attacking': 'try-attacking',
      Attacking: 'attacking',
      Returning: 'returning',
    },
  });

  monsterFolder.addBinding(activeMonster, 'currentRoom', { label: 'Комната' });
  monsterFolder.addBinding(nullableProxy, 'spot', { label: 'Точка (spot)' });

  monsterFolder.addButton({ title: 'Сбросить атаку' }).on('click', () => {
    activeMonster.cancelAttack(true);
    currentPane?.refresh();
  });

  monsterFolder.addButton({ title: 'Заставить атаковать' }).on('click', () => {
    activeMonster.state = 'attacking';
    currentPane?.refresh();
  });
}
