import { describe, expect, it } from "vitest";
import { gatewayHeaders } from "./headers";

const OWN = { "Content-Type": "application/json" };

describe("gatewayHeaders", () => {
  it.each([
    ["a record", { Authorization: "Bearer theirs", "X-Trace": "1" }],
    [
      "a record in lower case",
      { authorization: "Bearer theirs", "x-trace": "1" },
    ],
    [
      "pairs",
      [
        ["AUTHORIZATION", "Bearer theirs"],
        ["X-Trace", "1"],
      ] as [string, string][],
    ],
    [
      "a Headers object",
      new Headers({ Authorization: "Bearer theirs", "X-Trace": "1" }),
    ],
  ])("drops the caller's Authorization (%s) and keeps the rest", (_kind, caller) => {
    expect(gatewayHeaders(OWN, caller, undefined)).toEqual({
      "Content-Type": "application/json",
      "x-trace": "1",
    });
    expect(gatewayHeaders(OWN, caller, "mine")).toEqual({
      "Content-Type": "application/json",
      "x-trace": "1",
      Authorization: "Bearer mine",
    });
  });

  it("lets the caller replace one of the gateway's own headers, whatever its case", () => {
    expect(
      gatewayHeaders(OWN, { "content-type": "text/plain" }, undefined),
    ).toEqual({ "content-type": "text/plain" });
  });

  it("sends the token only when the gateway gives one", () => {
    expect(gatewayHeaders(OWN, undefined, undefined)).toEqual(OWN);
    expect(gatewayHeaders({}, undefined, "t")).toEqual({
      Authorization: "Bearer t",
    });
  });
});
