import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const pagination = { count: 2, totalPages: 1, isNext: false, isPrev: false };
const csv = { download: vi.fn(), isLoading: false };

vi.mock("../hooks", () => ({
  useZoneDetails: () => ({
    data: {
      zone: "South",
      rank: null,
      zonal_lead: null,
      karma: 0,
      total_members: 2,
      active_members: 1,
    },
    isLoading: false,
  }),
  useTopDistricts: () => ({ data: [], isLoading: false }),
  useStudentLevels: () => ({ data: [], isLoading: false }),
  useStudentDetails: () => ({
    data: {
      data: [
        {
          full_name: "Asha",
          muid: "asha@mulearn",
          karma: null,
          rank: null,
          level: null,
        },
        {
          full_name: "Binu",
          muid: "binu@mulearn",
          karma: 40,
          rank: 1,
          level: "2",
        },
      ],
      pagination,
    },
    isLoading: false,
    isFetching: false,
  }),
  useCollegeDetails: () => ({
    data: {
      data: [{ id: "c-1", title: "CET", code: "CET1", level: 3, lead: "Asha" }],
      pagination: { ...pagination, count: 1 },
    },
    isLoading: false,
    isFetching: false,
  }),
  useStudentCsvDownload: () => csv,
  useCollegeCsvDownload: () => csv,
}));

import { ZonalDashboardView } from "./zonal-view";

describe("ZonalDashboardView with the Rust shapes", () => {
  it("shows an unranked zone and a member without a wallet as dashes", () => {
    render(<ZonalDashboardView />);
    expect(screen.getByText("Not Assigned")).toBeInTheDocument();
    expect(screen.queryByText("#null")).not.toBeInTheDocument();

    const asha = screen.getByText("asha@mulearn").closest("tr");
    expect(asha).not.toBeNull();
    expect(
      within(asha as HTMLElement).getAllByText("-").length,
    ).toBeGreaterThanOrEqual(3);
    const binu = screen.getByText("binu@mulearn").closest("tr");
    expect(within(binu as HTMLElement).getByText("40")).toBeInTheDocument();
  });

  it("lists colleges without a lead number column", () => {
    render(<ZonalDashboardView />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Colleges" }));
    expect(screen.getByText("CET1")).toBeInTheDocument();
    expect(screen.queryByText("Lead Number")).not.toBeInTheDocument();
  });
});
