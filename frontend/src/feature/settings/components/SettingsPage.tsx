import {
  type MantineColorScheme,
  Radio,
  SegmentedControl,
  Stack,
  Text,
  useMantineColorScheme,
} from "@mantine/core";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";

import { Page, Panel } from "@/components/Page";
import { QueryView, RowsSkeleton } from "@/components/QueryView";
import { DemoResetButton } from "@/feature/demo";
import { useApiMutation } from "@/hooks/useApiMutation";
import { api } from "@/lib/apiClient";
import type { DemoScenario, DemoSettings } from "@/types/statistics";

import { AuditLogPanel } from "./AuditLogPanel";

const settingsQuery = queryOptions({
  queryKey: ["demo-settings"],
  queryFn: ({ signal }) => api.get<DemoSettings>("demo/settings", {}, signal),
});

const SCENARIOS: { value: DemoScenario; label: string; description: string }[] = [
  { value: "normal", label: "Bình thường", description: "Phản hồi trong 0,3 đến 1 giây." },
  { value: "slow", label: "Mạng chậm", description: "Phản hồi chậm hơn để xem trạng thái tải." },
  {
    value: "error",
    label: "Máy chủ lỗi",
    description: "Yêu cầu trả về lỗi để xem thông báo và nút thử lại.",
  },
  { value: "empty", label: "Chưa có dữ liệu", description: "Danh sách trống. Dữ liệu vẫn còn." },
];

function DemoDataPanel() {
  const queryClient = useQueryClient();
  const settings = useQuery(settingsQuery);
  const change = useApiMutation({
    mutationFn: (scenario: DemoScenario) => api.patch<DemoSettings>("demo/settings", { scenario }),
    successMessage: "Đã đổi kịch bản",
    // Pages visited earlier would otherwise open with what they showed before the change.
    onSuccess: () => queryClient.removeQueries({ type: "inactive" }),
  });
  return (
    <Panel title="Dữ liệu demo">
      <Stack gap="lg">
        <QueryView query={settings} loading={<RowsSkeleton rows={4} height={24} />}>
          {({ scenario }) => (
            <Radio.Group
              label="Kịch bản phản hồi của Mock API"
              value={change.isPending ? change.variables : scenario}
              onChange={(value) => change.mutate(value as DemoScenario)}
            >
              <Stack gap="sm" mt="xs">
                {SCENARIOS.map((item) => (
                  <Radio key={item.value} {...item} />
                ))}
              </Stack>
            </Radio.Group>
          )}
        </QueryView>
        <div>
          <Text size="sm" mb="xs">
            Dữ liệu lưu trong trình duyệt này. Khôi phục sẽ xóa mọi thay đổi bạn đã làm.
          </Text>
          <DemoResetButton />
        </div>
      </Stack>
    </Panel>
  );
}

export function SettingsPage() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  return (
    <Page
      title="Cài đặt"
      description="Giao diện, cách bản demo phản hồi và nhật ký mọi thay đổi trên ticket."
    >
      <Panel title="Giao diện">
        <SegmentedControl
          aria-label="Chế độ màu"
          data={[
            { value: "light", label: "Sáng" },
            { value: "dark", label: "Tối" },
            { value: "auto", label: "Theo hệ thống" },
          ]}
          value={colorScheme}
          onChange={(value) => setColorScheme(value as MantineColorScheme)}
        />
      </Panel>
      <DemoDataPanel />
      <AuditLogPanel />
    </Page>
  );
}
