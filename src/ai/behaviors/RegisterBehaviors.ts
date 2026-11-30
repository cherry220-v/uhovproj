import { BehaviorRegistry } from "./BehaviorRegistry";

import { DefaultMovingBehavior } from "./movement/DefaultMoving";
import { SpecialActionBehavior } from "./special/SpecialActionBehavior";
import { SpecialMimicBehavior } from "./movement/MimicBehavior";
import { FloorMovingBehavior } from "./movement/FloorMovingBehavior";
import { SpecialFloorAttackBehavior } from "./movement/SpecialFloorAttackBehavior";

BehaviorRegistry.register(
    DefaultMovingBehavior.meta,
    DefaultMovingBehavior
);

BehaviorRegistry.register(
    SpecialActionBehavior.meta,
    SpecialActionBehavior
);

BehaviorRegistry.register(
    SpecialMimicBehavior.meta,
    SpecialMimicBehavior
);

BehaviorRegistry.register(
    FloorMovingBehavior.meta,
    FloorMovingBehavior
);

BehaviorRegistry.register(
    SpecialFloorAttackBehavior.meta,
    SpecialFloorAttackBehavior
);