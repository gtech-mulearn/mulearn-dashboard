import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { EventStatus } from "../types";
import { EventStatusBadge } from "./event-status-badge";

describe("EventStatusBadge", () => {
  it("labels a rejected event, the status Django's reject action sets", () => {
    render(<EventStatusBadge status="rejected" />);
    const badge = screen.getByText("Rejected");
    expect(badge.className).toContain("ig-status-cancelled");
  });

  it("shows a status it does not know as plain text instead of crashing", () => {
    render(<EventStatusBadge status={"archived" as EventStatus} />);
    const badge = screen.getByText("archived");
    expect(badge.className).toContain("ig-cat-others");
  });
});
