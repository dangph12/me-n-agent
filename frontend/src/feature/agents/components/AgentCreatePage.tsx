import { useNavigate } from "@tanstack/react-router";

import { Page } from "@/components/Page";
import { useApiMutation } from "@/hooks/useApiMutation";
import { DEFAULT_AGENT_CONFIG } from "@/lib/agentCatalog";
import type { AgentDefinition } from "@/types/agent";

import { agentApi } from "../api/agentApi";
import { AgentForm } from "./AgentForm";

const EMPTY_AGENT: AgentDefinition = {
  name: "",
  description: "",
  type: "classification",
  responsibilities: [],
  executionMode: "copilot",
  config: DEFAULT_AGENT_CONFIG,
};

export function AgentCreatePage() {
  const navigate = useNavigate();
  const create = useApiMutation({
    mutationFn: agentApi.create,
    successMessage: (agent) => `Đã tạo ${agent.name} ở trạng thái nháp`,
    onSuccess: (agent) => void navigate({ to: "/agents/$agentId", params: { agentId: agent.id } }),
  });
  return (
    <Page
      title="Tạo Agent"
      description="Agent mới ở trạng thái nháp. Chạy thử trên một ticket rồi mới bật hoạt động."
    >
      <AgentForm
        initialValues={EMPTY_AGENT}
        submitLabel="Tạo Agent"
        isPending={create.isPending}
        onSubmit={({ note: _note, ...definition }) => create.mutate(definition)}
      />
    </Page>
  );
}
