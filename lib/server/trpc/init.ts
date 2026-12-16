import "server-only";

import { initTRPC } from "@trpc/server";
import superjson from "superjson";

import { readClientErrorDetails } from "@/lib/server/trpc/error-details";
import { toTrpcError } from "@/lib/server/trpc/errors";

import type { TrpcContext } from "@/lib/server/trpc/context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    const details = readClientErrorDetails(error);

    if (details === undefined) {
      return shape;
    }

    return {
      ...shape,
      data: {
        ...shape.data,
        details,
      },
    };
  },
});

const mapApiErrorMiddleware = t.middleware(async ({ next }) => {
  const result = await next();

  if (!result.ok) {
    throw toTrpcError(result.error);
  }

  return result;
});

export const trpc = t;
export const router = t.router;
export const publicProcedure = t.procedure.use(mapApiErrorMiddleware);
