import { Button, Textarea, TextInput } from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconPlus } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { DialogForm } from "@/components/DialogForm";
import { Page, Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { AgentAreaTabs } from "@/feature/agents";
import { useApiMutation } from "@/hooks/useApiMutation";
import type { Workflow } from "@/types/workflow";

import { workflowApi } from "../api/workflowApi";
import { workflowQueries } from "../queries/workflowQueries";
import { WorkflowTable } from "./WorkflowTable";

function CreateDialog({ onCreated }: { onCreated: (workflow: Workflow) => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const create = useApiMutation({
    mutationFn: () => workflowApi.create({ name, description }),
    onSuccess: (workflow) => {
      modals.closeAll();
      onCreated(workflow);
    },
  });
  return (
    <DialogForm
      submitLabel="Tạo và mở sơ đồ"
      isPending={create.isPending}
      isDisabled={!name.trim()}
      onSubmit={() => create.mutate()}
    >
      <TextInput
        label="Tên workflow"
        withAsterisk
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
        data-autofocus
      />
      <Textarea
        label="Mô tả"
        autosize
        minRows={2}
        value={description}
        onChange={(event) => setDescription(event.currentTarget.value)}
      />
    </DialogForm>
  );
}

export function WorkflowListPage() {
  const navigate = useNavigate();
  const workflows = useQuery(workflowQueries.list());
  const openCreate = () =>
    modals.open({
      title: "Tạo workflow",
      children: (
        <CreateDialog
          onCreated={({ id }) =>
            void navigate({ to: "/agents/workflows/$workflowId", params: { workflowId: id } })
          }
        />
      ),
    });

  return (
    <Page
      title="Workflow"
      description="Nối các Agent, bước kiểm tra và phê duyệt thành quy trình chạy tự động."
      actions={
        <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
          Tạo workflow
        </Button>
      }
    >
      <AgentAreaTabs />
      <Panel flush>
        <QueryView
          query={workflows}
          isEmpty={(items) => items.length === 0}
          empty={
            <EmptyState
              title="Chưa có workflow"
              description="Tạo workflow đầu tiên, kéo node vào sơ đồ rồi nối chúng lại."
            />
          }
        >
          {(items) => <WorkflowTable workflows={items} />}
        </QueryView>
      </Panel>
    </Page>
  );
}

/** Workflows that call one agent, shown on the agent's page. */
export function AgentWorkflows({ agentId }: { agentId: string }) {
  const workflows = useQuery(workflowQueries.list());
  const used = workflows.data?.filter((workflow) => workflow.agentIds.includes(agentId));
  return (
    <Panel title="Workflow dùng Agent này" flush>
      <QueryView
        query={{ ...workflows, data: used }}
        isEmpty={(items) => items.length === 0}
        empty={
          <EmptyState
            title="Chưa workflow nào gọi Agent này"
            description="Mở một workflow và thêm node Chạy Agent để dùng."
          />
        }
      >
        {(items) => <WorkflowTable workflows={items} />}
      </QueryView>
    </Panel>
  );
}
