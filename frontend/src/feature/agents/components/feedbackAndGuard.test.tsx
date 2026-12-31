import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";

import { DEFAULT_AUTOMATION_SETTINGS } from "@/lib/automationRules";
import { getDatabase } from "@/mocks/storage";
import { renderWithProviders } from "@/test/renderWithProviders";
import type { Agent } from "@/types/agent";

import { ActivityPage } from "./ActivityPage";
import { AgentFeedbackTab } from "./AgentFeedbackTab";
import { RunDetailDrawer } from "./RunDetailDrawer";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));

const WAIT = { timeout: 3000 };

it("shows what the guard hid and warns about a suspicious ticket", async () => {
  const [run] = getDatabase().runs;
  run.guard = { masked: ["Mật khẩu", "Số điện thoại"], isSuspicious: true };
  renderWithProviders(<RunDetailDrawer runId={run.id} onClose={() => {}} />);
  const hidden = "Đã che trước khi Agent đọc: Mật khẩu, Số điện thoại";
  expect(await screen.findByText(hidden, {}, WAIT)).toBeInTheDocument();
  expect(screen.getByText("Nội dung có dấu hiệu điều khiển Agent")).toBeInTheDocument();
});

it("explains an agent without feedback, then lists the corrections", async () => {
  const db = getDatabase();
  const agent = db.agents[1] as Agent;
  const { unmount } = renderWithProviders(<AgentFeedbackTab agent={agent} />);
  expect(await screen.findByText("Chưa có phản hồi nào", {}, WAIT)).toBeInTheDocument();
  unmount();

  const correction = {
    agentId: agent.id,
    ticketId: "TK-1001",
    field: "Danh mục",
    predicted: "NewDMS",
    corrected: "SAP",
    actorName: "Trần Minh Khôi",
    createdAt: new Date().toISOString(),
  };
  db.feedback = ["PH-1", "PH-2", "PH-3"].map((id) => ({ ...correction, id }));
  renderWithProviders(<AgentFeedbackTab agent={agent} />);
  expect(await screen.findAllByText("TK-1001", {}, WAIT)).toHaveLength(3);
  expect(screen.getByText(/sửa 3 lần trường Danh mục/)).toBeInTheDocument();
});

it("lists failing tools only while there are some", async () => {
  const activity = { settings: DEFAULT_AUTOMATION_SETTINGS, queue: [], runs: [] };
  const openUntil = new Date(Date.now() + 60_000).toISOString();
  const { queryClient } = renderWithProviders(<ActivityPage />);
  queryClient.setQueryDefaults(["automation", "activity"], { staleTime: Infinity });
  queryClient.setQueryData(["automation", "activity"], { ...activity, tools: [] });
  expect(await screen.findByText("Hàng đợi")).toBeInTheDocument();
  expect(screen.queryByText("Công cụ đang gặp lỗi")).not.toBeInTheDocument();

  const tools = [{ tool: "manage_sap", failureCount: 3, openUntil }];
  queryClient.setQueryData(["automation", "activity"], { ...activity, tools });
  expect(await screen.findByText("Quản trị SAP")).toBeInTheDocument();
  expect(screen.getByText(/^Tạm ngắt đến \d\d:\d\d:\d\d$/)).toBeInTheDocument();
});
