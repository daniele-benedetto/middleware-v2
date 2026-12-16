import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { createCmsDomainErrorDetails } from "@/lib/cms/errors/domain-error-details";
import { ApiError } from "@/lib/server/http/api-error";
import { TrpcErrorWithDetails } from "@/lib/server/trpc/error-details";
import { INVALID_INPUT_MESSAGE, toTrpcError } from "@/lib/server/trpc/errors";

function captureZodError(schema: z.ZodType, value: unknown) {
  const result = schema.safeParse(value);

  if (result.success) {
    throw new Error("Expected schema validation to fail");
  }

  return result.error;
}

describe("toTrpcError", () => {
  it("returns an existing TRPCError unchanged", () => {
    const error = new TRPCError({ code: "NOT_FOUND", message: "Already mapped" });

    expect(toTrpcError(error)).toBe(error);
  });

  it("maps ApiError codes and carries plain details explicitly", () => {
    const details = createCmsDomainErrorDetails("CATEGORY_DELETE_HAS_ARTICLES");

    const error = toTrpcError(
      new ApiError(409, "CONFLICT", "Category cannot be deleted due to related records", details),
    );

    expect(error).toBeInstanceOf(TRPCError);
    expect(error.code).toBe("CONFLICT");
    expect(error.message).toBe("Category cannot be deleted due to related records");
    expect(error).toBeInstanceOf(TrpcErrorWithDetails);
    expect((error as TrpcErrorWithDetails).details).toEqual(details);
  });

  it("drops details that are not plain JSON objects", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const apiError = new ApiError(409, "CONFLICT", "Conflict", { at: new Date(0) });

    const error = toTrpcError(apiError);

    expect(error.code).toBe("CONFLICT");
    expect(error).not.toBeInstanceOf(TrpcErrorWithDetails);
    expect(consoleErrorSpy).toHaveBeenCalledWith("UNSAFE_API_ERROR_DETAILS_DROPPED", apiError);
  });

  it("maps validation errors to BAD_REQUEST", () => {
    const error = toTrpcError(new ApiError(400, "VALIDATION_ERROR", "Invalid payload"));

    expect(error.code).toBe("BAD_REQUEST");
    expect(error.message).toBe("Invalid payload");
  });

  it("logs unexpected errors and falls back to INTERNAL_SERVER_ERROR", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const error = toTrpcError(new Error("boom"));

    expect(error.code).toBe("INTERNAL_SERVER_ERROR");
    expect(error.message).toBe("Unexpected server error");
    expect(consoleErrorSpy).toHaveBeenCalledWith("UNEXPECTED_TRPC_ERROR", expect.any(Error));
  });

  it("maps input validation failures to BAD_REQUEST with flattened details", () => {
    const zodError = captureZodError(z.object({ slug: z.string().min(1) }), { slug: "" });

    const error = toTrpcError(new TRPCError({ code: "BAD_REQUEST", cause: zodError }));

    expect(error.code).toBe("BAD_REQUEST");
    expect(error.message).toBe(INVALID_INPUT_MESSAGE);
    expect((error as TrpcErrorWithDetails).details).toEqual({
      formErrors: [],
      fieldErrors: { slug: [expect.any(String)] },
    });
  });

  it("unwraps ApiErrors thrown inside a procedure", () => {
    const error = toTrpcError(
      new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        cause: new ApiError(409, "CONFLICT", "Already submitted"),
      }),
    );

    expect(error.code).toBe("CONFLICT");
    expect(error.message).toBe("Already submitted");
  });

  it("keeps output validation failures as INTERNAL_SERVER_ERROR without details", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const apiError = new ApiError(500, "INTERNAL_ERROR", "Response validation failed", {
      fieldErrors: { slug: ["Expected string"] },
    });

    const error = toTrpcError(new TRPCError({ code: "INTERNAL_SERVER_ERROR", cause: apiError }));

    expect(error.code).toBe("INTERNAL_SERVER_ERROR");
    expect(error.message).toBe("Response validation failed");
    expect(error).not.toBeInstanceOf(TrpcErrorWithDetails);
    expect(error.cause).toBeUndefined();
    expect(consoleErrorSpy).toHaveBeenCalledWith("SERVER_SIDE_API_ERROR", apiError);
  });

  it("hides unexpected errors wrapped by tRPC behind a generic message", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const zodError = captureZodError(z.string(), 1);

    const error = toTrpcError(new TRPCError({ code: "INTERNAL_SERVER_ERROR", cause: zodError }));

    expect(error.code).toBe("INTERNAL_SERVER_ERROR");
    expect(error.message).toBe("Unexpected server error");
    expect(error.cause).toBeUndefined();
    expect(consoleErrorSpy).toHaveBeenCalledWith("UNEXPECTED_TRPC_ERROR", zodError);
  });

  it("keeps TRPCErrors raised with an explicit client code", () => {
    const error = new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required" });

    expect(toTrpcError(error)).toBe(error);
  });
});
