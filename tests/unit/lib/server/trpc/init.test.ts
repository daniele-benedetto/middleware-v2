import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { ApiError } from "@/lib/server/http/api-error";
import { readClientErrorDetails } from "@/lib/server/trpc/error-details";
import { INVALID_INPUT_MESSAGE } from "@/lib/server/trpc/errors";
import { publicProcedure, router } from "@/lib/server/trpc/init";
import { parseOutput } from "@/lib/server/validation/output";

const testRouter = router({
  echo: publicProcedure
    .input(z.object({ slug: z.string().min(1) }))
    .query(({ input }) => parseOutput({ slug: input.slug }, z.object({ slug: z.string() }))),
  brokenOutput: publicProcedure.query(() =>
    parseOutput({ slug: 1 }, z.object({ slug: z.string() })),
  ),
  conflict: publicProcedure.mutation(() => {
    throw new ApiError(409, "CONFLICT", "Already submitted");
  }),
  crash: publicProcedure.query(() => {
    throw new Error("database password leaked");
  }),
});

function createCaller() {
  return testRouter.createCaller({
    request: new Request("http://localhost:3000/api/trpc"),
    responseHeaders: new Headers(),
    session: null,
  });
}

async function captureTrpcError(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof TRPCError) {
      return error;
    }

    throw error;
  }

  throw new Error("Expected the procedure to fail");
}

describe("publicProcedure error mapping", () => {
  it("returns valid input untouched", async () => {
    await expect(createCaller().echo({ slug: "ok" })).resolves.toEqual({ slug: "ok" });
  });

  it("maps invalid procedure input to BAD_REQUEST with a safe message", async () => {
    const error = await captureTrpcError(createCaller().echo({ slug: "" }));

    expect(error.code).toBe("BAD_REQUEST");
    expect(error.message).toBe(INVALID_INPUT_MESSAGE);
    expect(readClientErrorDetails(error)).toMatchObject({
      fieldErrors: { slug: [expect.any(String)] },
    });
  });

  it("keeps output validation failures as INTERNAL_SERVER_ERROR", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const error = await captureTrpcError(createCaller().brokenOutput());

    expect(error.code).toBe("INTERNAL_SERVER_ERROR");
    expect(error.message).toBe("Response validation failed");
  });

  it("maps ApiErrors thrown by resolvers to their tRPC code", async () => {
    const error = await captureTrpcError(createCaller().conflict());

    expect(error.code).toBe("CONFLICT");
    expect(error.message).toBe("Already submitted");
  });

  it("hides unexpected resolver errors", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const error = await captureTrpcError(createCaller().crash());

    expect(error.code).toBe("INTERNAL_SERVER_ERROR");
    expect(error.message).toBe("Unexpected server error");
    expect(consoleErrorSpy).toHaveBeenCalledWith("UNEXPECTED_TRPC_ERROR", expect.any(Error));
  });
});
