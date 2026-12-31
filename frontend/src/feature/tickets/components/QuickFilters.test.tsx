import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/renderWithProviders";

import type { TicketSearch } from "../utils/ticketSearch";
import { QuickFilters } from "./QuickFilters";

it("swaps the quick filter, keeps the keyword and marks the active one", async () => {
  const onChange = vi.fn<(search: TicketSearch) => void>();
  renderWithProviders(
    <QuickFilters search={{ q: "sap", sla: "warning", page: 2 }} onChange={onChange} />,
  );

  const pressed = screen.getAllByRole("button", { pressed: true });
  expect(pressed.map((button) => button.textContent)).toEqual(["Sắp quá hạn SLA"]);

  await userEvent.setup().click(screen.getByRole("button", { name: "Việc của tôi" }));
  expect(onChange).toHaveBeenCalledWith({ q: "sap", mine: true });
});
