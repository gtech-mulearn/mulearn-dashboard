import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const pagination = { count: 2, totalPages: 1, isNext: false, isPrev: false };
const csv = { mutateAsync: vi.fn(), isPending: false };

vi.mock("../hooks", () => ({
  useDistrictDetails: () => ({
    data: {
      district: "Kollam",
      zone: "South",
      rank: null,
      district_lead: null,
      karma: 0,
      total_members: 2,
      active_members: 1,
    },
    isLoading: false,
  }),
  useDistrictTopCampus: () => ({ data: [], isLoading: false }),
  useDistrictStudentLevel: () => ({ data: [], isLoading: false }),
  useDistrictStudentDetails: () => ({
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
  useDistrictCollegeDetails: () => ({
    data: {
      data: [{ id: "c-1", title: "CET", code: "CET1", level: 3, lead: "Asha" }],
      pagination: { ...pagination, count: 1 },
    },
    isLoading: false,
    isFetching: false,
  }),
  useDownloadDistrictStudentDetailsCsv: () => csv,
  useDownloadDistrictCollegeDetailsCsv: () => csv,
}));

import { DistrictDashboard } from "./district-dashboard";

describe("DistrictDashboard with the Rust shapes", () => {
  it("shows an unranked district and a member without a wallet as dashes", () => {
    render(<DistrictDashboard />);
    expect(screen.getByText("Not Assigned")).toBeInTheDocument();

    const asha = screen.getByText("asha@mulearn").closest("tr");
    expect(asha).not.toBeNull();
    expect(
      within(asha as HTMLElement).getAllByText("-").length,
    ).toBeGreaterThanOrEqual(3);
    const binu = screen.getByText("binu@mulearn").closest("tr");
    expect(within(binu as HTMLElement).getByText("40")).toBeInTheDocument();
  });

  it("lists colleges without a lead number column", () => {
    render(<DistrictDashboard />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Colleges" }));
    expect(screen.getByText("CET1")).toBeInTheDocument();
    expect(screen.queryByText("Lead Number")).not.toBeInTheDocument();
  });
});
