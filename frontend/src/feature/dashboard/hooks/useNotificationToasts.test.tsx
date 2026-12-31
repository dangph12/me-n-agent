import { notifications } from "@mantine/notifications";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppNotification } from "@/types/common";

import { useNotificationToasts } from "./useNotificationToasts";

vi.mock("@mantine/notifications", () => ({ notifications: { show: vi.fn(), hide: vi.fn() } }));

function build(id: string, changes: Partial<AppNotification> = {}): AppNotification {
  return {
    id,
    kind: "handoff",
    title: id,
    message: "",
    createdAt: "2026-01-01T00:00:00.000Z",
    read: false,
    ticketId: "TK-1",
    runId: null,
    workflowId: null,
    recipientId: null,
    isUrgent: false,
    ...changes,
  };
}

function follow(first?: AppNotification[], isDoNotDisturb = false) {
  const open = vi.fn();
  return renderHook(({ items }) => useNotificationToasts(items, open, isDoNotDisturb), {
    initialProps: { items: first },
  });
}

describe("useNotificationToasts", () => {
  beforeEach(() => vi.mocked(notifications.show).mockClear());

  it("stays quiet about what was there on load", () => {
    const { rerender } = follow();
    rerender({ items: [build("A")] });
    expect(notifications.show).not.toHaveBeenCalled();
  });

  it("shows one toast for new unread handoffs and approvals", () => {
    const old = build("A");
    const { rerender } = follow([old]);
    const items = [build("C", { kind: "approval" }), build("B"), old];
    rerender({ items });
    rerender({ items: [...items] });
    expect(notifications.show).toHaveBeenCalledTimes(1);
    expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ title: "C" }));
  });

  it("ignores other kinds and entries already read", () => {
    const { rerender } = follow([]);
    rerender({ items: [build("A", { kind: "agent" }), build("B", { read: true })] });
    expect(notifications.show).not.toHaveBeenCalled();
  });

  it("only lets urgent entries through under do not disturb", () => {
    const { rerender } = follow([], true);
    const calm = build("A");
    rerender({ items: [calm] });
    expect(notifications.show).not.toHaveBeenCalled();
    rerender({ items: [build("B", { kind: "sla", isUrgent: true }), calm] });
    expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ title: "B" }));
  });

  it("starts over when the list is cleared, as after a user switch", () => {
    const { rerender } = follow([build("A")]);
    rerender({ items: undefined });
    rerender({ items: [build("B")] });
    expect(notifications.show).not.toHaveBeenCalled();
  });
});
