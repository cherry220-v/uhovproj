import { Monster } from "../ai/Monster";

export class CFG {
  static hidden: boolean = false;
  static monsters: Monster[] = [];
  static selectedMonsterIndex: number = 0;
  static disableDesk = false;
}
