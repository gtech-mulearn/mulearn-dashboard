import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiResponseSchema } from "@/lib/schemas/api-response";
import {
  ApiError,
  extractDjangoMessage,
  MAX_RETRY_AFTER_SECONDS,
  MUTATION_TIMEOUT_MESSAGE,
  MUTATION_UNAVAILABLE_MESSAGE,
  parseApiError,
  parseRetryAfter,
  rateLimitedMessage,
  TIMEOUT_MESSAGE,
  timeoutMessageFor,
  toApiError,
  UNAVAILABLE_MESSAGE,
  UPLOAD_TOO_LARGE_MESSAGE,
} from "./errors";

// Fixtures follow the backend envelope (backend issue 0019, docs/architecture/07-api-standards.md).
const RID = "req_0193a1b2c3d4e5f60718293a4b5c6d7e";

describe("parseApiError against today's envelopes", () => {
  it("keeps the message, status and data of a legacy failure envelope", () => {
    const data = {
      hasError: true,
      statusCode: 400,
      message: { general: ["Event not found."] },
      response: {},
    };

    const error = parseApiError(400, data);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.message).toBe("Event not found.");
    expect(error.data).toBe(data);
    expect(error.statusCode).toBe(400);
    expect(error.code).toBeUndefined();
    expect(error.requestId).toBeUndefined();
    expect(error.fieldErrors).toBeUndefined();
  });

  it("reads a legacy field-error message the way extractDjangoMessage does", () => {
    const error = parseApiError(400, {
      hasError: true,
      message: { email: ["Enter a valid email."] },
    });

    expect(error.message).toBe("Enter a valid email.");
  });

  it("reads DRF's detail, and falls back when there is no message", () => {
    expect(parseApiError(404, { detail: "Not found." }).message).toBe(
      "Not found.",
    );
    expect(parseApiError(500, null).message).toBe(
      "Something went wrong. Please try again.",
    );
    expect(parseApiError(500, null, undefined, "Upload failed").message).toBe(
      "Upload failed",
    );
  });

  it("keeps a token failure's body, statusCode 1000 included", () => {
    const data = {
      hasError: true,
      message: { general: ["Token Expired or Invalid"] },
      statusCode: 1000,
    };

    const error = parseApiError(403, data);

    expect(error.status).toBe(403);
    expect(error.statusCode).toBe(1000);
    expect(error.message).toBe("Token Expired or Invalid");
  });
});

describe("parseApiError for gateway failures", () => {
  it("gives a 504 envelope kind timeout and keeps its code and request id", () => {
    const error = parseApiError(
      504,
      {
        hasError: true,
        statusCode: 504,
        code: "gateway_timeout",
        message: { general: ["The server took too long to answer."] },
        response: {},
        requestId: RID,
      },
      "/api/v1/dashboard/user/info/?page=2",
    );

    expect(error.kind).toBe("timeout");
    expect(error.code).toBe("gateway_timeout");
    expect(error.requestId).toBe(RID);
    expect(error.statusCode).toBe(504);
    expect(error.endpoint).toBe("/api/v1/dashboard/user/info/");
    expect(error.message).toBe(TIMEOUT_MESSAGE);
  });

  it("gives a 502 kind unavailable, not timeout: it comes at once", () => {
    const error = parseApiError(502, null);

    expect(error.kind).toBe("unavailable");
    expect(error.code).toBeUndefined();
    expect(error.message).toBe(UNAVAILABLE_MESSAGE);
  });

  it("gives nginx's 502 page kind unavailable and keeps its code", () => {
    const error = parseApiError(502, {
      hasError: true,
      statusCode: 502,
      code: "bad_gateway",
      message: {
        general: ["The server is unavailable. Try again in a moment."],
        fields: {},
      },
      response: {},
      requestId: RID,
    });

    expect(error.kind).toBe("unavailable");
    expect(error.code).toBe("bad_gateway");
    expect(error.requestId).toBe(RID);
    expect(error.message).toBe(UNAVAILABLE_MESSAGE);
  });

  it("gives the backend's deadline stop kind timeout and keeps its code", () => {
    const error = parseApiError(
      503,
      {
        hasError: true,
        statusCode: 503,
        code: "platform.deadline_exceeded",
        message: {
          general: [
            "This request took too long and was stopped. Try again in a moment.",
          ],
          fields: {},
        },
        response: {},
        requestId: RID,
      },
      "/api/v1/dashboard/task/list/",
    );

    expect(error.kind).toBe("timeout");
    expect(error.status).toBe(503);
    expect(error.code).toBe("platform.deadline_exceeded");
    expect(error.requestId).toBe(RID);
    expect(error.message).toBe(TIMEOUT_MESSAGE);
  });

  it("leaves another 503 without a kind", () => {
    const error = parseApiError(503, {
      hasError: true,
      code: "dependency_unavailable",
      message: { general: ["Try again later."] },
    });

    expect(error.kind).toBeUndefined();
    expect(error.message).toBe("Try again later.");
  });

  it("leaves 500, 501 and 503 without a kind", () => {
    for (const status of [500, 501, 503]) {
      expect(parseApiError(status, null).kind).toBeUndefined();
    }
  });
});

