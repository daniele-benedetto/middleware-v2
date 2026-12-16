import "server-only";

import { TRPCError } from "@trpc/server";
import { ZodError } from "zod";

import { ApiError } from "@/lib/server/http/api-error";
import { TrpcErrorWithDetails, isClientErrorDetails } from "@/lib/server/trpc/error-details";

const apiErrorCodeToTrpcCode: Record<ApiError["code"], TRPCError["code"]> = {
  VALIDATION_ERROR: "BAD_REQUEST",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  RATE_LIMITED: "TOO_MANY_REQUESTS",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  METHOD_NOT_ALLOWED: "METHOD_NOT_SUPPORTED",
  NOT_IMPLEMENTED: "NOT_IMPLEMENTED",
  INTERNAL_ERROR: "INTERNAL_SERVER_ERROR",
};

export const INVALID_INPUT_MESSAGE = "Invalid input";

function isServerSideApiError(error: ApiError) {
  return error.status >= 500;
}

function fromServerSideApiError(error: ApiError): TRPCError {
  console.error("SERVER_SIDE_API_ERROR", error);

  return new TRPCError({
    code: apiErrorCodeToTrpcCode[error.code],
    message: error.message,
  });
}

function fromClientSideApiError(error: ApiError): TRPCError {
  const options = {
    code: apiErrorCodeToTrpcCode[error.code],
    message: error.message,
    cause: error,
  };

  if (error.details === undefined) {
    return new TRPCError(options);
  }

  if (!isClientErrorDetails(error.details)) {
    console.error("UNSAFE_API_ERROR_DETAILS_DROPPED", error);

    return new TRPCError(options);
  }

  return new TrpcErrorWithDetails({ ...options, details: error.details });
}

function fromApiError(error: ApiError): TRPCError {
  return isServerSideApiError(error)
    ? fromServerSideApiError(error)
    : fromClientSideApiError(error);
}

function fromInputValidationError(error: ZodError): TRPCError {
  return fromApiError(
    new ApiError(400, "VALIDATION_ERROR", INVALID_INPUT_MESSAGE, error.flatten()),
  );
}

function fromUnexpectedError(error: unknown): TRPCError {
  console.error("UNEXPECTED_TRPC_ERROR", error);

  return new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: "Unexpected server error",
  });
}

function isInputValidationError(error: TRPCError): error is TRPCError & { cause: ZodError } {
  return error.code === "BAD_REQUEST" && error.cause instanceof ZodError;
}

function fromTrpcError(error: TRPCError): TRPCError {
  if (isInputValidationError(error)) {
    return fromInputValidationError(error.cause);
  }

  if (error.code !== "INTERNAL_SERVER_ERROR" || !error.cause) {
    return error;
  }

  if (error.cause instanceof ApiError) {
    return fromApiError(error.cause);
  }

  return fromUnexpectedError(error.cause);
}

export function toTrpcError(error: unknown): TRPCError {
  if (error instanceof TRPCError) {
    return fromTrpcError(error);
  }

  if (error instanceof ApiError) {
    return fromApiError(error);
  }

  return fromUnexpectedError(error);
}
