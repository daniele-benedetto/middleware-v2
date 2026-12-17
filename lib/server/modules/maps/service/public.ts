import "server-only";

import { getPublicMapHref } from "@/lib/maps/href";
import { extractPlainText } from "@/lib/rich-text/plain-text";
import {
  publicMapDetailDtoSchema,
  publicMapTeaserDtoSchema,
} from "@/lib/server/modules/maps/dto/public";
import { publicMapsRepository } from "@/lib/server/modules/maps/repository/public";
import { toPublicMapPreview } from "@/lib/server/modules/maps/service/preview";
import { parseOutput } from "@/lib/server/validation/output";

import type { IssueTitleStyled } from "@/lib/server/modules/issues/schema";
import type { PublicMapDetailDto, PublicMapTeaserDto } from "@/lib/server/modules/maps/dto/public";
import type { MapHomeVariant } from "@/lib/server/modules/maps/schema";

type MapSummaryRecord = {
  id: string;
  slug: string;
  title: string;
  titleStyled: unknown;
  homeVariant: string;
};

function toSummary(map: MapSummaryRecord) {
  return {
    id: map.id,
    slug: map.slug,
    href: getPublicMapHref(map.slug),
    title: map.title,
    titleStyled: (map.titleStyled as IssueTitleStyled | null) ?? null,
    homeVariant: map.homeVariant as MapHomeVariant,
  };
}

export const publicMapsService = {
  async getTeasersByIds(ids: string[], now = new Date()): Promise<PublicMapTeaserDto[]> {
    const maps = await publicMapsRepository.getTeasersByIds(ids, now);
    return maps.map((map) =>
      parseOutput(
        {
          ...toSummary(map),
          description: extractPlainText(map.descriptionRich) || null,
          itemsCount: map.items.length,
          preview: toPublicMapPreview(map.items),
        },
        publicMapTeaserDtoSchema,
      ),
    );
  },
  async getBySlug(slug: string, now = new Date()): Promise<PublicMapDetailDto | null> {
    const map = await publicMapsRepository.getBySlug(slug, now);
    if (!map?.publishedAt) return null;
    return parseOutput(
      {
        ...toSummary(map),
        descriptionRich: map.descriptionRich ?? null,
        publishedAt: map.publishedAt.toISOString(),
        updatedAt: map.updatedAt.toISOString(),
        items: map.items.map((item) => ({
          id: item.id,
          title: item.title,
          descriptionRich: item.descriptionRich ?? null,
          latitude: item.latitude.toString(),
          longitude: item.longitude.toString(),
          sortOrder: item.sortOrder,
        })),
      },
      publicMapDetailDtoSchema,
    );
  },
  async listPublished(now = new Date()) {
    return publicMapsRepository.listPublished(now);
  },
};
