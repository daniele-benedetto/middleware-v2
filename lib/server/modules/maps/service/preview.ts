import "server-only";

import { buildStaticMapPlate } from "@/lib/maps/static-plate";

import type { StaticMapPlateOptions } from "@/lib/maps/static-plate";
import type { PublicMapPreviewDto } from "@/lib/server/modules/maps/dto/public";

type MapPreviewItem = { latitude: { toString(): string }; longitude: { toString(): string } };

export const PUBLIC_MAP_PREVIEW_OPTIONS: StaticMapPlateOptions = {
  width: 512,
  height: 512,
  safeWidth: 300,
  safeHeight: 300,
  tileSize: 256,
  minZoom: 10,
  maxZoom: 16,
};

export function toPublicMapPreview(items: MapPreviewItem[]): PublicMapPreviewDto {
  const plate = buildStaticMapPlate(
    items.map((item) => ({
      latitude: Number(item.latitude.toString()),
      longitude: Number(item.longitude.toString()),
    })),
    PUBLIC_MAP_PREVIEW_OPTIONS,
  );

  return {
    tiles: plate.tiles,
    markers: plate.markers.map(({ left, top }) => ({ left, top })),
  };
}
