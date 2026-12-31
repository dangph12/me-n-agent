import { IconRobot, IconSettingsAutomation, IconUser } from "@tabler/icons-react";

import type { ActorType } from "@/types/common";

export const ACTOR_ICONS: Record<ActorType, typeof IconUser> = {
  human: IconUser,
  agent: IconRobot,
  system: IconSettingsAutomation,
};