describe("parseApiError with the new keys", () => {
  it("carries code, requestId and the endpoint", () => {
    const error = parseApiError(
      409,
      {
        hasError: true,
        statusCode: 409,
        code: "events.not_bookmarkable",
        message: {
          general: ["Cancelled or past events cannot be bookmarked."],
          fields: {},
        },
        response: {},
        requestId: RID,
      },
      "/api/v1/events/bookmarks/",
    );

    expect(error.code).toBe("events.not_bookmarkable");
    expect(error.requestId).toBe(RID);
    expect(error.endpoint).toBe("/api/v1/events/bookmarks/");
    expect(error.message).toBe(
      "Cancelled or past events cannot be bookmarked.",
    );
    expect(error.fieldErrors).toBeUndefined();
  });

  it("flattens nested field errors to dotted keys and treats non_field_errors as general", () => {
    const error = parseApiError(400, {
      hasError: true,
      statusCode: 400,
      code: "validation_error",
      message: {
        general: [],
        fields: {
          startsAt: ["Must be in the future."],
          address: { city: ["Required."] },
          items: [{ name: ["Too long."] }, {}],
          non_field_errors: ["Dates overlap."],
        },
      },
      response: {},
      requestId: RID,
    });

    expect(error.fieldErrors).toEqual({
      startsAt: ["Must be in the future."],
      "address.city": ["Required."],
      "items.0.name": ["Too long."],
    });
    expect(error.message).toBe("Dates overlap.");
  });

  it("uses the first field error when there is no general message", () => {
    const error = parseApiError(400, {
      hasError: true,
      statusCode: 400,
      code: "validation_error",
      message: {
        general: [],
        fields: { startsAt: ["Must be in the future."] },
      },
      response: {},
      requestId: RID,
    });

    expect(error.message).toBe("Must be in the future.");
  });

  it("reads a JSON 500 envelope", () => {
    const error = parseApiError(500, {
      hasError: true,
      statusCode: 500,
      code: "internal_error",
      message: {
        general: ["Something went wrong. Please try again."],
        fields: {},
      },
      response: {},
      requestId: RID,
    });

    expect(error.status).toBe(500);
    expect(error.code).toBe("internal_error");
    expect(error.requestId).toBe(RID);
  });
});

describe("ApiError", () => {
  it("still takes three arguments", () => {
    const error = new ApiError(401, "Session expired", { a: 1 });

    expect(error).toBeInstanceOf(Error);
    expect([error.status, error.message, error.data]).toEqual([
      401,
      "Session expired",
      { a: 1 },
    ]);
    expect(error.code).toBeUndefined();
  });
});

describe("timeoutMessageFor", () => {
  it.each([
    ["GET", undefined, TIMEOUT_MESSAGE],
    ["get", undefined, TIMEOUT_MESSAGE],
    ["HEAD", undefined, TIMEOUT_MESSAGE],
    ["POST", undefined, MUTATION_TIMEOUT_MESSAGE],
    ["PUT", undefined, MUTATION_TIMEOUT_MESSAGE],
    ["PATCH", undefined, MUTATION_TIMEOUT_MESSAGE],
    ["DELETE", undefined, MUTATION_TIMEOUT_MESSAGE],
    [undefined, undefined, MUTATION_TIMEOUT_MESSAGE],
    ["POST", "platform.deadline_exceeded", TIMEOUT_MESSAGE],
    ["POST", "gateway_timeout", MUTATION_TIMEOUT_MESSAGE],
  ])("%s with code %s", (method, code, expected) => {
    expect(timeoutMessageFor(method, code)).toBe(expected);
  });
});

