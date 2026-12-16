"use client";

import { createTRPCClient, httpLink } from "@trpc/client";
import superjson from "superjson";

import type { AppRouter } from "@/lib/server/trpc/routers";

type KeepaliveTrpcClient = ReturnType<typeof createTRPCClient<AppRouter>>;

let client: KeepaliveTrpcClient | null = null;

export function keepaliveFetch(input: RequestInfo | URL, init?: RequestInit) {
  return fetch(input, { ...init, keepalive: true });
}

export function getKeepaliveTrpcClient(): KeepaliveTrpcClient {
  client ??= createTRPCClient<AppRouter>({
    links: [httpLink({ url: "/api/trpc", transformer: superjson, fetch: keepaliveFetch })],
  });
  return client;
}
