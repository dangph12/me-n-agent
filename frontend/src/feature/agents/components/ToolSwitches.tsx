import { Switch } from "@mantine/core";

import { TOOL_IDS, TOOLS } from "@/lib/agentCatalog";
import type { ToolId } from "@/types/agent";

import classes from "./ToolSwitches.module.css";

interface ToolSwitchesProps {
  allowed: ToolId[];
  onChange: (tools: ToolId[]) => void;
  isDisabled?: boolean;
}

export function ToolSwitches({ allowed, onChange, isDisabled }: ToolSwitchesProps) {
  return (
    <div className={classes.tools}>
      {TOOL_IDS.map((tool) => (
        <Switch
          key={tool}
          className={classes.tool}
          labelPosition="left"
          label={TOOLS[tool].label}
          description={TOOLS[tool].description}
          disabled={isDisabled}
          checked={allowed.includes(tool)}
          onChange={(event) =>
            onChange(
              event.currentTarget.checked
                ? [...allowed, tool]
                : allowed.filter((item) => item !== tool),
            )
          }
          styles={{ body: { justifyContent: "space-between" } }}
        />
      ))}
    </div>
  );
}
