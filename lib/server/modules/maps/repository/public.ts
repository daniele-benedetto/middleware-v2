import "server-only";

import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const ITEMS_ORDER = [{ sortOrder: "asc" }, { createdAt: "asc" }] as const;

const PUBLIC_MAP_SUMMARY_SELECT = {
  id: true,
  slug: true,
  title: true,
  titleStyled: true,
  descriptionRich: true,
  homeVariant: true,
} as const satisfies Prisma.MapSelect;

const PUBLIC_MAP_TEASER_SELECT = {
  ...PUBLIC_MAP_SUMMARY_SELECT,
  items: { select: { latitude: true, longitude: true }, orderBy: [...ITEMS_ORDER] },
} as const satisfies Prisma.MapSelect;

const PUBLIC_MAP_DETAIL_SELECT = {
  ...PUBLIC_MAP_SUMMARY_SELECT,
  publishedAt: true,
  updatedAt: true,
  items: {
    select: {
      id: true,
      title: true,
      descriptionRich: true,
      latitude: true,
      longitude: true,
      sortOrder: true,
    },
    orderBy: [...ITEMS_ORDER],
  },
} as const satisfies Prisma.MapSelect;

function publishedWhere(now: Date): Prisma.MapWhereInput {
  return { isActive: true, publishedAt: { not: null, lte: now }, items: { some: {} } };
}

export const publicMapsRepository = {
  async getTeasersByIds(ids: string[], now: Date) {
    if (ids.length === 0) return [];
    return prisma.map.findMany({
      where: { id: { in: ids }, ...publishedWhere(now) },
      select: PUBLIC_MAP_TEASER_SELECT,
    });
  },
  async getBySlug(slug: string, now: Date) {
    return prisma.map.findFirst({
      where: { slug, ...publishedWhere(now) },
      select: PUBLIC_MAP_DETAIL_SELECT,
    });
  },
  async listPublished(now: Date) {
    return prisma.map.findMany({
      where: publishedWhere(now),
      select: { slug: true, updatedAt: true },
      orderBy: { publishedAt: "desc" },
    });
  },
};
