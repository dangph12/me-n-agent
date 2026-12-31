import {
  IconBolt,
  IconBrain,
  IconGitBranch,
  type Icon,
  IconPencilBolt,
  IconRobot,
  IconSend,
  IconUserCheck,
} from "@tabler/icons-react";

import type { NodeCategory } from "@/types/workflow";

export const CATEGORY_ICONS: Record<NodeCategory, Icon> = {
  trigger: IconBolt,
  agent: IconRobot,
  ai: IconBrain,
  logic: IconGitBranch,
  approval: IconUserCheck,
  action: IconPencilBolt,
  notification: IconSend,
};
