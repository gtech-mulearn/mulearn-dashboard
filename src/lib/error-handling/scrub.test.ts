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

describe("scrubPII key matching", () => {
  it("redacts snake_case, kebab-case and compound personal keys", () => {
    const keys = [
      "access_token",
      "refresh_token",
      "authToken",
      "csrftoken",
      "sessionid",
      "session-key",
      "otp",
      "otp_code",
      "muid",
      "user_muid",
      "mobile",
      "mobile_number",
      "phone_no",
      "Email_Address",
      "new_password",
      "client_secret",
      "full_name",
      "first_name",
      "lastName",
      "username",
      "display_name",
      "set-cookie",
      "Authorization",
    ];
    const scrubbed = scrubPII(Object.fromEntries(keys.map((k) => [k, "v"])));
    expect(scrubbed).toEqual(
      Object.fromEntries(keys.map((k) => [k, "[REDACTED]"])),
    );
  });

  it("keeps structural keys that only look similar", () => {
    const context = {
      name: "Chrome",
      filename: "app:///_next/static/chunks/a.js",
      pathname: "/dashboard",
      hostname: "app.mulearn.org",
      componentStack: "at Page",
      digest: "d1",
      footprint: 3,
      hotpath: true,
      endpoint: "/api/v1/x/",
      status: 500,
    };
    expect(scrubPII(context)).toEqual(context);
  });
});

describe("scrubPII values", () => {
  it("redacts muids in values", () => {
    expect(scrubPII({ note: "awin@mulearn" })).toEqual({
      note: "[REDACTED_MUID]",
    });
  });

  it("keeps Firefox and Safari component stacks, which use name@url frames", () => {
    const componentStack =
      "Page@https://app.mulearn.org/_next/static/chunks/a.js:1:2\nLayout@http://localhost:3000/b.js:3:4";
    expect(scrubPII({ componentStack })).toEqual({ componentStack });
  });

  it("still redacts an email next to a stack frame", () => {
    expect(
      scrubPII({ note: "Page@https://x.org/a.js:1:2 for jane@example.org" }),
    ).toEqual({ note: "[REDACTED_EMAIL]" });
  });
});

describe("scrubPII, more keys", () => {
  it("redacts API keys, private keys, credentials, JWTs, birth dates and SSNs", () => {
    const keys = [
      "api_key",
      "apiKey",
      "x-api-key",
      "private_key",
      "privateKey",
      "credentials",
      "user_credential",
      "jwt",
      "id_jwt",
      "dob",
      "user_dob",
      "date_of_birth",
      "ssn",
      "user_ssn",
      "ssn_last4",
    ];
    expect(scrubPII(Object.fromEntries(keys.map((k) => [k, "v"])))).toEqual(
      Object.fromEntries(keys.map((k) => [k, "[REDACTED]"])),
    );
  });

  it("keeps keys that merely contain those letters", () => {
    const context = {
      classNames: "a b",
      className: "a",
      business_name: "Acme",
      adobe: "x",
      keyboard: "en",
    };
    expect(scrubPII(context)).toEqual(context);
  });

  it("redacts URL-encoded muids in values", () => {
    expect(scrubPII({ note: "awin%40mulearn" })).toEqual({
      note: "[REDACTED_MUID]",
    });
  });
});

describe("scrubPII on huge strings", () => {
  it.each([
    ["letters", "a".repeat(100_000)],
    ["at signs", "a@".repeat(50_000)],
    ["dots", "a.".repeat(50_000)],
    ["percent-40", "a%40".repeat(25_000)],
  ])("finishes fast on 100k characters of %s", (_label, input) => {
    const start = performance.now();
    const scrubbed = scrubPII({ value: input }).value as string;
    expect(performance.now() - start).toBeLessThan(50);
    expect(scrubbed.length).toBeLessThan(input.length);
    expect(scrubbed.endsWith("[TRUNCATED]")).toBe(true);
  });

  it("checks the kept part for emails", () => {
    expect(
      scrubPII({ value: `jane@example.org ${"a".repeat(20_000)}` }),
    ).toEqual({ value: "[REDACTED_EMAIL]" });
  });
});