describe("toApiError", () => {
  it("reads the response body", async () => {
    const response = new Response(
      JSON.stringify({
        hasError: true,
        statusCode: 400,
        code: "validation_error",
        message: { general: ["Bad."], fields: {} },
        response: {},
        requestId: RID,
      }),
      { status: 400 },
    );

    const error = await toApiError(response, "/api/v1/projects/");

    expect([error.status, error.message, error.code, error.endpoint]).toEqual([
      400,
      "Bad.",
      "validation_error",
      "/api/v1/projects/",
    ]);
  });

  it("falls back when the body isn't JSON, such as a proxy's 500 page", async () => {
    const error = await toApiError(
      new Response("<html>Internal error</html>", { status: 500 }),
    );

    expect(error.status).toBe(500);
    expect(error.message).toBe("Something went wrong. Please try again.");
    expect(error.kind).toBeUndefined();
  });

  it("names a proxy's 504 page a timeout and its 502 page unavailable, over a caller's message, worded for its method", async () => {
    const badGatewayPost = await toApiError(
      new Response("<html>Bad gateway</html>", { status: 502 }),
      "/api/v1/projects/",
      { fallback: "Upload failed.", message: "Couldn't save", method: "POST" },
    );
    const badGatewayGet = await toApiError(
      new Response("<html>Bad gateway</html>", { status: 502 }),
      "/api/v1/projects/",
      { message: "Couldn't load", method: "GET" },
    );
    const gatewayTimeout = await toApiError(
      new Response("<html>Gateway timeout</html>", { status: 504 }),
      "/api/v1/projects/",
      { method: "GET" },
    );

    expect(badGatewayPost.status).toBe(502);
    expect(badGatewayPost.kind).toBe("unavailable");
    expect(badGatewayPost.message).toBe(MUTATION_UNAVAILABLE_MESSAGE);
    expect(badGatewayGet.message).toBe(UNAVAILABLE_MESSAGE);
    expect(gatewayTimeout.kind).toBe("timeout");
    expect(gatewayTimeout.message).toBe(TIMEOUT_MESSAGE);
  });

  it("takes a 502 without a method for a mutation's: it may still have gone through", async () => {
    const error = await toApiError(
      new Response("<html>Bad gateway</html>", { status: 502 }),
    );

    expect(error.message).toBe(MUTATION_UNAVAILABLE_MESSAGE);
  });

  it("takes a timeout without a method for a mutation's: it may still go through", async () => {
    const error = await toApiError(
      new Response("<html>Gateway timeout</html>", { status: 504 }),
    );

    expect(error.message).toBe(MUTATION_TIMEOUT_MESSAGE);
  });

  it("gives a timed-out upload the mutation message over a caller's own, so it isn't sent twice", async () => {
    // nginx's real 504 page: the caller would show its general message.
    const body = {
      hasError: true,
      statusCode: 504,
      code: "gateway_timeout",
      message: { general: ["The server took too long to answer."], fields: {} },
      response: {},
      requestId: RID,
    };
    const error = await toApiError(new Response("", { status: 504 }), "", {
      data: body,
      message: "The server took too long to answer.",
      method: "POST",
    });

    expect(error.message).toBe(MUTATION_TIMEOUT_MESSAGE);
    expect(error.kind).toBe("timeout");
    expect(error.code).toBe("gateway_timeout");
  });

  it("tells a mutation the backend stopped at its deadline to try again", async () => {
    const error = await toApiError(new Response("", { status: 503 }), "", {
      data: {
        hasError: true,
        statusCode: 503,
        code: "platform.deadline_exceeded",
        message: { general: ["Busy."], fields: {} },
        response: {},
      },
      method: "POST",
    });

    expect(error.kind).toBe("timeout");
    expect(error.message).toBe(TIMEOUT_MESSAGE);
  });

  it("names a proxy's 413 page as an upload over the limit", async () => {
    const error = await toApiError(
      new Response("<html>Too large</html>", { status: 413 }),
    );

    expect(error.status).toBe(413);
    expect(error.kind).toBe("upload_too_large");
    expect(error.message).toBe("This upload is too large (10 MB maximum)");
  });

  it("says why a 413 or a 429 failed instead of a caller's generic fallback", async () => {
    const tooLarge = await toApiError(new Response("", { status: 413 }), "", {
      fallback: "Upload failed.",
    });
    const throttled = await toApiError(new Response("", { status: 429 }), "", {
      fallback: "Upload failed.",
    });

    expect(tooLarge.message).toBe(UPLOAD_TOO_LARGE_MESSAGE);
    expect(throttled.message).toBe(rateLimitedMessage(30));
    expect(throttled.retryAfter).toBe(30);
  });

  it("keeps a caller's explicit message for a 413", async () => {
    const error = await toApiError(new Response("", { status: 413 }), "", {
      message: "Cover image is too large.",
    });

    expect(error.message).toBe("Cover image is too large.");
    expect(error.kind).toBe("upload_too_large");
  });

  it("caps an absurd Retry-After", () => {
    expect(parseRetryAfter("99999999999999999999", 0)).toBe(
      MAX_RETRY_AFTER_SECONDS,
    );
  });

  it("uses a body the caller already read, and the caller's own message", async () => {
    const data = { hasError: true, message: { general: [] }, requestId: RID };

    const error = await toApiError(new Response(null, { status: 400 }), "/x/", {
      data,
      message: "Failed to upload cover image",
    });

    expect(error.message).toBe("Failed to upload cover image");
    expect(error.data).toBe(data);
    expect(error.requestId).toBe(RID);
  });
});

