import { modals } from "@mantine/modals";
import { useNavigate } from "@tanstack/react-router";

import { useApiMutation } from "@/hooks/useApiMutation";
import type { Agent } from "@/types/agent";

import { agentApi } from "../api/agentApi";

type AgentRef = Pick<Agent, "id" | "name">;

/** Every action on one agent, shared by the list and the detail page. */
export function useAgentActions() {
  const navigate = useNavigate();
  const activate = useApiMutation({
    mutationFn: agentApi.activate,
    successMessage: (agent) => `${agent.name} đang hoạt động`,
  });
  const pause = useApiMutation({
    mutationFn: agentApi.pause,
    successMessage: (agent) => `Đã tạm dừng ${agent.name}`,
  });
  const archive = useApiMutation({
    mutationFn: agentApi.archive,
    successMessage: (agent) => `Đã lưu trữ ${agent.name}`,
  });
  const duplicate = useApiMutation({
    mutationFn: agentApi.duplicate,
    successMessage: (agent) => `Đã tạo ${agent.name} ở trạng thái nháp`,
    onSuccess: (agent) => void navigate({ to: "/agents/$agentId", params: { agentId: agent.id } }),
  });
  const remove = useApiMutation({
    mutationFn: agentApi.remove,
    successMessage: ({ id }) => `Đã xóa Agent ${id}`,
    onSuccess: () => void navigate({ to: "/agents" }),
  });

  return {
    activate: (agent: AgentRef) => activate.mutate(agent.id),
    duplicate: (agent: AgentRef) => duplicate.mutate(agent.id),
    pause: (agent: AgentRef) =>
      modals.openConfirmModal({
        title: `Tạm dừng ${agent.name}?`,
        children:
          "Agent sẽ không nhận lượt chạy mới và workflow gọi tới Agent này sẽ lỗi ở bước đó. Lịch sử chạy vẫn giữ nguyên.",
        labels: { confirm: "Tạm dừng", cancel: "Hủy" },
        onConfirm: () => pause.mutate(agent.id),
      }),
    archive: (agent: AgentRef) =>
      modals.openConfirmModal({
        title: `Lưu trữ ${agent.name}?`,
        children:
          "Agent sẽ ngừng chạy và ẩn khỏi danh sách. Lọc theo trạng thái Đã lưu trữ để tìm lại và bật lên.",
        labels: { confirm: "Lưu trữ", cancel: "Hủy" },
        onConfirm: () => archive.mutate(agent.id),
      }),
    remove: (agent: AgentRef) =>
      modals.openConfirmModal({
        title: `Xóa ${agent.name}?`,
        children:
          "Cấu hình và mọi phiên bản của Agent sẽ mất, không khôi phục được. Lịch sử chạy trên ticket vẫn được giữ.",
        labels: { confirm: "Xóa Agent", cancel: "Hủy" },
        confirmProps: { color: "red" },
        onConfirm: () => remove.mutate(agent.id),
      }),
  };
}
