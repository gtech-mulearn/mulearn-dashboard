import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { admins, checkResult, role } from "../testing/fixtures";
import { roleStats } from "./access-overview";
import { activeSection } from "./access-shell";
import { CheckResultCard } from "./check-result-card";
import { deleteBlocker } from "./role-settings-tab";

describe("CheckResultCard", () => {
  it("says allowed, where, and which role decides it", () => {
    render(<CheckResultCard result={checkResult()} />);
    expect(
      screen.getByRole("heading", { name: "Allowed" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Ravi Menon can use/).textContent?.replace(/\s+/g, " "),
    ).toBe(
      "Ravi Menon can use event.create in Web Development. They hold it: Web Development.",
    );
    expect(screen.getByText("WEB IGLead")).toBeInTheDocument();
  });

  it("names a direct grant as the reason", () => {
    render(
      <CheckResultCard
        result={checkResult({
          ig: null,
          scope: "everywhere",
          because: [{ direct: "g-1" }],
        })}
      />,
    );
    expect(
      screen.getByText("Because it was given to them directly."),
    ).toBeInTheDocument();
    expect(screen.getByText(/They hold it: Everywhere\./)).toBeInTheDocument();
  });

  it("says not allowed and that nothing gives it there", () => {
    render(
      <CheckResultCard
        result={checkResult({ allowed: false, scope: null, because: [] })}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Not allowed" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/can't use/)).toBeInTheDocument();
    expect(
      screen.getByText(
        /No role they hold and no direct grant gives it\s+there\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/They hold it/)).not.toBeInTheDocument();
  });
});

describe("roleStats", () => {
  it("counts roles by kind and leaves labels out of what is held", () => {
    expect(
      roleStats([
        admins,
        role({ holders: 5, grants: 4 }),
        role({ kind: "label", holders: 900, grants: 0 }),
      ]),
    ).toEqual({
      roles: 3,
      system: 1,
      access: 1,
      labels: 1,
      held: 7,
      grants: 7,
    });
    expect(roleStats([]).roles).toBe(0);
  });
});

describe("deleteBlocker", () => {
  it("names why a role can't be deleted, first reason first", () => {
    expect(deleteBlocker(role(), false)).toMatch(/access\.edit/);
    expect(deleteBlocker(admins, true)).toMatch(/System roles/);
    expect(deleteBlocker(role({ holders: 1 }), true)).toMatch(
      /^1 person holds/,
    );
    expect(deleteBlocker(role({ holders: 3 }), true)).toMatch(/^3 people hold/);
    expect(deleteBlocker(role(), true)).toBeNull();
  });
});

describe("activeSection", () => {
  it("picks the longest section the path is in", () => {
    const base = "/dashboard/management/access";
    expect(activeSection(base)).toBe(base);
    expect(activeSection(`${base}/roles/r-1`)).toBe(`${base}/roles`);
    expect(activeSection(`${base}/audit`)).toBe(`${base}/audit`);
    expect(activeSection(`${base}/rolesque`)).toBe(base);
    expect(activeSection("/elsewhere")).toBe(base);
  });
});
