import { Game } from "phaser";
import { GameEvents } from "./events";
import { GameSystems } from "./GameSystems";
import { SPos } from "./utils";

export interface TutorialKeyLock {
    type: "key";
    hint: string;
    data: GameEvents["tutorial:keypress"];
}

export interface TutorialEventLock {
    type: "event";
    hint: string;
    data: {
        event: keyof GameEvents;
        data?: Record<string, unknown>;
    };
}

export type TutorialLock = TutorialKeyLock | TutorialEventLock;

export class TutorialManager {
    private static hintText: Phaser.GameObjects.Text | null = null;

    static async waitForLock(
        scene: Phaser.Scene,
        hint: string,
        lock: TutorialLock
    ): Promise<boolean> {
        console.log(lock.type)
        switch (lock.type) {
            case "key":
                return (await this.waitForKey(scene, hint, lock.data)) !== null;

            case "event":
                return this.waitForEvent(scene, hint, lock.data);
        }
    }

    static async waitForKey(
        scene: Phaser.Scene,
        hint: string,
        key: GameEvents["tutorial:keypress"]
    ): Promise<GameEvents["tutorial:keypress"] | null> {
        const eventsBus = GameSystems.getInstance().eventsBus;

        this.showHint(scene, hint);
        GameSystems.getInstance().pause("tutorial");

        return new Promise(resolve => {
            let completed = false;

            const cleanup = () => {
                if (completed) return;
                completed = true;

                eventsBus.off("tutorial:keypress", callback);
                scene.events.off("shutdown", onShutdown);
                this.hideHint();
            };

            const callback = (
                payload: GameEvents["tutorial:keypress"]
            ) => {
                if (payload.code !== key.code) return;
                if (payload.shift !== key.shift) return;
                if (payload.ctrl !== key.ctrl) return;
                if (payload.alt !== key.alt) return;

                cleanup();
                GameSystems.getInstance().resume("tutorial");
                resolve(payload);
            };

            const onShutdown = () => {
                cleanup();
                resolve(null);
            };

            eventsBus.on("tutorial:keypress", callback);
            scene.events.once("shutdown", onShutdown);
        });
    }

    static async waitForEvent(
        scene: Phaser.Scene,
        hint: string,
        lock: TutorialEventLock["data"]
    ): Promise<boolean> {
        const eventsBus = GameSystems.getInstance().eventsBus;

        this.showHint(scene, hint);
        GameSystems.getInstance().pause("tutorial");

        return new Promise(resolve => {
            let completed = false;

            const cleanup = () => {
                if (completed) return;
                completed = true;

                eventsBus.off(lock.event, callback);
                scene.events.off("shutdown", onShutdown);
                this.hideHint();
            };

            const callback = (payload: unknown) => {
                if (
                    lock.data &&
                    !this.matchesPayload(payload, lock.data)
                ) {
                    return;
                }

                cleanup();
                GameSystems.getInstance().resume("tutorial");
                resolve(true);
            };

            const onShutdown = () => {
                cleanup();
                resolve(false);
            };

            eventsBus.on(lock.event, callback);
            scene.events.once("shutdown", onShutdown);
        });
    }

    private static matchesPayload(
        payload: unknown,
        expected: Record<string, unknown>
    ): boolean {
        if (typeof payload !== "object" || payload === null) {
            return false;
        }

        const actual = payload as Record<string, unknown>;

        return Object.entries(expected).every(
            ([key, value]) => actual[key] === value
        );
    }

    private static addToUiLayer(
        scene: Phaser.Scene,
        object: Phaser.GameObjects.GameObject
    ): void {
        const cameras = scene.cameras.cameras;

        const targetCamera = cameras.length > 1
            ? cameras[cameras.length - 1]
            : scene.cameras.main;

        for (const camera of cameras) {
            if (camera !== targetCamera) {
                camera.ignore(object);
            }
        }
    }

    private static showHint(
        scene: Phaser.Scene,
        text: string,
        pos?: SPos
    ): void {
        this.hintText?.destroy();

        this.hintText = scene.add.text(
            pos?.x ?? 20,
            pos?.y ?? 20,
            text
        );

        if (pos === undefined) {
            this.hintText.setRandomPosition(
                0,
                0,
                scene.scale.width-200,
                scene.scale.height-200
            );
        } else {
            this.hintText.setDisplaySize(
                pos.width ?? 200,
                pos.height ?? 30
            );
        }

        this.hintText.setDepth(10000);
        TutorialManager.addToUiLayer(scene, this.hintText);
    }

    private static hideHint(): void {
        this.hintText?.destroy();
        this.hintText = null;
    }
}