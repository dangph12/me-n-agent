import { Alert, Select, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { DialogForm } from "@/components/DialogForm";
import { TicketSelect } from "@/components/TicketSelect";
import { useApiMutation } from "@/hooks/useApiMutation";
import { EXECUTION_MODE_HINTS, RUN_SCENARIO_LABELS } from "@/lib/agentCatalog";
import type { AgentRun, RunScenario } from "@/types/agent";

import { agentApi } from "../api/agentApi";
import { agentQueries } from "../queries/agentQueries";

const SCENARIO_OPTIONS = Object.entries(RUN_SCENARIO_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export interface RunAgentDialogProps {
  /** Fixed agent or ticket; the dialog asks for whichever is missing. */
  agentId?: string;
  ticketId?: string;
  isTest?: boolean;
  onStarted: (run: AgentRun) => void;
}

export function RunAgentDialog({
  agentId,
  ticketId,
  isTest = false,
  onStarted,
}: RunAgentDialogProps) {
  const [pickedAgentId, setPickedAgentId] = useState<string | null>(agentId ?? null);
  const [pickedTicketId, setPickedTicketId] = useState<string | null>(ticketId ?? null);
  const [scenario, setScenario] = useState<RunScenario>("success");
  const agents = useQuery(agentQueries.options());
  const agent = agents.data?.items.find((item) => item.id === pickedAgentId);
  const needsTicket = agent?.type !== "analytics";

  const start = useApiMutation({
    mutationFn: () =>
      agentApi.start({
        agentId: pickedAgentId ?? "",
        ticketId: needsTicket ? pickedTicketId : null,
        scenario,
        isTest,
      }),
    onSuccess: (run) => {
      modals.closeAll();
      onStarted(run);
    },
  });
  const isBlocked = !isTest && agent !== undefined && agent.status !== "active";

  return (
    <DialogForm
      submitLabel={isTest ? "Chạy thử" : "Chạy Agent"}
      isPending={start.isPending}
      isDisabled={!agent || isBlocked || (needsTicket && !pickedTicketId)}
      onSubmit={() => start.mutate()}
    >
      {!agentId && (
        <Select
          label="Agent"
          withAsterisk
          data={(agents.data?.items ?? []).map((item) => ({
            value: item.id,
            label: item.status === "active" ? item.name : `${item.name} (không hoạt động)`,
            disabled: item.status !== "active",
          }))}
          value={pickedAgentId}
          onChange={setPickedAgentId}
        />
      )}
      {!ticketId && needsTicket && (
        <TicketSelect
          label="Ticket"
          withAsterisk
          value={pickedTicketId}
          onChange={setPickedTicketId}
        />
      )}
      <Select
        label="Kịch bản mô phỏng"
        description="Bản demo không gọi model thật, nên kết quả đi theo kịch bản bạn chọn."
        data={SCENARIO_OPTIONS}
        allowDeselect={false}
        value={scenario}
        onChange={(value) => setScenario((value ?? "success") as RunScenario)}
      />
      {isBlocked && (
        <Alert color="red" variant="light">
          {agent.name} không ở trạng thái hoạt động nên không nhận lượt chạy mới.
        </Alert>
      )}
      {agent && !isBlocked && (
        <Text size="sm" c="dimmed">
          {isTest
            ? "Chạy thử chỉ xem trước kết quả, không thay đổi ticket và không tính vào thống kê."
            : EXECUTION_MODE_HINTS[agent.executionMode]}
        </Text>
      )}
    </DialogForm>
  );
}
