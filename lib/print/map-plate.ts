import { buildStaticMapPlate } from "@/lib/maps/static-plate";
import { printFormat } from "@/lib/print/format";

import type {
  StaticMapCoordinate,
  StaticMapMarker,
  StaticMapPlate,
  StaticMapTile,
} from "@/lib/maps/static-plate";

export type PrintMapCoordinate = StaticMapCoordinate;
export type PrintMapTile = StaticMapTile;
export type PrintMapMarker = StaticMapMarker;

export type PrintMapPlate = StaticMapPlate & {
  widthMm: number;
  heightMm: number;
};

export type PrintMapPlateOptions = {
  widthMm: number;
  heightMm: number;
  safeWidthMm: number;
  safeHeightMm: number;
  tileSizeMm: number;
  minZoom: number;
  maxZoom: number;
};

export const printMapPlateOptions: PrintMapPlateOptions = printFormat.mapPlate;

export function buildPrintMapPlate(
  points: PrintMapCoordinate[],
  options: PrintMapPlateOptions = printMapPlateOptions,
): PrintMapPlate {
  return {
    widthMm: options.widthMm,
    heightMm: options.heightMm,
    ...buildStaticMapPlate(points, {
      width: options.widthMm,
      height: options.heightMm,
      safeWidth: options.safeWidthMm,
      safeHeight: options.safeHeightMm,
      tileSize: options.tileSizeMm,
      minZoom: options.minZoom,
      maxZoom: options.maxZoom,
    }),
  };
}
