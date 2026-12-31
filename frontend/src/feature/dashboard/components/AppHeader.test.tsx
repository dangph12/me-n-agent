import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/renderWithProviders";

import { AppHeader } from "./AppHeader";

describe("AppHeader", () => {
  it("renders the left, center and right slots", () => {
    renderWithProviders(
      <AppHeader
        left={<span>Tất cả ticket</span>}
        center={<input aria-label="Tìm kiếm" />}
        right={<button type="button">Tạo ticket</button>}
      />,
    );

    expect(screen.getByText("Tất cả ticket")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Tìm kiếm" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tạo ticket" })).toBeInTheDocument();
  });

  it("switches the page to dark mode", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppHeader />);

    await user.click(screen.getByRole("button", { name: "Chuyển đổi giao diện sáng tối" }));

    expect(document.documentElement).toHaveAttribute("data-mantine-color-scheme", "dark");
  });
});
