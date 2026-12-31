import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/renderWithProviders";
import type { TicketFields } from "@/types/ticket";

import { EMPTY_TICKET } from "../../utils/ticketForm";
import { TicketForm } from "./TicketForm";

const AI_TIMEOUT_MS = 6000;

const getField = (label: string) => screen.getByRole<HTMLInputElement>("textbox", { name: label });
const getSelect = (label: string) =>
  screen.getByRole<HTMLInputElement>("combobox", { name: label });

function renderForm() {
  const onSubmit = vi.fn<(fields: TicketFields) => void>();
  renderWithProviders(
    <TicketForm
      initialValues={EMPTY_TICKET}
      submitLabel="Tạo ticket"
      isPending={false}
      error={null}
      onSubmit={onSubmit}
      onCancel={() => undefined}
    />,
  );
  return { onSubmit, user: userEvent.setup() };
}

beforeEach(() => localStorage.clear());

it("names every missing field instead of submitting", async () => {
  const { onSubmit, user } = renderForm();

  await user.click(screen.getByRole("button", { name: "Tạo ticket" }));

  expect(screen.getByText("Nhập tiêu đề ticket.")).toBeInTheDocument();
  expect(screen.getByText("Chọn người yêu cầu.")).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
});

it("fills the classification from the mock AI analysis", async () => {
  const { user } = renderForm();

  await user.type(getField("Tiêu đề"), "Không đồng bộ được dữ liệu bảo hành");
  await user.type(
    getField("Mô tả"),
    "NewDMS báo lỗi SYNC-503 với xe RLDABCDEFGH123456, đại lý DL1008.",
  );
  await user.click(screen.getByRole("button", { name: "Phân tích bằng AI" }));

  await waitFor(() => expect(getSelect("Danh mục")).toHaveValue("NewDMS"), {
    timeout: AI_TIMEOUT_MS,
  });
  expect(getField("Mã lỗi")).toHaveValue("SYNC-503");
  expect(getField("Số VIN")).toHaveValue("RLDABCDEFGH123456");
}, 15_000);
