import "server-only";

import { Prisma } from "@/lib/generated/prisma/client";
import { ApiError } from "@/lib/server/http/api-error";
import { isWithinComuneOfModena } from "@/lib/server/modules/maps/boundary/modena-comune";
import { mapsRepository } from "@/lib/server/modules/maps/repository";
import { normalizeSlug } from "@/lib/server/validation/slug";

import type { PaginationParams } from "@/lib/server/http/pagination";
import type { MapDetailDto, MapDto, MapItemDto } from "@/lib/server/modules/maps/dto";
import type {
  CreateMapItemInput,
  CreateMapInput,
  ListMapsQuery,
  ReorderMapItemsInput,
  UpdateMapInput,
  UpdateMapItemInput,
} from "@/lib/server/modules/maps/schema";

type MapRecord = {
  id: string;
  title: string;
  slug: string;
  titleStyled: unknown;
  descriptionRich: unknown;
  homeVariant: string;
  isActive: boolean;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: { items: number };
};
type MapItemRecord = {
  id: string;
  mapId: string;
  title: string;
  descriptionRich: unknown;
  latitude: { toString(): string };
  longitude: { toString(): string };
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};
const toMapDto = (map: MapRecord): MapDto => ({
  id: map.id,
  title: map.title,
  slug: map.slug,
  titleStyled: (map.titleStyled as MapDto["titleStyled"]) ?? null,
  descriptionRich: map.descriptionRich ?? null,
  homeVariant: map.homeVariant as MapDto["homeVariant"],
  isActive: map.isActive,
  publishedAt: map.publishedAt?.toISOString() ?? null,
  createdAt: map.createdAt.toISOString(),
  updatedAt: map.updatedAt.toISOString(),
  itemsCount: map._count?.items ?? 0,
});
const toItemDto = (item: MapItemRecord): MapItemDto => ({
  id: item.id,
  mapId: item.mapId,
  title: item.title,
  descriptionRich: item.descriptionRich ?? null,
  latitude: item.latitude.toString(),
  longitude: item.longitude.toString(),
  sortOrder: item.sortOrder,
  createdAt: item.createdAt.toISOString(),
  updatedAt: item.updatedAt.toISOString(),
});
const isNotFoundError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
const isSlugConflictError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
const FALLBACK_MAP_SLUG = "mappa";
const OUTSIDE_BOUNDARY_MESSAGE = "Coordinates must be within the Comune di Modena boundary";

function requireSlug(value: string) {
  const slug = normalizeSlug(value);
  if (!slug) throw new ApiError(400, "VALIDATION_ERROR", "Slug is required");
  return slug;
}

export function nextAvailableSlug(base: string, taken: readonly string[]) {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

async function resolveCreateSlug(input: CreateMapInput) {
  if (input.slug) return requireSlug(input.slug);
  const base = normalizeSlug(input.title) || FALLBACK_MAP_SLUG;
  return nextAvailableSlug(base, await mapsRepository.listSlugsStartingWith(base));
}

function rethrowMapWriteError(error: unknown): never {
  if (isNotFoundError(error)) throw new ApiError(404, "NOT_FOUND", "Map not found");
  if (isSlugConflictError(error)) throw new ApiError(409, "CONFLICT", "Map slug already exists");
  throw error;
}

async function requireMap(mapId: string) {
  const map = await mapsRepository.getById(mapId);
  if (!map) throw new ApiError(400, "VALIDATION_ERROR", "Map not found");
  return map;
}

async function requireOwnedItem(mapId: string, itemId: string) {
  const item = await mapsRepository.getItemById(itemId);
  if (!item) throw new ApiError(404, "NOT_FOUND", "Map item not found");
  if (item.mapId !== mapId)
    throw new ApiError(400, "VALIDATION_ERROR", "Map item does not belong to map");
  return item;
}

export const mapsService = {
  async list(query: ListMapsQuery, pagination: PaginationParams) {
    const [maps, total] = await Promise.all([
      mapsRepository.list(query, pagination),
      mapsRepository.count(query),
    ]);
    return { items: maps.map((map) => toMapDto(map as MapRecord)), total };
  },
  async getById(id: string) {
    const map = await mapsRepository.getById(id);
    if (!map) throw new ApiError(404, "NOT_FOUND", "Map not found");
    return {
      ...toMapDto(map as MapRecord),
      items: map.items.map((item) => toItemDto(item as MapItemRecord)),
    } satisfies MapDetailDto;
  },
  async create(input: CreateMapInput) {
    const slug = await resolveCreateSlug(input);
    const created = await mapsRepository
      .create({ ...input, slug })
      .catch((error: unknown) => rethrowMapWriteError(error));
    const map = await mapsRepository.getById(created.id);
    if (!map) throw new ApiError(404, "NOT_FOUND", "Map not found");
    return toMapDto(map as MapRecord);
  },
  async update(id: string, input: UpdateMapInput) {
    await mapsRepository
      .update(id, {
        ...input,
        slug: input.slug === undefined ? undefined : requireSlug(input.slug),
      })
      .catch((error: unknown) => rethrowMapWriteError(error));
    const map = await mapsRepository.getById(id);
    if (!map) throw new ApiError(404, "NOT_FOUND", "Map not found");
    return toMapDto(map as MapRecord);
  },
  async delete(id: string) {
    try {
      await mapsRepository.delete(id);
    } catch (error) {
      if (isNotFoundError(error)) throw new ApiError(404, "NOT_FOUND", "Map not found");
      throw error;
    }
  },
  async createItem(input: CreateMapItemInput) {
    await requireMap(input.mapId);
    if (!isWithinComuneOfModena(input.latitude, input.longitude)) {
      throw new ApiError(400, "VALIDATION_ERROR", OUTSIDE_BOUNDARY_MESSAGE);
    }
    return toItemDto((await mapsRepository.createItem(input)) as MapItemRecord);
  },
  async updateItem(mapId: string, itemId: string, input: UpdateMapItemInput) {
    const current = (await requireOwnedItem(mapId, itemId)) as MapItemRecord;
    const latitude = input.latitude ?? Number(current.latitude.toString());
    const longitude = input.longitude ?? Number(current.longitude.toString());
    if (!isWithinComuneOfModena(latitude, longitude)) {
      throw new ApiError(400, "VALIDATION_ERROR", OUTSIDE_BOUNDARY_MESSAGE);
    }
    try {
      return toItemDto((await mapsRepository.updateItem(itemId, input)) as MapItemRecord);
    } catch (error) {
      if (isNotFoundError(error)) throw new ApiError(404, "NOT_FOUND", "Map item not found");
      throw error;
    }
  },
  async deleteItem(mapId: string, itemId: string) {
    await requireOwnedItem(mapId, itemId);
    try {
      await mapsRepository.deleteItem(itemId);
    } catch (error) {
      if (isNotFoundError(error)) throw new ApiError(404, "NOT_FOUND", "Map item not found");
      throw error;
    }
  },
  async reorderItems(input: ReorderMapItemsInput) {
    await requireMap(input.mapId);
    const currentIds = (await mapsRepository.listItemIdsByMap(input.mapId)).map((item) => item.id);
    const expected = new Set(currentIds);
    const received = new Set(input.orderedItemIds);
    const completeSet =
      input.orderedItemIds.length === currentIds.length &&
      currentIds.every((id) => received.has(id)) &&
      input.orderedItemIds.every((id) => expected.has(id));
    if (!completeSet)
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "orderedItemIds must include all and only the map items",
      );
    return (await mapsRepository.reorderItems(input)).map((item) =>
      toItemDto(item as MapItemRecord),
    );
  },
};
