import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/renderWithProviders";

import { AppHeader } from "./AppHeader";

describe("AppHeader", () => {
  it("renders brand title and custom left/right slots", () => {
    renderWithProviders(
      <AppHeader
        left={<span>Bộ lọc nhanh</span>}
        right={<button type="button">Tạo ticket</button>}
      />,
    );

    expect(screen.getByText("Hệ thống Ticket")).toBeInTheDocument();
    expect(screen.getByText("Bộ lọc nhanh")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tạo ticket" })).toBeInTheDocument();
  });

  it("toggles color scheme button without throwing", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppHeader />);

    const toggleButton = screen.getByRole("button", { name: "Chuyển đổi giao diện sáng tối" });
    await user.click(toggleButton);

    expect(toggleButton).toBeInTheDocument();
  });
});
