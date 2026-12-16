import { TRPCClientError, createTRPCClient, httpLink } from "@trpc/client";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import superjson from "superjson";
import { z } from "zod";

import { createCmsDomainErrorDetails } from "@/lib/cms/errors/domain-error-details";
import { mapTrpcErrorToCmsUiMessage } from "@/lib/cms/trpc/error-messages";
import { i18n } from "@/lib/i18n";
import { ApiError } from "@/lib/server/http/api-error";
import { INVALID_INPUT_MESSAGE } from "@/lib/server/trpc/errors";
import { publicProcedure, router } from "@/lib/server/trpc/init";
import { parseOutput } from "@/lib/server/validation/output";

const wireRouter = router({
  echo: publicProcedure.input(z.object({ slug: z.string().min(1) })).query(({ input }) => input),
  closed: publicProcedure.mutation(() => {
    throw new ApiError(409, "CONFLICT", "Questionnaire is closed", { reason: "CLOSED" });
  }),
  alreadySubmitted: publicProcedure.mutation(() => {
    throw new ApiError(409, "CONFLICT", "A response has already been submitted", {
      reason: "ALREADY_SUBMITTED",
    });
  }),
  categoryInUse: publicProcedure.mutation(() => {
    throw new ApiError(
      409,
      "CONFLICT",
      "Category cannot be deleted due to related records",
      createCmsDomainErrorDetails("CATEGORY_DELETE_HAS_ARTICLES"),
    );
  }),
  rateLimited: publicProcedure.mutation(() => {
    throw new ApiError(429, "RATE_LIMITED", "Rate limit exceeded for this endpoint");
  }),
  unsafeDetails: publicProcedure.mutation(() => {
    throw new ApiError(409, "CONFLICT", "Conflict", { at: new Date(0), secret: new Error("x") });
  }),
  brokenOutput: publicProcedure.query(() =>
    parseOutput({ slug: 1 }, z.object({ slug: z.string() })),
  ),
  crash: publicProcedure.query(() => {
    throw new Error("database password leaked");
  }),
});

type WireRouter = typeof wireRouter;

const client = createTRPCClient<WireRouter>({
  links: [
    httpLink({
      url: "http://localhost:3000/api/trpc",
      transformer: superjson,
      fetch: (url, init) =>
        fetchRequestHandler({
          endpoint: "/api/trpc",
          req: new Request(url, init as RequestInit),
          router: wireRouter,
          createContext: ({ req }) => ({
            request: req,
            responseHeaders: new Headers(),
            session: null,
          }),
        }),
    }),
  ],
});

async function captureClientError(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof TRPCClientError) {
      return error as TRPCClientError<WireRouter>;
    }

    throw error;
  }

  throw new Error("Expected the procedure to fail");
}

function readDetails(error: TRPCClientError<WireRouter>): unknown {
  return (error.data as { details?: unknown } | undefined)?.details;
}

describe("tRPC error details over the wire", () => {
  it("sends flattened input validation details for BAD_REQUEST", async () => {
    const error = await captureClientError(client.echo.query({ slug: "" }));

    expect(error.data?.code).toBe("BAD_REQUEST");
    expect(error.message).toBe(INVALID_INPUT_MESSAGE);
    expect(readDetails(error)).toEqual({
      formErrors: [],
      fieldErrors: { slug: [expect.any(String)] },
    });
  });

  it("sends the CLOSED reason used by the public questionnaire page", async () => {
    const error = await captureClientError(client.closed.mutate());

    expect(error.data?.code).toBe("CONFLICT");
    expect(readDetails(error)).toEqual({ reason: "CLOSED" });
  });

  it("sends the ALREADY_SUBMITTED reason with a CONFLICT code", async () => {
    const error = await captureClientError(client.alreadySubmitted.mutate());

    expect(error.data?.code).toBe("CONFLICT");
    expect(readDetails(error)).toEqual({ reason: "ALREADY_SUBMITTED" });
  });

  it("lets the CMS map domain error reasons to dedicated messages", async () => {
    const error = await captureClientError(client.categoryInUse.mutate());

    const uiError = mapTrpcErrorToCmsUiMessage(error);

    expect(uiError.code).toBe("CONFLICT");
    expect(uiError.reason).toBe("CATEGORY_DELETE_HAS_ARTICLES");
    expect(uiError.title).not.toBe(i18n.cms.trpcErrors.conflictTitle);
  });

  it("sends no details for rate limited requests", async () => {
    const error = await captureClientError(client.rateLimited.mutate());

    expect(error.data?.code).toBe("TOO_MANY_REQUESTS");
    expect(error.data).not.toHaveProperty("details");
  });

  it("drops details that are not plain JSON and logs them", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const error = await captureClientError(client.unsafeDetails.mutate());

    expect(error.data?.code).toBe("CONFLICT");
    expect(error.data).not.toHaveProperty("details");
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "UNSAFE_API_ERROR_DETAILS_DROPPED",
      expect.any(ApiError),
    );
  });

  it("never leaks output validation failures and logs them server-side", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const error = await captureClientError(client.brokenOutput.query());

    expect(error.data?.code).toBe("INTERNAL_SERVER_ERROR");
    expect(error.data).not.toHaveProperty("details");
    expect(consoleErrorSpy).toHaveBeenCalledWith("SERVER_SIDE_API_ERROR", expect.any(ApiError));
  });

  it("never leaks unexpected errors and logs them server-side", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const error = await captureClientError(client.crash.query());

    expect(error.data?.code).toBe("INTERNAL_SERVER_ERROR");
    expect(error.message).toBe("Unexpected server error");
    expect(error.data).not.toHaveProperty("details");
    expect(JSON.stringify(error.data)).not.toContain("database password leaked");
    expect(consoleErrorSpy).toHaveBeenCalledWith("UNEXPECTED_TRPC_ERROR", expect.any(Error));
  });
});
