import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/refresh.client", () => ({
  refreshAccessToken: vi.fn(),
}));

const { uploadCoverPic, updateProfileImage } = await import("./profile.api");
const { UPLOAD_TOO_LARGE_MESSAGE } = await import("@/api/errors");
const { ApiError } = await import("@/api/client");

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const cover = () =>
  new File([new Uint8Array(1024)], "cover.png", { type: "image/png" });

describe("uploadCoverPic", () => {
  it("keeps its own message for a server 413, with the upload kind", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("<html>413 Request Entity Too Large</html>", {
        status: 413,
      }),
    );

    const error = (await uploadCoverPic(cover()).catch(
      (caught: unknown) => caught,
    )) as InstanceType<typeof ApiError>;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(413);
    expect(error.kind).toBe("upload_too_large");
    expect(error.message).toBe(
      "Cover image is too large for the server. Please use a smaller file (under 5 MB).",
    );
  });
});

describe("updateProfileImage", () => {
  it("says the upload is too large for a proxy's 413 page", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("<html>413 Request Entity Too Large</html>", {
        status: 413,
      }),
    );

    const error = (await updateProfileImage(cover(), "user-1").catch(
      (caught: unknown) => caught,
    )) as InstanceType<typeof ApiError>;

    expect(error.kind).toBe("upload_too_large");
    expect(error.message).toBe(UPLOAD_TOO_LARGE_MESSAGE);
  });

  it("still shows the backend's own message", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json(
        {
          hasError: true,
          statusCode: 400,
          message: { general: ["Image must be square"] },
        },
        { status: 400 },
      ),
    );

    const error = (await updateProfileImage(cover(), "user-1").catch(
      (caught: unknown) => caught,
    )) as InstanceType<typeof ApiError>;

    expect(error.message).toBe("Image must be square");
  });
});
