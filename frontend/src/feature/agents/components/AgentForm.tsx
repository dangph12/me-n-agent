import { Button, Group, Stack, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";

import { Panel } from "@/components/Page";
import { isSpecialist } from "@/lib/agentCatalog";
import type { AgentDefinition } from "@/types/agent";

import { validateAgentDefinition } from "../utils/validateAgent";
import { AutomationSection, SpecialistSection } from "./AgentAutomationSection";
import { GeneralSection, ModelSection, ModeSection } from "./AgentFormSections";
import { ToolSwitches } from "./ToolSwitches";

export interface AgentFormValues extends AgentDefinition {
  note: string;
}

interface AgentFormProps {
  initialValues: AgentDefinition;
  /** Left out for an agent that is being created. */
  agentId?: string;
  submitLabel: string;
  /** Asks what changed; new agents do not need it. */
  withNote?: boolean;
  isPending: boolean;
  onSubmit: (values: AgentFormValues) => void;
}

export function AgentForm({
  initialValues,
  agentId,
  submitLabel,
  withNote = false,
  isPending,
  onSubmit,
}: AgentFormProps) {
  const form = useForm<AgentFormValues>({
    initialValues: { ...initialValues, note: "" },
    validate: validateAgentDefinition,
  });

  return (
    <form
      onSubmit={form.onSubmit(onSubmit, (errors) =>
        form.getInputNode(Object.keys(errors)[0])?.focus(),
      )}
    >
      <Stack gap="md">
        <GeneralSection form={form} />
        <ModeSection form={form} />
        <AutomationSection form={form} />
        {isSpecialist(form.values.type) && <SpecialistSection form={form} agentId={agentId} />}
        <ModelSection form={form} />
        <Panel title="Công cụ được phép dùng" flush>
          <ToolSwitches
            allowed={form.values.config.allowedTools}
            onChange={(tools) => form.setFieldValue("config.allowedTools", tools)}
          />
        </Panel>

        <Group justify="flex-end" align="flex-end">
          {withNote && (
            <TextInput
              flex="1 1 240px"
              maw={420}
              label="Ghi chú phiên bản"
              placeholder="Ví dụ: tăng ngưỡng tin cậy"
              {...form.getInputProps("note")}
            />
          )}
          <Button type="submit" loading={isPending} disabled={withNote && !form.isDirty()}>
            {submitLabel}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
