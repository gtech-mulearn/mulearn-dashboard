import { describe, expect, it } from "vitest";
import PublicProfilePage from "./page";

// Next hands the page its param encoded (`john%40mulearn`); the profile must get the muid itself,
// which its path function encodes once (dashboard #712).
describe("PublicProfilePage", () => {
  it("passes on the muid the address names, decoded once", async () => {
    const page = await PublicProfilePage({
      params: Promise.resolve({ muid: encodeURIComponent("john@mulearn") }),
    });
    expect(page.props.muid).toBe("john@mulearn");
  });
});
