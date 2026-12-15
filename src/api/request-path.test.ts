import { describe, expect, it } from "vitest";
import { itMakesOnlyGatewayPaths } from "@/test-utils/gateway-paths";
import { endpoints } from "./endpoints";
import { UNSAFE_PATH_MESSAGE } from "./errors";
import { assertRequestPath, requestPathProblem } from "./request-path";

describe("requestPathProblem", () => {
  it.each([
    "/api/v1/x/",
    "/api/v1/x/1/",
    "/api/v1/x/abc-123_~.json",
    "/api/v1/x/badges/MUID@mulearn",
    "/api/v1/x/a b/",
    "/api/v1/x/caf%C3%A9/",
    "/api/v1/x/a.b/",
    "/api/v1/x/...",
    "/api/v1/x/%zz/",
    "/api/v1/x/?next=//a/../b%2F",
    "/",
  ])("lets %s through", (path) => {
    expect(requestPathProblem(path)).toBeNull();
  });

  it.each([
    ["api/v1/x/", "a single /"],
    ["//evil.example/x/", "a single /"],
    ["https://evil.example/x/", "a single /"],
    ["/api/v1//x/", "empty segment"],
    ["/api/v1/x/../y/", ". or .."],
    ["/api/v1/x/./y/", ". or .."],
    ["/api/v1/x/..", ". or .."],
    ["/api/v1/x/%2e%2e/y/", ". or .."],
    ["/api/v1/x/%2E./y/", ". or .."],
    ["/api/v1/x/.%2e/y/", ". or .."],
    ["/api/v1/x/a%2Fb/", "encoded slash"],
    ["/api/v1/x/a%2fb%zz/", "encoded slash"],
    ["/api/v1/x/a%5Cb/", "encoded slash"],
    ["/api/v1/x/a\\b/", "backslash"],
    ["/api/v1/x/a\tb/", "control character"],
    ["/api/v1/x/a\nb/", "control character"],
    ["/api/v1/x/#/../y", "#"],
    ["/api/v1/dashboard/projects/7/#/members/5/", "#"],
    ["/api/v1/x/?next=a#b", "#"],
  ])("refuses %s", (path, why) => {
    expect(requestPathProblem(path)).toContain(why);
  });

  it("throws the gateways' ApiError, with the path but not the query string", () => {
    expect(() => assertRequestPath("/api/v1/x/../y/?token=1")).toThrow(
      expect.objectContaining({
        status: 400,
        kind: "unsafe_path",
        message: UNSAFE_PATH_MESSAGE,
        endpoint: "/api/v1/x/../y/",
      }),
    );
    expect(() => assertRequestPath("/api/v1/x/")).not.toThrow();
  });
});

describe("the path objects", () => {
  itMakesOnlyGatewayPaths("endpoints", endpoints);
});
