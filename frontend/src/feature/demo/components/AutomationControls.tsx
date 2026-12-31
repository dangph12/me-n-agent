import { Button, SegmentedControl, Stack, Switch, Text } from "@mantine/core";
import { IconPlayerPause, IconPlayerPlay } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";

import { useApiMutation } from "@/hooks/useApiMutation";
import { automationApi, automationQueries, type SettingsPatch } from "@/lib/automationApi";
import type { AutomationSettings, DemoFaults } from "@/types/automation";

const SPEEDS = [0.5, 1, 2, 5].map((speed) => ({ value: String(speed), label: `${speed}x` }));

const FAULTS: { key: keyof DemoFaults; label: string }[] = [
  { key: "agentError", label: "Agent lỗi" },
  { key: "toolTimeout", label: "Công cụ quá thời gian" },
  { key: "silentFailure", label: "Công cụ báo xong nhưng không đổi dữ liệu" },
];

export function AutomationControls({ settings }: { settings: AutomationSettings }) {
  const queryClient = useQueryClient();
  const change = useApiMutation({
    mutationFn: (patch: SettingsPatch) => automationApi.updateSettings(patch),
    successMessage: "Đã cập nhật điều khiển demo",
    // Shows the saved choice at once instead of the old one until the next poll arrives.
    onSuccess: (saved) =>
      queryClient.setQueryData(
        automationQueries.activity().queryKey,
        (activity) => activity && { ...activity, settings: saved },
      ),
  });
  const pending = change.isPending ? change.variables : {};
  const isEnabled = pending.isEnabled ?? settings.isEnabled;
  const isPaused = pending.isPaused ?? settings.isPaused;
  const speed = pending.speed ?? settings.speed;
  const faults = { ...settings.faults, ...pending.faults };

  return (
    <Stack gap="md">
      <Switch
        label="Tự động xử lý ticket mới"
        checked={isEnabled}
        onChange={(event) => change.mutate({ isEnabled: event.currentTarget.checked })}
      />
      <Button
        variant="default"
        leftSection={isPaused ? <IconPlayerPlay size={16} /> : <IconPlayerPause size={16} />}
        onClick={() => change.mutate({ isPaused: !isPaused })}
      >
        {isPaused ? "Tiếp tục hàng đợi" : "Tạm dừng hàng đợi"}
      </Button>
      <div>
        <Text size="sm" fw={500} mb={4}>
          Tốc độ
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          aria-label="Tốc độ xử lý"
          data={SPEEDS}
          value={String(speed)}
          onChange={(value) => change.mutate({ speed: Number(value) })}
        />
      </div>
      <Stack gap="xs" role="group" aria-label="Lỗi giả lập">
        <Text size="sm" fw={500}>
          Lỗi giả lập
        </Text>
        {FAULTS.map(({ key, label }) => (
          <Switch
            key={key}
            size="xs"
            label={label}
            checked={faults[key]}
            onChange={(event) => change.mutate({ faults: { [key]: event.currentTarget.checked } })}
          />
        ))}
      </Stack>
    </Stack>
  );
}
