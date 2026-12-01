import type { MonsterConfig } from "./MonsterFactory";

const monsterConfigs = import.meta.glob<MonsterConfig>(
    "../../data/monsters/*.json",
    {
        import: "default",
    }
);

export class MonsterRegistry {
    private static monsters: Map<string, MonsterConfig> = new Map();

    public static async get(id: string): Promise<MonsterConfig | undefined> {
        const cached = this.monsters.get(id);
        if (cached) return cached;

        const path = `../../data/monsters/${id}.json`;
        const loader = monsterConfigs[path];

        if (!loader) return undefined;

        const config = await loader() as MonsterConfig;

        if (!config?.id) return undefined;

        this.monsters.set(config.id, config);
        return config;
    }

    public static async getAll(): Promise<MonsterConfig[]> {
        const configs = await Promise.all(
            Object.entries(monsterConfigs).map(async ([path, loader]) => {
                const id = path.split("/").pop()?.replace(".json", "");

                if (id && this.monsters.has(id)) {
                    return this.monsters.get(id)!;
                }

                const config = await loader() as MonsterConfig;

                if (!config?.id) return undefined;

                this.monsters.set(config.id, config);
                return config;
            })
        );

        return configs.filter(
            (config): config is MonsterConfig => config !== undefined
        );
    }

    public static has(id: string): boolean {
        return this.monsters.has(id);
    }
}