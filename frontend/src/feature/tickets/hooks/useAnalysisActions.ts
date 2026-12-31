import { notifications } from "@mantine/notifications";
import { useQuery } from "@tanstack/react-query";

import { useRunActions } from "@/feature/agents";
import { useApiMutation } from "@/hooks/useApiMutation";
import type { TicketAnalysis, TicketDetail } from "@/types/ticket";

import { ticketApi } from "../api/ticketApi";
import { ticketQueries } from "../queries/ticketQueries";

function toPlainText(analysis: TicketAnalysis): string {
  return [
    analysis.summary,
    `Nguyên nhân có thể:\n${analysis.causes.map((cause) => `- ${cause}`).join("\n")}`,
    `Cách xử lý:\n${analysis.solution.map((step, index) => `${index + 1}. ${step}`).join("\n")}`,
  ].join("\n\n");
}

/** What a person can do with the Copilot's analysis of one ticket. */
export function useAnalysisActions(ticket: TicketDetail) {
  const { analysis } = ticket;
  const runs = useQuery(ticketQueries.agentRuns(ticket.id));
  const run = runs.data?.find((item) => item.id === analysis?.runId);
  const { apply } = useRunActions();
  const analyze = useApiMutation({ mutationFn: () => ticketApi.analyze(ticket.id) });
  const addTasks = useApiMutation({
    mutationFn: (titles: string[]) => ticketApi.addTasks(ticket.id, titles),
    successMessage: (tasks) => `Đã tạo ${tasks.length} công việc con`,
  });

  return {
    analyze,
    apply,
    addTasks,
    canApply: run?.proposalState === "pending" && Object.keys(analysis?.proposal ?? {}).length > 0,
    copy: async () => {
      if (!analysis) return;
      try {
        await navigator.clipboard.writeText(toPlainText(analysis));
        notifications.show({ color: "green", message: "Đã sao chép nội dung phân tích" });
      } catch {
        notifications.show({
          color: "red",
          title: "Chưa sao chép được",
          message: "Trình duyệt đang chặn quyền dùng bộ nhớ tạm.",
        });
      }
    },
  };
}
