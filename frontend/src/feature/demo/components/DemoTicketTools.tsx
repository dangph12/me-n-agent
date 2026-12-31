import { Button, Group, NumberInput, Select, Text } from "@mantine/core";
import { IconPlayerPlay } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { useApiMutation } from "@/hooks/useApiMutation";
import { automationApi, automationQueries } from "@/lib/automationApi";
import { toOptions } from "@/lib/referenceQueries";

import classes from "./DemoControl.module.css";

const MAX_BULK_COUNT = 20;

export function ScenarioRunner() {
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const scenarios = useQuery(automationQueries.scenarios());
  const navigate = useNavigate();
  const run = useApiMutation({
    mutationFn: (id: string) => automationApi.runScenario(id),
    successMessage: ({ ticketId }) => `Đã tạo ${ticketId} từ kịch bản`,
    onSuccess: ({ ticketId }) =>
      void navigate({ to: "/tickets/$ticketId", params: { ticketId }, search: {} }),
  });
  const selected = scenarios.data?.find(({ id }) => id === scenarioId);

  return (
    <section className={classes.section}>
      <h3 className={classes.sectionTitle}>Kịch bản</h3>
      <Select
        aria-label="Kịch bản"
        placeholder="Chọn kịch bản"
        data={toOptions(scenarios.data)}
        value={scenarioId}
        onChange={setScenarioId}
        allowDeselect={false}
        error={scenarios.error?.message}
        nothingFoundMessage="Chưa có kịch bản"
      />
      {selected && (
        <Text size="xs" c="dimmed">
          Kết quả mong đợi: {selected.expected}
        </Text>
      )}
      <Button
        leftSection={<IconPlayerPlay size={16} />}
        disabled={!selected}
        loading={run.isPending}
        onClick={() => selected && run.mutate(selected.id)}
      >
        Chạy kịch bản
      </Button>
    </section>
  );
}

export function BulkTicketForm() {
  const [count, setCount] = useState<number | string>(5);
  const create = useApiMutation({
    mutationFn: (amount: number) => automationApi.createMany(amount),
    successMessage: ({ ticketIds }) => `Đã tạo ${ticketIds.length} ticket`,
  });
  return (
    <form
      className={classes.section}
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate(Number(count));
      }}
    >
      <Group gap="xs" align="flex-end" wrap="nowrap">
        <NumberInput
          flex={1}
          label={`Số ticket, từ 1 đến ${MAX_BULK_COUNT}`}
          min={1}
          max={MAX_BULK_COUNT}
          clampBehavior="strict"
          allowDecimal={false}
          value={count}
          onChange={setCount}
        />
        <Button
          type="submit"
          variant="default"
          disabled={Number(count) < 1}
          loading={create.isPending}
        >
          Tạo nhiều ticket
        </Button>
      </Group>
    </form>
  );
}
