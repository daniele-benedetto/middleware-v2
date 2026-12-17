import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { publicMapsService } from "@/lib/server/modules/maps/service/public";

import type { PublicMapDetailDto } from "@/lib/server/modules/maps/dto/public";

export const PUBLIC_MAP_PAGE_CACHE_TAG = "public-map";

export async function getPublicMapPageData(slug: string): Promise<PublicMapDetailDto | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(PUBLIC_MAP_PAGE_CACHE_TAG);

  return publicMapsService.getBySlug(slug);
}
