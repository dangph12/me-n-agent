import { screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { renderWithProviders } from "@/test/renderWithProviders";
import type { IssueStatus, TicketIssue } from "@/types/automation";

import { IssueActions } from "./IssueActions";

const HUMAN_ACTIONS = ["Hoàn thành", "Chuyển người khác", "Chạy lại Agent"];

const CASES: [IssueStatus, string[]][] = [
  ["escalated", ["Nhận xử lý", ...HUMAN_ACTIONS]],
  ["human_in_progress", HUMAN_ACTIONS],
  ["waiting_approval", ["Phê duyệt", "Từ chối"]],
  ["waiting_input", ["Bổ sung thông tin"]],
  ["processing", []],
  ["resolved", []],
];

it.each(CASES)("offers only what a %s issue allows", (status, actions) => {
  renderWithProviders(<IssueActions issue={{ id: "VD-1", status } as TicketIssue} />);
  const names = screen.getAllByRole("button").map((button) => button.textContent);
  expect(names).toEqual([...actions, "Thêm ghi chú"]);
});
