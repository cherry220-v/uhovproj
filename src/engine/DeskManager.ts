import { GameSystems } from "./GameSystems";

export class DeskManager {
    private charge = 5;
    private readonly minCharge = 1;
    private readonly maxCharge = 5;

    private tickCounter = 0;
    private readonly decayTicks = 20;

    public getCharge(): number {
        return this.charge;
    }

    public onGameTick(): void {
        this.tickCounter++;

        if (this.tickCounter >= this.decayTicks) {
            this.tickCounter = 0;
            this.decrease();
        }
    }

    public increase(): void {
        if (this.charge >= this.maxCharge) return;

        this.charge++;
    }

    private decrease(): void {
        if (this.charge <= this.minCharge) {
            const monster = GameSystems.getInstance().monsterManager.getById("manakova");
            if (!monster) return;

            monster.state = "attacking";
        }

        this.charge--;
    }

    public reset(): void {
        this.charge = this.maxCharge;
        this.tickCounter = 0;
    }
}