import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api";
import {
  MUTATION_TIMEOUT_MESSAGE,
  MUTATION_UNAVAILABLE_MESSAGE,
  parseApiError,
  TIMEOUT_MESSAGE,
  UNAVAILABLE_MESSAGE,
} from "@/api/errors";
import {
  getApiResponseError,
  getRequestId,
  toastApiError,
} from "./use-get-error";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const RID = "8f14e45f-ceea-4e1d-9d3c-5d6c7f6e1a2b";

function apiError(requestId?: string) {
  return new ApiError(
    400,
    "Bad request",
    {
      hasError: true,
      statusCode: 400,
      message: { general: ["Event is full"] },
    },
    { requestId },
  );
}

beforeEach(() => {
  vi.mocked(toast.error).mockReset();
  vi.mocked(toast.success).mockReset();
});

describe("getApiResponseError", () => {
  it("still returns just the text by default", () => {
    const message: string = getApiResponseError(apiError(RID));

    expect(message).toBe("Event is full");
  });

  it("returns the request id with the text when asked", () => {
    expect(getApiResponseError(apiError(RID), { withRequestId: true })).toEqual(
      {
        message: "Event is full",
        requestId: RID,
      },
    );
  });

  it("has no request id for an error without one", () => {
    expect(
      getApiResponseError(new Error("offline"), { withRequestId: true }),
    ).toEqual({ message: "offline", requestId: undefined });
    expect(
      getApiResponseError(apiError(), { withRequestId: true }).requestId,
    ).toBeUndefined();
  });

  it("keeps the fallback", () => {
    expect(getApiResponseError(null, { fallback: "Nope" })).toBe("Nope");
  });

  it("says a timed-out call is taking too long, whatever the body says", () => {
    const timedOut = new ApiError(
      504,
      "The server took too long to answer.",
      {
        hasError: true,
        statusCode: 504,
        code: "gateway_timeout",
        message: { general: ["The server took too long to answer."] },
      },
      { kind: "timeout", code: "gateway_timeout", requestId: RID },
    );

    expect(getApiResponseError(timedOut, { fallback: "Failed to load" })).toBe(
      TIMEOUT_MESSAGE,
    );
    expect(getApiResponseError(timedOut, { withRequestId: true })).toEqual({
      message: TIMEOUT_MESSAGE,
      requestId: RID,
    });
  });

  it("says a 502 is the server being unavailable, and a mutation's may still have gone through", () => {
    const page = {
      hasError: true,
      statusCode: 502,
      code: "bad_gateway",
      message: { general: ["Bad gateway"] },
    };
    const read = parseApiError(502, page);
    const write = parseApiError(502, page);
    write.message = MUTATION_UNAVAILABLE_MESSAGE;

    expect(getApiResponseError(read, { fallback: "Failed to load" })).toBe(
      UNAVAILABLE_MESSAGE,
    );
    expect(getApiResponseError(write, { fallback: "Failed to save" })).toBe(
      MUTATION_UNAVAILABLE_MESSAGE,
    );
  });

  it("says a timed-out mutation may still go through", () => {
    const timedOut = new ApiError(504, MUTATION_TIMEOUT_MESSAGE, undefined, {
      kind: "timeout",
    });

    expect(getApiResponseError(timedOut, { fallback: "Failed to save" })).toBe(
      MUTATION_TIMEOUT_MESSAGE,
    );
  });

  it("keeps the backend's message for other 5xx errors", () => {
    const failed = new ApiError(500, "x", {
      hasError: true,
      message: { general: ["Database is down."] },
    });

    expect(getApiResponseError(failed)).toBe("Database is down.");
  });
});

describe("getRequestId", () => {
  it("reads it from an ApiError only", () => {
    expect(getRequestId(apiError(RID))).toBe(RID);
    expect(getRequestId(apiError())).toBeUndefined();
    expect(getRequestId({ requestId: RID })).toBeUndefined();
    expect(getRequestId(undefined)).toBeUndefined();
  });

  it("ignores a blank id", () => {
    expect(getRequestId(apiError("  "))).toBeUndefined();
  });
});

describe("toastApiError", () => {
  it("shows the message, the request id and a copy action", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    toastApiError(apiError(RID), { fallback: "Failed to update event" });

    expect(toast.error).toHaveBeenCalledTimes(1);
    const [message, options] = vi.mocked(toast.error).mock.calls[0];
    expect(message).toBe("Event is full");
    expect(options).toMatchObject({
      description: `Request id: ${RID}`,
      action: { label: "Copy id" },
    });

    const action = (
      options as {
        action: { onClick: (event: { preventDefault: () => void }) => void };
      }
    ).action;
    action.onClick({ preventDefault: vi.fn() });
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith(RID);
  });

  it("keeps the toast open when Copy id is clicked, so the id stays on screen", () => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    toastApiError(apiError(RID));
    const { action } = vi.mocked(toast.error).mock.calls[0][1] as {
      action: { onClick: (event: { preventDefault: () => void }) => void };
    };
    const preventDefault = vi.fn();

    action.onClick({ preventDefault });

    expect(preventDefault).toHaveBeenCalledTimes(1);
  });

  it("says so when the clipboard can't be used", async () => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    toastApiError(apiError(RID));
    const { action } = vi.mocked(toast.error).mock.calls[0][1] as {
      action: { onClick: (event: { preventDefault: () => void }) => void };
    };

    action.onClick({ preventDefault: vi.fn() });
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenLastCalledWith(
        "Couldn't copy to the clipboard",
      ),
    );
  });

  it("confirms a copy", async () => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    toastApiError(apiError(RID));
    const { action } = vi.mocked(toast.error).mock.calls[0][1] as {
      action: { onClick: (event: { preventDefault: () => void }) => void };
    };

    action.onClick({ preventDefault: vi.fn() });
    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Request id copied"),
    );
  });

  it("toasts a timed-out call as taking too long", () => {
    toastApiError(
      new ApiError(
        504,
        "x",
        { message: { general: ["Gateway Timeout"] } },
        {
          kind: "timeout",
        },
      ),
      { fallback: "Failed to update event" },
    );

    expect(vi.mocked(toast.error).mock.calls).toEqual([[TIMEOUT_MESSAGE]]);
  });

  it("toasts a timed-out mutation as possibly still going through", () => {
    toastApiError(
      new ApiError(504, MUTATION_TIMEOUT_MESSAGE, undefined, {
        kind: "timeout",
      }),
      { fallback: "Failed to assign roles" },
    );

    expect(vi.mocked(toast.error).mock.calls).toEqual([
      [MUTATION_TIMEOUT_MESSAGE],
    ]);
  });

  it("looks exactly as before without a request id", () => {
    toastApiError(apiError(), { fallback: "Failed to update event" });

    expect(vi.mocked(toast.error).mock.calls).toEqual([["Event is full"]]);
  });

  it("uses the fallback for an error with no message", () => {
    toastApiError(null, { fallback: "Failed to cancel event" });

    expect(vi.mocked(toast.error).mock.calls).toEqual([
      ["Failed to cancel event"],
    ]);
  });

  it("can show its own message and still the request id", () => {
    toastApiError(apiError(RID), {
      message:
        "Only the lead of the invited entity can accept this invitation.",
    });

    const [message, options] = vi.mocked(toast.error).mock.calls[0];
    expect(message).toBe(
      "Only the lead of the invited entity can accept this invitation.",
    );
    expect(options).toMatchObject({ description: `Request id: ${RID}` });
  });
});
