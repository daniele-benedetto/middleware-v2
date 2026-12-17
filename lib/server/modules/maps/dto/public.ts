import { z } from "zod";

import { issueTitleStyledSchema } from "@/lib/server/modules/issues/schema";
import { mapHomeVariantSchema } from "@/lib/server/modules/maps/schema";

export const publicMapItemDtoSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  descriptionRich: z.unknown().nullable(),
  latitude: z.string(),
  longitude: z.string(),
  sortOrder: z.number().int(),
});

const publicMapSummaryDtoSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  href: z.string(),
  title: z.string(),
  titleStyled: issueTitleStyledSchema.nullable(),
  homeVariant: mapHomeVariantSchema,
});

const percentSchema = z.number().finite();

export const publicMapPreviewDtoSchema = z.object({
  tiles: z.array(
    z.object({
      url: z.string().url(),
      left: percentSchema,
      top: percentSchema,
      width: percentSchema,
      height: percentSchema,
    }),
  ),
  markers: z.array(z.object({ left: percentSchema, top: percentSchema })).min(1),
});

export const publicMapTeaserDtoSchema = publicMapSummaryDtoSchema.extend({
  description: z.string().nullable(),
  itemsCount: z.number().int().min(1),
  preview: publicMapPreviewDtoSchema,
});

export const publicMapDetailDtoSchema = publicMapSummaryDtoSchema.extend({
  descriptionRich: z.unknown().nullable(),
  publishedAt: z.string(),
  updatedAt: z.string(),
  items: z.array(publicMapItemDtoSchema).min(1),
});

export type PublicMapItemDto = z.infer<typeof publicMapItemDtoSchema>;
export type PublicMapPreviewDto = z.infer<typeof publicMapPreviewDtoSchema>;
export type PublicMapTeaserDto = z.infer<typeof publicMapTeaserDtoSchema>;
export type PublicMapDetailDto = z.infer<typeof publicMapDetailDtoSchema>;
