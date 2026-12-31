import type { AgentBrain, ToolGateway } from "@/automation/brain";

import type { Database } from "../database";
import { mockBrain } from "./mockBrain";
import { simulatedTools } from "./simulatedTools";

/** The only place that names the simulated model and tools; swap them here for real ones. */
export const dependencies: { brain: AgentBrain; tools: ToolGateway<Database> } = {
  brain: mockBrain,
  tools: simulatedTools,
};