describe("the backend's real validation envelope", () => {
  it("reads general and fields as the backend sends them", () => {
    // backend building_blocks/tests/test_exception_handler.py: non_field_errors go to general,
    // and fields are camelCase, nested and indexed.
    const error = parseApiError(400, {
      hasError: true,
      statusCode: 400,
      code: "validation_error",
      message: {
        general: ["Bad dates."],
        fields: {
          startsAt: ["Must be in the future."],
          kids: [{ firstName: ["Required."] }],
          "0": { firstName: ["This field is required."] },
        },
      },
      response: {},
      requestId: RID,
    });

    expect(error.message).toBe("Bad dates.");
    expect(error.fieldErrors).toEqual({
      startsAt: ["Must be in the future."],
      "kids.0.firstName": ["Required."],
      "0.firstName": ["This field is required."],
    });
  });

  it("names the endpoint without its query string, which can carry codes", () => {
    const error = parseApiError(
      400,
      {},
      "/api/v1/connect/discord/?code=secret-oauth-code",
    );

    expect(error.endpoint).toBe("/api/v1/connect/discord/");
  });
});

describe("ApiResponseSchema", () => {
  const schema = ApiResponseSchema(z.object({}));

  it("accepts today's messages and the new envelope", () => {
    expect(
      schema.safeParse({
        hasError: false,
        statusCode: 200,
        message: { general: ["Done"] },
        response: {},
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        hasError: true,
        statusCode: 400,
        code: "validation_error",
        message: {
          general: [],
          fields: { startsAt: ["Must be in the future."] },
        },
        response: {},
        requestId: RID,
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        hasError: true,
        statusCode: 400,
        message: { email: ["Invalid."] },
        response: {},
      }).success,
    ).toBe(true);
  });

  it("still rejects a general that isn't a list, or fields that aren't an object", () => {
    expect(
      schema.safeParse({
        hasError: true,
        statusCode: 400,
        message: { general: { a: 1 } },
        response: {},
      }).success,
    ).toBe(false);
    expect(
      schema.safeParse({
        hasError: true,
        statusCode: 400,
        message: { general: [], fields: [] },
        response: {},
      }).success,
    ).toBe(false);
  });

  it("keeps general typed as a list of strings", () => {
    const parsed = schema.parse({
      hasError: false,
      statusCode: 200,
      message: { general: ["Done"] },
      response: {},
    });
    const first: string | undefined = parsed.message?.general?.[0];

    expect(first).toBe("Done");
  });
});

describe("parseRetryAfter", () => {
  const now = Date.parse("2026-11-29T10:00:00Z");

  it("reads whole seconds", () => {
    expect(parseRetryAfter("45", now)).toBe(45);
  });

  it("reads an HTTP date, rounding up", () => {
    expect(parseRetryAfter("Sun, 29 Nov 2026 10:00:10 GMT", now)).toBe(10);
  });

  it("never says less than a second", () => {
    expect(parseRetryAfter("0", now)).toBe(1);
    expect(parseRetryAfter("Sun, 29 Nov 2026 09:00:00 GMT", now)).toBe(1);
  });

  it("uses 30 s when missing or unreadable", () => {
    expect(parseRetryAfter(null, now)).toBe(30);
    expect(parseRetryAfter("", now)).toBe(30);
    expect(parseRetryAfter("-5", now)).toBe(30);
    expect(parseRetryAfter("later", now)).toBe(30);
  });
});

describe("extractDjangoMessage", () => {
  it("falls back to response field errors when message is empty", () => {
    expect(
      extractDjangoMessage({
        hasError: true,
        message: "",
        response: { code: ["Team code already exists."] },
      }),
    ).toBe("code: Team code already exists.");
  });
});
