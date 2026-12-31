import { Button, Group, NumberInput, SimpleGrid, Stack, Switch, Text } from "@mantine/core";
import { isInRange, useForm } from "@mantine/form";
import { useQueryClient } from "@tanstack/react-query";

import { Panel } from "@/components/Page";
import { useApiMutation } from "@/hooks/useApiMutation";
import { automationApi, automationQueries, type SettingsPatch } from "@/lib/automationApi";
import { WEIGHT_LABELS } from "@/lib/automationRules";
import type { AutomationSettings, MatchWeights } from "@/types/automation";

import classes from "./RunDetail.module.css";

const CAPACITY = { min: 1, max: 20 };
const HOURS = { min: 1, max: 720 };
const WEIGHT = { min: 0, max: 100 };

const WEIGHT_KEYS = Object.keys(WEIGHT_LABELS) as (keyof MatchWeights)[];

const checkRange = ({ min, max }: { min: number; max: number }) =>
  isInRange({ min, max }, `Nhập số từ ${min} đến ${max}.`);
const checkWeight = checkRange(WEIGHT);

type SavedValues = Pick<
  AutomationSettings,
  "maxConcurrentTickets" | "maxConcurrentRuns" | "autoCloseHours" | "weights"
>;

interface LimitsFormProps {
  saved: SavedValues;
  isPending: boolean;
  onSave: (patch: SettingsPatch) => void;
}

function LimitsForm({ saved, isPending, onSave }: LimitsFormProps) {
  const form = useForm({
    // An empty number input holds "", which stands for "no automatic closing".
    initialValues: { ...saved, autoCloseHours: saved.autoCloseHours ?? "" },
    validate: {
      maxConcurrentTickets: checkRange(CAPACITY),
      maxConcurrentRuns: checkRange(CAPACITY),
      autoCloseHours: (value) => (value === "" ? null : checkRange(HOURS)(value)),
      weights: {
        skill: checkWeight,
        workload: checkWeight,
        availability: checkWeight,
        experience: checkWeight,
        sla: checkWeight,
      },
    },
  });
  const totalWeight = WEIGHT_KEYS.reduce(
    (total, key) => total + (Number(form.values.weights[key]) || 0),
    0,
  );

  return (
    <form
      onSubmit={form.onSubmit(({ autoCloseHours, ...values }) =>
        onSave({
          ...values,
          autoCloseHours: autoCloseHours === "" ? null : Number(autoCloseHours),
        }),
      )}
    >
      <Stack gap="md">
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <NumberInput
            label="Số ticket xử lý cùng lúc"
            allowDecimal={false}
            {...CAPACITY}
            {...form.getInputProps("maxConcurrentTickets")}
          />
          <NumberInput
            label="Số lượt Agent chạy cùng lúc"
            allowDecimal={false}
            {...CAPACITY}
            {...form.getInputProps("maxConcurrentRuns")}
          />
        </SimpleGrid>
        <NumberInput
          label="Tự đóng ticket đã giải quyết sau (giờ)"
          description="Để trống thì chờ người đóng"
          placeholder="Chờ người đóng"
          allowDecimal={false}
          {...HOURS}
          {...form.getInputProps("autoCloseHours")}
        />
        <section className={classes.section} aria-labelledby="match-weights">
          <h3 id="match-weights" className={classes.heading}>
            Trọng số chọn kỹ thuật viên
          </h3>
          <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm" verticalSpacing="sm">
            {WEIGHT_KEYS.map((key) => (
              <NumberInput
                key={key}
                label={WEIGHT_LABELS[key]}
                step={5}
                allowDecimal={false}
                {...WEIGHT}
                {...form.getInputProps(`weights.${key}`)}
              />
            ))}
          </SimpleGrid>
          <Text size="sm" c="dimmed" mt="sm">
            Tổng: {totalWeight}. Không cần đủ 100, điểm được tính theo tỷ lệ.
          </Text>
        </section>
        <Group justify="flex-end">
          <Button type="submit" loading={isPending} disabled={!form.isDirty()}>
            Lưu giới hạn và trọng số
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

export function OrchestratorPanel({ settings }: { settings: AutomationSettings }) {
  const queryClient = useQueryClient();
  const save = useApiMutation({
    mutationFn: (patch: SettingsPatch) => automationApi.updateSettings(patch),
    successMessage: "Đã lưu thiết lập bộ điều phối",
    // Shows the saved values at once instead of the old ones until the next poll.
    onSuccess: (saved) =>
      queryClient.setQueryData(
        automationQueries.activity().queryKey,
        (current) => current && { ...current, settings: saved },
      ),
  });
  const { isEnabled, isPaused, maxConcurrentTickets, maxConcurrentRuns } = settings;
  const { autoCloseHours, weights } = settings;
  const saved = { maxConcurrentTickets, maxConcurrentRuns, autoCloseHours, weights };

  return (
    <Panel title="Bộ điều phối">
      <Stack gap="md">
        <Switch
          label="Tự động xử lý"
          description="Ticket mới tự vào hàng đợi cho Agent"
          checked={isEnabled}
          disabled={save.isPending}
          onChange={(event) => save.mutate({ isEnabled: event.currentTarget.checked })}
        />
        <Switch
          label="Tạm dừng hàng đợi"
          description="Lượt đang chạy vẫn chạy tiếp, không có lượt mới"
          checked={isPaused}
          disabled={save.isPending}
          onChange={(event) => save.mutate({ isPaused: event.currentTarget.checked })}
        />
        {/* Polling keeps the same key, so typed values stay until the saved ones really change. */}
        <LimitsForm
          key={JSON.stringify(saved)}
          saved={saved}
          isPending={save.isPending}
          onSave={save.mutate}
        />
      </Stack>
    </Panel>
  );
}
