import { BehaviorRegistry } from "./BehaviorRegistry";

import { DefaultMovingBehavior } from "./movement/DefaultMoving";
import { SpecialActionBehavior } from "./special/SpecialActionBehavior";
import { SpecialMimicBehavior } from "./movement/MimicBehavior";
import { FloorMovingBehavior } from "./movement/FloorMovingBehavior";
import { SpecialFloorAttackBehavior } from "./attack/FloorAttackBehavior";
import { DefaultAttackBehavior } from "./attack/DefaultAttackBehavior";
import { DoorAttackBehavior } from "./attack/DoorAttackBehavior";
import { ItemDodgeAttackBehavior } from "./attack/ItemDodgeAttack";
import { RandomBehavior } from "./special/RandomBehavior";
import { SoundBehavior } from "./special/SoundBehavior";
import { ChalkStealBehavior } from "./special/ChalkStealBehavior";
import { TutorialBehavior } from "./special/TutorialBehavior";
import { TutorialControllerBehavior } from "./special/TutorialControllerBehavior";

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

BehaviorRegistry.register(
    DefaultAttackBehavior.meta,
    DefaultAttackBehavior
);

BehaviorRegistry.register(
    DoorAttackBehavior.meta,
    DoorAttackBehavior
);

BehaviorRegistry.register(
    ItemDodgeAttackBehavior.meta,
    ItemDodgeAttackBehavior
);

BehaviorRegistry.register(
    RandomBehavior.meta,
    RandomBehavior
);

BehaviorRegistry.register(
    SoundBehavior.meta,
    SoundBehavior
);

BehaviorRegistry.register(
    ChalkStealBehavior.meta,
    ChalkStealBehavior
);

BehaviorRegistry.register(
    TutorialBehavior.meta,
    TutorialBehavior
);

BehaviorRegistry.register(
    TutorialControllerBehavior.meta,
    TutorialControllerBehavior
);