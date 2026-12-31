import {
  Checkbox,
  MultiSelect,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Switch,
} from "@mantine/core";
import { useQuery } from "@tanstack/react-query";

import { Panel } from "@/components/Page";
import { TOOLS } from "@/lib/agentCatalog";
import { ACTION_IDS, ACTIONS, ISSUE_KIND_LABELS } from "@/lib/automationRules";
import { referenceQueries, toOptions } from "@/lib/referenceQueries";
import type { ToolId } from "@/types/agent";
import type { ActionId, RiskLevel } from "@/types/automation";

import { agentQueries } from "../queries/agentQueries";
import { toSelectData } from "../utils/toSelectData";
import { CONFIG_LIMITS } from "../utils/validateAgent";
import type { AgentFormSectionProps } from "./AgentFormSections";

const RISK_LABELS: Record<RiskLevel, string> = {
  low: "Rủi ro thấp",
  medium: "Rủi ro trung bình",
  high: "Rủi ro cao",
};

function describeAction(id: ActionId, allowedTools: ToolId[]): string {
  const { risk, needsApproval, tool } = ACTIONS[id];
  const notes = [RISK_LABELS[risk]];
  if (needsApproval || risk === "high") notes.push("luôn cần phê duyệt");
  if (!allowedTools.includes(tool)) notes.push(`cần bật công cụ ${TOOLS[tool].label}`);
  return notes.join(", ");
}

export function AutomationSection({ form }: AgentFormSectionProps) {
  return (
    <Panel title="Xử lý tự động">
      <Stack gap="md">
        <Switch
          label="Tự chạy"
          description="Bộ điều phối được gọi Agent này khi xử lý ticket, không cần người bấm chạy"
          {...form.getInputProps("config.autoRun", { type: "checkbox" })}
        />
        <SimpleGrid cols={{ base: 1, md: 2 }}>
          <NumberInput
            label="Ngưỡng tự thực hiện"
            description="Đạt ngưỡng này, Agent ở chế độ tự động được làm mà không cần duyệt"
            suffix="%"
            step={5}
            allowDecimal={false}
            {...CONFIG_LIMITS.confidenceThreshold}
            {...form.getInputProps("config.confidenceThreshold")}
          />
          <NumberInput
            label="Ngưỡng cần người duyệt"
            description="Từ đây tới ngưỡng tự thực hiện thì chờ người duyệt, thấp hơn thì chuyển người"
            suffix="%"
            step={5}
            allowDecimal={false}
            {...CONFIG_LIMITS.reviewThreshold}
            {...form.getInputProps("config.reviewThreshold")}
          />
        </SimpleGrid>
        <SimpleGrid cols={{ base: 1, sm: 3 }}>
          <NumberInput
            label="Số lượt chạy cùng lúc"
            allowDecimal={false}
            {...CONFIG_LIMITS.maxConcurrentRuns}
            {...form.getInputProps("config.maxConcurrentRuns")}
          />
          <NumberInput
            label="Số lần thử lại"
            allowDecimal={false}
            {...CONFIG_LIMITS.retryCount}
            {...form.getInputProps("config.retryCount")}
          />
          <NumberInput
            label="Thời gian chờ (giây)"
            allowDecimal={false}
            {...CONFIG_LIMITS.timeoutSeconds}
            {...form.getInputProps("config.timeoutSeconds")}
          />
        </SimpleGrid>
      </Stack>
    </Panel>
  );
}

interface SpecialistSectionProps extends AgentFormSectionProps {
  /** Left out of the fallback choices; a new agent has no id yet. */
  agentId?: string;
}

/** Scope and permissions of agents that diagnose and fix one issue at a time. */
export function SpecialistSection({ form, agentId }: SpecialistSectionProps) {
  const agents = useQuery(agentQueries.options());
  const groups = useQuery(referenceQueries.groups());
  const categories = useQuery(referenceQueries.categories());
  const { allowedTools } = form.values.config;
  return (
    <Panel title="Phạm vi chuyên môn">
      <Stack gap="md">
        <MultiSelect
          label="Vấn đề xử lý được"
          description="Để trống thì Agent không được giao vấn đề nào"
          searchable
          clearable
          data={toSelectData(ISSUE_KIND_LABELS)}
          {...form.getInputProps("config.supportedKinds")}
        />
        <MultiSelect
          label="Danh mục hỗ trợ"
          description="Để trống thì nhận mọi danh mục"
          searchable
          clearable
          data={toOptions(categories.data)}
          {...form.getInputProps("config.supportedCategoryIds")}
        />
        <Checkbox.Group
          label="Hành động được phép"
          description="Vấn đề cần hành động ngoài danh sách này sẽ được chuyển cho người"
          {...form.getInputProps("config.allowedActions")}
        >
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} verticalSpacing="sm" mt="sm">
            {ACTION_IDS.map((id) => (
              <Checkbox
                key={id}
                value={id}
                label={ACTIONS[id].label}
                description={describeAction(id, allowedTools)}
              />
            ))}
          </SimpleGrid>
        </Checkbox.Group>
        <SimpleGrid cols={{ base: 1, md: 2 }}>
          <Select
            label="Agent thay thế"
            description="Nhận việc khi Agent này tạm dừng hoặc chạy lỗi"
            placeholder="Không có, chuyển cho người"
            searchable
            clearable
            data={toOptions(agents.data?.items.filter((agent) => agent.id !== agentId))}
            {...form.getInputProps("config.fallbackAgentId")}
          />
          <Select
            label="Nhóm nhận khi chuyển người"
            description="Nhóm tiếp nhận vấn đề Agent không giải quyết được"
            placeholder="Theo loại vấn đề"
            searchable
            clearable
            data={toOptions(groups.data)}
            {...form.getInputProps("config.escalationGroupId")}
          />
        </SimpleGrid>
        <Switch
          label="Xác minh kết quả bằng Agent xác minh"
          description="Tắt thì kỹ thuật viên phải tự xác minh kết quả, ticket không tự hoàn tất"
          {...form.getInputProps("config.verificationRequired", { type: "checkbox" })}
        />
      </Stack>
    </Panel>
  );
}
