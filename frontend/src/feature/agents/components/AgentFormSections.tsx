import {
  NumberInput,
  Radio,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  TagsInput,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import type { UseFormReturnType } from "@mantine/form";

import { Panel } from "@/components/Page";
import {
  AGENT_TYPE_LABELS,
  EXECUTION_MODE_HINTS,
  EXECUTION_MODE_LABELS,
  FALLBACK_LABELS,
  MODEL_OPTIONS,
  TRIGGER_LABELS,
} from "@/lib/agentCatalog";
import type { ExecutionMode } from "@/types/agent";

import { toSelectData } from "../utils/toSelectData";
import { CONFIG_LIMITS } from "../utils/validateAgent";
import type { AgentFormValues } from "./AgentForm";

export interface AgentFormSectionProps {
  form: UseFormReturnType<AgentFormValues>;
}

export function GeneralSection({ form }: AgentFormSectionProps) {
  return (
    <Panel title="Thông tin chung">
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <TextInput label="Tên Agent" withAsterisk {...form.getInputProps("name")} />
        <Select
          label="Loại Agent"
          description="Quyết định các bước Agent thực hiện khi chạy"
          allowDeselect={false}
          data={toSelectData(AGENT_TYPE_LABELS)}
          {...form.getInputProps("type")}
        />
      </SimpleGrid>
      <Textarea
        mt="md"
        label="Mô tả"
        withAsterisk
        autosize
        minRows={2}
        {...form.getInputProps("description")}
      />
      <TagsInput
        mt="md"
        label="Trách nhiệm"
        description="Nhấn Enter sau mỗi mục"
        {...form.getInputProps("responsibilities")}
      />
      <Textarea
        mt="md"
        label="Chỉ dẫn hệ thống"
        description="Quy tắc Agent phải tuân theo khi đọc ticket và đưa ra đề xuất"
        autosize
        minRows={4}
        {...form.getInputProps("config.systemInstructions")}
      />
    </Panel>
  );
}

export function ModeSection({ form }: AgentFormSectionProps) {
  return (
    <Panel title="Chế độ và kích hoạt">
      <Radio.Group label="Chế độ hoạt động" {...form.getInputProps("executionMode")}>
        <Stack gap="xs" mt="xs">
          {(Object.keys(EXECUTION_MODE_LABELS) as ExecutionMode[]).map((mode) => (
            <Radio
              key={mode}
              value={mode}
              label={EXECUTION_MODE_LABELS[mode]}
              description={EXECUTION_MODE_HINTS[mode]}
            />
          ))}
        </Stack>
      </Radio.Group>
      <SimpleGrid cols={{ base: 1, md: 2 }} mt="md">
        <Select
          label="Kích hoạt"
          description="Lịch định kỳ chưa tự chạy trong bản demo"
          allowDeselect={false}
          data={toSelectData(TRIGGER_LABELS)}
          {...form.getInputProps("config.trigger")}
        />
        <Select
          label="Khi không đủ tin cậy"
          description="Áp dụng khi Agent chạy riêng ở chế độ tự động"
          allowDeselect={false}
          data={toSelectData(FALLBACK_LABELS)}
          {...form.getInputProps("config.fallbackAction")}
        />
      </SimpleGrid>
      <Switch
        mt="md"
        label="Luôn cần phê duyệt trước khi cập nhật ticket"
        {...form.getInputProps("config.approvalRequired", { type: "checkbox" })}
      />
    </Panel>
  );
}

export function ModelSection({ form }: AgentFormSectionProps) {
  const { config } = form.values;
  return (
    <Panel title="Model">
      <Text size="sm" c="dimmed" mb="md">
        Model trong bản demo là giả lập. Không cần và không lưu API key.
      </Text>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
        <Select
          label="Nhà cung cấp"
          allowDeselect={false}
          data={Object.keys(MODEL_OPTIONS)}
          {...form.getInputProps("config.provider")}
          onChange={(provider) => {
            if (!provider) return;
            form.setFieldValue("config.provider", provider);
            form.setFieldValue("config.model", MODEL_OPTIONS[provider][0]);
          }}
        />
        <Select
          label="Model"
          allowDeselect={false}
          data={MODEL_OPTIONS[config.provider] ?? [config.model]}
          {...form.getInputProps("config.model")}
        />
        <NumberInput
          label="Temperature"
          {...CONFIG_LIMITS.temperature}
          step={0.1}
          decimalScale={1}
          {...form.getInputProps("config.temperature")}
        />
        <NumberInput
          label="Số token tối đa"
          {...CONFIG_LIMITS.maxTokens}
          step={256}
          {...form.getInputProps("config.maxTokens")}
        />
      </SimpleGrid>
      <SimpleGrid cols={{ base: 1, md: 2 }} mt="md">
        <Textarea
          label="Cấu trúc đầu vào (JSON)"
          autosize
          minRows={4}
          styles={{ input: { fontFamily: "var(--mantine-font-family-monospace)" } }}
          {...form.getInputProps("config.inputSchema")}
        />
        <Textarea
          label="Cấu trúc đầu ra (JSON)"
          autosize
          minRows={4}
          styles={{ input: { fontFamily: "var(--mantine-font-family-monospace)" } }}
          {...form.getInputProps("config.outputSchema")}
        />
      </SimpleGrid>
    </Panel>
  );
}
