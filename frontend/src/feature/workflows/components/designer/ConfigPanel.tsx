import {
  Button,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import { IconCopy, IconTrash } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";

import { agentQueries } from "@/feature/agents";
import { type ConfigField, NODE_CATEGORY_LABELS, NODE_DEFINITIONS } from "@/lib/workflowRules";
import type { ValidationIssue, Workflow, WorkflowNodeData } from "@/types/workflow";

interface FieldInputProps {
  field: ConfigField;
  value: string;
  onChange: (value: string) => void;
}

function AgentInput({ field, value, onChange }: FieldInputProps) {
  const agents = useQuery(agentQueries.options());
  const picked = agents.data?.items.find((agent) => agent.id === value);
  return (
    <Select
      label={field.label}
      withAsterisk={field.required}
      searchable
      data={(agents.data?.items ?? []).map(({ id, name, status }) => ({
        value: id,
        label: status === "active" ? name : `${name} (không hoạt động)`,
      }))}
      value={value || null}
      onChange={(next) => onChange(next ?? "")}
      error={
        picked && picked.status !== "active"
          ? "Agent này không hoạt động nên bước sẽ lỗi khi chạy."
          : undefined
      }
    />
  );
}

function FieldInput(props: FieldInputProps) {
  const { field, value, onChange } = props;
  switch (field.kind) {
    case "agent":
      return <AgentInput {...props} />;
    case "select":
      return (
        <Select
          label={field.label}
          allowDeselect={false}
          data={field.options}
          value={value}
          onChange={(next) => onChange(next ?? "")}
        />
      );
    case "number":
      return (
        <NumberInput
          label={field.label}
          withAsterisk={field.required}
          min={field.min}
          max={field.max}
          value={value}
          onChange={(next) => onChange(String(next))}
        />
      );
    case "text":
      return (
        <TextInput
          label={field.label}
          withAsterisk={field.required}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      );
  }
}

interface NodeConfigProps {
  node: WorkflowNodeData;
  issues: ValidationIssue[];
  onChange: (changes: Partial<Pick<WorkflowNodeData, "label" | "config">>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function NodeConfig({ node, issues, onChange, onDuplicate, onDelete }: NodeConfigProps) {
  const { label, category, help, fields = [] } = NODE_DEFINITIONS[node.kind];
  const nodeIssues = issues.filter((issue) => issue.nodeId === node.id);
  return (
    <Stack gap="md">
      <div>
        <Text fw={600} size="sm">
          {label}
        </Text>
        <Text size="xs" c="dimmed">
          {NODE_CATEGORY_LABELS[category]}
        </Text>
      </div>
      {help && <Text size="sm">{help}</Text>}
      {nodeIssues.map((issue) => (
        <Text key={issue.message} size="sm" c="var(--destructive)">
          {issue.message}
        </Text>
      ))}
      <TextInput
        label="Tên hiển thị"
        value={node.label}
        onChange={(event) => onChange({ label: event.currentTarget.value })}
      />
      {fields.map((field) => (
        <FieldInput
          key={field.key}
          field={field}
          value={node.config[field.key] ?? ""}
          onChange={(value) => onChange({ config: { ...node.config, [field.key]: value } })}
        />
      ))}
      {fields.length === 0 && (
        <Text size="sm" c="dimmed">
          Bước này không cần cấu hình thêm.
        </Text>
      )}
      <Group gap="xs">
        <Button
          size="xs"
          variant="default"
          leftSection={<IconCopy size={14} />}
          onClick={onDuplicate}
        >
          Nhân bản
        </Button>
        <Button
          size="xs"
          variant="light"
          color="red"
          leftSection={<IconTrash size={14} />}
          onClick={onDelete}
        >
          Xóa node
        </Button>
      </Group>
    </Stack>
  );
}

export function EdgeConfig({ onDelete }: { onDelete: () => void }) {
  return (
    <Stack gap="md">
      <Text fw={600} size="sm">
        Đường nối
      </Text>
      <Text size="sm" c="dimmed">
        Xóa đường nối rồi kéo từ chấm dưới của node này sang chấm trên của node khác để nối lại.
      </Text>
      <Button
        size="xs"
        variant="light"
        color="red"
        leftSection={<IconTrash size={14} />}
        onClick={onDelete}
      >
        Xóa đường nối
      </Button>
    </Stack>
  );
}

type WorkflowInfo = Pick<Workflow, "name" | "description">;

interface WorkflowInfoFormProps {
  info: WorkflowInfo;
  onChange: (info: WorkflowInfo) => void;
}

export function WorkflowInfoForm({ info, onChange }: WorkflowInfoFormProps) {
  return (
    <Stack gap="md">
      <Text fw={600} size="sm">
        Thông tin workflow
      </Text>
      <TextInput
        label="Tên"
        withAsterisk
        error={info.name.trim() ? undefined : "Nhập tên workflow."}
        value={info.name}
        onChange={(event) => onChange({ ...info, name: event.currentTarget.value })}
      />
      <Textarea
        label="Mô tả"
        autosize
        minRows={3}
        value={info.description}
        onChange={(event) => onChange({ ...info, description: event.currentTarget.value })}
      />
      <Text size="sm" c="dimmed">
        Chọn một node trên sơ đồ để chỉnh cấu hình của bước đó.
      </Text>
    </Stack>
  );
}
