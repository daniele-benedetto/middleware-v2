import "server-only";

import { TRPCError } from "@trpc/server";

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export type ClientErrorDetails = { [key: string]: JsonValue };

type TrpcErrorOptions = ConstructorParameters<typeof TRPCError>[0];

const MAX_DETAILS_DEPTH = 8;

export class TrpcErrorWithDetails extends TRPCError {
  readonly details: ClientErrorDetails;

  constructor({ details, ...options }: TrpcErrorOptions & { details: ClientErrorDetails }) {
    super(options);
    this.details = details;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}

function isJsonValue(value: unknown, depth: number): value is JsonValue {
  if (depth > MAX_DETAILS_DEPTH) {
    return false;
  }

  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return true;
  }

  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  if (Array.isArray(value)) {
    return value.every((item) => isJsonValue(item, depth + 1));
  }

  return isPlainObject(value) && Object.values(value).every((item) => isJsonValue(item, depth + 1));
}

export function isClientErrorDetails(value: unknown): value is ClientErrorDetails {
  return isPlainObject(value) && isJsonValue(value, 0);
}

export function readClientErrorDetails(error: unknown): ClientErrorDetails | undefined {
  return error instanceof TrpcErrorWithDetails ? error.details : undefined;
}
