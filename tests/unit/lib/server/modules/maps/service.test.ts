const mapsRepositoryMock = vi.hoisted(() => ({
  list: vi.fn(),
  count: vi.fn(),
  getById: vi.fn(),
  create: vi.fn(),
  listSlugsStartingWith: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  getItemById: vi.fn(),
  createItem: vi.fn(),
  updateItem: vi.fn(),
  deleteItem: vi.fn(),
  listItemIdsByMap: vi.fn(),
  reorderItems: vi.fn(),
}));

vi.mock("@/lib/server/modules/maps/repository", () => ({ mapsRepository: mapsRepositoryMock }));

import { Prisma } from "@/lib/generated/prisma/client";
import { mapsService, nextAvailableSlug } from "@/lib/server/modules/maps/service";

const mapId = "00000000-0000-4000-8000-000000000001";
const otherMapId = "00000000-0000-4000-8000-000000000002";
const itemId = "00000000-0000-4000-8000-000000000003";
const secondItemId = "00000000-0000-4000-8000-000000000004";

describe("mapsService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects item creation when its map does not exist", async () => {
    mapsRepositoryMock.getById.mockResolvedValue(null);
    await expect(
      mapsService.createItem({ mapId, title: "Point", latitude: 44.6471, longitude: 10.9252 }),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
  });

  it("enforces the comune boundary for direct item creation", async () => {
    mapsRepositoryMock.getById.mockResolvedValue({ id: mapId });

    await expect(
      mapsService.createItem({ mapId, title: "Outside", latitude: 44.4949, longitude: 11.3426 }),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });

    expect(mapsRepositoryMock.createItem).not.toHaveBeenCalled();
  });

  it("rejects updates for a missing item and a different map owner", async () => {
    mapsRepositoryMock.getItemById
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: itemId, mapId: otherMapId });
    await expect(mapsService.updateItem(mapId, itemId, { title: "Point" })).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
    await expect(mapsService.updateItem(mapId, itemId, { title: "Point" })).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
    });
    expect(mapsRepositoryMock.updateItem).not.toHaveBeenCalled();
  });

  it("requires a complete item set before reordering", async () => {
    mapsRepositoryMock.getById.mockResolvedValue({ id: mapId });
    mapsRepositoryMock.listItemIdsByMap.mockResolvedValue([{ id: itemId }, { id: secondItemId }]);
    await expect(
      mapsService.reorderItems({ mapId, orderedItemIds: [itemId] }),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
    expect(mapsRepositoryMock.reorderItems).not.toHaveBeenCalled();
  });

  it("suffixes a slug derived from the title until it is free", () => {
    expect(nextAvailableSlug("mappa", [])).toBe("mappa");
    expect(nextAvailableSlug("mappa", ["mappa", "mappa-2", "mappa-utile"])).toBe("mappa-3");
  });

  it("derives a free slug from the title when none is given", async () => {
    const created = {
      id: mapId,
      title: "Spazi sociali",
      slug: "spazi-sociali-2",
      titleStyled: null,
      descriptionRich: null,
      homeVariant: "black",
      isActive: true,
      publishedAt: null,
      createdAt: new Date("2026-12-01T10:00:00.000Z"),
      updatedAt: new Date("2026-12-01T10:00:00.000Z"),
      _count: { items: 0 },
    };
    mapsRepositoryMock.listSlugsStartingWith.mockResolvedValue(["spazi-sociali"]);
    mapsRepositoryMock.create.mockResolvedValue({ id: mapId });
    mapsRepositoryMock.getById.mockResolvedValue(created);

    const map = await mapsService.create({
      title: "Spazi sociali!",
      homeVariant: "black",
      isActive: true,
    });

    expect(mapsRepositoryMock.listSlugsStartingWith).toHaveBeenCalledWith("spazi-sociali");
    expect(mapsRepositoryMock.create).toHaveBeenCalledWith(
      expect.objectContaining({ slug: "spazi-sociali-2" }),
    );
    expect(map.slug).toBe("spazi-sociali-2");
  });

  it("reports a slug that is already taken as a conflict", async () => {
    mapsRepositoryMock.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "test",
      }),
    );

    await expect(mapsService.update(mapId, { slug: "Spazi Sociali" })).rejects.toMatchObject({
      status: 409,
      code: "CONFLICT",
    });
    expect(mapsRepositoryMock.update).toHaveBeenCalledWith(
      mapId,
      expect.objectContaining({ slug: "spazi-sociali" }),
    );
  });
});
