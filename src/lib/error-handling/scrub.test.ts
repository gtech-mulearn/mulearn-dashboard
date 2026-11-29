import { describe, expect, it } from "vitest";
import { scrubPII } from "./scrub";
import { scrubUrl } from "./scrub-url";

describe("scrubPII", () => {
  it("redacts personal keys and email-looking values, at any depth", () => {
    expect(
      scrubPII({
        email: "a@b.co",
        accessToken: "t",
        note: "mail me at a@b.co",
        nested: { password: "p", ok: 1 },
      }),
    ).toEqual({
      email: "[REDACTED]",
      accessToken: "[REDACTED]",
      note: "[REDACTED_EMAIL]",
      nested: { password: "[REDACTED]", ok: 1 },
    });
  });

  it("scrubs objects and strings inside arrays", () => {
    expect(
      scrubPII({ users: [{ email: "a@b.co", id: 1 }, "x@y.org", 3] }),
    ).toEqual({
      users: [{ email: "[REDACTED]", id: 1 }, "[REDACTED_EMAIL]", 3],
    });
  });
});

describe("scrubUrl", () => {
  it("drops the query string and the fragment", () => {
    expect(scrubUrl("/api/v1/register/location/?q=kochi#x")).toBe(
      "/api/v1/register/location/",
    );
  });

  it("keeps the origin of an absolute URL and replaces ids in its path", () => {
    expect(
      scrubUrl(
        "https://api.example.org/api/v1/dashboard/company/jobs/42/apply/?ref=a@b.co",
      ),
    ).toBe("https://api.example.org/api/v1/dashboard/company/jobs/:id/apply/");
  });

  it("replaces uuids, tokens, muids and numbers, keeping word segments", () => {
    expect(
      scrubUrl(
        "/api/v1/dashboard/user/reset-password/Mg-c3f1aB9xYz/9b2f3c1e-1d2a-4f5b-8c7d-0e9f8a7b6c5d/",
      ),
    ).toBe("/api/v1/dashboard/user/reset-password/:id/:id/");
    expect(scrubUrl("/profile/jane-doe@mulearn")).toBe("/profile/:id");
    expect(scrubUrl("/api/v1/integrations/OpenGrad/auth-token/")).toBe(
      "/api/v1/integrations/OpenGrad/auth-token/",
    );
  });

  it("keeps the gateways' ' (server)' suffix readable", () => {
    expect(scrubUrl("/api/v1/dashboard/events/12/ (server)")).toBe(
      "/api/v1/dashboard/events/:id/ (server)",
    );
  });
});
